# Feature Specification — Quantum Horizons AI Studio

**Feature branch** `001-qh-ai-studio`  
**Created** 19 December 2026  
**Status** Proposed baseline for clarification  
**Input** QH-AIS-SPEC-001, version 1.0, owned by Taimur, Head of AI & Cybersecurity

Employees need one private company workspace for approved creative, research and coding tasks. Each paid job must identify its assignee, authorized task, permitted model and available budget. Management needs evidence of what was approved, produced and charged.

## Clarifications

### Session 2026-12-19

- Q: Where should the team build the first Studio prototype? → A: In `E:\ai-hub` on `001-qh-ai-studio`, as an isolated prototype with mock integrations.
- Q: Who approves an initial task allocation within an approved project budget? → A: The project manager proposes the allocation and Taimur approves it.
- Q: Which inputs may the private pilot send to an approved external AI provider? → A: Only public material and synthetic test inputs, across prompts, attachments and reference media.
- Q: What happens when a user loses access after a job is queued but before provider submission? → A: Cancel the queued job and release its reservation after confirming it was never sent. Restored access requires a fresh request.
- Q: What happens to pending jobs when their allocation expires? → A: Cancel jobs awaiting dispatch. Retain reservations for already submitted jobs until their charges are reconciled.

## User Scenarios & Testing

### US-01 — Taimur onboards a resource (P1)
As AI head, I need to register a provider, model and subscription, review its terms and connection type, approve permissible use, assign a cost ceiling and define who may request it.
- Given an unverified connection, when an employee attempts generation, the request is rejected without contacting the vendor.
- Given a verified connection and Taimur's approval, the provider/model can be activated by an authorized admin.
- Connection credentials stay on the server; the employee sees capabilities and availability, not secrets.

### US-02 — Task-based creative production (P1)
As Zawar, I want to assign Kaif an approved campaign task containing deliverables, model choices, deadline, reference files and resource limits.
- Given an active assigned task, Kaif can open the workspace, choose an allowlisted model, submit a prompt and collect each result.
- Given an expired, completed, paused or unauthorized task, a new job is refused.
- A task for 20 final images can have a separate approved attempt limit and a monetary cap; attempts are not confused with 20 accepted deliverables. Rejected/retried generations still count if chargeable.

### US-03 — Additional credits (P1)
As an employee, I can request an increase with reason and expected deliverables, rather than purchasing a tool myself.
- Once the limit is reached, further jobs are rejected; the existing results stay accessible.
- A pending request changes no balance. Approval by a configured authorized reviewer creates a new allocation record; rejection leaves the limit unchanged.
- Approval/rejection records actor, reason, requested amount, granted amount and timestamp.

### US-04 — Financial visibility and resource waste (P1)
As Kamal, I need a subscription/invoice register with dates, estimated/projected spend, observed consumption, idle resources and allocated/remaining budgets.
- A renewal due alert reaches configured recipients, including Taimur and relevant finance/CTO roles.
- A no-usage flag means no observed metered consumption over the chosen period, not definitive proof that a vendor plan was unused.
- Vendor invoices and Studio spend are reconciled; unmatched changes are displayed separately.

### US-05 — Review and submission (P1)
As Ashir or a designated reviewer, I need to approve or return submitted creative outputs with comments while keeping the generation and review history.
- Submission links immutable asset versions and their originating job/task.
- Revisions create new versions, do not erase previous consumption and require available credits.
- Approved output can be exported to the configured company asset repository only by authorized workflow; public posting is a separate existing approval process.

### US-06 — Security and incident review (P1)
As Taimur/Jawad, I need to disable a user, provider or model, inspect relevant audit history and block suspicious activity.
- Revocation immediately prevents new requests; queued jobs for a user whose access is revoked are cancelled before dispatch, and their reservations are released after confirming they were never sent; already billed/non-cancellable jobs remain recorded.
- A failed credential check does not reveal secrets and marks the connection as unavailable.
- Unauthorized attempts, limit violations and changes to permissions are recorded and alertable.

### US-07 — Coding and MCP workflow (P2)
As a developer, I can request an approved coding workspace or connect a vetted MCP tool under my task role and budget.
- No terminal, file, external write or network capability is granted solely by choosing a model.
- Tool calls have scoped permission, timeout, audit correlation and a separate approval gate for sensitive side effects.
- Unsupported provider-native coding or subscription workflows remain explicitly marked native-only or unavailable.

