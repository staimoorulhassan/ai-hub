from test_generation import enqueue, grant, payload
from qh_studio.worker import run_once


def test_review_is_bound_to_version(studio, sign_in):
    app, _ = studio
    task = grant(sign_in, 2)
    for index, decision in enumerate(["revision_requested", "approved"]):
        employee = sign_in("employee")
        job = enqueue(employee, {**payload(task), "prompt": f"version {index}"}, str(index)).json()
        assert run_once(app.state.db, app.state.settings)
        asset = employee.get(f"/v1/jobs/{job['id']}").json()["asset_id"]
        submission = employee.post("/v1/submissions", json={"asset_id": asset}).json()["id"]
        review_route = f"/v1/submissions/{submission}/reviews"
        body = {"decision": decision, "reason": "Fixture result"}
        assert employee.post(review_route, json=body).status_code == 403
        reviewer = sign_in("reviewer")
        assert reviewer.post(review_route, json=body).status_code == 201
        assert reviewer.post(review_route, json=body).status_code == 409
        export = reviewer.get(f"/v1/submissions/{submission}/export")
        assert export.status_code == (200 if decision == "approved" else 409)
        if decision == "approved":
            assert export.json()["asset_id"] == asset
    assert sign_in("employee").get(f"/v1/tasks/{task}/balances").json()[0]["available"] == 0
