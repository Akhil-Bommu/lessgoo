import csv
import io

from django.http import HttpResponse
from django.utils import timezone
from rest_framework.response import Response

from .common import (ACTIVE, EMAIL_RE, Admin, ApiError, audit, free_seat, iso, location_json, lock_trip,
                     recalculate_fares, route, user_json)
from .models import (AuditLog, CancellationLog, CollegeStudent, IdVerification, JoinRequest, Location, Report, Session,
                     Trip, TripMember, User)
from .views_trips import cancel_trip


def admin(methods):
    return route(methods, permission=Admin)


def found(row, label):
    if not row:
        raise ApiError("not_found", f"{label} not found.", 404)
    return row


@route(["GET"], permission=None)
def health(_request):
    return Response({"status": "ok", "database": "postgresql", "locations": Location.objects.count()})


@admin(["GET"])
def overview(_request):
    return Response({
        "idVerifications": [{"id": v.id, "userId": v.user_id, "userName": v.user.full_name,
                             "rollNumber": v.user.roll_number, "email": v.user.email,
                             "imageDataUrl": v.image_data_url, "fileName": v.file_name, "status": v.status,
                             "reason": v.reason, "imageDeletedAt": iso(v.image_deleted_at), "createdAt": iso(v.created_at)}
                            for v in IdVerification.objects.select_related("user").order_by("-created_at")],
        "reports": [{"id": r.id, "reporterName": r.reporter.full_name, "targetName": r.target_user.full_name,
                     "targetUserId": r.target_user_id, "reason": r.reason, "details": r.details, "status": r.status,
                     "createdAt": iso(r.created_at)}
                    for r in Report.objects.select_related("reporter", "target_user").order_by("-created_at")],
        "cancellationLogs": [{"id": c.id, "tripId": c.trip_id, "actorName": c.actor.full_name, "reason": c.reason,
                              "isLate": c.is_late, "membersCountAtCancel": c.members_count_at_cancel,
                              "hoursBeforeDeparture": c.hours_before_departure, "createdAt": iso(c.created_at)}
                             for c in CancellationLog.objects.select_related("actor").order_by("-created_at")],
        "auditLogs": [{"id": a.id, "actorName": a.actor.full_name if a.actor else "System", "action": a.action,
                       "targetType": a.target_type, "targetId": a.target_id, "reason": a.reason,
                       "createdAt": iso(a.created_at)}
                      for a in AuditLog.objects.select_related("actor").order_by("-created_at")[:40]],
        "collegeStudents": [{"id": s.id, "rollNumber": s.roll_number, "name": s.name,
                             "officialEmail": s.official_email or None, "collegeId": s.college_id,
                             "collegeName": s.college.name}
                            for s in CollegeStudent.objects.select_related("college").order_by("roll_number")],
        "locations": [location_json(x) for x in Location.objects.all()],
        "users": [user_json(u) for u in User.objects.select_related("college").order_by("created_at")],
    })


@admin(["GET"])
def coordinates_csv(_request):
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = 'attachment; filename="hyderabad_locations_coordinates.csv"'
    writer = csv.writer(response, lineterminator="\n")
    writer.writerow(["name", "area", "type", "latitude", "longitude", "is_active"])
    for x in Location.objects.all():
        writer.writerow([x.name, x.area, x.type, x.latitude, x.longitude, str(x.is_active).lower()])
    return response


def coordinates(lat, lng):
    try:
        lat, lng = float(lat), float(lng)
    except (TypeError, ValueError):
        return None
    return (lat, lng) if -90 <= lat <= 90 and -180 <= lng <= 180 else None


@admin(["POST"])
def import_coordinates(request):
    text = str(request.data.get("csv") or "").strip()
    if not text:
        raise ApiError("empty_csv", "Paste or upload CSV content first.")
    rows = [r for r in csv.reader(io.StringIO(text)) if any(c.strip() for c in r)]
    if len(rows) < 2:
        raise ApiError("invalid_csv", "CSV must include a header row and at least one location row.")
    header = [c.strip().lower() for c in rows[0]]
    if not {"name", "latitude", "longitude"} <= set(header):
        raise ApiError("invalid_header", "CSV header must include name, latitude, and longitude columns.")
    updated, skipped, errors = 0, 0, []
    for number, cells in enumerate(rows[1:], start=2):
        row = {key: (cells[i].strip() if i < len(cells) else "") for i, key in enumerate(header)}
        loc = Location.objects.filter(name__iexact=row["name"]).first()
        if not loc:
            errors.append(f'Row {number}: Unknown location "{row["name"]}".')
            continue
        active = row.get("is_active", "").lower()
        if active in ["true", "1", "false", "0"]:
            loc.is_active = active in ["true", "1"]
        if not row["latitude"] and not row["longitude"]:
            skipped += 1
        else:
            point = coordinates(row["latitude"], row["longitude"])
            if point:
                loc.latitude, loc.longitude = point
                updated += 1
            else:
                errors.append(f"Row {number} ({loc.name}): Provide a valid latitude and longitude.")
        loc.save()
    if updated:
        audit(request.user, "LOCATIONS_COORDS_IMPORTED", "Location", "bulk", f"Updated {updated} locations")
    return Response({"message": f"Updated {updated} location(s). Skipped {skipped} empty row(s).",
                     "updatedCount": updated, "skippedEmptyCount": skipped, "errors": errors})


