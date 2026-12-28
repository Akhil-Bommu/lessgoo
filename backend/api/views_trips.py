from datetime import timedelta

from django.db.models import Q
from django.utils import timezone
from rest_framework.response import Response

from .common import (ACTIVE, CONFLICT_WINDOW, ApiError, audit, check_route, free_seat, ist_date, is_blocked, is_member,
                     location_json, lock_trip, notify, parse_time, recalculate_fares, route, run_maintenance,
                     trip_json, trips_qs)
from .models import AuditLog, CancellationLog, FareShare, JoinRequest, Location, NotifyAlert, Trip, TripMember, User


def number(value, code, message, low, high):
    try:
        result = round(float(value))
    except (TypeError, ValueError, OverflowError):
        raise ApiError(code, message)
    if not low <= result <= high:
        raise ApiError(code, message)
    return result


def locations_response(request, rows):
    q = request.query_params.get("q", "").strip().lower()
    return Response({"results": [location_json(x) for x in rows
                                 if not q or q in f"{x.name} {x.area} {x.type}".lower()]})


@route(["GET"], permission=None)
def colleges(request):
    return locations_response(request, Location.objects.filter(is_active=True, type="COLLEGE"))


@route(["GET"])
def locations(request):
    rows = Location.objects.filter(is_active=True)
    kind = request.query_params.get("type", "").upper()
    if kind == "PLACE":
        rows = rows.exclude(type="COLLEGE")
    elif kind:
        rows = rows.filter(type=kind)
    return locations_response(request, rows)


@route(["GET"])
def search(request):
    run_maintenance()
    user, params = request.user, request.query_params
    rows = trips_qs().filter(status="OPEN", available_seats__gt=0, departure_at__gt=timezone.now(),
                             college_id=user.college_id).order_by("departure_at")
    if params.get("fromLocationId"):
        rows = rows.filter(from_location_id=params["fromLocationId"])
    if params.get("toLocationId"):
        rows = rows.filter(to_location_id=params["toLocationId"])
    if user.gender != "FEMALE":
        rows = rows.exclude(gender_rule="FEMALE_ONLY")
    if params.get("genderRule") == "FEMALE_ONLY":
        rows = rows.filter(gender_rule="FEMALE_ONLY")
    date = params.get("date")
    return Response({"results": [trip_json(t, user) for t in rows
                                 if (not date or ist_date(t.departure_at) == date)
                                 and not is_blocked(user.id, t.creator_id)]})


@route(["POST"])
def create_trip(request):
    user, data = request.user, request.data
    rule = "FEMALE_ONLY" if data.get("genderRule") == "FEMALE_ONLY" else "ANY"
    if rule == "FEMALE_ONLY" and user.gender != "FEMALE":
        raise ApiError("gender_rule_forbidden", "Only female students can create a female-only ride.", 403)
    start, end, college = check_route(data.get("fromLocationId"), data.get("toLocationId"), user)
    departure = parse_time(data.get("departureAt"))
    if not departure or departure <= timezone.now():
        raise ApiError("invalid_departure", "Departure time must be in the future.")
    seats = number(data.get("totalSeats"), "invalid_seats", "Total seats must be between 2 and 8.", 2, 8)
    fare = number(data.get("totalFarePaise"), "invalid_fare", "Enter a valid fare.", 0, 10**9)
    bags = number(data.get("luggageLimit", 2), "invalid_luggage", "Luggage limit must be 0 to 10.", 0, 10)
    trip = Trip.objects.create(creator=user, college=college, from_location=start, to_location=end,
                               departure_at=departure, total_seats=seats, available_seats=seats - 1,
                               total_fare_paise=fare, luggage_limit=bags, gender_rule=rule,
                               notes=str(data.get("notes") or "").strip()[:280])
    TripMember.objects.create(trip=trip, user=user, role="INITIATOR")
    recalculate_fares(trip)
    date = ist_date(departure)
    alerts = NotifyAlert.objects.filter(from_location=start, to_location=end, travel_date=date).exclude(user=user)
    people = User.objects.filter(id__in=alerts.values("user_id"), status="VERIFIED", college=college)
    for person in people:
        if (rule == "FEMALE_ONLY" and person.gender != "FEMALE") or is_blocked(user.id, person.id):
            continue
        notify(person.id, "TRIP_MATCH_ALERT", "A matching ride was posted!",
               f"{start.short_name} → {end.short_name} on {date}.", trip)
    return Response({"trip": trip_json(trip, user)}, status=201)


