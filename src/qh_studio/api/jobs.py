from base64 import b64decode
from binascii import Error as Base64Error
from hashlib import sha256
from secrets import compare_digest
from typing import Literal

from fastapi import APIRouter, Depends, Header, Request, Response
from fastapi.security import HTTPBearer
from pydantic import Field

from qh_studio.api.catalog import Payload
from qh_studio.assets import service as assets
from qh_studio.db import add, get
from qh_studio.errors import StudioError, require
from qh_studio.jobs import service as jobs
from qh_studio.providers.mock import render
from qh_studio.tasks.service import task_for


mock_credential = HTTPBearer(scheme_name="mockProviderCredential", auto_error=False)


class Parameters(Payload):
    outcome: Literal["succeeded", "billed_failure", "not_submitted", "unknown"] = "succeeded"


class JobRequest(Payload):
    task_id: str
    model_id: str
    prompt: str = Field(min_length=1, max_length=10000)
    input_class: Literal["public", "synthetic"]
    asset_version_ids: list[str] = Field(default_factory=list, max_length=10)
    parameters: Parameters


class Upload(Payload):
    task_id: str
    data: str = Field(min_length=1, max_length=87384)
    classification: Literal["public", "synthetic", "restricted"]


class MockProviderEvent(Payload):
    event_id: str = Field(min_length=1, max_length=100)
    correlation_id: str = Field(min_length=1, max_length=100)
    state: Literal["succeeded", "billed_failure", "not_submitted", "unknown"]


class JobResponse(Payload):
    id: str
    task_id: str
    model_id: str
    state: Literal["queued", "dispatching", "submitted", "succeeded", "failed", "unknown", "cancelled"]
    billing: Literal["reserved", "settled", "released", "pending"]
    asset_id: str | None
    version: int
    created_at: str


class BatchRequest(Payload):
    items: list[JobRequest] = Field(min_length=1, max_length=10)


class BatchResponse(Payload):
    id: str
    state: Literal["queued", "running", "completed"]
    jobs: list[JobResponse]

def router(app, current_actor, transaction):
    routes = APIRouter(prefix="/v1", tags=["production"])

    @routes.post("/jobs", status_code=202, response_model=JobResponse)
    def create(payload: JobRequest, idempotency_key: str = Header(min_length=1, max_length=128),
               actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return jobs.request_job(connection, actor, payload, idempotency_key)

    @routes.post("/jobs/batches", status_code=202, response_model=BatchResponse,
                 summary="Queue an atomic task-scoped batch",
                 description="Queues one to ten jobs for the same task. All reservations commit together and retries reuse the batch idempotency key.")
    def batch(payload: BatchRequest, idempotency_key: str = Header(min_length=1, max_length=128),
              actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return jobs.request_batch(connection, actor, payload.items, idempotency_key)

    @routes.post("/provider-events/{id}", response_model=JobResponse)
    def provider_event(id: str, payload: MockProviderEvent, request: Request,
                       credential=Depends(mock_credential),
                       connection=Depends(transaction, scope="function")):
        settings = request.app.state.settings
        require(settings.provider_token and credential and compare_digest(credential.credentials.encode(), settings.provider_token.encode()),
                401, "unauthorized", "Mock provider credential is required")
        job = get(connection, "job", id)
        require(job and job["attempt"] == payload.correlation_id, 404, "not_found", "Dispatch attempt not found")
        key = sha256(f"fixture:{payload.event_id}".encode()).hexdigest()
        data = {**payload.model_dump(), "job": id}
        prior = get(connection, "provider_event", key)
        if prior:
            require({name: prior[name] for name in data} == data, 409, "event_conflict", "Provider event identity was reused")
            return jobs.public(job)
        require(job["state"] in {"submitted", "unknown"}, 409, "not_pending", "Dispatch is no longer pending")
        output = render(job["modality"], job["prompt"]) if payload.state == "succeeded" else None
        result = jobs.finish(connection, settings, job, payload.state, output)
        add(connection, "provider_event", data, key=key)
        return jobs.public(result)

    @routes.get("/jobs/{id}", response_model=JobResponse)
    def job(id: str, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return jobs.public(jobs.fetch(connection, actor, id))

    @routes.post("/jobs/{id}/cancel", response_model=JobResponse)
    def cancel(id: str, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        item = jobs.fetch(connection, actor, id)
        require(actor["id"] == item["actor"] or actor["role"] in {"head", "manager"})
        return jobs.public(jobs.cancel(connection, item))

    @routes.post("/assets", status_code=201)
    def upload(payload: Upload, request: Request, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        task = task_for(connection, actor, payload.task_id)
        require(actor["id"] in task["assignees"] and task["active"])
        try:
            data = b64decode(payload.data, validate=True)
        except Base64Error as exc:
            raise StudioError(422, "invalid_upload", "Invalid base64 input") from exc
        return assets.store(connection, request.app.state.settings.asset_dir, task, actor["id"],
                            assets.safe_text(data), "text/plain", payload.classification,
                            require_clamav=request.app.state.settings.malware_scanner is not None)

    @routes.get("/assets/{id}")
    def asset(id: str, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return assets.access(connection, actor, id)

    @routes.get("/assets/{id}/download")
    def download(id: str, request: Request, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        item = assets.access(connection, actor, id)
        path = request.app.state.settings.asset_dir / item["digest"]
        try:
            data = path.read_bytes()
        except OSError as exc:
            raise StudioError(503, "asset_unavailable", "Asset storage is unavailable") from exc
        require(sha256(data).hexdigest() == item["digest"], 503, "asset_integrity", "Stored asset failed integrity check")
        return Response(data, media_type=item["media_type"], headers={
            "Content-Disposition": 'attachment; filename="studio-output.' + {
                "text/plain": "txt", "image/png": "png", "video/x-msvideo": "avi",
            }[item["media_type"]] + '"',
            "X-Content-Type-Options": "nosniff",
        })

    app.include_router(routes)
