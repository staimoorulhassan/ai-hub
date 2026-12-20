from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

from qh_studio.db import get, list_records, replace
from qh_studio.jobs import service
from qh_studio.worker import run_once


def grant(sign_in, amount):
    manager = sign_in("manager")
    task = manager.get("/v1/tasks").json()[0]["id"]
    response = manager.post(f"/v1/tasks/{task}/allocation-proposals", json={
        "user": "employee", "amount": amount,
        "expires_at": (datetime.now(UTC) + timedelta(days=1)).isoformat(),
    })
    assert response.status_code == 201, response.text
    decision = sign_in("taimur").post(f"/v1/approvals/{response.json()['id']}/decision", json={
        "expected_version": 1, "decision": "approved", "reason": "Test grant",
    })
    assert decision.status_code == 200, decision.text
    return task


def payload(task, modality="image", outcome="succeeded"):
    return {"task_id": task, "model_id": f"mock-{modality}", "prompt": "test", "input_class": "synthetic",
            "parameters": {"outcome": outcome}}


def enqueue(client, data, key):
    return client.post("/v1/jobs", json=data, headers={"Idempotency-Key": key})


def test_final_attempt_race_and_replay(studio, sign_in):
    app, _ = studio
    task = grant(sign_in, 1)
    client = sign_in("employee")
    body = payload(task)
    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(lambda key: enqueue(client, body, key), ["a", "b"]))
    assert sorted(result.status_code for result in results) == [202, 422]
    index = next(index for index, result in enumerate(results) if result.status_code == 202)
    key = ["a", "b"][index]
    identifier = results[index].json()["id"]
    assert enqueue(client, body, key).json()["id"] == identifier
    assert enqueue(client, {**body, "prompt": "different"}, key).status_code == 409
    assert run_once(app.state.db, app.state.settings)
    job = client.get(f"/v1/jobs/{identifier}").json()
    assert job["state"] == "succeeded" and job["billing"] == "settled"
    download = client.get(f"/v1/assets/{job['asset_id']}/download")
    assert download.content.startswith(b"\x89PNG")
    assert sign_in("employee-other").get(f"/v1/assets/{job['asset_id']}/download").status_code == 404


def test_modalities_billed_failure_and_unknown(studio, sign_in):
    app, _ = studio
    task = grant(sign_in, 5)
    client = sign_in("employee")
    for key, modality, outcome, state, billing, prefix in [
        ("text", "text", "succeeded", "succeeded", "settled", b"Synthetic"),
        ("video", "video", "succeeded", "succeeded", "settled", b"RIFF"),
        ("failure", "image", "billed_failure", "failed", "settled", None),
        ("unknown", "image", "unknown", "unknown", "pending", None),
    ]:
        identifier = enqueue(client, payload(task, modality, outcome), key).json()["id"]
        assert run_once(app.state.db, app.state.settings)
        job = client.get(f"/v1/jobs/{identifier}").json()
        assert (job["state"], job["billing"]) == (state, billing)
        if prefix:
            assert client.get(f"/v1/assets/{job['asset_id']}/download").content.startswith(prefix)
    assert not run_once(app.state.db, app.state.settings)


def test_restart_intent_rechecks_revocation(studio, sign_in):
    app, _ = studio
    task = grant(sign_in, 2)
    employee = sign_in("employee")
    job = enqueue(employee, payload(task), "before-revocation").json()
    with app.state.db.transaction(write=True) as connection:
        assert service.claim(connection)["id"] == job["id"]
    head = sign_in("taimur")
    assert head.patch("/v1/users/employee", json={"active": False, "expected_version": 1}).status_code == 200
    assert not run_once(app.state.db, app.state.settings)
    assert head.get(f"/v1/jobs/{job['id']}").json()["billing"] == "released"


def test_restart_resumes_committed_intent(studio, sign_in):
    app, _ = studio
    task = grant(sign_in, 1)
    employee = sign_in("employee")
    job = enqueue(employee, payload(task), "resume-intent").json()
    with app.state.db.transaction(write=True) as connection:
        claimed = service.claim(connection)
    assert claimed["id"] == job["id"] and claimed["state"] == "dispatching"

    assert run_once(app.state.db, app.state.settings)
    result = employee.get(f"/v1/jobs/{job['id']}").json()
    assert result["state"] == "succeeded" and result["billing"] == "settled"
    with app.state.db.transaction() as connection:
        assert len(list_records(connection, "attempt")) == 1