@route(["POST"])
def notify_alert(request):
    data = request.data
    start, end, _ = check_route(data.get("fromLocationId"), data.get("toLocationId"), request.user)
    alert = NotifyAlert.objects.create(user=request.user, from_location=start, to_location=end,
                                       travel_date=str(data.get("travelDate") or ist_date(timezone.now()))[:10],
                                       expires_at=timezone.now() + timedelta(days=7))
    return Response({"message": "Alert saved! We will notify you if a matching ride is posted.",
                     "alert": {"id": alert.id}}, status=201)


def can_see(trip, user):
    return (trip.college_id == user.college_id
            and (trip.gender_rule != "FEMALE_ONLY" or user.gender == "FEMALE")
            and not is_blocked(user.id, trip.creator_id))


@route(["GET"])
def trip_detail(request, trip_id):
    run_maintenance()
    user = request.user
    trip = trips_qs().filter(id=trip_id).first()
    member = bool(trip) and is_member(trip, user)
    if not trip or not (member or can_see(trip, user)):
        raise ApiError("not_found", "Trip not found.", 404)
    members = []
    for m in TripMember.objects.filter(trip=trip, left_at=None).select_related("user"):
        row = {"userId": m.user_id, "fullName": m.user.full_name, "rollNumber": m.user.roll_number,
               "role": m.role, "needsReconfirm": m.needs_reconfirm}
        if member:
            row["phone"] = m.user.phone
        members.append(row)
    pending = JoinRequest.objects.filter(trip=trip, status="PENDING").select_related("user").order_by("-created_at")
    if trip.creator_id != user.id:
        pending = pending.filter(user=user)
    return Response({"trip": trip_json(trip, user), "members": members, "requests": [
        {"id": r.id, "userId": r.user_id, "userName": r.user.full_name, "rollNumber": r.user.roll_number,
         "luggageCount": r.luggage_count, "status": r.status, "createdAt": r.created_at.isoformat()}
        for r in pending]})


@route(["POST"])
def request_seat(request, trip_id):
    user = request.user
    trip = lock_trip(trip_id)
    if trip.creator_id == user.id:
        raise ApiError("own_trip", "You cannot request to join your own ride.")
    if not can_see(trip, user):
        raise ApiError("not_found", "Trip not found.", 404)
    if trip.departure_at <= timezone.now():
        raise ApiError("trip_departed", "This ride has already departed.", 409)
    if trip.status != "OPEN" or trip.available_seats < 1:
        raise ApiError("trip_full", "No seats left on this ride.", 409)
    bags = number(request.data.get("luggageCount", 1), "luggage_limit_exceeded",
                  f"Max luggage allowed is {trip.luggage_limit}.", 0, trip.luggage_limit)
    if is_member(trip, user):
        raise ApiError("already_member", "You are already in this ride.", 409)
    if JoinRequest.objects.filter(trip=trip, user=user, status="PENDING").exists():
        raise ApiError("duplicate_request", "You already have a pending request for this ride.", 409)
    item = JoinRequest.objects.create(trip=trip, user=user, luggage_count=bags)
    notify(trip.creator_id, "JOIN_REQUEST_RECEIVED", "New seat request",
           f"{user.full_name} requested a seat ({bags} bag).", trip)
    return Response({"request": {"id": item.id, "status": item.status}}, status=201)


def get_request(request_id):
    item = JoinRequest.objects.filter(id=request_id).first()
    if not item:
        raise ApiError("not_found", "Request not found.", 404)
    trip = lock_trip(item.trip_id)
    item.refresh_from_db()
    return item, trip


