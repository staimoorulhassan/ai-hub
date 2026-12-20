import os
from pathlib import Path

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
import pytest

from qh_studio.app import create_app
from qh_studio.config import Settings


@pytest.fixture
def studio(monkeypatch, tmp_path):
    url = os.getenv("QH_TEST_DATABASE_URL")
    if not url:
        pytest.skip("QH_TEST_DATABASE_URL must reference a disposable PostgreSQL database")
    monkeypatch.setenv("QH_DATABASE_URL", url)
    config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    command.downgrade(config, "base")
    command.upgrade(config, "head")
    app = create_app(Settings(url, tmp_path / "assets", "fixture-test-password", provider_token="isolated-test-provider"))
    with TestClient(app) as client:
        yield app, client
    command.downgrade(config, "base")


@pytest.fixture
def sign_in(studio):
    _, client = studio

    def login(username):
        client.cookies.clear()
        result = client.post("/v1/mock/login", json={"username": username, "password": "fixture-test-password"})
        assert result.status_code == 200, result.text
        return client

    return login
