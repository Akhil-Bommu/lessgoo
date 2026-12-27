import uuid

from django.db import models
from django.db.models import Q
from django.utils import timezone


def new_id():
    return str(uuid.uuid4())


class Base(models.Model):
    id = models.CharField(primary_key=True, max_length=40, default=new_id, editable=False)
    created_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        abstract = True


def link(model, name="+", **kw):
    return models.ForeignKey(model, on_delete=models.CASCADE, related_name=name, **kw)


def text(length=120):
    return models.CharField(max_length=length, blank=True, default="")


class Location(Base):
    name = models.CharField(max_length=120, unique=True)
    area = text()
    type = models.CharField(max_length=12)
    short_name = text(40)
    latitude = models.FloatField(null=True, blank=True)
    longitude = models.FloatField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    sort_order = models.IntegerField(default=100)

    class Meta:
        ordering = ["sort_order", "name"]


class User(Base):
    roll_number = models.CharField(max_length=32, unique=True)
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=20, unique=True)
    full_name = models.CharField(max_length=120)
    gender = models.CharField(max_length=10)
    college = link(Location)
    password = models.CharField(max_length=200)
    status = models.CharField(max_length=20, default="PENDING_OTP")
    is_staff = models.BooleanField(default=False)
    verified_at = models.DateTimeField(null=True, blank=True)
    suspended_reason = text(240)

    is_authenticated = True


class Session(Base):
    token_hash = models.CharField(max_length=64, unique=True)
    user = link(User)


class CollegeStudent(Base):
    roll_number = models.CharField(max_length=32, unique=True)
    name = models.CharField(max_length=120)
    official_email = text(254)
    college = link(Location)


class EmailOtp(Base):
    user = link(User)
    purpose = models.CharField(max_length=8)
    code_hash = models.CharField(max_length=64)
    expires_at = models.DateTimeField()
    attempts = models.IntegerField(default=0)
    used_at = models.DateTimeField(null=True, blank=True)


class IdVerification(Base):
    user = link(User)
    image_data_url = models.TextField(null=True, blank=True)
    file_name = text()
    status = models.CharField(max_length=10, default="PENDING")
    reason = text(240)
    image_deleted_at = models.DateTimeField(null=True, blank=True)


class Trip(Base):
    creator = link(User)
    college = link(Location)
    from_location = link(Location)
    to_location = link(Location)
    departure_at = models.DateTimeField(db_index=True)
    total_seats = models.IntegerField()
    available_seats = models.IntegerField()
    total_fare_paise = models.BigIntegerField()
    luggage_limit = models.IntegerField(default=2)
    gender_rule = models.CharField(max_length=12, default="ANY")
    status = models.CharField(max_length=10, default="OPEN", db_index=True)
    version = models.IntegerField(default=1)
    notes = text(280)
    reconfirm_deadline = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)


class TripMember(Base):
    trip = link(Trip, "members")
    user = link(User)
    role = models.CharField(max_length=10)
    left_at = models.DateTimeField(null=True, blank=True)
    needs_reconfirm = models.BooleanField(default=False)

    class Meta:
        ordering = ["created_at"]
        constraints = [models.UniqueConstraint(fields=["trip", "user"], condition=Q(left_at=None), name="one_active_seat")]


class JoinRequest(Base):
    trip = link(Trip, "requests")
    user = link(User)
    luggage_count = models.IntegerField(default=1)
    status = models.CharField(max_length=10, default="PENDING")
    last_reminded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["trip", "user"], condition=Q(status="PENDING"), name="one_pending_request")]


class Message(Base):
    trip = link(Trip)
    sender = link(User)
    text = models.CharField(max_length=1000)
    client_id = models.CharField(max_length=80)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["sender", "client_id"], name="one_message_per_client_id")]


class FareShare(Base):
    trip = link(Trip)
    user = link(User)
    amount_paise = models.BigIntegerField()
    is_paid = models.BooleanField(default=False)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["trip", "user"], name="one_share_per_member")]


class NotifyAlert(Base):
    user = link(User)
    from_location = link(Location)
    to_location = link(Location)
    travel_date = models.CharField(max_length=10)
    expires_at = models.DateTimeField()


class Notification(Base):
    user = link(User)
    type = models.CharField(max_length=40)
    title = models.CharField(max_length=120)
    body = models.CharField(max_length=400)
    trip = link(Trip, null=True, blank=True)
    read_at = models.DateTimeField(null=True, blank=True)


class Report(Base):
    reporter = link(User)
    target_user = link(User)
    trip = link(Trip, null=True, blank=True)
    reason = models.CharField(max_length=20)
    details = text(1000)
    status = models.CharField(max_length=10, default="OPEN")
    admin_notes = text(400)


class Block(Base):
    blocker = link(User)
    blocked = link(User)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["blocker", "blocked"], name="one_block_per_pair")]


class CancellationLog(Base):
    trip = link(Trip)
    actor = link(User)
    reason = text(400)
    is_late = models.BooleanField(default=False)
    members_count_at_cancel = models.IntegerField(default=0)
    hours_before_departure = models.FloatField(default=0)


class AuditLog(Base):
    actor = link(User, null=True, blank=True)
    action = models.CharField(max_length=40)
    target_type = models.CharField(max_length=30)
    target_id = models.CharField(max_length=80)
    reason = text(400)
