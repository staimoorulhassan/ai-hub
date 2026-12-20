from qh_studio.assets.service import access
from qh_studio.db import add, get, list_records, now
from qh_studio.errors import require
from qh_studio.reporting.audit import record
from qh_studio.tasks.service import task_for


def submit(connection, actor, asset_id):
    asset = access(connection, actor, asset_id)
    task = task_for(connection, actor, asset["task"])
    require(actor["id"] in task["assignees"] and asset["owner"] == actor["id"] and task["active"])
    prior = next((item for item in list_records(connection, "submission") if item["asset"] == asset_id), None)
    if prior:
        return prior
    submission = add(connection, "submission", {
        "asset": asset_id, "task": task["id"], "version": asset["version"],
        "author": actor["id"], "time": now().isoformat(),
    })
    record(connection, actor["id"], "submission.create", submission["id"], project=task["project"])
    return submission


def scoped(connection, actor, key):
    submission = get(connection, "submission", key)
    require(submission, 404, "not_found", "Submission not found")
    return submission, task_for(connection, actor, submission["task"])


def decide(connection, actor, key, decision, reason):
    submission, task = scoped(connection, actor, key)
    require(actor["id"] in task["reviewers"] and actor["id"] != submission["author"])
    require(not get(connection, "review", key), 409, "already_reviewed", "This version has already been reviewed")
    item = add(connection, "review", {
        "submission": key, "asset": submission["asset"], "reviewer": actor["id"],
        "decision": decision, "reason": reason, "time": now().isoformat(),
    }, key=key)
    record(connection, actor["id"], f"review.{decision}", key, project=task["project"])
    return item


def export(connection, actor, key):
    submission, _ = scoped(connection, actor, key)
    review = get(connection, "review", key)
    require(review and review["decision"] == "approved" and review["asset"] == submission["asset"],
            409, "not_approved", "This asset version is not approved for export")
    return {"asset_id": submission["asset"], "version": submission["version"],
            "download_url": f"/v1/assets/{submission['asset']}/download"}
