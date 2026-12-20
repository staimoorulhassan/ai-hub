from datetime import datetime

from pydantic import AwareDatetime, BaseModel, Field

from qh_studio.db import add, get, list_records, now, replace
from qh_studio.errors import require
from qh_studio.reporting.audit import record


class TaskSync(BaseModel):
    source_id: str = Field(min_length=1, max_length=128)
    source_version: int = Field(ge=1)
    project: str = Field(min_length=1, max_length=128)
    title: str = Field(min_length=1, max_length=200)
    assignees: list[str]
    reviewers: list[str] = []
    models: list[str] = []
    active: bool = True
    deadline: AwareDatetime | None = None
    formats: list[str] = []
    references: list[str] = []
    priority: str = "normal"
    deliverable_count: int = Field(default=1, ge=1)


def can_view(actor, task):
    return (
        actor["role"] == "head"
        or (actor["role"] == "manager" and task["project"] in actor["projects"])
        or actor["id"] in task["assignees"] + task["reviewers"]
    )


def visible(connection, actor):
    return [task for task in list_records(connection, "task") if can_view(actor, task)]


def task_for(connection, actor, key):
    task = get(connection, "task", key)
    require(task and can_view(actor, task), 404, "not_found", "Task not found")
    return task


def active_for(task, actor, model_id):
    return (
        actor["active"] and actor["id"] in task["assignees"]
        and task["active"] and model_id in task["models"]
        and (task["deadline"] is None or datetime.fromisoformat(task["deadline"]) > now())
    )


def sync(connection, actor, payload):
    data = payload.model_dump(mode="json")
    task = next((item for item in list_records(connection, "task") if item["source_id"] == payload.source_id), None)
    require(actor["role"] == "head" or (
        actor["role"] == "manager" and payload.project in actor["projects"]
        and (not task or task["project"] in actor["projects"])
    ))
    if task and task["source_version"] == payload.source_version and task["source"] == data:
        return task
    require(
        not task or task["source_version"] < payload.source_version,
        409, "sync_conflict", "Source revision conflicts with the canonical task",
    )
    for username in payload.assignees + payload.reviewers:
        user = get(connection, "user", username)
        require(user and payload.project in user["projects"], 422, "invalid_assignment", "Invalid project assignment")
    values = {**data, "source": data}
    result = replace(connection, "task", {**task, **values}) if task else add(connection, "task", values)
    record(connection, actor["id"], "task.sync", result["id"], project=payload.project)
    return result


def seed(connection):
    actor = get(connection, "user", "taimur")
    existing = {task["source_id"] for task in list_records(connection, "task")}
    for project, assignee, reviewers in [("studio", "employee", ["reviewer"]), ("other", "employee-other", [])]:
        source_id = f"fixture:{project}"
        if source_id not in existing:
            sync(connection, actor, TaskSync(
                source_id=source_id, source_version=1, title=f"{project.title()} fixture task",
                project=project, assignees=[assignee], reviewers=reviewers,
                models=["mock-text", "mock-image", "mock-video"],
            ))