@admin(["PATCH"])
def patch_location(request, location_id):
    loc = found(Location.objects.filter(id=location_id).first(), "Location")
    data = request.data
    if isinstance(data.get("isActive"), bool):
        loc.is_active = data["isActive"]
    if "latitude" in data and "longitude" in data:
        if data["latitude"] is None and data["longitude"] is None:
            loc.latitude = loc.longitude = None
        else:
            point = coordinates(data["latitude"], data["longitude"])
            if not point:
                raise ApiError("invalid_coords", "Provide valid latitude (-90..90) and longitude (-180..180).")
            loc.latitude, loc.longitude = point
    loc.save()
    audit(request.user, "LOCATION_UPDATED", "Location", loc.id, loc.name)
    return Response({"location": location_json(loc)})


@admin(["POST"])
def review_id(request, verification_id):
    item = found(IdVerification.objects.filter(id=verification_id).first(), "ID record")
    if item.status != "PENDING":
        raise ApiError("invalid_transition", "This ID was already reviewed.", 409)
    approve = bool(request.data.get("approve"))
    item.status = "APPROVED" if approve else "REJECTED"
    item.reason = "" if approve else str(request.data.get("reason") or "").strip()[:240] or "ID could not be verified."
    item.image_data_url, item.image_deleted_at = None, timezone.now()
    item.save()
    user = item.user
    if user.status != "SUSPENDED":
        user.status = "VERIFIED" if approve else "REJECTED"
        user.verified_at = timezone.now() if approve else None
        user.save()
    audit(request.user, "ID_APPROVED" if approve else "ID_REJECTED", "User", user.id, item.reason)
    return Response({"message": "Approved & ID image deleted." if approve else "Rejected & ID image deleted."})


@admin(["POST"])
def save_student(request):
    data = request.data
    roll = str(data.get("rollNumber") or "").strip().upper()[:32]
    name = str(data.get("name") or "").strip()[:120]
    email = str(data.get("officialEmail") or "").strip().lower()
    college = Location.objects.filter(id=str(data.get("collegeId") or request.user.college_id), type="COLLEGE").first()
    if not roll or not name:
        raise ApiError("validation_error", "Roll number and name are required.")
    if email and not EMAIL_RE.match(email):
        raise ApiError("invalid_email", "Enter a valid official email address or leave it blank.")
    if not college:
        raise ApiError("invalid_college", "Choose a valid college.")
    CollegeStudent.objects.update_or_create(roll_number=roll,
                                            defaults={"name": name, "college": college, "official_email": email})
    audit(request.user, "COLLEGE_LIST_UPDATED", "CollegeStudent", roll, f"{name} ({college.short_name})")
    return Response({"message": f"Saved {roll} — {name} ({college.short_name})."}, status=201)


@admin(["POST"])
def suspend(request, user_id):
    target = found(User.objects.filter(id=user_id).first(), "User")
    if target.is_staff:
        raise ApiError("forbidden", "Cannot suspend admin account.", 403)
    reason = str(request.data.get("reason") or "Suspended by college admin").strip()[:240]
    target.status, target.suspended_reason = "SUSPENDED", reason
    target.save()
    Session.objects.filter(user=target).delete()
    for trip_id in list(Trip.objects.filter(creator=target, status__in=ACTIVE).values_list("id", flat=True)):
        cancel_trip(target, lock_trip(trip_id), "Trip cancelled because host account was suspended.", True)
    for member in TripMember.objects.filter(user=target, left_at=None, role="JOINER", trip__status__in=ACTIVE):
        member.trip = lock_trip(member.trip_id)
        free_seat(member)
        member.trip.save()
        recalculate_fares(member.trip)
    JoinRequest.objects.filter(user=target, status="PENDING").update(status="CANCELLED")
    audit(request.user, "USER_SUSPENDED", "User", target.id, reason)
    return Response({"message": f"{target.full_name} suspended & active plans cancelled."})


@admin(["POST"])
def resolve_report(request, report_id):
    item = found(Report.objects.filter(id=report_id).first(), "Report")
    item.status = "DISMISSED" if request.data.get("dismiss") else "RESOLVED"
    item.admin_notes = str(request.data.get("notes") or "").strip()[:400]
    item.save()
    audit(request.user, f"REPORT_{item.status}", "Report", item.id, item.admin_notes)
    return Response({"message": f"Report marked {item.status}."})