### US-08 — AI-assisted orchestration (P2)
As a manager, I want AI to propose a suitable model/workflow and estimated cost from task requirements.
- Recommendations use verified capabilities, cost, data sensitivity and current availability; they cite why a model is recommended.
- Suggestions cannot activate a model, buy a plan, create additional budget or override policy. Human approval and deterministic backend enforcement apply.

### Edge cases

A single remaining attempt can authorize only one simultaneous submission. An expired task blocks new work. A provider timeout with unknown billing keeps the reservation pending. Repeated settlement preserves a single debit. Missing usage telemetry must remain visible in finance reports. The feature acceptance tables below specify the expected decisions.

## Requirements

### Functional Requirements

Each feature links the baseline requirements to an independent acceptance exercise and the applicable system-level scenarios. Begin with F01–F03 to establish authorization and spending controls.

- [F01 Company identity and assigned tasks](features/f01.md)
- [F02 Resource catalog and procurement](features/f02.md)
- [F03 Allocations and usage ledger](features/f03.md)
- [F04 Model gateway and durable jobs](features/f04.md)
- [F05 Generation, assets and review](features/f05.md)
- [F06 Employee studio and role dashboards](features/f06.md)
- [F07 Finance, alerts and reconciliation](features/f07.md)
- [F08 Operational readiness and private pilot](features/f08.md)
- [F09 Advanced workflows, recommendations and tools](features/f09.md)

### Release scope

### MVP/Pilot (must have)
Company login, role-based permissions, model and subscription registry, purchase/renewal approval, task link and credit assignment, text/image/video studio with at least one verified approved connection for each modality, secure model gateway, job queue, hard allocation limits, audit logs, output review/submission, cost tracking, and restricted admin dashboards. Stub/mock providers must support testing without charges.

### Next release (should have)
Advanced image editing and creative workflows, project asset library, provider reconciliation, AI-assisted model recommendations, renewal analytics, work alerts, approved MCP integrations, and support for permitted development/coding workflows.

### Later (conditional)
Additional voice/audio/3D models; local GPU workflows; approved vendor-native subscription connections; automation agents; additional model-provider adapters; configurable cost centre and chargeback reports. Evaluate these after validating actual team demand, licenses and total cost.

### Explicit exclusions
No shared personal accounts; no cookie or session-token scraping; no unofficial subscription-to-API conversion; no bypass of provider quotas, controls or licensing; no automatic purchases/renewals or public publishing without explicit approval. Studio is not an employee-surveillance product: no private-device monitoring, keystroke capture or collection of unrelated personal account history. No provider feature is promised until independently verified.

### Actors and permissions

| Actor | Responsibilities and allowed scope |
|---|---|
| Raza Shahid — CEO | Company policy, strategic budget oversight, executive read/report access; approval powers only as configured. |
| Jawad — CTO | Technical oversight, infrastructure/security governance, release sign-off, incident review and access to relevant technical audit evidence. |
| Taimur — Head of AI & Cybersecurity | Owner of AI catalog approval, model authorization, approval of initial task allocations proposed by project managers, AI tool purchases and renewals, additional credit approvals, security policy and usage review. May pause unsafe connections or access. |
| Kamal — Admin/Finance | Purchase/renewal execution after required approval; invoice and financial reconciliation, costs, expiry and reports. No unnecessary prompt-content access. |
| Zawar — Project Manager/Developer | Create or import tasks, assign permitted employees, propose model/budget allocations, monitor project delivery, and submit change or extra-credit requests. |
| Ashir — Brand Head | Review media and creative outputs under current QH review rules; approve or request revisions within assigned scope. |
| Design team — Kaif, Farjad | Generate and edit approved assets; view own authorized tasks, remaining limits and submissions; cannot alter allocations. |
| Blog writers — Iman/Emaan, Kissa | Blog-related tasks and permitted text/research functionality only unless role is explicitly expanded. Name spelling can be reconciled with canonical roster. |
| Other authorised developers / AI-Cyber team | Assigned technical tasks, approved coding/text models and approved tools; no implicit administrative access. |
| System/service identity | Narrowly scoped job execution, synchronization or notification. No interactive admin privileges or purchase authority. |

Permissions must be configurable by capability and resource, not hard-coded to these names. A person holding multiple roles may exercise only explicitly granted permissions. Finance, operational and content review access are separate. Self-approval of discretionary spend must be blocked or separately governed by an approved exception. Admin actions are audited; broad access is not equivalent to permission to inspect all content.

### Accounting rules

