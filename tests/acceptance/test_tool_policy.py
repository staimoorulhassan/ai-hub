from datetime import UTC, datetime, timedelta


def test_tool_scope_approval_and_external_write_denial(sign_in):
    head = sign_in("taimur")
    task = head.get("/v1/tasks").json()[0]
    resource = f"task://{task['id']}/README.md"
    expires_at = (datetime.now(UTC) + timedelta(hours=1)).isoformat()

    read_grant = head.post("/v1/tools/grants", json={
        "task_id": task["id"], "user_id": "employee", "tool_id": "workspace.read",
        "actions": ["read_file"], "resources": [resource],
        "expires_at": expires_at, "timeout_seconds": 5,
    })
    assert read_grant.status_code == 201, read_grant.text
    assert head.get("/v1/tools/policy").json()["execution_mode"] == "mock_authorization_only"

    employee = sign_in("employee")
    allowed = employee.post("/v1/tools/actions", json={
        "task_id": task["id"], "tool_id": "workspace.read", "action": "read_file",
        "resource": resource, "timeout_seconds": 3,
    })
    assert allowed.status_code == 200
    assert allowed.json()["state"] == "authorized_mock" and allowed.json()["executed"] is False
    outside_scope = employee.post("/v1/tools/actions", json={
        "task_id": task["id"], "tool_id": "workspace.read", "action": "read_file",
        "resource": f"task://{task['id']}/../secrets.txt", "timeout_seconds": 3,
    })
    assert outside_scope.status_code == 422
    over_timeout = employee.post("/v1/tools/actions", json={
        "task_id": task["id"], "tool_id": "workspace.read", "action": "read_file",
        "resource": resource, "timeout_seconds": 11,
    })
    assert over_timeout.status_code == 422

    request = employee.post("/v1/tools/actions", json={
        "task_id": task["id"], "tool_id": "workspace.write", "action": "write_file",
        "resource": resource, "timeout_seconds": 5,
    })
    assert request.status_code == 403

    head = sign_in("taimur")
    write_grant = head.post("/v1/tools/grants", json={
        "task_id": task["id"], "user_id": "employee", "tool_id": "workspace.write",
        "actions": ["write_file"], "resources": [resource],
        "expires_at": expires_at, "timeout_seconds": 5,
    })
    assert write_grant.status_code == 201, write_grant.text
    employee = sign_in("employee")
    pending = employee.post("/v1/tools/actions", json={
        "task_id": task["id"], "tool_id": "workspace.write", "action": "write_file",
        "resource": resource, "timeout_seconds": 5,
    })
    assert pending.status_code == 200
    assert pending.json()["state"] == "pending_approval" and pending.json()["executed"] is False
    decision_route = f"/v1/tools/actions/{pending.json()['approval_id']}/decision"
    body = {"decision": "approved", "reason": "Approved fixture change", "expected_version": 1}
    assert employee.post(decision_route, json=body).status_code == 403
    head = sign_in("taimur")
    approved = head.post(decision_route, json=body)
    assert approved.status_code == 200 and approved.json()["executed"] is False
    employee = sign_in("employee")
    replay = employee.post("/v1/tools/actions", json={
        "task_id": task["id"], "tool_id": "workspace.write", "action": "write_file",
        "resource": resource, "timeout_seconds": 5, "approval_id": pending.json()["approval_id"],
    })
    assert replay.status_code == 200
    assert replay.json()["state"] == "authorized_mock" and replay.json()["executed"] is False

