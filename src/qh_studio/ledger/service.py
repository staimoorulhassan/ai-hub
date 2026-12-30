from datetime import datetime

from qh_studio.db import add, get, list_records, now, replace
from qh_studio.errors import require
from qh_studio.reporting.audit import record


def propose(connection, actor, task, payload, kind):
    require(actor["role"] == "manager" and task["project"] in actor["projects"])
    require(now() < payload.expires_at, 422, "invalid_expiry", "Allocation must expire in the future")
    require(payload.user in task["assignees"], 422, "invalid_assignment", "User must be assigned to the task")
    item = add(connection, "approval", {
        **payload.model_dump(mode="json"), "type": kind, "state": "pending", "proposer": actor["id"],
        "target": task["id"], "project": task["project"], "version": 1,
    })
    request = get(connection, "credit_request", task["id"] + ":" + payload.user)
    if request and not request.get("proposal"):
        replace(connection, "credit_request", {**request, "proposal": item["id"]})
    record(connection, actor["id"], f"{kind}.propose", item["id"], project=task["project"])
    return item


def grant(connection, approval, amount):
    require(amount and amount <= approval["amount"], 422, "invalid_grant", "Grant must be within the proposal")
    existing = [item for item in list_records(connection, "allocation")
                if item["task"] == approval["target"] and item["user"] == approval["user"]]
    if approval["type"] == "extra_credit":
        active = [item for item in existing if is_active(item)]
        require(len(active) == 1, 409, "allocation_unavailable", "One active allocation is required")
        allocation = active[0]
        require(approval["expires_at"] == allocation["expires_at"], 409, "invalid_expiry", "Adjustment must match allocation expiry")
        replace(connection, "allocation", {**allocation, "amount": allocation["amount"] + amount})
    else:
        require(not any(is_active(item) for item in existing), 409, "allocation_exists", "An active allocation already exists")
        allocation = add(connection, "allocation", {
            "task": approval["target"], "user": approval["user"], "expires_at": approval["expires_at"],
            "amount": amount, "approver": approval["approver"], "unit": "attempt",
        })
    add(connection, "ledger", {"allocation": allocation["id"], "type": "grant",
                               "approval": approval["id"], "amount": amount}, key=approval["id"])


def is_active(allocation):
    return datetime.fromisoformat(allocation["expires_at"]) > now()


def consumption(connection, scope):
    return sum(item["amount"] for item in list_records(connection, "reservation")
               if scope in item["scopes"] and item["state"] in {"reserved", "settled"})


def balances(connection, actor, task):
    allocations = [item for item in list_records(connection, "allocation") if item["task"] == task["id"]
                   and (item["user"] == actor["id"] or actor["role"] in {"manager", "head"})]
    return [{**item, "available": max(0, item["amount"] - consumption(connection, item["id"]))
             if is_active(item) else 0} for item in allocations]


def reserve(connection, actor, task, model, job_id):
    allocation = next((item for item in balances(connection, actor, task)
                       if item["user"] == actor["id"] and item["available"] >= 1), None)
    require(allocation, 422, "insufficient_allocation", "One approved attempt is required")
    caps = {
        "organization": 250, f"provider:{model['connection_id']}": 100,
        f"project:{task['project']}": 80, f"task:{task['id']}": 40, f"user:{actor['id']}": 30,
    }
    for scope, limit in sorted(caps.items()):
        require(consumption(connection, scope) < limit, 422, "scope_limit", "An applicable attempt limit was reached")
    return add(connection, "reservation", {
        "allocation": allocation["id"], "scopes": [allocation["id"], *sorted(caps)], "state": "reserved",
        "amount": 1, "unit": "attempt", "price": model["price"], "currency": model["currency"],
        "price_version": model["price_version"], "conversion_version": 1,
    }, key=job_id)


def settle(connection, job_id, charged):
    item = get(connection, "reservation", job_id)
    if item["state"] != "reserved":
        return
    state = "settled" if charged else "released"
    replace(connection, "reservation", {**item, "state": state})
    add(connection, "ledger", {"allocation": item["allocation"], "type": state, "job": job_id,
                               "amount": int(charged), "price": item["price"], "currency": item["currency"]},
        key=job_id)
