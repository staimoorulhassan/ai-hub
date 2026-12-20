from datetime import timedelta
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, Query
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from qh_studio.approvals import service as approvals
from qh_studio.catalog import service as catalog
from qh_studio.catalog.recommendations import recommend
from qh_studio.db import add, get, list_records, now
from qh_studio.errors import require
from qh_studio.ledger.service import grant
from qh_studio.reporting.audit import record
from qh_studio.tasks import service as task_service
from qh_studio.tasks.service import visible


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ConnectionProposal(Payload):
    provider: Literal["fixture"]
    name: str = Field(min_length=1, max_length=100)


class ModelProposal(Payload):
    connection_id: str
    modality: Literal["text", "image", "video"]
    price: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=6)
    state: Literal["native_only", "proposed"] = "proposed"
    data_classes: list[Literal["public", "synthetic"]] = Field(default_factory=lambda: ["public", "synthetic"])


class ProcurementProposal(Payload):
    target: str
    purpose: str = Field(min_length=1, max_length=300)
    users: list[str] = Field(min_length=1)
    budget: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    term: str = Field(min_length=1, max_length=100)
    alternative: str = Field(min_length=1, max_length=300)
    expires_at: AwareDatetime


class Decision(Payload):
    decision: Literal["approved", "rejected"]
    reason: str = Field(min_length=1, max_length=300)
    expected_version: int = Field(ge=1)
    granted_amount: int | None = Field(default=None, gt=0)


class Activation(Payload):
    approval_id: str


class ModelSuggestion(Payload):
    model_id: str
    estimated_cost: Decimal
    currency: str
    unit: str
    remaining_attempts: int
    explanation: list[str]


class ExcludedModel(Payload):
    model_id: str | None
    reasons: list[str]


class RecommendationResponse(Payload):
    task_id: str
    modality: Literal["text", "image", "video"]
    input_class: Literal["public", "synthetic", "restricted"]
    suggestions: list[ModelSuggestion]
    excluded: list[ExcludedModel]
    side_effects: Literal[False]


def router(app, current_actor, transaction):
    routes = APIRouter(prefix="/v1", tags=["catalog"])

    @routes.get("/models")
    def models(actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        permitted = {key for task in visible(connection, actor) for key in task["models"]}
        operator = actor["role"] in {"head", "procurement"}
        return [{**item, "selectable": bool(catalog.available(connection, item["id"]))}
                for item in list_records(connection, "model") if operator or item["id"] in permitted]

    @routes.post("/models", status_code=201)
    def model_propose(payload: ModelProposal, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        require(actor["role"] == "head")
        require(get(connection, "connection", payload.connection_id), 404, "not_found", "Connection not found")
        item = add(connection, "model", {**payload.model_dump(mode="json"), "currency": "USD",
                                        "unit": "attempt", "price_version": 1, "synthetic": True})
        record(connection, actor["id"], "model.create", item["id"])
        return item

    @routes.get("/tasks/{id}/recommendations", response_model=RecommendationResponse)
    def recommendations(id: str, modality: Literal["text", "image", "video"],
                        input_class: Literal["public", "synthetic", "restricted"],
                        max_price: Decimal | None = Query(default=None, ge=0),
                        actor=Depends(current_actor, scope="function"),
                        connection=Depends(transaction, scope="function")):
        task = task_service.task_for(connection, actor, id)
        return recommend(connection, actor, task, modality, input_class, max_price)

    @routes.get("/connections")
    def connections(actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return catalog.connections(connection, actor)

    @routes.post("/connections", status_code=201)
    def propose(payload: ConnectionProposal, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        require(actor["role"] in {"procurement", "head"})
        item = add(connection, "connection", {**payload.model_dump(), "state": "proposed", "version": 1})
        record(connection, actor["id"], "connection.propose", item["id"])
        return item

    @routes.post("/connections/{id}/verify")
    def verify(id: str, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return catalog.change(connection, actor, id, "verify")

    @routes.post("/connections/{id}/disable")
    def disable(id: str, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return catalog.change(connection, actor, id, "disable")

    @routes.post("/connections/{id}/credentials/rotate")
    def rotate(id: str, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return catalog.rotate(connection, actor, id)

    @routes.post("/connections/{id}/activate")
    def activate(id: str, payload: Activation, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return approvals.activate(connection, actor, id, payload.approval_id)

    @routes.get("/approvals")
    def list_approvals(actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return [item for item in list_records(connection, "approval")
                if actor["role"] == "head" or item["proposer"] == actor["id"]
                or item.get("user") == actor["id"]]

    @routes.post("/approvals", status_code=201)
    def procure(payload: ProcurementProposal, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        require(actor["role"] == "procurement")
        target = get(connection, "connection", payload.target)
        require(target and target["state"] == "verified", 409, "not_verified", "Connection must be verified first")
        require(now() < payload.expires_at <= now() + timedelta(days=30), 422, "invalid_expiry", "Expiry must be within 30 days")
        item = add(connection, "approval", {
            **payload.model_dump(mode="json"), "type": "procurement", "state": "pending",
            "proposer": actor["id"], "target_version": target["version"], "version": 1,
        })
        record(connection, actor["id"], "procurement.propose", item["id"])
        return item

    @routes.post("/approvals/{id}/decision")
    def decide(id: str, payload: Decision, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        require(actor["role"] == "head")
        approval = get(connection, "approval", id)
        require(approval, 404, "not_found", "Approval not found")
        require(approval["version"] == payload.expected_version, 409, "stale_version", "Approval version changed")
        if approval["type"] == "procurement":
            return approvals.procurement_decision(connection, actor, id, payload.decision, payload.reason)
        result = approvals.decide(connection, actor, id, payload.decision, payload.reason)
        if payload.decision == "approved":
            grant(connection, result, payload.granted_amount or approval["amount"])
        record(connection, actor["id"], f"approval.{payload.decision}", id, project=approval["project"])
        return result

    app.include_router(routes)
