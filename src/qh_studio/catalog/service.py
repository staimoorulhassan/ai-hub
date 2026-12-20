from decimal import Decimal
from secrets import token_urlsafe

from qh_studio.db import add, get, list_records, now, replace
from qh_studio.errors import require
from qh_studio.reporting.audit import record


def seed(connection):
    if not get(connection, "connection", "fixture"):
        add(connection, "connection", {"provider": "fixture", "state": "active", "version": 1}, key="fixture")
    for modality in ("text", "image", "video"):
        key = f"mock-{modality}"
        if not get(connection, "model", key):
            add(connection, "model", {
                "connection_id": "fixture", "modality": modality, "state": "active",
                "price": "1", "currency": "USD", "unit": "attempt",
                "price_version": 1, "synthetic": True, "data_classes": ["public", "synthetic"],
            }, key=key)


def available(connection, key):
    model = get(connection, "model", key)
    if not model or model["state"] != "active" or model.get("price") is None:
        return None
    connector = get(connection, "connection", model["connection_id"])
    if connector and connector["state"] == "active" and Decimal(model["price"]) >= 0:
        return model
    return None


def connections(connection, actor):
    require(actor["role"] in {"head", "procurement"})
    return [{key: value for key, value in item.items() if key != "credential_ref"}
            for item in list_records(connection, "connection")]


def rotate(connection, actor, key):
    require(actor["role"] == "head")
    item = get(connection, "connection", key)
    require(item and item["state"] in {"active", "verified"}, 409, "invalid_connection", "Connection must be verified")
    previous = item.get("credential_ref")
    if previous:
        old = get(connection, "fixture_secret", previous)
        replace(connection, "fixture_secret", {**old, "value": None, "revoked_at": now().isoformat()})
    secret = add(connection, "fixture_secret", {"value": token_urlsafe(32), "revoked_at": None})
    result = replace(connection, "connection", {
        **item, "credential_ref": secret["id"], "version": item["version"] + 1,
    })
    record(connection, actor["id"], "connection.rotate", key)
    return {name: value for name, value in result.items() if name != "credential_ref"}


def change(connection, actor, key, action):
    require(actor["role"] in {"head", "procurement"} if action == "verify" else actor["role"] == "head")
    item = get(connection, "connection", key)
    require(item, 404, "not_found", "Connection not found")
    if action == "verify":
        require(item["state"] == "proposed" and item["provider"] == "fixture", 409, "verification_failed", "Fixture verification unavailable")
    result = replace(connection, "connection", {
        **item, "state": {"verify": "verified", "disable": "paused"}[action], "version": item["version"] + 1,
    })
    record(connection, actor["id"], f"connection.{action}", key)
    return {name: value for name, value in result.items() if name != "credential_ref"}