### 7.1 Units and accounting
Never equate tokens, images, video seconds, vendor credits and money by default. Model-specific metrics may include input/output tokens, per-image fees, duration, output resolution, compute, fixed subscription fees or vendor credits. Internal QH credits are a policy/accounting abstraction only, with a versioned conversion rule or per-model schedule; provider unit usage and monetary amounts remain independently recorded.

For each applicable allocation:
- Available = authorised allocation − outstanding reservations − settled consumption (plus approved credits/adjustments).
- Reserve the maximum permitted job cost before dispatch, using a price snapshot and capped parameters. Validate all applicable limits in a single atomic operation.
- Settle once on confirmed usage; if a job is accepted but billing/outcome unknown, retain pending reservation; reconcile instead of treating it as free.
- Record estimate vs actual, rounding, currency, provider invoice/reference and timestamp. Never silently net subscription fees against API charges.
- Duplicate callbacks/retries must not create duplicate debits; concurrency must not oversubscribe an allocation.

### 7.2 Illustrative example (not actual pricing)
A task needs 20 approved images. Taimur authorises a maximum of 25 image-generation attempts and a separate monetary ceiling determined by the selected model. Kaif generates 12 attempts, 10 are accepted. The ledger tracks 12 attempts, 10 accepted deliverables, billed/unknown cost and outstanding reservations. When 25 attempts or the financial cap is reached, the next job is blocked. A request for additional attempts includes the reason and expected remaining deliverables. Actual figures and pricing are configured after vendor validation.

### 7.3 Subscription limitation
Where the provider does not expose usage telemetry or programmable usage controls, report the subscription as inventory/native-only with known invoice and manually verified consumption, not as an enforceable Studio model. Hard limits are guaranteed only for jobs routed through controlled backend connections; direct vendor account use cannot be comprehensively audited or blocked by Studio without vendor-supported organisational controls.

### Key Entities

**Provider connection:** proposed → verification pending → approved/active → paused/error/expired → retired.
**Task:** draft → approval pending → active → in progress → submitted → review → accepted/closed; alternate paused, rejected, expired, cancelled or revision required.
**Allocation:** proposed → approved → active → exhausted/expired/revoked → reconciled.
**Job:** requested → validated/reserved → queued → submitted → running → succeeded/failed/cancelled/unknown → reconciled. Cancellation does not imply no charge.
**Approval:** requested → approved/rejected/expired/withdrawn. A newer approval is a new event/version.

Required logical records (physical database design belongs to Plan):
- User, Team, Role, Permission, Identity/Session reference
- Project, CanonicalTaskLink, Assignment, TaskPolicy, Reviewer
- Provider, Connection, ModelCapability, PriceSnapshot, CredentialReference
- Subscription, SeatAssignment, Invoice, CostCentre, RenewalReview
- Allocation, BudgetPolicy, Reservation, UsageLedgerEntry, CostReconciliation
- ApprovalRequest, ApprovalDecision, PolicyException
- GenerationJob, JobEvent, ProviderCorrelation, Asset, AssetVersion, Submission, Review
- AuditEvent, Alert, ConfigVersion, Integration/SyncEvent

Every business object has a stable identifier; actor/time stamps where appropriate; explicit lifecycle state; ownership scope; version or consistency mechanism. Amounts have units and currency, timestamps retain UTC and display Asia/Karachi. Financial history, reservations and job transitions cannot be changed through ordinary record editing.

## Success Criteria

### Measurable Outcomes

All numbers below are proposed measurable pilot criteria, not claims of current performance. Validate with Taimur/Jawad before Plan.