@route(["POST"])
def accept(request, request_id):
    item, trip = get_request(request_id)
    if trip.creator_id != request.user.id:
        raise ApiError("forbidden", "Only the initiator can accept requests.", 403)
    joiner = User.objects.select_for_update().get(id=item.user_id)
    if item.status != "PENDING":
        raise ApiError("invalid_transition", f"Cannot accept a {item.status} request.", 409)
    if joiner.college_id != trip.college_id:
        raise ApiError("wrong_college", "Only students of the same college can join this trip.", 403)
    if joiner.status != "VERIFIED" or is_blocked(joiner.id, trip.creator_id):
        raise ApiError("user_unavailable", "This student can no longer join trips.", 409)
    if trip.departure_at <= timezone.now():
        raise ApiError("trip_departed", "This trip has already departed.", 409)
    if trip.status != "OPEN" or trip.available_seats < 1:
        raise ApiError("trip_full", "The last seat was just taken.", 409)
    window = (trip.departure_at - CONFLICT_WINDOW, trip.departure_at + CONFLICT_WINDOW)
    if TripMember.objects.filter(user=joiner, left_at=None, trip__status__in=ACTIVE,
                                 trip__departure_at__range=window).exclude(trip=trip).exists():
        raise ApiError("overlapping_trip",
                       f"{joiner.full_name} is already on another trip within 2 hours of this departure.", 409)
    item.status = "ACCEPTED"
    item.save()
    TripMember.objects.create(trip=trip, user=joiner, role="JOINER")
    trip.available_seats -= 1
    trip.version += 1
    if trip.available_seats == 0:
        trip.status = "FULL"
    trip.save()
    others = JoinRequest.objects.filter(user=joiner, status="PENDING", trip__departure_at__range=window)
    for other in others.select_related("trip"):
        other.status = "CANCELLED"
        other.save()
        notify(other.trip.creator_id, "REQUEST_CANCELLED_CONFLICT", "Pending request cancelled",
               f"{joiner.full_name} joined another ride around this time.", other.trip)
    recalculate_fares(trip)
    notify(joiner.id, "REQUEST_ACCEPTED", "You're in!", "Your seat request was accepted. Trip chat is now open.", trip)
    return Response({"trip": trip_json(trip, request.user)})


@route(["POST"])
def decline(request, request_id):
    item, trip = get_request(request_id)
    if trip.creator_id != request.user.id:
        raise ApiError("forbidden", "Only the initiator can decline.", 403)
    if item.status != "PENDING":
        raise ApiError("invalid_transition", "Request is no longer pending.", 409)
    item.status = "DECLINED"
    item.save()
    notify(item.user_id, "REQUEST_DECLINED", "Request declined", "Your seat request was declined.", trip)
    return Response({"message": "Request declined."})


def own_pending(request, request_id):
    item, trip = get_request(request_id)
    if item.user_id != request.user.id:
        raise ApiError("forbidden", "Not your request.", 403)
    if item.status != "PENDING":
        raise ApiError("invalid_transition", "Request is no longer pending.", 409)
    return item, trip


@route(["POST"])
def withdraw(request, request_id):
    item, trip = own_pending(request, request_id)
    item.status = "WITHDRAWN"
    item.save()
    notify(trip.creator_id, "REQUEST_WITHDRAWN", "Request withdrawn", f"{request.user.full_name} withdrew their request.", trip)
    return Response({"message": "Request withdrawn."})


@route(["POST"])
def remind(request, request_id):
    item, trip = own_pending(request, request_id)
    if item.last_reminded_at and timezone.now() - item.last_reminded_at < timedelta(minutes=30):
        raise ApiError("remind_cooldown", "You already sent a reminder recently. Wait 30 min.", 429)
    item.last_reminded_at = timezone.now()
    item.save()
    notify(trip.creator_id, "REQUEST_REMINDER", "Reminder: seat request", f"{request.user.full_name} is waiting for your reply.", trip)
    return Response({"message": "Reminder sent!"})


