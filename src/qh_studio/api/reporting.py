from datetime import date
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import Field

from qh_studio.api.catalog import Payload
from qh_studio.db import add, get, list_records, now, replace
from qh_studio.errors import require
from qh_studio.reporting import alerts, audit, dashboards, finance


class Invoice(Payload):
    vendor: str = Field(min_length=1, max_length=100)
    amount: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    currency: str = Field(pattern="^[A-Z]{3}$")
    period: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")


class Subscription(Payload):
    vendor: str = Field(min_length=1, max_length=100)
    plan: str = Field(min_length=1, max_length=100)
    amount: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    currency: str = Field(pattern="^[A-Z]{3}$")
    renewal_date: date


class UsageSnapshot(Payload):
    period: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    coverage: Literal["complete", "partial", "unknown"]
    observed_amount: Decimal = Field(ge=0, max_digits=12, decimal_places=6)
    currency: str = Field(pattern="^[A-Z]{3}$")
    last_activity: date | None = None


class AlertUpdate(Payload):
    state: Literal["read", "unread"]


def router(app, current_actor, transaction):
    auth = Depends(current_actor, scope="function")
    tx = Depends(transaction, scope="function")
    routes = APIRouter(prefix="/v1", tags=["reporting"])

    @routes.get("/dashboards/{id}")
    def dashboard(id: str, actor=auth, connection=tx):
        return dashboards.read(connection, actor, id)

    @routes.get("/reports/finance")
    def report(actor=auth, connection=tx):
        require(actor["role"] in {"head", "finance"})
        return finance.summary(connection)

    @routes.get("/invoices")
    def invoices(actor=auth, connection=tx):
        require(actor["role"] in {"head", "finance"})
        return list_records(connection, "invoice")

    @routes.post("/invoices", status_code=201)
    def invoice(payload: Invoice, actor=auth, connection=tx):
        require(actor["role"] in {"head", "finance"})
        row = add(connection, "invoice", {**payload.model_dump(mode="json"), "synthetic": True})
        audit.record(connection, actor["id"], "invoice.create", row["id"])
        return row

    @routes.get("/subscriptions")
    def subscriptions(actor=auth, connection=tx):
        require(actor["role"] in {"head", "finance", "procurement"})
        return finance.subscriptions(connection)

    @routes.post("/subscriptions", status_code=201)
    def subscription(payload: Subscription, actor=auth, connection=tx):
        require(actor["role"] in {"head", "finance"})
        row = add(connection, "subscription", {**payload.model_dump(mode="json"), "synthetic": True})
        alerts.refresh(connection)
        audit.record(connection, actor["id"], "subscription.create", row["id"])
        return row

    @routes.post("/subscriptions/{id}/usage", status_code=201)
    def usage(id: str, payload: UsageSnapshot, actor=auth, connection=tx):
        require(actor["role"] in {"head", "finance"})
        subscription = get(connection, "subscription", id)
        require(subscription, 404, "not_found", "Subscription not found")
        require(subscription["currency"] == payload.currency, 422, "currency_mismatch",
                "Usage currency must match the subscription")
        period_date = date.fromisoformat(payload.period + "-01")
        current_day = now().date()
        current_period = current_day.replace(day=1)
        require(period_date < current_period, 422, "period_incomplete", "Usage period must be closed")
        snapshot_id = f"{id}:{payload.period}"
        require(not get(connection, "usage_snapshot", snapshot_id), 409, "already_reported",
                "A usage snapshot already exists for this period")
        row = add(connection, "usage_snapshot", {
            **payload.model_dump(mode="json"), "subscription": id,
            "observed_at": current_day.isoformat(), "synthetic": True,
        }, key=snapshot_id)
        audit.record(connection, actor["id"], "subscription.usage.report", id)
        return row

    @routes.get("/alerts")
    def list_alerts(actor=auth, connection=tx):
        require(actor["role"] in {"head", "finance"})
        return alerts.visible(connection)

    @routes.patch("/alerts/{id}")
    def update_alert(id: str, payload: AlertUpdate, actor=auth, connection=tx):
        require(actor["role"] in {"head", "finance"})
        row = get(connection, "alert", id)
        require(row, 404, "not_found", "Alert not found")
        audit.record(connection, actor["id"], "alert.update", id)
        return replace(connection, "alert", {**row, "state": payload.state})

    @routes.post("/audit/exports")
    def export_audit(actor=auth, connection=tx):
        require(actor["role"] in {"head", "manager"})
        audit.record(connection, actor["id"], "audit.export", "audit")
        return {"events": audit.visible_events(connection, actor)}

    app.include_router(routes)