| ID | Requirement and acceptance target |
|---|---|
| NFR-01 | Security: zero known critical/high-severity exploitable findings without documented remediation/approved release exception; verify dependency, secret and application scans plus authorization tests. |
| NFR-02 | Isolation: all forbidden cross-user/project/model requests denied in automated negative tests, including crafted direct API requests. No upstream credentials in browser/network payloads or normal logs. |
| NFR-03 | Financial correctness: zero unapproved overspend caused by concurrent Studio requests in test scenarios; every chargeable job matched to reservation and final/pending ledger state. |
| NFR-04 | Performance: initial pilot supports 12 named users and 5 concurrent active users (proposed); non-generation metadata calls target p95 ≤ 2 seconds under agreed test load. Vendor generation latency excluded and monitored separately. |
| NFR-05 | Reliability: durable queued jobs recover after restart; duplicate callbacks and retries are idempotent; existing outputs/history remain consistent through ordinary provider failure. Proposed 99.5% service availability during agreed office hours, measured separately from upstream outages. |
| NFR-06 | Recovery: proposed RPO ≤ 24 hours and RTO ≤ 4 hours for QH-controlled system under defined failure; scheduled encrypted backups and tested restore. Critical ledger durability must be transactional and more stringent than routine file backup. |
| NFR-07 | Auditability: 100% of generation, quota, approval, permission, connection and administrative changes included in protected audit events in test coverage. |
| NFR-08 | Privacy: least data collection; encryption in transit/at rest as applicable; configurable redaction, retention, deletion and access logs. Proposed retention: 90 days job content and 12 months audit/financial metadata, subject to lawful/company policy and project obligations; asset retention separately configurable. |
| NFR-09 | Usability: employee completes an assigned image or video job without seeing or entering provider credentials; clear task context, model selection, remaining budget, accessible status and errors. |
| NFR-10 | Maintainability: versioned API contract; CI tests; reproducible sandbox; dependency pinning; migration/rollback instructions; provider adapters isolated from policy/ledger logic. |
| NFR-11 | Accessibility: keyboard access to core workflow, visible focus, readable contrast, status text and responsive studio layout. |
| NFR-12 | Localization: timestamps display PKT by default; store authoritative times in UTC; show currency and quantity units explicitly; interface initially English with Urdu support considered. |

### Pilot and release evidence

**Definition of done per feature:** requirement and acceptance IDs linked to tests; positive/negative/boundary cases pass; threat review complete; logs/metrics and docs updated; permission checks verified; mock-provider tests cannot spend money or send real messages; no production mutations; review by designated owner. For release, add approved end-to-end live pilot budget, backup/restore, security review, incident/rollback plan and sign-off.

### Release control verification

| Risk | Control / required verification |
|---|---|
| Unauthorized spend or quota race | Server-side atomic reservations, idempotency, minimum applicable limits, simultaneous-request tests. |
| Stolen/shared credentials | Individual identity/MFA, password/session policy, backend-only secrets, rotate/revoke, secret scan and logs redaction. |
| Employee accesses another project's data | Object-level authorization on all job, attachment, output, history and export endpoints; signed/short-lived access where needed. |
| Untrusted uploads or model/tool output | Validate content type/size, malware scan, safe rendering, explicit data classification. Treat generated text and retrieved content as untrusted instructions. |
| Prompt injection into MCP/agents | Tool allowlists, least-privilege execution, no implicit side-effect authority, sandboxing and human approval for consequential actions. |
| Callback forgery/replay | Vendor-appropriate verification, correlation, nonce/idempotency, restricted ingress and reconciliation of unknown states. |
| Data leakage to provider | Approved provider policy, sensitivity classification, for private pilot provider submissions require every input to be public material or synthetic test data, contract/retention review, no personal browsing capture. |
| Public service exposure | Private-by-default deployment; authenticated ingress, TLS, rate limiting, no unauthenticated provider/router endpoints; verified network tests. |
| Budget/cost misreporting | Price versions, separate estimate/actual/unknown records, invoice reconciliation, immutable adjustments and alerts. |
| Provider changes/termination | Connector disable, fail closed, status signals, approved fallback and rollback; never circumvent changed terms. |

## Assumptions and decisions before planning

- Build and test the isolated prototype in `E:\ai-hub` on branch `001-qh-ai-studio` using mock integrations. Defer integration with the existing QH application until its interfaces are verified.
- Confirm current service contracts, roster, identity and security status during planning.
- Preserve a task adapter boundary so the existing backend remains the canonical owner of task data unless an explicit architecture decision says otherwise.
- Do not alter live router/tunnel, firewall, production credentials, workflow schedules, WhatsApp, DNS, deployments or permissions under this specification.
- Production integration requires verified backup/restore, resolved security/reliability gates, updated tests, an approved deployment design and explicit authorization.

2. Confirm canonical identity provider, roster/name spelling, role assignments and manager/reviewer scope.
3. Which subscriptions already exist, who holds each account, exact plan/seat/renewal details, regional and commercial eligibility, and which official API/SDKs are available? Provide non-secret metadata first.
4. Establish initial monthly/tool/task spend ceilings, currency/credit conversion, and any dual approvals or exception policy.
5. Confirm the image/video pilot models, output and retry ceilings and required file formats.
6. Decide which asset storage system and review/posting integrations are authorized. Confirm data restrictions for storage and review integrations.
7. Confirm private hosting/domain, authentication/MFA, GPU needs, availability requirements, retention and backup targets.
8. Confirm current status of QH stabilization, approval gates and router/network security before any production integration.

No actual API credentials, private account session, purchase authorization, hosting access or production changes are requested or assumed in this specification.
