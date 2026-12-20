# Data model

All records use stable UUID identifiers, UTC timestamps and explicit ownership. Mutable policy records carry a version for optimistic concurrency. Money uses decimal amounts and explicit currency. Unit quantities carry their measurement unit and conversion version.

| Records | Required fields and relationships |
| --- | --- |
| User, Team, Role, Permission, Session | Canonical identity reference, status, membership, scoped grants, session expiry/revocation |
| Project, TaskLink, Assignment, TaskPolicy | Canonical task/source ID unique together, source version, project, assignees, reviewers, deadlines, formats, references and model allowlist |
| Provider, Connection, ModelCapability | Verification evidence, modality, parameter limits, region, data policy, state, credential reference |
| Subscription, Invoice, SeatAssignment | Vendor/account reference, term, currency, renewal, payment state, observed usage coverage |
| PriceSnapshot, ConversionRule | Immutable version, unit, rate, rounding policy, currency and effective interval |
| ApprovalRequest, ApprovalDecision | Type, target version, requested amount, granted amount, proposer, approver, reason, expiry and decision time |
| Allocation, BudgetPolicy | Scope, authorizer, amount, units, expiry and model/operation constraints |
| Reservation, LedgerEntry | Job, applicable budget, maximum reserved quantity, price version, settled quantity, immutable adjustments and reconciliation state |
| Job, DispatchAttempt, JobEvent | Task/user/model, input references, parameters, request key, request digest, state, provider correlation and lease |
| Asset, AssetVersion, Submission, Review | Task/job, private object reference, digest, type, size, data class, immutable version, reviewer and decision |
| AuditEvent, Alert, SyncEvent | Actor, permitted metadata, target, correlation, outcome, source version and delivery state |

Initial allocations become spendable only after the project manager's proposal receives Taimur's approval. Record actor capabilities in policy rather than hard-coding names.

## Integrity

Uniquely constrain request keys within actor and operation scope. Reuse with a different request digest returns a conflict. Uniquely constrain provider event identity and settlement identity. Persist approval decisions once against the proposed target version. A concurrent stale approval fails without altering balances.

Available amount equals authorized amount plus approved adjustments minus outstanding reservations and settled consumption. Validate every applicable limit in one transaction. Keep estimates, actual reported usage, invoice amounts and unknown amounts distinguishable.

## State transitions

Connections move from proposed through verified and approved to active, with paused, error, expired and retired states.

Tasks follow canonical source state and local review policy. Synchronization records source revision and surfaces conflicts without overwriting the authoritative task.

Allocations move from proposed to approved/active, then exhausted, expired or revoked and finally reconciled.

Jobs move from requested to reserved/queued, dispatching, submitted/running and succeeded, failed, cancelled or unknown. Reconciliation is tracked separately from execution outcome. A successful output can still have pending billing.

User revocation and allocation expiry cancel queued work. Dispatching work with uncertain transmission retains its reservation. A worker restart reconciles dispatching work before any retry.

## Assets and retention

Uploads remain quarantined until type, size and malware validation succeed. Downloads recheck current task/project access. Versions are immutable and reviews bind to a specific version. Proposed retention is 90 days for job content and 12 months for audit/financial metadata, with asset policy separately configurable. Deletion must preserve required financial references without retaining deleted prompt content.
