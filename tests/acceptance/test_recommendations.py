from decimal import Decimal

from test_generation import grant


def test_recommendations_explain_fit_cost_and_policy_without_side_effects(sign_in):
    task_id = grant(sign_in, 2)
    employee = sign_in("employee")
    task = employee.get(f"/v1/tasks/{task_id}").json()
    proposed = sign_in("taimur").post("/v1/models", json={
        "connection_id": "fixture", "modality": "image", "state": "proposed",
    })
    assert proposed.status_code == 201, proposed.text
    source = {**task["source"], "source_version": 2,
              "models": [*task["models"], proposed.json()["id"]]}
    synced = sign_in("manager").post("/v1/task-sync", json=source)
    assert synced.status_code == 200, synced.text
    employee = sign_in("employee")
    balances_before = employee.get(f"/v1/tasks/{task_id}/balances").json()
    models_before = employee.get("/v1/models").json()

    response = employee.get(
        f"/v1/tasks/{task_id}/recommendations",
        params={"modality": "image", "input_class": "synthetic", "max_price": "1.00"},
    )
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["side_effects"] is False
    assert len(result["suggestions"]) == 1
    suggestion = result["suggestions"][0]
    assert suggestion["model_id"] == "mock-image"
    assert Decimal(str(suggestion["estimated_cost"])) == Decimal("1")
    assert suggestion["currency"] == "USD" and suggestion["unit"] == "attempt"
    assert suggestion["remaining_attempts"] == 2
    assert len(suggestion["explanation"]) == 4
    unavailable = next(item for item in result["excluded"] if item["model_id"] == proposed.json()["id"])
    assert any("not verified" in reason for reason in unavailable["reasons"])

    restricted = employee.get(
        f"/v1/tasks/{task_id}/recommendations",
        params={"modality": "image", "input_class": "restricted"},
    ).json()
    assert restricted["suggestions"] == []
    assert all(any("input class" in reason for reason in item["reasons"])
               for item in restricted["excluded"])

    over_budget = employee.get(
        f"/v1/tasks/{task_id}/recommendations",
        params={"modality": "image", "input_class": "synthetic", "max_price": "0"},
    ).json()
    assert over_budget["suggestions"] == []
    assert all(any("ceiling" in reason for reason in item["reasons"])
               for item in over_budget["excluded"] if item["model_id"] == "mock-image")
    assert employee.get(f"/v1/tasks/{task_id}/balances").json() == balances_before
    assert employee.get("/v1/models").json() == models_before


def test_recommendation_requires_existing_attempt_budget(sign_in):
    employee = sign_in("employee")
    task_id = employee.get("/v1/tasks").json()[0]["id"]
    result = employee.get(
        f"/v1/tasks/{task_id}/recommendations",
        params={"modality": "image", "input_class": "synthetic"},
    ).json()
    assert result["suggestions"] == []
    assert all(any("attempt remains" in reason for reason in item["reasons"])
               for item in result["excluded"])
