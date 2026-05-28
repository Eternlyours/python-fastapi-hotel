from __future__ import annotations

import base64
import hashlib
import hmac
import os
from dataclasses import dataclass

from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from models.enum import UserRole
from settings import settings


PASSWORD_ALGORITHM = "pbkdf2_sha256"
PBKDF2_ITERATIONS = 200_000
SALT_SIZE = 16
STAFF_ROLES = {UserRole.admin, UserRole.manager, UserRole.employee}


@dataclass(slots=True)
class StaffAuthContext:
    user_id: int
    person_id: int
    employee_id: int
    role: UserRole
    username: str


def _token_serializer() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(
        secret_key=settings.auth.secret_key,
        salt="staff-auth-token",
    )


def _refresh_token_serializer() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(
        secret_key=settings.auth.secret_key,
        salt="staff-refresh-token",
    )


def create_access_token(user_id: int) -> str:
    serializer = _token_serializer()
    return serializer.dumps({"sub": user_id})


def create_refresh_token(user_id: int) -> str:
    serializer = _refresh_token_serializer()
    return serializer.dumps({"sub": user_id})


def verify_access_token(token: str) -> int | None:
    serializer = _token_serializer()
    try:
        payload = serializer.loads(
            token,
            max_age=settings.auth.access_token_ttl_seconds,
        )
    except (BadSignature, SignatureExpired):
        return None

    user_id = payload.get("sub")
    if not isinstance(user_id, int):
        return None
    return user_id


def verify_refresh_token(token: str) -> int | None:
    serializer = _refresh_token_serializer()
    try:
        payload = serializer.loads(
            token,
            max_age=settings.auth.refresh_token_ttl_seconds,
        )
    except (BadSignature, SignatureExpired):
        return None

    user_id = payload.get("sub")
    if not isinstance(user_id, int):
        return None
    return user_id


def hash_password(password: str) -> str:
    # Генерируем соль и считаем безопасный хэш пароля через PBKDF2.
    salt = os.urandom(SALT_SIZE)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        PBKDF2_ITERATIONS,
    )
    salt_b64 = base64.urlsafe_b64encode(salt).decode("ascii")
    digest_b64 = base64.urlsafe_b64encode(digest).decode("ascii")
    return f"{PASSWORD_ALGORITHM}${PBKDF2_ITERATIONS}${salt_b64}${digest_b64}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algorithm, iterations_str, salt_b64, digest_b64 = stored_hash.split("$", 3)
    except ValueError:
        return False

    if algorithm != PASSWORD_ALGORITHM:
        return False

    try:
        iterations = int(iterations_str)
        salt = base64.urlsafe_b64decode(salt_b64.encode("ascii"))
        expected_digest = base64.urlsafe_b64decode(digest_b64.encode("ascii"))
    except (ValueError, TypeError):
        return False

    calculated_digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        iterations,
    )
    return hmac.compare_digest(expected_digest, calculated_digest)



