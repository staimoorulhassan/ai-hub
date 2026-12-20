# Implementation Tasks for QH AI Studio

See [specification](spec.md), [plan](plan.md) and [API draft](contracts/openapi.json). Test work follows the acceptance evidence required by the specification.

## Phase 1 — Setup

Prepare the local development environment.

- [x] T001 Pin runtime and development dependencies in pyproject.toml and uv.lock.
- [x] T002 [P] Document local PostgreSQL, loopback settings and private asset paths in README.md.

## Phase 2 — Foundations

Establish shared authorization, persistence and adapter boundaries.

- [x] T003 Configure the API, worker and isolated mock mode in src/qh_studio/app.py and src/qh_studio/worker.py.
- [x] T004 Configure transaction boundaries and reversible migrations in src/qh_studio/db.py and migrations/env.py.
- [x] T005 [P] Implement fixture identities, scoped capabilities, session expiry and revocation in src/qh_studio/identity/service.py.
- [x] T006 [P] Implement canonical task mapping, assignment and replay/conflict handling in src/qh_studio/tasks/service.py.
- [x] T007 [P] Implement scoped append-only audit records and correlation in src/qh_studio/reporting/audit.py.
- [x] T008 Verify login, direct policy denial and sync conflict handling (AT-01, AT-02, AT-19) in tests/integration/test_access.py.

## Phase 3 — US1 Resource onboarding

Verify and approve a fixture connection, deny unverified use, and prove credentials stay server-side.

- [x] T009 [US1] Define catalog, verification and procurement schemas in src/qh_studio/api/catalog.py and specs/001-qh-ai-studio/contracts/openapi.json.
- [x] T010 [US1] Implement connection states, capabilities, prices and secret references in src/qh_studio/catalog/service.py.
- [x] T011 [US1] Implement scoped approval, expiry, procurement activation and decision history in src/qh_studio/approvals/service.py.
- [x] T012 [US1] Verify unavailable models, unknown pricing and denied procurement (AT-10, AT-18) in tests/acceptance/test_catalog.py.

## Phase 4 — US2 Task-based production

Run an authorized fixture task from approved allocation to retrievable output.

- [x] T013 [US2] Specify allocation, balance, job and asset payloads in specs/001-qh-ai-studio/contracts/openapi.json.
- [x] T014 [US2] Implement project manager proposals, Taimur approval and atomic multi-scope reservations in src/qh_studio/ledger/service.py.
- [x] T015 [US2] Implement persistent dispatch attempts, reauthorization, idempotent settlement and unknown billing recovery in src/qh_studio/jobs/service.py.
- [x] T016 [US2] Implement deterministic text, image and video adapters in src/qh_studio/providers/mock.py.
- [x] T017 [US2] Implement private assets, upload validation, classification and scoped downloads in src/qh_studio/assets/service.py.
- [x] T018 [US2] Implement task and generation routes in src/qh_studio/api/jobs.py after specifying their payloads and response types in specs/001-qh-ai-studio/contracts/openapi.json.
- [x] T019 [US2] Verify cap races, billed attempts, timeout, replay, restricted inputs, restart, headless modality outputs and revocation/expiry on both sides of the dispatch-intent commit (AT-03 through AT-07, AT-14, AT-15, AT-20) in tests/acceptance/test_generation.py.
- [x] T020 [US2] Build authorized Studio screens in src/qh_studio/templates/studio.html after backend acceptance checks pass, then verify the employee workflow (AT-20) in tests/acceptance/test_studio.py.

## Phase 5 — US3 Additional credits

Verify pending and rejected requests grant zero balance and approved requests add exactly the granted amount.

- [x] T021 [US3] Add extra-credit proposal and decision schemas in src/qh_studio/api/allocations.py and specs/001-qh-ai-studio/contracts/openapi.json.
- [x] T022 [US3] Implement approved allocation adjustments, expiry and decision audit in src/qh_studio/ledger/service.py.
- [x] T023 [US3] Verify duplicate approvals, self-grant denial and allocation expiry with queued and submitted jobs (AT-08) in tests/acceptance/test_allocations.py.

## Phase 6 — US4 Financial visibility

Compare invoices, observed usage and unknown amounts and trigger a renewal alert.

