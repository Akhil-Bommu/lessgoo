"""Chat, notifications, profile and safety."""
from django.db.models import Q
from django.utils import timezone
from rest_framework.response import Response

from .common import ACTIVE, CLOSED, ApiError, audit, is_member, iso, route, run_maintenance, user_json
from .models import Block, JoinRequest, Message, Notification, Report, Trip, TripMember, User

REASONS = ["NO_SHOW", "LATE", "PAYMENT_REFUSAL", "ABUSE", "SHARED_ACCOUNT", "OTHER"]


def message_json(m):
    return {"id": m.id, "tripId": m.trip_id, "senderId": m.sender_id, "senderName": m.sender.full_name,
            "text": m.text, "clientId": m.client_id, "createdAt": iso(m.created_at)}


@route(["GET", "POST"])
def messages(request, trip_id):
    if request.method == "GET":
        run_maintenance()
    trip = Trip.objects.filter(id=trip_id).first()
    if not trip:
        raise ApiError("not_found", "Trip not found.", 404)
    if not is_member(trip, request.user):
        raise ApiError("chat_forbidden", "Only current trip members can access this chat.", 403)
    if request.method == "GET":
        rows = Message.objects.filter(trip=trip).select_related("sender").order_by("created_at")
        return Response({"tripId": trip.id, "readOnly": trip.status in CLOSED, "tripStatus": trip.status,
                         "results": [message_json(m) for m in rows]})
    if trip.status in CLOSED:
        raise ApiError("chat_read_only", "This trip is closed. Chat is read-only.", 409)
    body = str(request.data.get("text") or "").strip()
    client_id = str(request.data.get("clientId") or "").strip()[:80]
    if not body:
        raise ApiError("empty_message", "Message cannot be empty.")
    if len(body) > 1000:
        raise ApiError("message_too_long", "Max 1000 characters.")
    if not client_id:
        raise ApiError("missing_client_id", "clientId is required.")
    message, created = Message.objects.get_or_create(sender=request.user, client_id=client_id,
                                                     defaults={"trip": trip, "text": body})
    return Response({"message": message_json(message), "duplicate": not created}, status=201 if created else 200)


@route(["GET"])
def notifications(request):
    rows = list(Notification.objects.filter(user=request.user).order_by("-created_at")[:60])
    return Response({"results": [{"id": n.id, "userId": n.user_id, "type": n.type, "title": n.title, "body": n.body,
                                  "tripId": n.trip_id, "readAt": iso(n.read_at), "createdAt": iso(n.created_at)}
                                 for n in rows],
                     "unreadCount": sum(1 for n in rows if not n.read_at)})


@route(["POST"])
def read_one(request, notification_id):
    Notification.objects.filter(id=notification_id, user=request.user, read_at=None).update(read_at=timezone.now())
    return Response({"ok": True})


@route(["POST"])
def read_all(request):
    Notification.objects.filter(user=request.user, read_at=None).update(read_at=timezone.now())
    return Response({"ok": True})


@route(["GET"])
def profile(request):
    user = request.user
    return Response({**user_json(user),
                     "activeTripsCount": TripMember.objects.filter(user=user, left_at=None, trip__status__in=ACTIVE).count(),
                     "blockedCount": Block.objects.filter(blocker=user).count()})


def target_student(request, self_code, self_message):
    target_id = str(request.data.get("targetUserId") or "")
    if target_id == request.user.id:
        raise ApiError(self_code, self_message)
    target = User.objects.filter(id=target_id).first()
    if not target:
        raise ApiError("not_found", "Student not found.", 404)
    return target


@route(["POST"])
def report(request):
    target = target_student(request, "self_report", "You cannot report yourself.")
    reason = str(request.data.get("reason") or "")
    if reason not in REASONS:
        raise ApiError("invalid_reason", "Choose a valid reason.")
    trip = Trip.objects.filter(id=str(request.data.get("tripId") or "")).first()
    item = Report.objects.create(reporter=request.user, target_user=target, trip=trip, reason=reason,
                                 details=str(request.data.get("details") or "").strip()[:1000])
    audit(request.user, "REPORT_CREATED", "User", target.id, reason)
    return Response({"message": "Report submitted for college admin review.", "report": {"id": item.id}}, status=201)


@route(["GET", "POST"])
def blocks(request):
    if request.method == "GET":
        rows = Block.objects.filter(blocker=request.user).select_related("blocked")
        return Response({"results": [{"id": b.id, "userId": b.blocked_id, "fullName": b.blocked.full_name,
                                      "rollNumber": b.blocked.roll_number, "createdAt": iso(b.created_at)} for b in rows]})
    target = target_student(request, "self_block", "You cannot block yourself.")
    block, created = Block.objects.get_or_create(blocker=request.user, blocked=target)
    if created:
        JoinRequest.objects.filter(Q(user=request.user, trip__creator=target) | Q(user=target, trip__creator=request.user),
                                   status="PENDING").update(status="CANCELLED")
        audit(request.user, "USER_BLOCKED", "User", target.id)
    return Response({"message": f"{target.full_name} blocked.", "block": {"id": block.id}}, status=201)


@route(["DELETE"])
def unblock(request, user_id):
    deleted, _ = Block.objects.filter(blocker=request.user, blocked_id=user_id).delete()
    if not deleted:
        raise ApiError("not_found", "Block not found.", 404)
    return Response({"message": "Student unblocked."})