def cancel_trip(actor, trip, reason, confirmed):
    if trip.creator_id != actor.id:
        raise ApiError("forbidden", "Only the initiator can cancel this trip.", 403)
    if trip.status not in ACTIVE:
        raise ApiError("invalid_transition", f"Cannot cancel a {trip.status} trip.", 409)
    joiners = list(TripMember.objects.filter(trip=trip, left_at=None, role="JOINER"))
    reason = reason.strip()[:240]
    if joiners and not confirmed:
        raise ApiError("confirmation_required", "Members have joined. Confirm cancellation first.")
    if joiners and not reason:
        raise ApiError("reason_required", "Share a short reason for cancelling.")
    hours = round((trip.departure_at - timezone.now()).total_seconds() / 3600, 2)
    late = hours < 2
    trip.status = "CANCELLED"
    trip.version += 1
    trip.save()
    for item in JoinRequest.objects.filter(trip=trip, status="PENDING"):
        item.status = "CANCELLED"
        item.save()
        notify(item.user_id, "TRIP_CANCELLED", "Trip cancelled", reason or "The initiator cancelled this ride.", trip)
    for member in joiners:
        notify(member.user_id, "TRIP_CANCELLED", "Trip cancelled by initiator", f"Reason: {reason}", trip)
    CancellationLog.objects.create(trip=trip, actor=actor, reason=reason, is_late=late,
                                   members_count_at_cancel=len(joiners), hours_before_departure=hours)
    audit(actor, "TRIP_CANCELLED_LATE" if late else "TRIP_CANCELLED", "Trip", trip.id, reason)
    return {"tripId": trip.id, "status": trip.status, "isLate": late}


@route(["POST"])
def cancel(request, trip_id):
    return Response(cancel_trip(request.user, lock_trip(trip_id), str(request.data.get("reason") or ""),
                                bool(request.data.get("confirmed"))))


@route(["POST"])
def leave(request, trip_id):
    user, trip = request.user, lock_trip(trip_id)
    if trip.creator_id == user.id:
        return Response(cancel_trip(user, trip, str(request.data.get("reason") or ""), bool(request.data.get("confirmed"))))
    member = TripMember.objects.filter(trip=trip, user=user, left_at=None).first()
    if not member:
        raise ApiError("not_member", "You are not an active member of this trip.", 404)
    if trip.status not in ACTIVE:
        raise ApiError("trip_closed", "Cannot leave a closed trip.", 409)
    member.trip = trip
    free_seat(member)
    trip.version += 1
    trip.save()
    recalculate_fares(trip)
    for other in TripMember.objects.filter(trip=trip, left_at=None):
        notify(other.user_id, "MEMBER_LEFT", "A member left the ride", "A seat reopened and fare shares were recalculated.", trip)
    return Response({"trip": trip_json(trip, user)})


@route(["PATCH"])
def edit(request, trip_id):
    user, trip = request.user, lock_trip(trip_id)
    if trip.creator_id != user.id:
        raise ApiError("forbidden", "Only the initiator can edit.", 403)
    if trip.status not in ACTIVE:
        raise ApiError("trip_closed", "Closed trips cannot be edited.", 409)
    changed = False
    if request.data.get("departureAt"):
        departure = parse_time(request.data["departureAt"])
        if not departure:
            raise ApiError("invalid_departure", "Departure must be in the future.")
        if departure != trip.departure_at:
            if departure <= timezone.now():
                raise ApiError("invalid_departure", "Departure must be in the future.")
            trip.departure_at, changed = departure, True
    if request.data.get("totalFarePaise") is not None:
        fare = number(request.data["totalFarePaise"], "invalid_fare", "Enter a valid fare.", 0, 10**9)
        if fare != trip.total_fare_paise:
            trip.total_fare_paise, changed = fare, True
    if not changed:
        return Response({"trip": trip_json(trip, user), "reconfirmRequired": False})
    now = timezone.now()
    if trip.departure_at <= now:
        # Ride has left: record the real fare once, without asking anyone to reconfirm.
        before = Trip.objects.get(id=trip.id).total_fare_paise
        if AuditLog.objects.filter(action="FINAL_FARE", target_id=trip.id).exists():
            raise ApiError("final_fare_set", "The final fare was already entered.", 409)
        if trip.total_fare_paise * 100 > before * 120:
            raise ApiError("fare_too_high", "The final fare can be at most 20% above the agreed fare.")
        trip.version += 1
        trip.save()
        recalculate_fares(trip)
        audit(user, "FINAL_FARE", "Trip", trip.id, f"{before} to {trip.total_fare_paise} paise")
        for member in TripMember.objects.filter(trip=trip, left_at=None, role="JOINER"):
            notify(member.user_id, "FINAL_FARE", "Final fare entered",
                   f"Total is now Rs {trip.total_fare_paise / 100:.0f}. Check your share.", trip)
        return Response({"trip": trip_json(trip, user), "reconfirmRequired": False})
    deadline = min(now + timedelta(hours=2), trip.departure_at - timedelta(minutes=30))
    trip.reconfirm_deadline = max(deadline, now + timedelta(minutes=15))
    trip.version += 1
    trip.save()
    recalculate_fares(trip)
    for member in TripMember.objects.filter(trip=trip, left_at=None, role="JOINER"):
        member.needs_reconfirm = True
        member.save()
        notify(member.user_id, "TRIP_UPDATED_RECONFIRM", "Trip updated — please reconfirm",
               "Time or fare changed. Open the trip to stay or leave.", trip)
    return Response({"trip": trip_json(trip, user), "reconfirmRequired": True})


