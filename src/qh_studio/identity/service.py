from datetime import datetime, timedelta
from secrets import compare_digest, token_urlsafe
from hashlib import sha256, pbkdf2_hmac
from secrets import token_hex

from qh_studio.db import add, get, list_records, now, replace
from qh_studio.errors import require
from qh_studio.reporting.audit import record


FIXTURES = {
    "employee": ("employee", ["studio"]),
    "employee-other": ("employee", ["other"]),
    "manager": ("manager", ["studio"]),
    "taimur": ("head", []),
    "kamal": ("procurement", []),
    "finance": ("finance", []),
    "reviewer": ("reviewer", ["studio"]),
}


def seed(connection):
    for username, (role, projects) in FIXTURES.items():
        if not get(connection, "user", username):
            add(connection, "user", {
                "canonical_id": f"fixture:{username}", "role": role,
                "projects": projects, "active": True, "version": 1,
            }, key=username)


def set_password(connection, username, password):
    salt = token_hex(16)
    data = {"salt": salt, "digest": pbkdf2_hmac("sha256", password.encode(), salt.encode(), 600000).hex()}
    if get(connection, "credential", username):
        replace(connection, "credential", {**data, "id": username})
    else:
        add(connection, "credential", data, key=username)


def verify(connection, username, password, fallback):
    credential = get(connection, "credential", username)
    if credential:
        digest = pbkdf2_hmac("sha256", password.encode(), credential["salt"].encode(), 600000)
        return compare_digest(digest.hex(), credential["digest"])
    return bool(fallback) and compare_digest(password.encode(), fallback.encode())


def login(connection, username, password, expected_password):
    user = get(connection, "user", username)
    require(
        user and user["active"] and verify(connection, username, password, expected_password),
        401, "invalid_credentials", "Invalid username or password",
    )
    token = token_urlsafe(32)
    add(connection, "session", {
        "user": username, "expires_at": (now() + timedelta(hours=8)).isoformat(), "revoked": False,
    }, key=sha256(token.encode()).hexdigest())
    record(connection, username, "login", username)
    return token


def authenticate(connection, token):
    require(token, 401, "unauthorized", "Authentication required")
    session = get(connection, "session", sha256(token.encode()).hexdigest())
    require(
        session and not session["revoked"] and datetime.fromisoformat(session["expires_at"]) > now(),
        401, "unauthorized", "Session is invalid or expired",
    )
    user = get(connection, "user", session["user"])
    require(user and user["active"], 401, "unauthorized", "Account is disabled")
    return user


def revoke(connection, actor, username):
    require(actor["role"] == "head" or actor["id"] == username)
    require(get(connection, "user", username), 404, "not_found", "User not found")
    for session in list_records(connection, "session"):
        if session["user"] == username and not session["revoked"]:
            replace(connection, "session", {**session, "revoked": True})
    record(connection, actor["id"], "sessions.revoke", username)
