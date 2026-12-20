from datetime import UTC, datetime, timedelta

from test_generation import enqueue, grant, payload


def test_extra_credit_approval_is_exact_once(sign_in):
    task = grant(sign_in, 1)
    balance = sign_in("employee").get(f"/v1/tasks/{task}/balances").json()[0]
    manager = sign_in("manager")
    request = manager.post(f"/v1/tasks/{task}/extra-credit-requests", json={
        "user": "employee", "amount": 3, "expires_at": balance["expires_at"],
    }).json()
    route = f"/v1/approvals/{request['id']}/decision"
    decision = {"decision": "approved", "reason": "Test", "expected_version": 1, "granted_amount": 2}
    assert manager.post(route, json=decision).status_code == 403
    assert sign_in("employee").get(f"/v1/tasks/{task}/balances").json()[0]["available"] == 1
    head = sign_in("taimur")
    assert head.post(route, json=decision).status_code == 200
    assert head.post(route, json=decision).status_code == 409
    assert sign_in("employee").get(f"/v1/tasks/{task}/balances").json()[0]["available"] == 3

def test_expired_allocation_releases_only_untransmitted_work(studio, sign_in):
    from qh_studio.db import get, replace
    from qh_studio.jobs import service
    from qh_studio.worker import run_once

    app, _ = studio
    task = grant(sign_in, 2)
    employee = sign_in("employee")
    sent = enqueue(employee, payload(task), "already-submitted").json()["id"]
    waiting = enqueue(employee, payload(task), "still-waiting").json()["id"]
    allocation_id = employee.get(f"/v1/tasks/{task}/balances").json()[0]["id"]
    with app.state.db.transaction(write=True) as connection:
        service.claim(connection)
    with app.state.db.transaction(write=True) as connection:
        service.begin_transmission(connection, sent)
        allocation = get(connection, "allocation", allocation_id)
        expired = (datetime.now(UTC) - timedelta(seconds=1)).isoformat()
        replace(connection, "allocation", {**allocation, "expires_at": expired})
    assert not run_once(app.state.db, app.state.settings)
    assert employee.get(f"/v1/jobs/{waiting}").json()["billing"] == "released"
    assert employee.get(f"/v1/jobs/{sent}").json()["billing"] == "reserved"
