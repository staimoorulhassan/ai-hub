---
id: "0005"
title: Implement Isolated Studio Prototype
stage: green
date: 2026-12-19
surface: codex
model: GPT-6
feature: 001-qh-ai-studio
branch: 001-qh-ai-studio
user: Taimoor
command: sp.implement
labels: [implementation, mock, verification]
links:
  spec: specs/001-qh-ai-studio/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - src/qh_studio/
  - migrations/
  - uv.lock
  - specs/001-qh-ai-studio/tasks.md
  - specs/001-qh-ai-studio/checklists/pilot-evidence.md
tests:
  - tests/integration/
  - tests/contract/
  - tests/acceptance/
---

## Prompt

sp.implementation

yes

## Response snapshot

Implemented and verified the isolated QH AI Studio mock prototype with a PostgreSQL-backed API and worker, approved attempt budgets, deterministic outputs, private asset delivery, review, finance reporting and incident controls.

## Outcome

- Impact — An employee fixture can generate and download a task-scoped video. The API tracks approvals, reservations and settlement.
- Tests — PostgreSQL integration, isolated database and asset restore, Chromium employee workflow and dependency advisory scan.
- Files — Runtime, migrations, lockfile, tests, API contract, quickstart, operations guide and pilot evidence.
- Follow-up — Complete outstanding mock verification, subsequent release work and live activation decisions.
- Reflection — Record prototype observations separately from live release acceptance.

## Evaluation notes

- The portable PostgreSQL installation lacked the dump and restore clients. The restore exercise used PostgreSQL binary COPY, fresh migrations and a separate asset directory.
- PostgreSQL concurrency, worker-state, review and finance tests passed. Chromium completed the video workflow.
- Prompt variant — User authorized isolated mock implementation after the planning checklist pause.
- Next experiment — Exercise the full scope-limit and restart matrix under an approved pilot workload.
