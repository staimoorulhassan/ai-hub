from contextvars import ContextVar

from qh_studio.db import add, list_records, now

correlation = ContextVar("correlation", default=None)


def record(connection, actor, action, target, *, project=None, outcome="allowed"):
    return add(connection, "audit", {
        "actor": actor, "action": action, "target": target,
        "project": project, "outcome": outcome,
        "correlation_id": correlation.get(), "time": now().isoformat(),
    })


def visible_events(connection, actor):
    return [
        event for event in list_records(connection, "audit")
        if actor["role"] == "head" or event["actor"] == actor["id"]
        or (actor["role"] == "manager" and event["project"] in actor["projects"])
    ]
