from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import AwareDatetime, Field

from qh_studio.api.catalog import Payload
from qh_studio.tools import policy


class GrantRequest(Payload):
    task_id: str
    user_id: str
    tool_id: Literal["workspace.read", "workspace.write"]
    actions: list[Literal["read_file", "inspect_diff", "write_file"]] = Field(min_length=1)
    resources: list[str] = Field(min_length=1, max_length=20)
    expires_at: AwareDatetime
    timeout_seconds: int = Field(ge=1, le=10)


class ActionRequest(Payload):
    task_id: str
    tool_id: Literal["workspace.read", "workspace.write"]
    action: Literal["read_file", "inspect_diff", "write_file"]
    resource: str = Field(min_length=1, max_length=512)
    timeout_seconds: int = Field(ge=1, le=10)
    approval_id: str | None = None


class ActionDecision(Payload):
    decision: Literal["approved", "rejected"]
    reason: str = Field(min_length=1, max_length=300)
    expected_version: int = Field(ge=1)


class ToolPolicy(Payload):
    actions: list[str]
    scope: str
    network_access: bool
    filesystem_access: str
    terminal_access: bool
    max_timeout_seconds: int
    external_write: bool
    approval_required: bool


class ToolPolicyResponse(Payload):
    execution_mode: Literal["mock_authorization_only"]
    tools: dict[str, ToolPolicy]


class ToolGrantResponse(Payload):
    id: str
    task: str
    user: str
    tool_id: str
    actions: list[str]
    resources: list[str]
    expires_at: str
    timeout_seconds: int
    issued_by: str
    state: Literal["active"]


class ToolActionResponse(Payload):
    state: Literal["authorized_mock", "pending_approval"]
    tool_id: str | None = None
    action: str | None = None
    resource: str | None = None
    timeout_seconds: int | None = None
    approval_id: str | None = None
    executed: Literal[False]


class ToolDecisionResponse(Payload):
    id: str
    state: Literal["approved", "rejected"]
    version: int
    executed: Literal[False]


def router(app, current_actor, transaction):
    auth = Depends(current_actor, scope="function")
    tx = Depends(transaction, scope="function")
    routes = APIRouter(prefix="/v1/tools", tags=["tools"])

    @routes.get("/policy", response_model=ToolPolicyResponse,
                summary="Read fixture tool limits",
                description="Reports mock authorization limits. Requests are never executed, and the fixture tools have no network or terminal access.")
    def get_policy(actor=auth):
        return {"execution_mode": "mock_authorization_only", "tools": policy.TOOL_POLICIES}

    @routes.post("/grants", status_code=201, response_model=ToolGrantResponse,
                 summary="Grant task-scoped tool access",
                 description="Only the AI head can grant an assigned user specific actions and resource paths for up to one day.")
    def create_grant(payload: GrantRequest, actor=auth, connection=tx):
        return policy.create_grant(
            connection, actor, payload.task_id, payload.user_id, payload.tool_id,
            payload.actions, payload.resources, payload.expires_at, payload.timeout_seconds,
        )

    @routes.post("/actions", response_model=ToolActionResponse,
                 summary="Authorize a fixture tool action",
                 description="Checks task, grant, resource, timeout and any required approval. External writes enter approval and are never executed in mock mode.")
    def action(payload: ActionRequest, actor=auth, connection=tx):
        return policy.authorize_mock_action(
            connection, actor, payload.task_id, payload.tool_id, payload.action,
            payload.resource, payload.timeout_seconds, payload.approval_id,
        )

    @routes.post("/actions/{id}/decision", response_model=ToolDecisionResponse,
                 summary="Approve or reject a scoped write",
                 description="A separate head decision authorizes only the exact pending fixture action and never performs a write.")
    def decide(id: str, payload: ActionDecision, actor=auth, connection=tx):
        return policy.decide_action(
            connection, actor, id, payload.decision, payload.reason, payload.expected_version,
        )

    app.include_router(routes)
