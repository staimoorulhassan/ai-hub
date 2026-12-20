from test_generation import grant, payload


def batch(items):
    return {"items": items}


def test_batch_is_atomic_and_idempotent(sign_in):
    task_id = grant(sign_in, 2)
    employee = sign_in("employee")
    items = [
        {**payload(task_id, "text"), "prompt": "Scene one"},
        {**payload(task_id, "image"), "prompt": "Scene two"},
    ]
    headers = {"Idempotency-Key": "storyboard-batch"}
    created = employee.post("/v1/jobs/batches", json=batch(items), headers=headers)
    assert created.status_code == 202, created.text
    result = created.json()
    assert result["state"] == "queued" and len(result["jobs"]) == 2
    replay = employee.post("/v1/jobs/batches", json=batch(items), headers=headers)
    assert replay.status_code == 202
    assert replay.json()["id"] == result["id"]
    assert [job["id"] for job in replay.json()["jobs"]] == [job["id"] for job in result["jobs"]]
    changed = employee.post("/v1/jobs/batches", json=batch([*items, items[0]]), headers=headers)
    assert changed.status_code == 409
    assert employee.get(f"/v1/tasks/{task_id}/balances").json()[0]["available"] == 0


def test_batch_cap_failure_rolls_back_every_reservation(sign_in):
    task_id = grant(sign_in, 1)
    employee = sign_in("employee")
    items = [
        {**payload(task_id, "text"), "prompt": "Would fit"},
        {**payload(task_id, "image"), "prompt": "Exceeds remaining attempt"},
    ]
    response = employee.post("/v1/jobs/batches", json=batch(items), headers={"Idempotency-Key": "over-cap"})
    assert response.status_code == 422
    balance = employee.get(f"/v1/tasks/{task_id}/balances").json()[0]
    assert balance["available"] == 1
    single = employee.post("/v1/jobs", json=items[0], headers={"Idempotency-Key": "after-rollback"})
    assert single.status_code == 202