def test_authenticated_callback_replay_settles_once(studio, sign_in):
    app, _ = studio
    task = grant(sign_in, 1)
    client = sign_in("employee")
    identifier = enqueue(client, payload(task, outcome="unknown"), "callback").json()["id"]
    with app.state.db.transaction(write=True) as connection:
        claimed = service.claim(connection)
    with app.state.db.transaction(write=True) as connection:
        service.begin_transmission(connection, identifier)
    route = f"/v1/provider-events/{identifier}"
    body = {"event_id": "fixture-event", "correlation_id": claimed["attempt"], "state": "succeeded"}
    headers = {"Authorization": "Bearer isolated-test-provider"}
    assert client.post(route, json=body).status_code == 401
    result = client.post(route, json=body, headers=headers)
    assert result.json()["billing"] == "settled"
    assert client.post(route, json=body, headers=headers).json() == result.json()
    assert client.post(route, json={**body, "state": "billed_failure"}, headers=headers).status_code == 409
    head = sign_in("taimur")
    assert len([entry for entry in head.get("/v1/ledger").json() if entry.get("job") == identifier]) == 1

def test_restricted_attachment_and_untrusted_file_are_denied(studio, sign_in):
    from base64 import b64encode

    app, _ = studio
    task = grant(sign_in, 1)
    client = sign_in("employee")
    def upload(content, classification):
        return client.post("/v1/assets", json={"task_id": task, "data": b64encode(content).decode(),
                                               "classification": classification})
    assert upload(b"\x00\x01", "synthetic").status_code == 422
    private = upload(b"Private fixture", "restricted")
    public = upload(b"Public fixture", "public")
    assert private.status_code == public.status_code == 201
    assert private.json()["scan_status"] == public.json()["scan_status"] == "quarantined"
    assert client.get(f"/v1/assets/{public.json()['id']}").status_code == 409
    eicar = upload(b"EICAR-STANDARD-ANTIVIRUS-TEST-FILE", "public")
    assert eicar.status_code == 201
    assert run_once(app.state.db, app.state.settings)
    assert client.get(f"/v1/assets/{public.json()['id']}").json()["scan_status"] == "cleared"
    assert client.get(f"/v1/assets/{private.json()['id']}").json()["scan_status"] == "cleared"
    assert client.get(f"/v1/assets/{eicar.json()['id']}").status_code == 409
    assert enqueue(client, {**payload(task), "asset_version_ids": [public.json()["id"], private.json()["id"]]},
                   "restricted").status_code == 403
    assert client.get(f"/v1/tasks/{task}/balances").json()[0]["available"] == 1


def test_user_cap_race_is_serialized(studio, sign_in):
    from concurrent.futures import ThreadPoolExecutor

    task = grant(sign_in, 80)
    client = sign_in("employee")
    for index in range(29):
        assert enqueue(client, payload(task), f"user-cap-{index}").status_code == 202
    with ThreadPoolExecutor(2) as pool:
        responses = list(pool.map(
            lambda key: enqueue(client, payload(task), key), ["user-cap-race-a", "user-cap-race-b"]
        ))
    assert sorted(response.status_code for response in responses) == [202, 422]
    assert client.get(f"/v1/tasks/{task}/balances").json()[0]["available"] == 50


def test_restart_after_transmission_keeps_uncertain_reservation(studio, sign_in):
    from datetime import UTC, datetime, timedelta

    app, _ = studio
    task = grant(sign_in, 2)
    employee = sign_in("employee")
    job = enqueue(employee, payload(task), "restart-after-send").json()
    with app.state.db.transaction(write=True) as connection:
        assert service.claim(connection)["id"] == job["id"]
    with app.state.db.transaction(write=True) as connection:
        submitted = service.begin_transmission(connection, job["id"])
        current = get(connection, "job", job["id"])
        replace(connection, "job", {
            **current, "reconcile_after": (datetime.now(UTC) - timedelta(seconds=1)).isoformat()
        })
    assert submitted["state"] == "submitted"
    assert run_once(app.state.db, app.state.settings)
    pending = employee.get(f"/v1/jobs/{job['id']}").json()
    assert pending["state"] == "unknown" and pending["billing"] == "pending"
    with app.state.db.transaction() as connection:
        attempts = len(list_records(connection, "attempt"))
        reservation = get(connection, "reservation", job["id"])
    assert attempts == 1 and reservation["state"] == "reserved"
    assert not run_once(app.state.db, app.state.settings)
