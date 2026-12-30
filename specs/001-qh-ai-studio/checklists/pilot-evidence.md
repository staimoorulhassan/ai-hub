# Mock prototype and pilot evidence

The unit, PostgreSQL integration, acceptance and OpenAPI contract suite passed 35 tests. Chrome at 390 pixels completed the request, proposal, approval, sample generation, submission and review workflow locally. All seven deployed accounts authenticated and signed out over HTTPS. Non-head roles received 403 on the user directory. The recorded Bandit scan predates the ClamAV adapter and individual accounts.

| Target | Prototype evidence | Open for pilot |
| --- | --- | --- |
| NFR-01 Security | Bandit scanned 1,729 lines across application and migrations with no findings. detect-secrets found no secrets after excluding a manifest verified to contain only SHA-256 file digests. pip-audit reported no known vulnerabilities in locked runtime dependencies. Authorization tests passed. | Owner review and scans of the deployment environment. |
| NFR-02 Isolation | Tests denied cross-project task and asset retrieval, unauthorized procurement, unapproved tool actions, path traversal and restricted input. Fixture credentials remain server-side. | Review live identity and provider boundaries. |
| NFR-03 Financial correctness | PostgreSQL tests covered allocation and user cap races, atomic batch rollback, duplicate decisions and callbacks, and settled versus pending billing. | Complete the overlapping-scope matrix and confirm actual rates, limits and conversions. |
| NFR-04 Performance | Local API sample across `/v1/me`, `/v1/tasks` and `/v1/models` returned HTTP 200 for 100 requests from five simultaneous fixture users. p95 was 89.8 ms and maximum was 97.0 ms. | Exercise the full named cohort and deployment topology with an agreed workload. |
| NFR-05 Reliability | Tests covered durable dispatch intent, restart recovery, expiry, emergency pause, unknown outcome, callback replay and idempotent batches. | Complete restart coverage at each boundary and measure office-hours availability. |
| NFR-06 Recovery | Isolated PostgreSQL binary COPY plus private asset restore reproduced one settled attempt, ledger entry and generated asset. | Measure RPO and RTO under the agreed failure scenarios and validate scheduled encrypted backups. |
| NFR-07 Auditability | Tests checked denial events, redaction and scoped exports. A database trigger rejects updates and deletes on audit rows. | Verify complete event coverage and production audit privileges. |
| NFR-08 Privacy | Private assets and scoped downloads. Simulated ClamAV results covered clearance, rejection and retry. A fixture worker cannot clear uploads marked as requiring ClamAV. Restricted inputs are rejected at job creation. | Validate retention and deletion, encryption, hosting policy and detection with an installed scanner before live uploads. |
| NFR-09 Usability | Chromium completed fixture sign-in, task and video model selection, generation and download at a 390-pixel viewport. | Run a pilot usability exercise with the approved cohort. |
| NFR-10 Maintainability | Locked dependencies, OpenAPI schemas for fixture tool permissions, recommendations and batches, reversible Alembic migrations, reproducible PostgreSQL tests and operations guide. | Confirm CI and deployment packaging. |
| NFR-11 Accessibility | Chromium verified keyboard sign-in and generation, status text and no horizontal overflow at 390 pixels. | Complete a full keyboard, assistive technology and contrast review. |
| NFR-12 Localization | API records use timezone-aware timestamps and explicit price currency and attempt units. | Add PKT display where the UI exposes dated records and validate with users. |

## Subsequent-release mock evidence

During simulated ClamAV scans, a separate PostgreSQL connection acquired the policy lock without waiting. With a simulated clock, health reported an active scan after 12 seconds and an unavailable worker and scanner after 26 seconds. Completed scan results expired after the normal 10-second heartbeat window.

The fixture coding policy requires an exact task, user, action and resource grant with a ten-second maximum timeout. Network and terminal access are disabled. External writes require a distinct, versioned head decision. The mock returns authorization status and performs no tool execution.

Model recommendations explain modality fit, input classification, connection availability, known per-attempt price and remaining attempt budget. Tests confirmed that suggestions do not change allocations or model state. One-task batches accept at most ten jobs and reserve all attempts atomically.

## Live activation decisions

All decisions below require owner confirmation before live activation.

- [ ] Canonical identity, strong authentication, roster, roles and task mapping.
- [ ] Provider API and license eligibility, intended users, data handling and hosting region.
- [ ] Approved budgets, ceilings, prices, currency and unit conversion rules.
- [ ] Approved model capabilities, format requirements and retry policy.
- [ ] Storage, privacy, asset review and backup integrations.
- [ ] Hosting, incident duties and operational targets.
- [ ] Existing QH stabilization and integration acceptance evidence.

