from pathlib import Path

from alembic import command
from alembic.config import Config
import shutil
from uuid import uuid4

import psycopg
from psycopg import sql
from sqlalchemy.engine import make_url

from qh_studio.db import Database, get
from qh_studio.worker import run_once
from test_generation import enqueue, grant, payload


def test_isolated_restore_preserves_ledger_and_assets(studio, sign_in, tmp_path, monkeypatch):
    app, _ = studio
    task = grant(sign_in, 1)
    employee = sign_in("employee")
    job = enqueue(employee, payload(task), "restore").json()["id"]
    assert run_once(app.state.db, app.state.settings)
    before = employee.get(f"/v1/jobs/{job}").json()

    url = make_url(app.state.settings.database_url)
    backup = tmp_path / "studio-records.copy"
    restored_assets = tmp_path / "restored-assets"
    restore_name = "studio_restore_" + uuid4().hex
    def dsn(address):
        return address.set(drivername="postgresql").render_as_string(hide_password=False)

    config = Config(str(Path(__file__).resolve().parents[2] / "alembic.ini"))
    restore_url = url.set(database=restore_name)
    with psycopg.connect(dsn(url), autocommit=True) as admin:
        admin.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(restore_name)))
        try:
            with psycopg.connect(dsn(url)) as source, backup.open("wb") as archive:
                with source.cursor().copy("COPY studio_records TO STDOUT (FORMAT BINARY)") as export:
                    for block in export:
                        archive.write(block)
            shutil.copytree(app.state.settings.asset_dir, restored_assets)

            monkeypatch.setenv("QH_DATABASE_URL", restore_url.render_as_string(hide_password=False))
            command.upgrade(config, "head")
            with psycopg.connect(dsn(restore_url)) as target, backup.open("rb") as archive:
                with target.cursor().copy("COPY studio_records FROM STDIN (FORMAT BINARY)") as restore:
                    while block := archive.read(65536):
                        restore.write(block)
            restored = Database(restore_url)
            try:
                with restored.transaction() as connection:
                    reservation = get(connection, "reservation", job)
                    asset = get(connection, "asset", before["asset_id"])
                    entry = get(connection, "ledger", job)
                    assert reservation["state"] == entry["type"] == "settled"
                    assert entry["amount"] == 1
                    assert (restored_assets / asset["digest"]).read_bytes().startswith(b"\x89PNG")
            finally:
                restored.engine.dispose()
        finally:
            monkeypatch.setenv("QH_DATABASE_URL", url.render_as_string(hide_password=False))
            admin.execute(sql.SQL("DROP DATABASE {}").format(sql.Identifier(restore_name)))