- [x] T024 [US4] Implement subscription, invoice, renewal and idle reporting in src/qh_studio/reporting/finance.py.
- [x] T025 [US4] Implement permission-scoped dashboards and in-app alerts in src/qh_studio/reporting/dashboards.py and src/qh_studio/reporting/alerts.py.
- [x] T026 [US4] Verify alert delivery, variance, unknown usage and scoped exports (AT-11, AT-13) in tests/acceptance/test_finance.py.

## Phase 7 — US5 Output review

Submit a version, request revision and export only the approved version under authorized workflow.

- [x] T027 [US5] Define review and export schemas in src/qh_studio/api/reviews.py and specs/001-qh-ai-studio/contracts/openapi.json.
- [x] T028 [US5] Implement version-bound submissions, review and export in src/qh_studio/assets/review.py.
- [x] T029 [US5] Verify scope, immutable history and chargeable revisions (AT-12) in tests/acceptance/test_reviews.py.

## Phase 8 — US6 Incident controls

Revoke access with work queued and with a dispatch outcome unknown, and verify audit visibility.

- [x] T030 [US6] Implement emergency controls and component health in src/qh_studio/api/operations.py.
- [x] T031 [US6] Implement cancellation and pending-reservation handling for revocation races in src/qh_studio/jobs/service.py.
- [x] T032 [US6] Verify revocation, outage refusal and redacted audit reporting (AT-09, AT-13, AT-17) in tests/acceptance/test_incidents.py.

## Phase 9 — US7 Approved coding tools

Subsequent release. Verify a scoped tool action and deny an unapproved external write.

- [x] T033 [US7] Specify vetted tool permissions, isolation, timeout and approval in src/qh_studio/tools/policy.py and specs/001-qh-ai-studio/contracts/openapi.json.
- [x] T034 [US7] Verify tool authorization and denial (AT-14) in tests/acceptance/test_tool_policy.py.

## Phase 10 — US8 Model recommendations

Subsequent release. Verify explanations and confirm suggestions grant no capability or budget.

- [x] T035 [US8] Implement constrained recommendations and policy-governed advanced workflows in src/qh_studio/catalog/recommendations.py.
- [x] T036 [US8] Verify task fit, sensitivity, availability, budget and absence of side effects in tests/acceptance/test_recommendations.py.

## Phase 11 — Release verification

Collect pilot evidence against the specification.

- [x] T037 Record accessibility, load, scan, recovery and privacy evidence against NFR-01 through NFR-12 in specs/001-qh-ai-studio/checklists/pilot-evidence.md.
- [x] T038 Document rollback and prove isolated backup restoration (AT-16) in docs/studio-operations.md.
- [ ] T039 Record authorized live identity, provider eligibility, budgets, storage, hosting and integration decisions before live activation in specs/001-qh-ai-studio/checklists/pilot-evidence.md.

## Dependencies and parallel work

Setup precedes foundations. The identity, task mapping and audit modules can proceed in parallel after configuration and persistence are available. US1 precedes US2. US3, US4 and US5 build on US2 and can proceed in parallel, with US3 validating the shared ledger. US6 can proceed alongside US3–US5 once the dispatch and ledger interfaces stabilize. Coordinate shared API contract edits by merging each story's schemas in dependency order. US7 and US8 follow the pilot and can proceed independently after their shared policy interfaces stabilize.

## Delivery strategy

Demonstrate the first standalone increment with US1 and mock fixtures. The first usable generation increment adds US2 with concurrent budget enforcement and durable jobs. Complete US3–US6 and release verification before live activation. Later release work stays behind the existing approval and pilot boundaries.

## Mock implementation evidence

The [prototype evidence](checklists/pilot-evidence.md) records the executed tests, browser check, local latency sample, dependency scan and restore exercise.

- T017 includes bounded UTF-8 validation, quarantine, fixture or ClamAV scanning, classification and scoped downloads. Verification with an installed scanner remains open before live uploads.
- T019 includes allocation and user cap races, restricted inputs, deterministic modality outputs, billed failure, uncertain billing, callback replay, restart recovery, timeout and revocation or expiry before and after transmission.
- T024 includes synthetic invoices, settled usage, unknown billing, renewal alerts and period-scoped usage coverage for idle candidates.
- T033 and T034 provide a task-scoped fixture tool grant, timeout and separate write approval. Actions return authorization evidence only. The mock does not execute coding tools or MCP calls.
- T035 and T036 provide explained model recommendations and one-task atomic batches. Failed batches leave no reservations.
- T037 records prototype checks. T039 remains open for owner decisions before live activation.