@route(["POST"])
def reconfirm(request, trip_id):
    if not TripMember.objects.filter(trip_id=trip_id, user=request.user, left_at=None).update(needs_reconfirm=False):
        raise ApiError("not_member", "Active membership not found.", 404)
    return Response({"message": "Seat confirmed on the updated trip!"})


def share_json(share, role):
    return {"id": share.id, "userId": share.user_id, "userName": share.user.full_name, "role": role,
            "amountPaise": share.amount_paise, "isPaid": share.is_paid,
            "paidAt": share.paid_at.isoformat() if share.paid_at else None}


@route(["GET"])
def fare_split(request, trip_id):
    trip = Trip.objects.filter(id=trip_id).first()
    if not trip:
        raise ApiError("not_found", "Trip not found.", 404)
    if not is_member(trip, request.user):
        raise ApiError("forbidden", "Only active trip members can view fare shares.", 403)
    roles = dict(TripMember.objects.filter(trip=trip, left_at=None).values_list("user_id", "role"))
    shares = FareShare.objects.filter(trip=trip).select_related("user").order_by("created_at")
    return Response({"tripId": trip.id, "totalFarePaise": trip.total_fare_paise,
                     "isInitiator": trip.creator_id == request.user.id,
                     "note": "lessgoo records shares only — settle directly with your ride group.",
                     "shares": [share_json(s, roles.get(s.user_id, "JOINER")) for s in shares]})


@route(["POST"])
def mark_share(request, trip_id, share_id):
    if not Trip.objects.filter(id=trip_id, creator=request.user).exists():
        raise ApiError("forbidden", "Only the initiator can mark shares paid.", 403)
    share = FareShare.objects.filter(id=share_id, trip_id=trip_id).select_related("user").first()
    if not share:
        raise ApiError("not_found", "Share not found.", 404)
    share.is_paid = bool(request.data.get("isPaid"))
    share.paid_at = timezone.now() if share.is_paid else None
    share.save()
    return Response({"share": share_json(share, "JOINER")})


@route(["GET"])
def my_trips(request):
    run_maintenance()
    user = request.user
    mine = TripMember.objects.filter(user=user, left_at=None, role="JOINER").values("trip_id")
    pending = JoinRequest.objects.filter(user=user, status="PENDING").order_by("-created_at")
    rows = trips_qs().order_by("-departure_at")
    return Response({
        "hosting": [trip_json(t, user) for t in rows.filter(creator=user)],
        "joined": [trip_json(t, user) for t in rows.filter(Q(id__in=mine))],
        "pending": [{"requestId": r.id, "tripId": r.trip_id, "luggageCount": r.luggage_count, "status": r.status,
                     "trip": trip_json(rows.get(id=r.trip_id), user)} for r in pending],
    })