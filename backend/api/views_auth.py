import logging
import secrets
from datetime import timedelta

import requests
from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.db import transaction
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle

from .common import EMAIL_RE, ApiError, LoggedIn, audit, create_session, route, sha, user_json
from .models import CollegeStudent, EmailOtp, IdVerification, Location, Session, User


class AuthThrottle(SimpleRateThrottle):
    rate = "60/min"

    def get_cache_key(self, request, view):
        return f"auth:{self.get_ident(request)}"


def public(methods):
    return route(methods, permission=None, throttles=[AuthThrottle])


def field(request, name, default=""):
    return str(request.data.get(name) or default).strip()


def send_code(email, code):
    """Email the code with Brevo. Sending happens after the database commit."""
    if not settings.BREVO_API_KEY:
        if settings.DEBUG:
            print(f"[lessgoo] OTP for {email}: {code}")
        return

    def send():
        try:
            requests.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={"api-key": settings.BREVO_API_KEY},
                json={
                    "sender": {"email": settings.DEFAULT_FROM_EMAIL, "name": "lessgoo"},
                    "to": [{"email": email}],
                    "subject": "Your lessgoo code",
                    "textContent": f"Your 6-digit code is {code}. It expires in 10 minutes.",
                },
                timeout=10,
            ).raise_for_status()
        except requests.RequestException:
            logging.getLogger("lessgoo").exception("Brevo email failed")

    transaction.on_commit(send)


def new_otp(user, purpose):
    EmailOtp.objects.filter(user=user, purpose=purpose, used_at=None).update(used_at=timezone.now())
    code = str(secrets.randbelow(900000) + 100000)
    EmailOtp.objects.create(user=user, purpose=purpose, code_hash=sha(code),
                            expires_at=timezone.now() + timedelta(minutes=10))
    send_code(user.email, code)
    return code


def hint(code):
    return {"devOtpHint": code} if settings.SHOW_OTP_ON_SCREEN else {}


def check_otp(email, purpose, code):
    """Return (otp, None) or (None, error). The error is returned so the attempt count is saved."""
    otp = (EmailOtp.objects.select_for_update().filter(user__email=email, purpose=purpose, used_at=None)
           .order_by("-created_at").first())
    if not otp or otp.expires_at <= timezone.now() or otp.attempts >= 5:
        return None, ("otp_expired", "Code expired or too many attempts. Request a new one.")
    if sha(code) != otp.code_hash:
        otp.attempts += 1
        otp.save(update_fields=["attempts"])
        return None, ("invalid_otp", f"Incorrect code ({5 - otp.attempts} attempts left).")
    otp.used_at = timezone.now()
    otp.save(update_fields=["used_at"])
    return otp, None


def bad(error):
    return Response({"code": error[0], "message": error[1], "fields": {}}, status=400)


def on_college_list(user):
    row = CollegeStudent.objects.filter(roll_number=user.roll_number, college_id=user.college_id).first()
    matches = bool(row and (not row.official_email or row.official_email.lower() == user.email))
    return row, matches


@public(["POST"])
def signup(request):
    name, roll = field(request, "fullName"), field(request, "rollNumber").upper()
    email, gender = field(request, "email").lower(), field(request, "gender").upper()
    password = str(request.data.get("password") or "")
    digits = "".join(c for c in field(request, "phone") if c.isdigit())
    phone = f"+91{digits}" if len(digits) == 10 else f"+{digits}"
    college = Location.objects.filter(id=field(request, "collegeId"), type="COLLEGE", is_active=True).first()

    fields = {}
    if not 2 <= len(name) <= 120:
        fields["fullName"] = ["Enter your full name."]
    if not 3 <= len(roll) <= 32:
        fields["rollNumber"] = ["Enter a valid roll number."]
    if not EMAIL_RE.match(email):
        fields["email"] = ["Enter a valid email address recognized by your college."]
    if not (len(phone) == 13 and phone.startswith("+91")):
        fields["phone"] = ["Enter a valid 10-digit mobile number."]
    if gender not in ["MALE", "FEMALE", "OTHER"]:
        fields["gender"] = ["Choose a gender option."]
    if not college:
        fields["collegeId"] = ["Choose your college from the searchable list."]
    if len(password) < 6:
        fields["password"] = ["Password must be at least 6 characters."]
    if fields:
        raise ApiError("validation_error", "Please fix the highlighted fields.", 400, fields)

    # An unfinished signup (email never verified) may be replaced.
    User.objects.filter(email=email, status="PENDING_OTP").delete()
    for key, value, code, label in [("roll_number", roll, "duplicate_roll", "rollNumber"),
                                    ("email", email, "duplicate_email", "email"),
                                    ("phone", phone, "duplicate_phone", "phone")]:
        if User.objects.filter(**{key: value}).exists():
            raise ApiError(code, f"An account already exists for this {key.replace('_', ' ')}.", 409,
                           {label: ["Already registered."]})

    # Only students on the college list get an account and an email code.
    row = CollegeStudent.objects.filter(roll_number=roll, college=college).first()
    if not row or row.official_email.lower() != email:
        raise ApiError("email_not_recognized", "Your details don't match your college's student list.", 403)

    user = User.objects.create(full_name=name, roll_number=roll, email=email, phone=phone, gender=gender,
                               college=college, password=make_password(password))
    code = new_otp(user, "SIGNUP")
    return Response({"message": f"OTP sent to {email}.", "email": email,
                     "onCollegeList": on_college_list(user)[1], **hint(code)}, status=201)


