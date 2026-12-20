from datetime import datetime

from qh_studio.db import add, get, now, replace
from qh_studio.errors import require
from qh_studio.reporting.audit import record


def decide(connection, actor, key, decision, reason):
    require(actor["role"] == "head")
    approval = get(connection, "approval", key)
    require(approval, 404, "not_found", "Approval not found")
    require(approval["proposer"] != actor["id"])
    require(approval["state"] == "pending", 409, "already_decided", "Approval already decided")
    expire = approval.get("expires_at")
    require(not expire or datetime.fromisoformat(expire) > now(), 409, "expired", "Approval expired")
    return replace(connection, "approval", {
        **approval, "state": decision, "reason": reason,
        "approver": actor["id"], "decided_at": now().isoformat(),
    })


def procurement_decision(connection, actor, key, decision, reason):
    result = decide(connection, actor, key, decision, reason)
    record(connection, actor["id"], f"approval.{decision}", key)
    return result


def activate(connection, actor, key, approval_id):
    require(actor["role"] == "procurement")
    item = get(connection, "connection", key)
    approval = get(connection, "approval", approval_id)
    require(
        item and item["state"] == "verified" and approval and approval["state"] == "approved"
        and approval["type"] == "procurement" and approval["target"] == key
        and approval["target_version"] == item["version"]
        and datetime.fromisoformat(approval["expires_at"]) > now(),
        403, "approval_required", "A current procurement approval is required",
    )
    result = replace(connection, "connection", {**item, "state": "active", "version": item["version"] + 1})
    record(connection, actor["id"], "connection.activate", key)
    return {name: value for name, value in result.items() if name != "credential_ref"}
