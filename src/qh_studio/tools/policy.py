from datetime import datetime, timedelta

from qh_studio.db import add, get, list_records, now, replace
from qh_studio.errors import require
from qh_studio.reporting.audit import record
from qh_studio.tasks.service import task_for


TOOL_POLICIES = {
    "workspace.read": {
        "actions": ["read_file", "inspect_diff"],
        "scope": "explicit task resource paths",
        "network_access": False,
        "filesystem_access": "read-only task snapshot",
        "terminal_access": False,
        "max_timeout_seconds": 10,
        "external_write": False,
        "approval_required": False,
    },
    "workspace.write": {
        "actions": ["write_file"],
        "scope": "explicit task resource paths",
        "network_access": False,
        "filesystem_access": "approval-gated task path preview",
        "terminal_access": False,
        "max_timeout_seconds": 10,
        "external_write": True,
        "approval_required": True,
    },
}


def validate_resource(task_id, resource):
    prefix = f"task://{task_id}/"
    require(resource.startswith(prefix), 403, "tool_resource_denied", "Tool resource is outside the task scope")
    relative = resource.removeprefix(prefix)
    parts = relative.split("/")
    require(
        relative and "\\" not in relative and ":" not in relative and "%" not in relative
        and all(part not in {"", ".", ".."} for part in parts)
        and all(character.isprintable() for character in relative),
        422, "invalid_tool_resource", "Tool resource path is invalid",
    )


def create_grant(connection, actor, task_id, user_id, tool_id, actions, resources, expires_at, timeout_seconds):
    require(actor["role"] == "head")
    task = task_for(connection, actor, task_id)
    user = get(connection, "user", user_id)
    policy = TOOL_POLICIES.get(tool_id)
    require(policy, 422, "unknown_tool", "Tool is not in the fixture allowlist")
    require(task["active"] and user and user["active"] and user_id in task["assignees"],
            422, "invalid_assignment", "User must be assigned to an active task")
    require(set(actions) and set(actions) <= set(policy["actions"]), 422, "invalid_tool_action", "Action is outside the tool allowlist")
    require(1 <= timeout_seconds <= policy["max_timeout_seconds"], 422, "invalid_timeout", "Timeout exceeds the tool limit")
    require(now() < expires_at <= now() + timedelta(days=1), 422, "invalid_expiry", "Tool grant must expire within one day")
    require(resources and len(resources) <= 20, 422, "invalid_tool_resource", "Grant must name one to twenty resources")
    for resource in resources:
        validate_resource(task_id, resource)
    item = add(connection, "tool_grant", {
        "task": task_id, "user": user_id, "tool_id": tool_id, "actions": actions,
        "resources": resources, "expires_at": expires_at.isoformat(),
        "timeout_seconds": timeout_seconds, "issued_by": actor["id"], "state": "active",
    })
    record(connection, actor["id"], "tool.grant.create", item["id"], project=task["project"])
    return item


def authorize_mock_action(connection, actor, task_id, tool_id, action, resource, timeout_seconds,
                          approval_id=None):
    task = task_for(connection, actor, task_id)
    require(actor["id"] in task["assignees"] and task["active"])
    policy = TOOL_POLICIES.get(tool_id)
    require(policy and action in policy["actions"], 403, "tool_action_denied", "Tool action is not approved")
    validate_resource(task_id, resource)
    require(1 <= timeout_seconds <= policy["max_timeout_seconds"], 422, "invalid_timeout", "Timeout exceeds the tool limit")
    grant = next((item for item in reversed(list_records(connection, "tool_grant"))
                  if item["task"] == task_id and item["user"] == actor["id"]
                  and item["tool_id"] == tool_id and item["state"] == "active"
                  and action in item["actions"] and resource in item["resources"]
                  and now() < datetime.fromisoformat(item["expires_at"])
                  and timeout_seconds <= item["timeout_seconds"]), None)
    require(grant, 403, "tool_grant_required", "No active grant covers this tool action and resource")

    if not policy["external_write"]:
        require(approval_id is None, 422, "unexpected_approval", "This read action does not accept a write approval")
        record(connection, actor["id"], "tool.action.authorized_mock", tool_id, project=task["project"])
        return {"state": "authorized_mock", "tool_id": tool_id, "action": action,
                "resource": resource, "timeout_seconds": timeout_seconds, "executed": False}

    if approval_id is None:
        action_request = add(connection, "tool_action", {
            "task": task_id, "project": task["project"], "actor": actor["id"],
            "grant": grant["id"], "tool_id": tool_id, "action": action, "resource": resource,
            "timeout_seconds": timeout_seconds, "state": "pending_approval", "version": 1,
            "expires_at": (now() + timedelta(minutes=15)).isoformat(),
        })
        record(connection, actor["id"], "tool.action.request_approval", action_request["id"],
               project=task["project"])
        return {"state": "pending_approval", "approval_id": action_request["id"], "executed": False}

    action_request = get(connection, "tool_action", approval_id)
    require(
        action_request and action_request["state"] == "approved"
        and action_request["actor"] == actor["id"] and action_request["task"] == task_id
        and action_request["grant"] == grant["id"] and action_request["tool_id"] == tool_id
        and action_request["action"] == action and action_request["resource"] == resource
        and action_request["timeout_seconds"] == timeout_seconds
        and now() < datetime.fromisoformat(action_request["expires_at"]),
        403, "tool_approval_required", "A current approval for this exact action is required",
    )
    record(connection, actor["id"], "tool.action.authorized_mock", approval_id, project=task["project"])
    return {"state": "authorized_mock", "tool_id": tool_id, "action": action,
            "resource": resource, "timeout_seconds": timeout_seconds,
            "approval_id": approval_id, "executed": False}


def decide_action(connection, actor, action_id, decision, reason, expected_version):
    require(actor["role"] == "head")
    item = get(connection, "tool_action", action_id)
    require(item, 404, "not_found", "Tool action not found")
    require(item["actor"] != actor["id"])
    require(item["state"] == "pending_approval", 409, "already_decided", "Tool action already has a decision")
    require(item["version"] == expected_version, 409, "stale_version", "Tool action version changed")
    require(now() < datetime.fromisoformat(item["expires_at"]),
            409, "expired", "Tool action approval expired")
    result = replace(connection, "tool_action", {
        **item, "state": decision, "reason": reason, "approver": actor["id"],
        "decided_at": now().isoformat(), "version": item["version"] + 1,
    })
    record(connection, actor["id"], f"tool.action.{decision}", action_id, project=item["project"])
    return {"id": result["id"], "state": result["state"], "version": result["version"], "executed": False}
