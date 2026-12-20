from dataclasses import replace
from datetime import timedelta
from types import SimpleNamespace

import pytest
from sqlalchemy import select

from qh_studio.db import get, now, policy
from qh_studio.worker import run_once


@pytest.mark.parametrize("code, expected", [(0, "cleared"), (1, "rejected")])
def test_required_scanner_retries_without_fixture_fallback(studio, sign_in, monkeypatch, tmp_path, code, expected):
    app, _ = studio
    fixture = app.state.settings
    scanner = tmp_path / "clamscan.exe"
    scanner.touch()
    app.state.settings = replace(fixture, malware_scanner=scanner)
    client = sign_in("employee")
    task = client.get("/v1/tasks").json()[0]["id"]
    asset = client.post("/v1/assets", json={
        "task_id": task, "data": "dGV4dA==", "classification": "public",
    }).json()
    path = f"/v1/assets/{asset['id']}/download"
    assert client.get("/v1/health").json()["scanner"] == "unavailable"
    assert not run_once(app.state.db, fixture)
    assert client.get(path).status_code == 409
    results = iter([2, code])

    def scan(*args, **kwargs):
        with app.state.db.transaction() as connection:
            connection.execute(select(policy).with_for_update(nowait=True)).one()
        with monkeypatch.context() as clock:
            clock.setattr("qh_studio.api.operations.now", lambda: now() + timedelta(seconds=12))
            health = client.get("/v1/health").json()
            assert (health["worker"], health["scanner"]) == ("ready", "scanning")
            clock.setattr("qh_studio.api.operations.now", lambda: now() + timedelta(seconds=26))
            health = client.get("/v1/health").json()
            assert health["worker"] == health["scanner"] == "unavailable"
        return SimpleNamespace(returncode=next(results))

    monkeypatch.setattr("qh_studio.assets.malware.subprocess.run", scan)
    assert not run_once(app.state.db, app.state.settings)
    assert client.get("/v1/health").json()["scanner"] == "unavailable"
    assert client.get(path).status_code == 409
    assert run_once(app.state.db, app.state.settings)
    assert client.get("/v1/health").json()["scanner"] == "ready"
    monkeypatch.setattr("qh_studio.api.operations.now", lambda: now() + timedelta(seconds=12))
    assert client.get("/v1/health").json()["scanner"] == "unavailable"
    with app.state.db.transaction() as connection:
        item = get(connection, "asset", asset["id"])
    assert (item["scan_status"], item["scan_mode"]) == (expected, "clamav")
    assert client.get(path).status_code == (200 if code == 0 else 409)
