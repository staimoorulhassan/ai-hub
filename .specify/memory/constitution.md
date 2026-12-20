<!--
Sync Impact Report
Version change from unversioned template to 1.0.0 draft
Nine principles added from QH-AIS-SPEC-001 section 3
Added prototype and release boundaries, evidence requirements and amendment procedure
Updated .specify/templates/plan-template.md and the active implementation plan
Reviewed spec and tasks templates for scenario, requirement and evidence coverage
TODO(RATIFICATION_DATE) Record the owner-approved adoption date
-->
# QH AI Studio Constitution

## Core Principles

### I. Secure by Default

Every protected action must authenticate its actor and authorize the action against the
resource and task. Deny access when policy cannot be established. Keep provider credentials
in approved server-side storage and verify scoped access and revocation.

### II. Task-First Usage

Each generation must belong to an approved task, an authorized assignee, an allowed model
and an active allocation. Verify eligibility before reservation and again at dispatch.

### III. Financial Integrity

Reserve worst-case authorized usage atomically against every applicable limit before
provider submission. Settle idempotently. Preserve reservations for uncertain charges until
reconciliation. Reports must distinguish estimates, verified costs and unknown amounts.

### IV. Human Authority

Only explicitly authorized people may approve purchases, renewals, model activation or
additional spending. The project manager proposes initial allocations and Taimur approves
them. AI recommendations confer no approval, allocation or policy exception.

### V. Privacy and Traceability

Record business actions, decisions and usage with actor and resource correlation.
Exclude secrets and unnecessary content from audit records. Protect audit history from
ordinary application edits, and enforce scoped access and approved retention.

### VI. Vendor Compliance

Use documented, licensed connections verified for the intended use, users, data and
metering. Block generation through unverified or unsupported connections.

### VII. Backend First

Validate authorization, accounting and job recovery at the backend before building the
Studio interface. Preserve canonical QH task and identity ownership through adapters.
Changing the source of truth requires a documented decision.

### VIII. Operational Resilience

Use isolated tests and mock integrations. Provide reversible migrations, health signals,
durable job recovery and tested backup restoration. Require designated release approval
and verified integration evidence before production changes.

### IX. Evidence-Driven Quality

Map requirements to acceptance evidence. Verify permission denials, concurrency, retries
and recovery at their respective boundaries. Release readiness requires passing evidence
and approval from the designated owners.

## Prototype and Release Boundaries

Develop the first prototype in this repository using mock integrations. The private pilot
may send only public material and synthetic test inputs to approved external providers.
Production integration requires verified service contracts, operational evidence and
explicit authorization.

## Development Evidence

Each feature plan must identify applicable principles and give a verification method.
Recheck compliance before implementation and review the evidence before release.
Document exceptions with scope, rationale, owner, approval and expiry.

## Governance

Submit amendments with the proposed wording, rationale and impact on existing plans,
requirements and tests. Record approval by the designated QH owner before adoption and
synchronize affected artifacts. Use a major version for incompatible governance or
principle changes, a minor version for new obligations, and a patch for wording fixes.
Keep the adoption date when recording later amendments.

**Version** 1.0.0 draft  
**Ratified** Pending owner approval  
**Draft updated** 2026-12-19
