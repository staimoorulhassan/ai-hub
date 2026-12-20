from test_generation import enqueue, grant, payload
from qh_studio.worker import run_once


def test_studio_employee_flow(studio, sign_in):
    app, client = studio
    assert 'id="generation"' in client.get("/").text
    task = grant(sign_in, 1)
    employee = sign_in("employee")
    models = employee.get("/v1/models").json()
    assert any(model["id"] == "mock-video" and model["selectable"] for model in models)
    assert all("credential_ref" not in model for model in models)
    job = enqueue(employee, payload(task, "video"), "studio").json()
    assert run_once(app.state.db, app.state.settings)
    status = employee.get(f"/v1/jobs/{job['id']}").json()
    assert status["state"] == "succeeded"
    assert employee.get(f"/v1/assets/{status['asset_id']}/download").status_code == 200
