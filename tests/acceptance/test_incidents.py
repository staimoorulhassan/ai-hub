from test_generation import enqueue, grant, payload
from qh_studio.worker import run_once


def test_revoke_releases_queued_and_preserves_uncertain(studio, sign_in):
    app, _ = studio
    task = grant(sign_in, 2)
    employee = sign_in("employee")
    unknown = enqueue(employee, payload(task, outcome="unknown"), "unknown").json()["id"]
    assert run_once(app.state.db, app.state.settings)
    queued = enqueue(employee, payload(task), "queued").json()["id"]
    head = sign_in("taimur")
    assert head.patch("/v1/users/employee", json={"active": False, "expected_version": 1}).status_code == 200
    assert head.get(f"/v1/jobs/{queued}").json()["billing"] == "released"
    assert head.get(f"/v1/jobs/{unknown}").json()["billing"] == "pending"
    assert head.post("/v1/reconciliations", json={"job_id": unknown, "outcome": "billed_failure"}).json()["billing"] == "settled"
    assert all("prompt" not in event for event in head.get("/v1/audit").json())

def test_emergency_pause_denies_new_dispatch_and_releases_queue(studio, sign_in):
    app, _ = studio
    task = grant(sign_in, 2)
    employee = sign_in("employee")
    queued = enqueue(employee, payload(task), "prior").json()["id"]
    assert employee.patch("/v1/operations/dispatch", json={"paused": True}).status_code == 403
    head = sign_in("taimur")
    assert head.patch("/v1/operations/dispatch", json={"paused": True}).json()["paused"]
    assert head.get(f"/v1/jobs/{queued}").json()["billing"] == "released"
    assert not run_once(app.state.db, app.state.settings)
    head_health = head.get("/v1/health").json()
    assert head_health["worker"] == "ready" and head_health["dispatch"] == "paused"
    assert head_health["scanner"] == "fixture_only"
    assert enqueue(sign_in("employee"), payload(task), "during").status_code == 503

def test_database_outage_returns_redacted_503(studio, sign_in, monkeypatch):
    from contextlib import contextmanager
    from sqlalchemy.exc import OperationalError

    app, _ = studio
    client = sign_in("employee")

    @contextmanager
    def unavailable(*, write=False):
        raise OperationalError("private connection detail", None, OSError())
        yield

    monkeypatch.setattr(app.state.db, "transaction", unavailable)
    result = client.get("/v1/tasks")
    assert result.status_code == 503
    assert result.json()["code"] == "database_unavailable"
    assert "private connection detail" not in result.text
