from hashlib import sha256
from pathlib import Path
from shutil import move

from qh_studio.db import add, get
from qh_studio.errors import StudioError, require
from qh_studio.reporting.audit import record
from qh_studio.tasks.service import task_for
from qh_studio.assets.malware import ScannerUnavailable, scan_with_clamav


def store(connection, directory: Path, task, actor, data, media_type, classification, *, job=None,
          trusted_output=False, require_clamav=False):
    digest = sha256(data).hexdigest()
    directory.mkdir(parents=True, exist_ok=True)
    quarantine_dir = directory / "quarantine"
    path = directory / digest if trusted_output else quarantine_dir / digest
    if not trusted_output:
        quarantine_dir.mkdir(parents=True, exist_ok=True)
    if path.exists():
        require(path.read_bytes() == data, 503, "asset_integrity", "Stored asset failed integrity check")
    else:
        from tempfile import NamedTemporaryFile

        with NamedTemporaryFile(dir=directory, delete=False) as temporary:
            temp_path = Path(temporary.name)
            temporary.write(data)
        try:
            temp_path.replace(path)
        finally:
            temp_path.unlink(missing_ok=True)
    asset = add(connection, "asset", {
        "task": task["id"], "owner": actor, "job": job, "digest": digest, "size": len(data),
        "media_type": media_type, "classification": classification, "version": 1,
        "scan_status": "trusted_output" if trusted_output else "quarantined",
        "require_clamav": require_clamav,
    })
    record(connection, actor, "asset.create", asset["id"], project=task["project"])
    return asset


def access(connection, actor, key):
    asset = get(connection, "asset", key)
    require(asset, 404, "not_found", "Asset not found")
    task_for(connection, actor, asset["task"])
    require(asset.get("scan_status") in {"cleared", "trusted_output"}, 409, "asset_quarantined",
            "Asset is not available until validation completes")
    return asset


def safe_text(data):
    require(0 < len(data) <= 65536, 422, "invalid_upload", "Text must contain 1 to 65536 bytes")
    try:
        decoded = data.decode("utf-8")
    except UnicodeDecodeError:
        decoded = ""
    require(decoded and all(ch.isprintable() or ch in "\r\n\t" for ch in decoded),
            422, "unsafe_upload", "Only printable UTF-8 fixture text is accepted")
    return data


def mock_scan(data):
    safe_text(data)
    require(b"EICAR-STANDARD-ANTIVIRUS-TEST-FILE" not in data, 422, "unsafe_upload",
            "The fixture scanner rejected a known test signature")


def scan_quarantined(database, directory: Path, scanner: Path | None = None, *, on_scan=None):
    from qh_studio.db import list_records, replace

    processed = False
    scanner_status = "fixture_only" if scanner is None else "configured"
    quarantine_dir = directory / "quarantine"
    with database.transaction() as connection:
        candidates = list_records(connection, "asset")
    for asset in candidates:
        if asset.get("scan_status", "quarantined") != "quarantined":
            continue
        if scanner is None and asset.get("require_clamav"):
            scanner_status = "unavailable"
            continue
        source = quarantine_dir / asset["digest"]
        target = directory / asset["digest"]
        path = source if source.exists() else target
        try:
            data = path.read_bytes()
        except OSError:
            data = None
        if data is None or sha256(data).hexdigest() != asset["digest"]:
            continue
        scan_mode = "fixture_signature" if scanner is None else "clamav"
        rejection = None
        try:
            if scanner is None:
                mock_scan(data)
            else:
                safe_text(data)
                if on_scan:
                    on_scan()
                if scan_with_clamav(scanner, path) == "infected":
                    rejection = "scanner_rejected"
                scanner_status = "ready"
        except StudioError as exc:
            rejection = exc.code
        except ScannerUnavailable:
            scanner_status = "unavailable"
            break
        # Another worker may have finished while the scanner was running.
        with database.transaction(write=True) as connection:
            if get(connection, "asset", asset["id"]) != asset:
                continue
            try:
                if path.read_bytes() != data:
                    continue
            except OSError:
                continue
            if rejection:
                replace(connection, "asset", {**asset, "scan_status": "rejected", "scan_mode": scan_mode})
                record(connection, asset["owner"], "asset.scan_rejected", asset["id"], outcome=rejection)
            else:
                if target.exists():
                    require(target.read_bytes() == data, 503, "asset_integrity", "Stored asset failed integrity check")
                    source.unlink(missing_ok=True)
                else:
                    move(str(source), str(target))
                replace(connection, "asset", {**asset, "scan_status": "cleared", "scan_mode": scan_mode})
                record(connection, asset["owner"], "asset.scan_cleared", asset["id"])
        processed = True
        if scanner is not None:
            break
    return processed, scanner_status
