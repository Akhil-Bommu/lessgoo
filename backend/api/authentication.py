"""Login token check used by Django REST framework."""
from rest_framework import authentication

import hashlib
from .models import Session


class BearerAuth(authentication.BaseAuthentication):
    def authenticate(self, request):
        header = request.headers.get("Authorization", "")
        if not header.startswith("Bearer "):
            return None
        token = header[7:].strip()
        session = Session.objects.select_related("user__college").filter(token_hash=hashlib.sha256(token.encode()).hexdigest()).first()
        request._request.bad_token = session is None
        if not session or session.user.status == "SUSPENDED":
            request._request.suspended = session is not None
            return None
        return session.user, token
