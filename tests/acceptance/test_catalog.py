from datetime import UTC, datetime, timedelta


def test_fixture_procurement_requires_current_approval(sign_in):
    client = sign_in("kamal")
    connection = client.post("/v1/connections", json={"name": "Test", "provider": "fixture"}).json()
    key = connection["id"]
    assert client.post(f"/v1/connections/{key}/verify").json()["state"] == "verified"
    assert client.post(f"/v1/connections/{key}/activate", json={"approval_id": "unknown"}).status_code == 403
    approval = client.post("/v1/approvals", json={
        "target": key, "purpose": "Fixture testing", "users": ["employee"], "budget": "0",
        "term": "pilot", "alternative": "existing fixture",
        "expires_at": (datetime.now(UTC) + timedelta(days=1)).isoformat(),
    }).json()
    decision = {"decision": "approved", "reason": "Fixture approved", "expected_version": 1}
    route = f"/v1/approvals/{approval['id']}/decision"
    assert client.post(route, json=decision).status_code == 403
    assert sign_in("taimur").post(route, json=decision).status_code == 200
    assert sign_in("kamal").post(f"/v1/connections/{key}/activate", json={"approval_id": approval["id"]}).json()["state"] == "active"
    model = sign_in("taimur").post("/v1/models", json={
        "connection_id": key, "modality": "image", "state": "proposed",
    }).json()
    assert sign_in("taimur").post("/v1/models", json={
        "connection_id": key, "modality": "image", "state": "active",
    }).status_code == 422
    assert next(item for item in client.get("/v1/models").json() if item["id"] == model["id"])["selectable"] is False

def test_rotated_credential_remains_server_side(sign_in):
    client = sign_in("taimur")
    response = client.post("/v1/connections/fixture/credentials/rotate")
    assert response.status_code == 200
    assert "credential_ref" not in response.json()
    assert all("credential_ref" not in entry and "value" not in entry for entry in client.get("/v1/connections").json())
