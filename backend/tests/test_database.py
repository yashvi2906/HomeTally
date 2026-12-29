import pytest
from alembic import command
from alembic.config import Config

from postgres import recreate_database


def test_refuses_a_real_database(monkeypatch: pytest.MonkeyPatch) -> None:
    # a broken guard must fail this test, not reach the server and drop real data
    monkeypatch.setattr("postgres.create_engine", None)
    with pytest.raises(ValueError):
        recreate_database("postgresql+psycopg://postgres@127.0.0.1:15432/hometally")
    # ?dbname= replaces the name in the path, so a _test path alone proves nothing
    with pytest.raises(ValueError):
        recreate_database("postgresql+psycopg://postgres@127.0.0.1:15432/hometally_test?dbname=hometally")
    # PostgreSQL cuts names after 63 bytes, which would drop the _test ending; this one is 64 bytes
    with pytest.raises(ValueError):
        recreate_database("postgresql+psycopg://postgres@127.0.0.1:15432/" + "é" * 29 + "x_test")


@pytest.mark.postgres
def test_models_match_migrations() -> None:
    command.check(Config("alembic.ini"))
