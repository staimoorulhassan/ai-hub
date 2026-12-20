from hashlib import sha256
from typing import Literal

from fastapi import APIRouter, Depends, Response
from pydantic import Field

from qh_studio.api.catalog import Payload
from qh_studio.db import add, get, list_records, now, replace
from qh_studio.errors import require
from qh_studio.identity import service as identity
from qh_studio.jobs.service import public
from qh_studio.reporting.audit import record
from qh_studio.tasks.service import visible, task_for


class Password(Payload):
    password: str = Field(min_length=14, max_length=256)
    current: str | None = Field(default=None, max_length=256)


class Account(Payload):
    username: str = Field(pattern=r"^[a-z][a-z0-9_-]{2,49}$")
    password: str = Field(min_length=14, max_length=256)
    role: Literal["employee", "manager", "reviewer", "finance", "procurement"]
    project: str = Field(pattern=r"^[a-zA-Z0-9_-]{1,64}$")


class CreditRequest(Payload):
    amount: int = Field(gt=0, le=30)


def router(app, current_actor, transaction, session_cookie):
    routes = APIRouter(prefix="/v1", tags=["workspace"])
    auth = Depends(current_actor, scope="function")
    tx = Depends(transaction, scope="function")

    @routes.post("/logout")
    def logout(response: Response, token=Depends(session_cookie), connection=tx):
        if token:
            session = get(connection, "session", sha256(token.encode()).hexdigest())
            if session and not session["revoked"]:
                replace(connection, "session", {**session, "revoked": True})
                record(connection, session["user"], "logout", session["user"])
        response.delete_cookie("studio_session", secure=app.state.settings.public_deploy, httponly=True, samesite="strict")
        return {"signed_out": True}

    @routes.post("/users")
    def create(payload: Account, actor=auth, connection=tx):
        require(actor["role"] == "head")
        require(not get(connection, "user", payload.username), 409, "duplicate", "Username already exists")
        item = add(connection, "user", {
            "role": payload.role, "active": True, "version": 1,
            "canonical_id": "local:" + payload.username,
            "projects": [payload.project] if payload.role in ("manager", "employee", "reviewer") else [],
        }, key=payload.username)
        identity.set_password(connection, payload.username, payload.password)
        record(connection, actor["id"], "user.create", payload.username)
        return item

    @routes.post("/users/{username}/password")
    def password(username: str, payload: Password, actor=auth, connection=tx):
        if username == actor["id"]:
            settings = app.state.settings
            require(identity.verify(connection, username, payload.current or "",
                                    None if settings.public_deploy else settings.fixture_password),
                    403, "wrong_password", "Current password is incorrect")
        else:
            require(actor["role"] == "head")
        identity.revoke(connection, actor, username)
        identity.set_password(connection, username, payload.password)
        record(connection, actor["id"], "password.change", username)
        return {"updated": True}

    @routes.post("/tasks/{key}/credit-requests")
    def request_credit(key: str, payload: CreditRequest, actor=auth, connection=tx):
        task = task_for(connection, actor, key)
        require(actor["role"] == "employee" and actor["id"] in task["assignees"] and task["active"])
        data = {"task": key, "user": actor["id"], "amount": payload.amount, "time": now().isoformat()}
        existing = get(connection, "credit_request", key + ":" + actor["id"])
        if existing:
            replace(connection, "credit_request", {**data, "id": existing["id"]})
        else:
            add(connection, "credit_request", data, key=key + ":" + actor["id"])
        record(connection, actor["id"], "credit.request", key, project=task["project"])
        return data

    @routes.get("/workspace")
    def workspace(actor=auth, connection=tx):
        tasks = {t["id"]: t for t in visible(connection, actor)}
        lead = actor["role"] in ("head", "manager")
        team = []
        if lead:
            for user in list_records(connection, "user"):
                projects = [p for p in user["projects"] if actor["role"] == "head" or p in actor["projects"]]
                if projects and user["active"] and user["role"] in ("employee", "reviewer"):
                    team.append({"id": user["id"], "projects": projects, "role": user["role"]})
        history = [{**public(j), "actor": j["actor"]} for j in list_records(connection, "job")
                   if j["task_id"] in tasks and (lead or j["actor"] == actor["id"])]
        submissions = [{**s, "review": get(connection, "review", s["id"])}
                       for s in list_records(connection, "submission") if s["task"] in tasks and
                       (lead or s["author"] == actor["id"] or actor["id"] in tasks[s["task"]]["reviewers"])]
        requests = [r for r in list_records(connection, "credit_request") if r["task"] in tasks
                    and (lead or r["user"] == actor["id"]) and not r.get("proposal")]
        return {"team": team, "history": history[::-1], "submissions": submissions, "requests": requests}

    app.include_router(routes)
