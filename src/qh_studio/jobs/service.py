from datetime import timedelta
from hashlib import sha256
from json import dumps

from qh_studio.assets import service as assets
from qh_studio.catalog.service import available
from qh_studio.db import add, get, identifier, list_records, now, replace
from qh_studio.errors import require
from qh_studio.ledger import service as ledger
from qh_studio.reporting.audit import record
from qh_studio.tasks.service import active_for, task_for


PUBLIC_CLASSES = {"public", "synthetic"}


def public(job):
    return {key: job[key] for key in (
        "id", "task_id", "model_id", "state", "billing", "asset_id", "version", "created_at",
    )}


def dispatch_paused(connection):
    control = get(connection, "component", "dispatch")
    return control and control["paused"]


def request_job(connection, actor, payload, request_key, *, namespace=None):
    data = payload.model_dump(mode="json")
    digest = sha256(dumps(data, sort_keys=True).encode()).hexdigest()
    identity = f"{actor['id']}:{request_key}" if namespace is None else f"{actor['id']}:{namespace}:{request_key}"
    key = sha256(identity.encode()).hexdigest()
    task = task_for(connection, actor, payload.task_id)
    require(active_for(task, actor, payload.model_id))
    previous = get(connection, "job_key", key)
    if previous:
        require(previous["digest"] == digest, 409, "idempotency_conflict", "Request key was used with different data")
        return public(get(connection, "job", previous["job"]))
    require(not dispatch_paused(connection), 503, "dispatch_paused", "Mock dispatch is paused")
    model = available(connection, payload.model_id)
    require(model, 422, "model_unavailable", "Model or price is unavailable")
    for asset_id in payload.asset_version_ids:
        asset = assets.access(connection, actor, asset_id)
        require(asset["task"] == task["id"] and asset["classification"] in PUBLIC_CLASSES,
                403, "restricted_input", "Asset cannot be sent to the provider")
    job_id = identifier()
    ledger.reserve(connection, actor, task, model, job_id)
    job = add(connection, "job", {
        **data, "actor": actor["id"], "project": task["project"], "modality": model["modality"],
        "state": "queued", "billing": "reserved", "asset_id": None, "version": 1,
        "created_at": now().isoformat(), "attempt": None,
    }, key=job_id)
    add(connection, "job_key", {"digest": digest, "job": job_id}, key=key)
    record(connection, actor["id"], "job.queue", job_id, project=task["project"])
    return public(job)


def request_batch(connection, actor, payloads, request_key):
    data = [payload.model_dump(mode="json") for payload in payloads]
    task_ids = {item["task_id"] for item in data}
    require(len(task_ids) == 1, 422, "mixed_batch_scope", "Batch items must use one task")
    digest = sha256(dumps(data, sort_keys=True).encode()).hexdigest()
    batch_key = sha256(f"{actor['id']}:batch:{request_key}".encode()).hexdigest()
    previous = get(connection, "batch_key", batch_key)
    if previous:
        require(previous["digest"] == digest, 409, "idempotency_conflict", "Batch key was used with different data")
        batch = get(connection, "batch", previous["batch"])
        return batch_response(connection, batch)

    job_results = [
        request_job(connection, actor, payload, str(index), namespace=f"batch:{batch_key}")
        for index, payload in enumerate(payloads)
    ]
    batch = add(connection, "batch", {
        "actor": actor["id"], "task_id": next(iter(task_ids)), "jobs": [item["id"] for item in job_results],
        "state": "queued", "item_count": len(job_results),
    })
    add(connection, "batch_key", {"digest": digest, "batch": batch["id"]}, key=batch_key)
    record(connection, actor["id"], "batch.queue", batch["id"])
    return batch_response(connection, batch)


def batch_response(connection, batch):
    items = [public(get(connection, "job", job_id)) for job_id in batch["jobs"]]
    states = {item["state"] for item in items}
    if states <= {"succeeded", "failed", "cancelled", "unknown"}:
        state = "completed"
    elif states == {"queued"}:
        state = "queued"
    else:
        state = "running"
    return {"id": batch["id"], "state": state, "jobs": items}


def eligible(connection, job):
    user = get(connection, "user", job["actor"])
    task = get(connection, "task", job["task_id"])
    reservation = get(connection, "reservation", job["id"])
    allocation = get(connection, "allocation", reservation["allocation"])
    return (
        not dispatch_paused(connection) and user and task and active_for(task, user, job["model_id"])
        and available(connection, job["model_id"]) and ledger.is_active(allocation)
    )


def update(connection, job, state, **changes):
    result = replace(connection, "job", {**job, **changes, "state": state, "version": job["version"] + 1})
    record(connection, job["actor"], f"job.{state}", job["id"], project=job["project"])
    return result


def cancel(connection, job):
    if job["state"] == "queued" or (job["state"] == "dispatching" and not job.get("transmitting")):
        ledger.settle(connection, job["id"], False)
        if job["attempt"]:
            attempt = get(connection, "attempt", job["attempt"])
            replace(connection, "attempt", {**attempt, "state": "not_submitted"})
        return update(connection, job, "cancelled", billing="released")
    return job


def claim(connection):
    for job in list_records(connection, "job"):
        if job["state"] != "queued":
            continue
        if not eligible(connection, job):
            cancel(connection, job)
            continue
        attempt = add(connection, "attempt", {"job": job["id"], "state": "intent", "created_at": now().isoformat()})
        return update(connection, job, "dispatching", attempt=attempt["id"], transmitting=False)
    return None


def begin_transmission(connection, job_id):
    job = get(connection, "job", job_id)
    if job["state"] != "dispatching" or job["transmitting"]:
        return None
    if not eligible(connection, job):
        cancel(connection, job)
        return None
    attempt = get(connection, "attempt", job["attempt"])
    replace(connection, "attempt", {**attempt, "state": "transmitting"})
    return update(connection, job, "submitted", transmitting=True, reconcile_after=(now() + timedelta(minutes=2)).isoformat())


def finish(connection, settings, job, outcome, output=None):
    if job["state"] not in {"submitted", "unknown"}:
        return job
    attempt = get(connection, "attempt", job["attempt"])
    replace(connection, "attempt", {**attempt, "state": outcome})
    if outcome == "unknown":
        return update(connection, job, "unknown", billing="pending")
    charged = outcome in {"succeeded", "billed_failure"}
    ledger.settle(connection, job["id"], charged)
    asset_id = None
    if output:
        data, media_type = output
        task = get(connection, "task", job["task_id"])
        asset_id = assets.store(connection, settings.asset_dir, task, job["actor"], data,
                                media_type, "synthetic", job=job["id"], trusted_output=True)["id"]
    state = {"succeeded": "succeeded", "not_submitted": "cancelled"}.get(outcome, "failed")
    return update(connection, job, state, billing="settled" if charged else "released", asset_id=asset_id)


def fetch(connection, actor, job_id):
    job = get(connection, "job", job_id)
    require(job, 404, "not_found", "Job not found")
    task_for(connection, actor, job["task_id"])
    require(actor["id"] == job["actor"] or actor["role"] in {"head", "manager", "reviewer"},
            404, "not_found", "Job not found")
    return job
