def test_task_scope_and_sync_replay(sign_in):
    client = sign_in("employee")
    tasks = client.get("/v1/tasks").json()
    assert [task["project"] for task in tasks] == ["studio"]
    own_task = tasks[0]["id"]
    other_task = sign_in("employee-other").get("/v1/tasks").json()[0]["id"]
    assert sign_in("employee").get(f"/v1/tasks/{other_task}").status_code == 404
    denied = client.post("/v1/jobs", headers={"Idempotency-Key": "denied"}, json={
        "task_id": own_task, "model_id": "unknown", "prompt": "fixture",
        "input_class": "synthetic", "parameters": {},
    })
    assert denied.status_code == 403
    assert any(event["outcome"] == "denied" for event in client.get("/v1/audit").json())

    manager = sign_in("manager")
    payload = {
        "source_id": "test:1", "source_version": 1, "project": "studio",
        "title": "Fixture sync", "assignees": ["employee"],
    }
    first = manager.post("/v1/task-sync", json=payload)
    second = manager.post("/v1/task-sync", json=payload)
    assert first.status_code == 200
    assert first.json() == second.json()
    assert manager.post("/v1/task-sync", json={**payload, "title": "Conflict"}).status_code == 409
    assert manager.post("/v1/task-sync", json={**payload, "project": "other"}).status_code == 403
