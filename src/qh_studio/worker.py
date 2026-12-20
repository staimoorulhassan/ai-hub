from datetime import datetime
import logging
from time import sleep

from sqlalchemy.exc import OperationalError

from qh_studio.assets.service import scan_quarantined
from qh_studio.config import Settings
from qh_studio.db import Database, add, get, list_records, now, replace
from qh_studio.jobs import service
from qh_studio.providers.mock import render
from qh_studio.reporting.alerts import refresh


def heartbeat(connection, status):
    stamp = {"seen_at": now().isoformat()}
    for key, data in (("worker", stamp), ("scanner", {**stamp, "status": status})):
        current = get(connection, "component", key)
        if current:
            replace(connection, "component", {**current, **data})
        else:
            add(connection, "component", data, key=key)


def run_once(database, settings):
    def scanning():
        with database.transaction(write=True) as connection:
            heartbeat(connection, "scanning")

    scanned, scanner_status = scan_quarantined(
        database, settings.asset_dir, settings.malware_scanner, on_scan=scanning
    )
    with database.transaction(write=True) as connection:
        reconciled = False
        heartbeat(connection, scanner_status)
        refresh(connection)
        for item in list_records(connection, "job"):
            if item["state"] == "submitted" and now() >= datetime.fromisoformat(item["reconcile_after"]):
                service.finish(connection, settings, item, "unknown")
                reconciled = True
        job = next((item for item in list_records(connection, "job") if item["state"] == "dispatching"), None)
        if job is None:
            job = service.claim(connection)
    if job is None:
        return scanned or reconciled
    with database.transaction(write=True) as connection:
        job = service.begin_transmission(connection, job["id"])
    if job is None:
        return True

    outcome = job["parameters"]["outcome"]
    output = render(job["modality"], job["prompt"]) if outcome == "succeeded" else None
    with database.transaction(write=True) as connection:
        service.finish(connection, settings, get(connection, "job", job["id"]), outcome, output)
    return True


def main():
    settings = Settings.from_env()
    database = Database(settings.database_url)
    try:
        while True:
            try:
                worked = run_once(database, settings)
            except OperationalError:
                logging.getLogger(__name__).warning("Database unavailable; pausing mock dispatch")
                sleep(5)
            else:
                if not worked:
                    sleep(1)
    finally:
        database.engine.dispose()


if __name__ == "__main__":
    main()
