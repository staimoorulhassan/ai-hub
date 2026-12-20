from datetime import datetime, timedelta

from typing import Literal

from fastapi import APIRouter, Depends, Request
from sqlalchemy import text

from qh_studio.api.catalog import Payload
from qh_studio.assets.malware import SCAN_TIMEOUT_SECONDS
from qh_studio.db import add, get, list_records, now, replace
from qh_studio.errors import require
from qh_studio.identity.service import revoke
from qh_studio.jobs import service
from qh_studio.reporting import audit


class UserUpdate(Payload):
    active: bool
    expected_version: int


class EmergencyControl(Payload):
    paused: bool


class Reconciliation(Payload):
    job_id: str
    outcome: Literal["billed_failure", "not_submitted"]


def router(app, current_actor, transaction):
    routes = APIRouter(prefix="/v1", tags=["operations"])

    @routes.get("/health")
    def health(request: Request, actor=Depends(current_actor, scope="function"),
               connection=Depends(transaction, scope="function")):
        connection.execute(text("select 1"))
        pulse = get(connection, "component", "worker")
        control = get(connection, "component", "dispatch")
        scanner = get(connection, "component", "scanner")
        external = request.app.state.settings.malware_scanner is not None
        scanning = scanner and scanner["status"] == "scanning"
        cutoff = now() - timedelta(seconds=10 + (SCAN_TIMEOUT_SECONDS if scanning else 0))
        worker_ready = pulse and datetime.fromisoformat(pulse["seen_at"]) > cutoff
        scanner_status = "unavailable"
        if worker_ready and scanner and datetime.fromisoformat(scanner["seen_at"]) > cutoff:
            allowed = {"configured", "scanning", "ready"} if external else {"fixture_only"}
            if scanner["status"] in allowed:
                scanner_status = scanner["status"]
        return {
            "mode": "mock", "database": "ready", "worker": "ready" if worker_ready else "unavailable",
            "assets": "ready" if request.app.state.settings.asset_dir.is_dir() else "unavailable",
            "dispatch": "paused" if control and control["paused"] else "enabled",
            "scanner": scanner_status,
        }

    @routes.patch("/operations/dispatch")
    def dispatch_control(payload: EmergencyControl, actor=Depends(current_actor, scope="function"),
                         connection=Depends(transaction, scope="function")):
        require(actor["role"] == "head")
        current = get(connection, "component", "dispatch")
        if current:
            replace(connection, "component", {**current, "paused": payload.paused})
        else:
            add(connection, "component", {"paused": payload.paused}, key="dispatch")
        if payload.paused:
            for job in list_records(connection, "job"):
                service.cancel(connection, job)
        audit.record(connection, actor["id"], "dispatch.pause" if payload.paused else "dispatch.resume", "dispatch")
        return {"paused": payload.paused}

    @routes.get("/users")
    def users(actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        require(actor["role"] == "head")
        return list_records(connection, "user")

    @routes.patch("/users/{id}")
    def user_update(id: str, payload: UserUpdate, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        require(actor["role"] == "head" and id != actor["id"])
        user = get(connection, "user", id)
        require(user, 404, "not_found", "User not found")
        require(payload.expected_version == user["version"], 409, "stale_version", "User version changed")
        user = replace(connection, "user", {**user, "active": payload.active, "version": user["version"] + 1})
        if not payload.active:
            revoke(connection, actor, id)
            for job in list_records(connection, "job"):
                if job["actor"] == id:
                    service.cancel(connection, job)
        audit.record(connection, actor["id"], "user.update", id)
        return user

    @routes.post("/reconciliations")
    def reconcile(payload: Reconciliation, request: Request, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        require(actor["role"] == "head")
        job = get(connection, "job", payload.job_id)
        require(job and job["state"] == "unknown", 409, "not_pending", "Job billing is not pending")
        audit.record(connection, actor["id"], "billing.reconcile", job["id"], project=job["project"])
        return service.public(service.finish(connection, request.app.state.settings, job, payload.outcome))

    @routes.get("/audit")
    def events(actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return audit.visible_events(connection, actor)

    app.include_router(routes)
