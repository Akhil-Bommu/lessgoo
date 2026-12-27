"""Shared helpers: errors, login tokens, JSON shapes, fare and trip rules."""
import hashlib
import logging
import re
import secrets
from datetime import timedelta, timezone as dt_timezone
from zoneinfo import ZoneInfo

from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import exceptions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import BasePermission
from rest_framework.response import Response

from .models import AuditLog, Block, FareShare, JoinRequest, Location, Notification, Session, Trip, TripMember

IST = ZoneInfo("Asia/Kolkata")
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
ACTIVE = ["OPEN", "FULL"]
CLOSED = ["COMPLETED", "CANCELLED", "EXPIRED"]
CONFLICT_WINDOW = timedelta(hours=2)


class ApiError(Exception):
    def __init__(self, code, message, status=400, fields=None):
        super().__init__(message)
        self.code, self.message, self.status, self.fields = code, message, status, fields or {}


def error_handler(exc, _context):
    if isinstance(exc, ApiError):
        code, message, status, fields = exc.code, exc.message, exc.status, exc.fields
    elif isinstance(exc, IntegrityError):
        code, message, status, fields = "conflict", "That was already done. Refresh and try again.", 409, {}
    elif isinstance(exc, exceptions.Throttled):
        code, message, status, fields = "throttled", "Too many attempts. Please wait a minute.", 429, {}
    elif isinstance(exc, exceptions.APIException):
        code, message, status, fields = "error", str(exc.detail), exc.status_code, {}
    else:
        logging.getLogger("lessgoo").exception("Unhandled error", exc_info=exc)
        code, message, status, fields = "internal_error", "Something went wrong on the server.", 500, {}
    return Response({"code": code, "message": message, "fields": fields}, status=status)


def sha(value):
    return hashlib.sha256(value.encode()).hexdigest()


def create_session(user):
    token = secrets.token_hex(32)
    Session.objects.create(user=user, token_hash=sha(token))
    return token


class LoggedIn(BasePermission):
    def has_permission(self, request, view):
        if request.user:
            return True
        if getattr(request._request, "suspended", False):
            raise ApiError("account_suspended", "This account has been suspended. Contact college admin.", 401)
        if getattr(request._request, "bad_token", False):
            raise ApiError("invalid_token", "Your session expired. Please log in again.", 401)
        raise ApiError("unauthorized", "Please log in to continue.", 401)


class Verified(LoggedIn):
    def has_permission(self, request, view):
        super().has_permission(request, view)
        if request.user.status != "VERIFIED":
            raise ApiError("not_verified", "Your account must be verified to use this feature.", 403)
        return True


class Admin(Verified):
    def has_permission(self, request, view):
        super().has_permission(request, view)
        if not request.user.is_staff:
            raise ApiError("admin_only", "Admin access required.", 403)
        return True


def route(methods, permission=Verified, throttles=()):
    """Turn a function into a DRF endpoint; every request runs in one transaction."""

    def wrap(fn):
        def run(request, *args, **kwargs):
            with transaction.atomic():
                return fn(request, *args, **kwargs)

        run.__name__ = fn.__name__
        view = api_view(methods)(permission_classes([permission] if permission else [])(run))
        view.cls.throttle_classes = list(throttles)
        return view

    return wrap


