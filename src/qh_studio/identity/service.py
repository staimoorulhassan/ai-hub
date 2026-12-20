from datetime import datetime, timedelta
from secrets import compare_digest, token_urlsafe
from hashlib import sha256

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


def login(connection, username, password, expected_password):
    user = get(connection, "user", username)
    require(
        user and user["active"] and compare_digest(password.encode(), expected_password.encode()),
        401, "invalid_credentials", "Invalid fixture credentials",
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
