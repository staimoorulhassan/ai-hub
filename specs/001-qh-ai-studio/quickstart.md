# Isolated prototype quickstart

1. Follow the [local setup](../../README.md) to install locked dependencies, configure a dedicated PostgreSQL database and choose a private asset directory.
2. Run the migrations, start the API and start the worker. Open the Studio at `http://127.0.0.1:8000/`. Swagger UI is at `/docs`.
3. Sign in through `POST /v1/mock/login` as `manager`, using the configured fixture password. GET `/v1/tasks` to find the studio task.
4. POST `/v1/tasks/{id}/allocation-proposals` with `user` set to `employee`, a positive attempt `amount`, and a future ISO 8601 `expires_at`.
5. Sign in as `taimur`. POST `/v1/approvals/{id}/decision` with `decision` set to `approved`, a reason, and the proposal `expected_version`.
6. Sign in to the Studio as `employee`. Select the task and a mock model, enter a synthetic prompt, and generate and download the output. Each generation reserves one synthetic attempt.
7. For the review exercise, POST the generated `asset_id` to `/v1/submissions`. Sign in as `reviewer`. POST a decision to `/v1/submissions/{id}/reviews` and GET `/v1/submissions/{id}/export` after approval.
8. Set `QH_TEST_DATABASE_URL` and run `uv run pytest` against a disposable PostgreSQL database. See the [operations guide](../../docs/studio-operations.md) for restore and rollback.

The application seeds the fixture users `employee`, `employee-other`, `manager`, `taimur`, `kamal`, `finance` and `reviewer`, plus separate project fixtures. Provider prices, budgets and output are synthetic.
