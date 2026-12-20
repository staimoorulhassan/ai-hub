from datetime import UTC, datetime, timedelta
from decimal import Decimal

from test_generation import enqueue, grant, payload
from qh_studio.worker import run_once


def test_finance_keeps_unknown_usage_separate(studio, sign_in):
    app, _ = studio
    task = grant(sign_in, 2)
    employee = sign_in("employee")
    assert enqueue(employee, payload(task), "observed").status_code == 202
    assert enqueue(employee, payload(task, outcome="unknown"), "unknown").status_code == 202
    for _ in range(2):
        assert run_once(app.state.db, app.state.settings)
    assert employee.get("/v1/reports/finance").status_code == 403
    finance = sign_in("finance")
    assert finance.post("/v1/invoices", json={
        "vendor": "fixture", "amount": "4.50", "currency": "USD", "period": "2026-12",
    }).status_code == 201
    assert finance.post("/v1/subscriptions", json={
        "vendor": "fixture", "plan": "test", "amount": "4.50", "currency": "USD",
        "renewal_date": (datetime.now(UTC) + timedelta(days=3)).date().isoformat(),
    }).status_code == 201
    subscription = finance.get("/v1/subscriptions").json()[0]
    assert subscription["idle_status"] == "unknown"
    last_closed_period = (datetime.now(UTC).date().replace(day=1) - timedelta(days=1)).strftime("%Y-%m")
    snapshot = {
        "period": last_closed_period, "coverage": "complete", "observed_amount": "0.00",
        "currency": "USD", "last_activity": None,
    }
    usage_route = f"/v1/subscriptions/{subscription['id']}/usage"
    assert finance.post(usage_route, json=snapshot).status_code == 201
    assert finance.post(usage_route, json=snapshot).status_code == 409
    subscription = finance.get("/v1/subscriptions").json()[0]
    assert subscription["usage_coverage"] == "complete"
    assert subscription["idle_status"] == "idle_candidate"
    result = finance.get("/v1/reports/finance").json()
    assert Decimal(str(result["currencies"]["USD"]["variance"])) == Decimal("3.50")
    assert result["unknown_jobs"] == 1
    assert finance.get("/v1/alerts").json()[0]["kind"] == "renewal_due"
    assert sign_in("employee").post("/v1/audit/exports").status_code == 403
