---
id: "0007"
title: Implement Scoped Tools and Recommendations
stage: green
date: 2026-12-19
surface: codex
model: GPT-6
feature: 001-qh-ai-studio
branch: 001-qh-ai-studio
user: Taimoor
command: sp.implement
labels: [implementation, tool-policy, recommendations, batches]
links:
  spec: specs/001-qh-ai-studio/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - src/qh_studio/tools/policy.py
  - src/qh_studio/api/tools.py
  - src/qh_studio/catalog/recommendations.py
  - src/qh_studio/api/jobs.py
  - src/qh_studio/jobs/service.py
  - specs/001-qh-ai-studio/contracts/openapi.json
  - specs/001-qh-ai-studio/tasks.md
  - specs/001-qh-ai-studio/checklists/pilot-evidence.md
tests:
  - tests/acceptance/test_tool_policy.py
  - tests/acceptance/test_recommendations.py
  - tests/acceptance/test_advanced_workflows.py
  - tests/contract/test_openapi.py
---

## Prompt

continue

## Response snapshot

Implemented the planned mock coding-tool policy, model recommendations and atomic task-scoped batches. The full PostgreSQL and OpenAPI suite passed 26 tests.

## Outcome

- Impact — Tool grants bind a user, task, action, resource path, timeout and expiry. External writes require a separate versioned decision. Recommendations explain task fit, sensitivity, connection status, price and attempt budget. Batches reserve all jobs in one transaction.
- Tests — 26 PostgreSQL, acceptance and contract tests passed.
- Files — Added policy and API schemas, recommendation logic, batch queueing, acceptance tests, operations notes and updated task evidence.
- Follow-up — Live activation decisions remain open under T039. The fixture tool routes do not execute coding tools or MCP calls.
- Reflection — Prototype policy approvals exercise authorization only and cause no external action.

## Evaluation notes

- Failure modes observed — The first approval test reused the fixture's single client across role changes. The test now signs in as the approver and requester at each transition.
- Graders run and results — Full PostgreSQL suite PASS, OpenAPI parity PASS.
- Prompt variant — User continued the authorized mock implementation.
- Next experiment — Complete live identity, provider, budget, hosting and integration decisions with the designated owners.
