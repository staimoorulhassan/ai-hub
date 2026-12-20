# QH AI Studio

This local prototype uses synthetic identities, task records, prices and providers.

1. Install Python 3.11+ and uv. Run `uv sync --locked`.
2. Create a dedicated PostgreSQL database and a login with access to that database. Set `QH_DATABASE_URL` to its SQLAlchemy `postgresql+psycopg://` URL.
3. Set `QH_MODE=mock` and `QH_ASSET_DIR` to an absolute private directory outside any static file root. Set `QH_FIXTURE_PASSWORD` to a local password shared with the people operating this prototype.
4. Run `uv run alembic upgrade head` and `uv run python -m qh_studio.app`. The application binds to `127.0.0.1:8000` by default.
5. Run `uv run python -m qh_studio.worker` in a second process with the same configuration.
6. For integration tests, set `QH_TEST_DATABASE_URL` to a separate disposable PostgreSQL database and run `uv run pytest`.

Keep the PostgreSQL port, API and asset directory private. Shell environment variables must be configured separately for the API and worker.

For optional antivirus scanning, set `QH_MALWARE_SCANNER` in both processes to the absolute path of the ClamAV `clamscan` executable. Leaving it unset selects the local fixture signature check.

## Fixture identities

Sign in as `employee` for the Studio workflow. Use `manager` to propose attempts and `taimur` to approve them through the API. The employee must have an active approved allocation before generation. The [quickstart](specs/001-qh-ai-studio/quickstart.md) lists the exact endpoints and the [operations guide](docs/studio-operations.md) covers recovery.

The integration suite downgrades and upgrades the configured test database. Use a database dedicated to these tests. The restore exercise also creates and drops a separately named database and needs a test login with database creation permission.