def iso(value):
    if not value:
        return None
    return value.astimezone(dt_timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def parse_time(value):
    try:
        parsed = parse_datetime(str(value or ""))
    except ValueError:
        return None
    if parsed and timezone.is_naive(parsed):
        parsed = parsed.replace(tzinfo=IST)
    return parsed


def ist_date(value):
    return value.astimezone(IST).strftime("%Y-%m-%d")


def ist_short(value):
    d = value.astimezone(IST)
    return f"{d:%d %b}, {d.hour % 12 or 12}:{d:%M} {'am' if d.hour < 12 else 'pm'} IST"


def location_json(loc):
    return {
        "id": loc.id, "name": loc.name, "area": loc.area, "type": loc.type, "shortName": loc.short_name,
        "latitude": loc.latitude, "longitude": loc.longitude, "isActive": loc.is_active, "sortOrder": loc.sort_order,
    }


def user_json(u):
    return {
        "id": u.id, "rollNumber": u.roll_number, "email": u.email, "fullName": u.full_name, "gender": u.gender,
        "collegeId": u.college_id, "college": location_json(u.college), "status": u.status, "isStaff": u.is_staff,
        "verifiedAt": iso(u.verified_at), "createdAt": iso(u.created_at),
    }


def trip_json(t, viewer):
    members = list(TripMember.objects.filter(trip=t, left_at=None))
    mine = next((m for m in members if m.user_id == viewer.id), None)
    pending = JoinRequest.objects.filter(trip=t, user=viewer, status="PENDING").first()
    return {
        "id": t.id, "creatorId": t.creator_id, "creatorName": t.creator.full_name,
        "collegeId": t.college_id, "collegeName": t.college.name,
        "fromLocation": location_json(t.from_location), "toLocation": location_json(t.to_location),
        "departureAt": iso(t.departure_at), "departureIst": ist_short(t.departure_at),
        "departureDateIst": ist_date(t.departure_at),
        "totalSeats": t.total_seats, "availableSeats": t.available_seats, "totalFarePaise": t.total_fare_paise,
        "perPersonIfFullPaise": t.total_fare_paise // max(1, t.total_seats),
        "currentSharePaise": t.total_fare_paise // max(1, len(members)),
        "luggageLimit": t.luggage_limit, "genderRule": t.gender_rule, "status": t.status, "notes": t.notes,
        "version": t.version, "reconfirmDeadline": iso(t.reconfirm_deadline),
        "isMember": mine is not None, "isInitiator": t.creator_id == viewer.id,
        "needsReconfirm": bool(mine and mine.needs_reconfirm),
        "myPendingRequestId": pending.id if pending else None, "createdAt": iso(t.created_at),
    }


def trips_qs():
    return Trip.objects.select_related("creator", "college", "from_location", "to_location")


def lock_trip(trip_id):
    """Lock the trip row so two people cannot take the last seat together."""
    if not Trip.objects.select_for_update().filter(id=trip_id).exists():
        raise ApiError("not_found", "Trip not found.", 404)
    return trips_qs().get(id=trip_id)


def is_member(trip, user):
    return TripMember.objects.filter(trip=trip, user=user, left_at=None).exists()


def is_blocked(a, b):
    return Block.objects.filter(Q(blocker_id=a, blocked_id=b) | Q(blocker_id=b, blocked_id=a)).exists()


def notify(user_id, kind, title, body, trip=None):
    Notification.objects.create(user_id=user_id, type=kind, title=title, body=body[:400], trip=trip)


def audit(actor, action, target_type, target_id, reason=""):
    AuditLog.objects.create(actor=actor, action=action, target_type=target_type, target_id=target_id, reason=reason[:400])


def active_location(location_id):
    return Location.objects.filter(id=location_id, is_active=True).first()


def check_route(from_id, to_id, user):
    if not from_id or not to_id:
        raise ApiError("missing_location", "Select both starting point and destination from the list.")
    if from_id == to_id:
        raise ApiError("same_location", "Starting point and destination must be different.")
    start, end = active_location(from_id), active_location(to_id)
    if not start:
        raise ApiError("invalid_from_location", "Choose an active starting point from the list.")
    if not end:
        raise ApiError("invalid_to_location", "Choose an active destination from the list.")
    if (start.type == "COLLEGE") == (end.type == "COLLEGE"):
        raise ApiError("invalid_route", "Every trip must have one college end and one non-college Hyderabad place end.")
    college = start if start.type == "COLLEGE" else end
    if college.id != user.college_id:
        raise ApiError("wrong_college", f"You can only post or watch trips for your own college ({user.college.name}).", 403)
    return start, end, college


def recalculate_fares(trip):
    members = list(TripMember.objects.filter(trip=trip, left_at=None))
    FareShare.objects.filter(trip=trip).exclude(user_id__in=[m.user_id for m in members]).delete()
    if not members:
        return
    base, extra = divmod(trip.total_fare_paise, len(members))
    for m in members:
        host = m.role == "INITIATOR"
        share, _ = FareShare.objects.get_or_create(
            trip=trip, user_id=m.user_id,
            defaults={"amount_paise": 0, "is_paid": host, "paid_at": timezone.now() if host else None},
        )
        share.amount_paise = base + (extra if host else 0)
        share.save(update_fields=["amount_paise"])


def free_seat(member):
    member.left_at = timezone.now()
    member.needs_reconfirm = False
    member.save()
    trip = member.trip
    trip.available_seats = min(trip.total_seats - 1, trip.available_seats + 1)
    if trip.status == "FULL" and trip.available_seats > 0:
        trip.status = "OPEN"


def run_maintenance():
    """Expire old rides, complete past ones and drop members who did not reconfirm."""
    now = timezone.now()
    due = Trip.objects.filter(status__in=ACTIVE).filter(Q(departure_at__lte=now) | Q(reconfirm_deadline__lte=now))
    for trip in due.select_for_update():
        joiners = TripMember.objects.filter(trip=trip, left_at=None, role="JOINER")
        if trip.reconfirm_deadline and trip.reconfirm_deadline <= now:
            for member in joiners.filter(needs_reconfirm=True):
                member.trip = trip
                free_seat(member)
                notify(member.user_id, "REMOVED_NO_RECONFIRM", "Removed from updated trip",
                       "You did not reconfirm before the deadline, so your seat reopened.", trip)
            trip.reconfirm_deadline = None
            recalculate_fares(trip)
        if trip.status == "OPEN" and trip.departure_at <= now and not joiners.exists():
            trip.status = "EXPIRED"
        elif ist_date(trip.departure_at) < ist_date(now) and joiners.exists():
            trip.status, trip.completed_at = "COMPLETED", now
        trip.save()
    JoinRequest.objects.filter(status="PENDING", trip__departure_at__lte=now).update(status="EXPIRED")
