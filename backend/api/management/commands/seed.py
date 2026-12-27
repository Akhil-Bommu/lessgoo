"""Load locations, the admin account and (optionally) demo data. Safe to run on every start."""
import json
import os
from datetime import timedelta
from pathlib import Path
from urllib.parse import quote

from django.contrib.auth.hashers import make_password
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from api.common import audit, recalculate_fares
from api.models import (CollegeStudent, FareShare, IdVerification, JoinRequest, Location, Message, Notification, Trip,
                        TripMember, User)

PEOPLE = [  # key, roll, email, name, gender, college, phone ending, status
    ("ananya", "23CS102", "ananya@college.edu.in", "Ananya Reddy", "FEMALE", "col-ace", "01", "VERIFIED"),
    ("priya", "23EC204", "priya@college.edu.in", "Priya Nair", "FEMALE", "col-ace", "02", "VERIFIED"),
    ("rohan", "23ME309", "rohan@college.edu.in", "Rohan Sharma", "MALE", "col-ace", "03", "VERIFIED"),
    ("kabir", "23CS101", "kabir@college.edu.in", "Kabir Verma", "MALE", "col-ace", "04", "VERIFIED"),
    ("vikram", "23CB145", "vikram@college.edu.in", "Vikram Rao", "MALE", "col-cbit", "05", "VERIFIED"),
    ("pending", "24CS999", "arjun.new@college.edu.in", "Arjun Menon", "MALE", "col-ace", "99", "PENDING_ADMIN"),
]
ROSTER = PEOPLE[:5] + [
    ("", "23IT118", "sneha.iyer@gmail.com", "Sneha Iyer", "", "col-ace"),
    ("", "23CS210", "meera.patel@gmail.com", "Meera Patel", "", "col-ace"),
]


class Command(BaseCommand):
    @transaction.atomic
    def handle(self, *args, **options):
        source = Path(__file__).resolve().parents[2] / "locations.json"
        for row in json.loads(source.read_text()):
            Location.objects.get_or_create(id=row["id"], defaults={
                "name": row["name"], "area": row["area"], "type": row["type"],
                "short_name": row["shortName"], "sort_order": row["sortOrder"]})

        password = os.environ.get("ADMIN_PASSWORD", "").strip()
        if password:
            User.objects.update_or_create(email="admin@college.edu.in", defaults={
                "roll_number": "ADM001", "phone": "+919876500000", "full_name": "Campus Admin", "gender": "OTHER",
                "college_id": "col-ace", "password": make_password(password), "status": "VERIFIED",
                "is_staff": True, "verified_at": timezone.now()})

        if os.environ.get("SEED_DEMO", "").lower() == "true" and not User.objects.filter(email=PEOPLE[0][2]).exists():
            self.demo()

    def demo(self):
        now = timezone.now()
        hours = lambda h: now + timedelta(hours=h)
        demo_password = make_password("lessgoo123")
        users = {}
        for key, roll, email, name, gender, college, end, status in PEOPLE:
            users[key] = User.objects.create(
                roll_number=roll, email=email, full_name=name, gender=gender, college_id=college,
                phone=f"+9198765000{end}", password=demo_password, status=status,
                verified_at=now if status == "VERIFIED" else None)
        for _, roll, email, name, _g, college, *_ in ROSTER:
            CollegeStudent.objects.get_or_create(roll_number=roll, defaults={
                "name": name, "official_email": email, "college_id": college})

        def ride(host, start, end, at, seats, free, fare, bags, note, riders=(), rule="ANY", status="OPEN"):
            trip = Trip.objects.create(
                creator=users[host], college=users[host].college, from_location_id=start, to_location_id=end,
                departure_at=hours(at), total_seats=seats, available_seats=free, total_fare_paise=fare,
                luggage_limit=bags, notes=note, gender_rule=rule, status=status)
            TripMember.objects.create(trip=trip, user=users[host], role="INITIATOR", created_at=hours(-48))
            for rider in riders:
                TripMember.objects.create(trip=trip, user=users[rider], role="JOINER")
            recalculate_fares(trip)
            return trip

        airport = ride("ananya", "col-ace", "plc-rgia", 5, 4, 2, 120000, 2,
                       "Booking an Innova/sedan from ACE Main Gate. Split exact cab fare equally.", ["priya"])
        ride("ananya", "col-ace", "plc-secunderabad", 26, 3, 2, 90000, 2,
             "Early evening train — ACE female students only.", rule="FEMALE_ONLY")
        ride("rohan", "col-ace", "plc-uppal", 1.4, 3, 2, 30000, 1, "Auto share to Uppal Metro right after the 4 PM lab.")
        past = ride("priya", "plc-rgia", "col-ace", -24, 2, 0, 100000, 2, "Weekend return ride back to ACE campus.",
                    ["ananya"], status="COMPLETED")
        FareShare.objects.filter(trip=past).update(is_paid=True, paid_at=hours(-20))
        ride("vikram", "col-cbit", "plc-rgia", 6, 4, 3, 110000, 2, "CBIT students only — direct cab to Shamshabad Airport.")

        JoinRequest.objects.create(trip=airport, user=users["kabir"], luggage_count=1)
        for trip, who, body, at in [
            (airport, "ananya", "Hey Priya! I can book the cab from ACE Main Gate 15 mins early.", -0.4),
            (airport, "priya", "Perfect! I have one cabin suitcase and a backpack.", -0.3),
            (past, "priya", "Thanks for sharing the cab back from Shamshabad — trip complete!", -20),
        ]:
            Message.objects.create(trip=trip, sender=users[who], text=body, client_id=f"seed-{at}", created_at=hours(at))
        Notification.objects.create(user=users["ananya"], type="JOIN_REQUEST_RECEIVED", title="New seat request",
                                    body="Kabir Verma wants to join ACE Engineering College → RGIA Airport (1 bag).",
                                    trip=airport)
        card = ('<svg xmlns="http://www.w3.org/2000/svg" width="360" height="220"><rect width="360" height="220" '
                'fill="#FFF2C6"/><text x="30" y="100" font-size="20">Arjun Menon</text>'
                '<text x="30" y="140" font-size="16">Roll: 24CS999 (demo ID)</text></svg>')
        IdVerification.objects.create(user=users["pending"], file_name="arjun_college_id.png",
                                      image_data_url="data:image/svg+xml;utf8," + quote(card))
        audit(None, "SYSTEM_SEEDED", "Database", "demo", "Demo accounts and rides.")
