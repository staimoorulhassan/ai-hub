from secrets import token_urlsafe


def test_individual_accounts_and_logout(studio, sign_in):
    _, client = studio
    password = token_urlsafe()
    account = {"username": "designer", "password": password, "project": "studio", "role": "employee"}
    assert sign_in("employee").post("/v1/users", json=account).status_code == 403
    assert sign_in("taimur").post("/v1/users", json=account).status_code == 200
    client.cookies.clear()
    login = {"username": "designer", "password": "fixture-test-password"}
    assert client.post("/v1/mock/login", json=login).status_code == 401
    login["password"] = password
    assert client.post("/v1/mock/login", json=login).status_code == 200
    assert client.get("/v1/workspace").json()["team"] == []
    assert client.post("/v1/users/designer/password", json={
        "current": password, "password": token_urlsafe(),
    }).status_code == 200
    assert client.get("/v1/me").status_code == 401
    assert client.post("/v1/mock/login", json=login).status_code == 401
    sign_in("manager")
    token = client.cookies.get("studio_session")
    assert client.post("/v1/logout").status_code == 200
    client.cookies.set("studio_session", token)
    assert client.get("/v1/me").status_code == 401


def test_request_scope_and_approval(studio, sign_in):
    from test_generation import grant
    employee = sign_in("employee")
    task = employee.get("/v1/tasks").json()[0]["id"]
    assert employee.post(f"/v1/tasks/{task}/credit-requests", json={"amount": 5}).status_code == 200
    assert not sign_in("employee-other").get("/v1/workspace").json()["requests"]
    assert sign_in("manager").get("/v1/workspace").json()["requests"][0]["amount"] == 5
    grant(sign_in, 5)
    assert not sign_in("manager").get("/v1/workspace").json()["requests"]
    assert sign_in("employee").get("/v1/approvals").json()[0]["state"] == "approved"
