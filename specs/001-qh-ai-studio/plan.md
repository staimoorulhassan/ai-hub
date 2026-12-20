# Implementation Plan — QH AI Studio

**Branch** `001-qh-ai-studio`  
**Date** 2026-12-19  
**Specification** [Studio requirements](spec.md)

## Summary

Build a modular Python application and a separate worker in this repository. First demonstrate F01–F05 through backend contracts and deterministic mock providers. Add the employee studio and role dashboards after authorization, accounting and recovery tests pass. The existing QH system retains canonical task ownership.

## Technical Context

**Language/Version**: Python 3.11 or newer, following pyproject.toml.  
**Primary Dependencies**: Proposed FastAPI, Pydantic, SQLAlchemy, Alembic and psycopg. Resolve compatible versions and commit a lockfile during implementation.  
**Storage**: PostgreSQL for transactional records and durable jobs. Private local files for prototype assets, accessed through authorized application endpoints.  
**Testing**: pytest, HTTP contract tests, PostgreSQL integration tests and deterministic mock adapters.  
**Target Platform**: Windows development with a dedicated test database. Deployment platform remains a live-pilot decision.  
**Project Type**: Modular backend, worker and later server-rendered studio.  
**Performance Goals**: Proposed 12 named users, 5 concurrently active users and metadata p95 at most 2 seconds. Measure provider latency separately.  
**Constraints**: Mock integrations initially, public/synthetic external pilot inputs, existing task ownership, explicit spending approval, backend authorization and durable financial history.  
**Scale/Scope**: F01–F08 pilot delivery, with F09 subsequent work.

## Constitution Check

The repository constitution records the nine QH principles as a version 1.0.0 draft. The checks below apply to that draft. Formal ratification remains outstanding.

| Principle | Design evidence |
| --- | --- |
| Secure defaults | Resource authorization at each entry point and dispatch, scoped identities and protected asset retrieval |
| Task-first usage | Every job references an active task, assignment, model permission and allocation |
| Financial integrity | Transactional reservations and unique settlement events |
| Human authority | Project manager proposes initial allocations, Taimur approves |
| Privacy and traceability | Restricted content access, redacted events and classified input |
| Vendor compliance | Adapter eligibility review before live activation |
| Backend first | Contract and transaction tests precede production UI |
| Operational resilience | Durable dispatch records, reconciliation, migrations and restore exercise |
| Evidence-driven quality | Feature requirement IDs linked to tests and pilot evidence |

Pre-design and post-design review both satisfy these provisional checks. Constitution approval and live integration evidence remain tracked dependencies.

## Project Structure

Documentation resides beside this plan in research.md, data-model.md, contracts/openapi.json and quickstart.md.

Planned implementation layout follows.

```text
src/qh_studio/
  app.py
  api/
  identity/
  tasks/
  catalog/
  approvals/
  ledger/
  jobs/
  providers/
  assets/
  reporting/
  templates/
  worker.py
migrations/
tests/
  unit/
  contract/
  integration/
  acceptance/
```

Keep policy and ledger operations in shared services used by both routes and workers. Add abstractions only for identity, canonical tasks, provider execution and asset storage boundaries.

## Transaction and execution design

Reserve all applicable organization, provider, project, task and user limits in one transaction, locking rows in stable identifier order. Include the idempotency record, job, audit event and durable dispatch item in that transaction. Use integer quantities or decimal quantities with explicit units and decimal currency amounts. Persist the price and conversion versions used.

Before claiming dispatch, lock the job and revalidate assignment, user, task, allocation expiry and model status. Serialize revocation and expiry against this transition. The commit of dispatch intent is the cutoff and makes the job dispatching. Revocation or expiry that wins before this commit prevents dispatch. If the worker observes either after the commit and can prove transmission has not begun, it cancels and releases the reservation. Otherwise it retains the reservation until reconciliation confirms the outcome. Never hold a database transaction open across a provider call.

A crash after dispatch begins can leave an uncertain external outcome. Reconcile using provider correlation or documented idempotency support. Retain the reservation and prohibit blind resubmission where the provider cannot establish the outcome. Unique provider-event and settlement constraints prevent repeated callbacks from creating another debit.

Revoked user access and expired allocations cancel undispatched work. Release its reservation only after confirmed non-submission. Already submitted or uncertain work retains its reservation until reconciliation. Restored user access requires a fresh request.

## Delivery sequence and verification

| Slice | Work | Required evidence |
| --- | --- | --- |
| F01–F02 | Mock identity/task adapters, permissions, catalog, procurement and approvals | AT-01, 02, 09, 10, 18, 19 |
| F03 | Allocation approval, multidimensional reservation and ledger | AT-03 through 08, 13 |
| F04 | Mock provider, durable jobs and reconciliation | AT-06, 07, 09, 10, 15, 17 |
| F05 | Text/image/video mock assets, scoped download, versioned review | AT-05, 12, 14, 20 |
| F06–F07 | Accessible studio, scoped dashboards, in-app alerts and finance | AT-01, 11, 12, 13, 18, 20 |
| F08 | Operational documentation, restore, rollback and authorized live pilot | AT-13, 15, 16, 17, 20 |
| F09 | Advanced workflows and approved tools | Separate subsequent delivery under existing policy |

Tests include two simultaneous requests for one remaining attempt, overlapping limits, duplicate decisions and callbacks, changed idempotency payload, restart at every dispatch boundary, revocation/expiry races, cross-project retrieval, unsafe files and mixed permitted/restricted input. Mock providers must have no route to paid vendor calls.

## Open live-pilot dependencies

Confirm canonical identity and roster, provider plans and eligibility, monthly/tool/task amounts and conversion rules, image/video models and formats, storage/review integrations, hosting and operational targets, and current QH stabilization evidence. These dependencies block their corresponding live integrations. Prototype interfaces use fixtures and configurable policy values.

Numerical NFR targets retain proposed status. Run scans, restore and load tests during implementation and attach evidence before release. Financial ledger recovery must reconcile external outcomes after restoring a backup.

## Complexity Tracking

A separate worker supports long-running generation and crash recovery. PostgreSQL supports reservation concurrency and durable job state in the same transaction. A single database queue avoids an additional broker for the initial scale.
