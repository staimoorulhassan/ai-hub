# Mock Studio operations

## Individual accounts

For a fresh public deployment, wait for the API to seed accounts. From a private root shell, use a new file with restrictive permissions and prevent accidental overwrites.

```sh
umask 077
set -C
docker exec qh-studio-app python -m qh_studio.provision > /root/qh-studio-accounts.txt
```

Provisioning skips existing individual credentials and revokes sessions for newly provisioned users. Only share each user's own initial password privately. Change it under **Account**. The initial file does not track later changes. Retire the file after handoff. The public API ignores the shared fixture password for authentication.

Run the API and worker with the same database and private asset settings. The API binds to loopback. The worker polls PostgreSQL and never calls a paid provider. If the database becomes unavailable, stop accepting new work and restore database access before restarting the worker.

## Backup and restore

1. Stop writers while collecting the prototype backup. Create a custom archive using `pg_dump -Fc` and copy the private asset directory at the same checkpoint. Keep the database archive and asset directory under the same backup identity.
2. Create a separate empty database with a separate asset directory. Restore the archive with `pg_restore --exit-on-error` and copy the saved assets into that directory.
3. Run the restored API in mock mode. Compare jobs, reservations, settlement entries and asset digests with the backup checkpoint. Review every pending reservation and reconcile the mock dispatch outcome before releasing a credit.
4. Run `pytest tests/acceptance/test_restore.py` with `QH_TEST_DATABASE_URL` configured to repeat the isolated restore exercise using PostgreSQL binary COPY and fresh migrations. The test login needs permission to create a disposable database.

## Rollback

Stop the worker and API, preserve the database and private assets, and identify the previous application revision. Run `alembic downgrade <revision>` on a restored clone first. Revision `0001` retains business records while removing the append-only trigger and canonical source index introduced in revision `0002`. Downgrading to `base` drops Studio records. For a data-losing rollback, restore the validated checkpoint into a separate database and reconcile pending dispatches before switching the API and worker.

## Pending billing

A queued job can release its reservation on cancellation. A job with uncertain transmission remains pending until the authorized mock callback or head reconciliation records an outcome. Preserve the originating job, attempt and price snapshot when verifying settlement.
## Quarantined uploads

The worker normally processes one ClamAV verdict per cycle before checking the job queue. Other requests can write to PostgreSQL during the scan. The worker checks the asset record and file again before applying the verdict. The heartbeat expires after 10 seconds. During an active scan the API allows an additional 15 seconds for the scanner timeout.

Employee uploads accept up to 65,536 bytes of printable UTF-8 text. The worker checks the digest and text format before scanning. Only cleared uploads can be downloaded or attached to jobs. Generated mock outputs enter storage as trusted adapter output.

By default the worker checks for a fixture signature. To use ClamAV, set `QH_MALWARE_SCANNER` to the absolute path of `clamscan` in both processes and restart them. Uploads received while the API requires ClamAV retain that requirement even if the worker starts without it. Previously cleared files are not rescanned.

The worker clears files on exit code 0 and rejects them on 1. Other codes, startup failures and the 15-second timeout leave the upload quarantined for retry. Check the executable permissions and signature database if retries persist.

Check `GET /v1/health` alongside the worker heartbeat. The scanner field reports `fixture_only` for fixture mode, `configured` when ClamAV is idle, `scanning` during a scan and `ready` when ClamAV returned a verdict in the latest cycle. A missing or expired heartbeat, conflicting scanner modes or a scanner failure produces `unavailable`. Before live use, verify a clean upload and an approved antivirus test file with current signatures. Record the asset outcomes and scanner version.

## Fixture coding actions and recommendations

The fixture tool catalog reports its task path scope, action allowlist, disabled network and terminal access, and ten second timeout ceiling at `GET /v1/tools/policy`. The AI head grants one assigned user exact resource paths and actions through `POST /v1/tools/grants`, with a maximum one day grant lifetime. Tool actions return mock authorization evidence only. A write request creates a separate, expiring approval record. Approval authorizes the exact task, grant, resource, action and timeout, and still does not execute a write.

The task recommendation endpoint accepts modality, input classification and an optional per-attempt price ceiling. It considers the task model allowlist, model data policy, active connection, known price and remaining attempt budget. It does not update allocations, approvals, model state or connections.

`POST /v1/jobs/batches` accepts one to ten generation requests for one task. All job reservations and the batch idempotency record commit in one database transaction. If any item fails authorization or budget checks, the batch leaves no partial reservation.