@public(["POST"])
def verify_otp(request):
    email = field(request, "email").lower()
    otp, error = check_otp(email, "SIGNUP", field(request, "code"))
    if error:
        return bad(error)
    user = otp.user
    row, matches = on_college_list(user)
    if matches:
        user.status, user.verified_at = "VERIFIED", timezone.now()
        user.save()
        return Response({"status": user.status, "user": user_json(user), "token": create_session(user)})
    user.status = "PENDING_ADMIN"
    user.save()
    message = ("This email does not match the official email on file for your roll number. "
               "Upload your college ID for admin review." if row else
               "Roll number not on college list yet. Upload your college ID for quick admin approval.")
    return Response({"status": user.status, "message": message})


@public(["POST"])
def resend_otp(request):
    email = field(request, "email").lower()
    purpose = "RESET" if request.data.get("purpose") == "RESET" else "SIGNUP"
    user = User.objects.filter(email=email).first()
    if not user or user.status == "SUSPENDED" or (purpose == "SIGNUP" and user.status != "PENDING_OTP"):
        return Response({"message": "If the email exists, a new code has been sent."})
    if EmailOtp.objects.filter(user=user, purpose=purpose, created_at__gt=timezone.now() - timedelta(seconds=20)).exists():
        raise ApiError("cooldown", "Please wait 20 seconds before resending.", 429)
    code = new_otp(user, purpose)
    return Response({"message": "New code sent.", **(hint(code) if purpose == "SIGNUP" else {})})


@public(["POST"])
def upload_id(request):
    user = User.objects.filter(email=field(request, "email").lower()).first()
    image = str(request.data.get("imageDataUrl") or "")
    if not user or user.status not in ["PENDING_ADMIN", "REJECTED"]:
        raise ApiError("not_found", "No account is waiting for an ID upload.", 404)
    if not image.startswith(("data:image/png", "data:image/jpeg", "data:image/webp")):
        raise ApiError("invalid_image", "Upload a valid PNG, JPEG, or WebP ID image.")
    IdVerification.objects.filter(user=user, status="PENDING").delete()
    IdVerification.objects.create(user=user, image_data_url=image, file_name=field(request, "fileName", "college_id.png")[:120])
    user.status = "PENDING_ADMIN"
    user.save()
    return Response({"message": "ID uploaded! Admin will review it shortly."}, status=201)


@public(["POST"])
def login(request):
    user = User.objects.select_related("college").filter(email=field(request, "email").lower()).first()
    if not user or not check_password(str(request.data.get("password") or ""), user.password):
        raise ApiError("invalid_credentials", "Wrong email or password.", 401)
    blocked = {
        "PENDING_OTP": ("pending_otp", "Verify your email OTP first."),
        "PENDING_ADMIN": ("pending_admin", "Your college ID is waiting for admin review."),
        "REJECTED": ("account_rejected", "Your verification was rejected. Contact college admin."),
        "SUSPENDED": ("account_suspended", user.suspended_reason or "Your account is suspended."),
    }.get(user.status)
    if blocked:
        raise ApiError(*blocked, status=403)
    return Response({"user": user_json(user), "token": create_session(user)})


@route(["POST"], permission=LoggedIn)
def logout(request):
    Session.objects.filter(token_hash=sha(request.auth)).delete()
    return Response({"message": "Logged out."})


@public(["POST"])
def forgot_password(request):
    user = User.objects.filter(email=field(request, "email").lower()).first()
    if user and user.status != "SUSPENDED":
        new_otp(user, "RESET")
    return Response({"message": "If that email is registered, we sent a 6-digit reset code."})


@public(["POST"])
def reset_password(request):
    password = str(request.data.get("newPassword") or "")
    if len(password) < 6:
        raise ApiError("weak_password", "Password must be at least 6 characters.")
    otp, error = check_otp(field(request, "email").lower(), "RESET", field(request, "code"))
    if error:
        return bad(error)
    otp.user.password = make_password(password)
    otp.user.save()
    Session.objects.filter(user=otp.user).delete()
    audit(otp.user, "PASSWORD_RESET", "User", otp.user_id, "Reset via email OTP")
    return Response({"message": "Password updated! You can now log in."})


@route(["GET"], permission=LoggedIn)
def me(request):
    return Response({"user": user_json(request.user)})
