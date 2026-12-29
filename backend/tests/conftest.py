import os
from collections.abc import Iterator
from datetime import date
from tempfile import TemporaryDirectory

import pytest

from postgres import recreate_database

POSTGRES_URL = os.environ.get("TEST_DATABASE_URL", "")
if POSTGRES_URL:
    os.environ["DATABASE_URL"] = POSTGRES_URL
else:
    scratch = TemporaryDirectory()
    os.environ["DATABASE_URL"] = "sqlite:///" + scratch.name.replace("\\", "/") + "/test.db"

# app.database reads DATABASE_URL on import, so these stay below the lines above.
from fastapi.testclient import TestClient  # noqa: E402
from app.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402
from mehra_family import seed  # noqa: E402

POSTGRES_REASON = "needs PostgreSQL, set TEST_DATABASE_URL"


def pytest_configure(config: pytest.Config) -> None:
    config.addinivalue_line("markers", f"postgres: {POSTGRES_REASON}")


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    if POSTGRES_URL:
        return
    for item in items:
        if item.get_closest_marker("postgres"):
            item.add_marker(pytest.mark.skip(reason=POSTGRES_REASON))


@pytest.fixture(scope="session", autouse=True)
def database() -> Iterator[None]:
    if POSTGRES_URL:
        recreate_database(POSTGRES_URL)
    else:
        Base.metadata.create_all(engine)
    yield
    # Windows cannot delete the SQLite file while a connection holds it open.
    engine.dispose()


@pytest.fixture
def api() -> TestClient:
    return TestClient(app)


@pytest.fixture
def family(api: TestClient) -> str:
    response = api.post("/api/v1/groups", json={"name": "Family"})
    assert response.status_code == 201, response.text
    return "/api/v1/groups/" + response.json()["id"]


@pytest.fixture
def later_today(monkeypatch: pytest.MonkeyPatch) -> None:
    """For a test whose entries are dated after the day it runs on."""
    monkeypatch.setattr("app.dates.today", lambda: date(2100, 1, 1))


@pytest.fixture
def mehra(api: TestClient) -> str:
    def send(path: str, body: dict) -> dict:
        response = api.post(path, json=body)
        assert response.status_code == 201, response.text
        return response.json()

    return "/api/v1/groups/" + seed(send)
