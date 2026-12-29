import os
import subprocess
import sys
from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

BACKEND_DIR = Path(__file__).resolve().parent.parent
TEST_SUFFIX = "_test"
# PostgreSQL cuts a longer name, so it could reach a database without the suffix.
MAX_NAME_BYTES = 63
MAINTENANCE_DATABASE = "postgres"
# Same settings as database/create_database.py, so tests behave like the real database.
CREATE_OPTIONS = "ENCODING 'UTF8' TEMPLATE template0 LC_COLLATE 'C' LC_CTYPE 'C'"


def recreate_database(url: str) -> None:
    """Drop the test database, create it again and migrate it to head."""
    target = make_url(url)
    name = target.database or ""
    # The driver lets ?dbname= replace the name in the path, so it would dodge the suffix check.
    if (not name.endswith(TEST_SUFFIX) or len(name.encode()) > MAX_NAME_BYTES
            or "dbname" in target.query):
        raise ValueError(f"The URL path must name a database ending in {TEST_SUFFIX}, "
                         f"at most {MAX_NAME_BYTES} bytes long, without ?dbname=")
    server = create_engine(target.set(database=MAINTENANCE_DATABASE), isolation_level="AUTOCOMMIT")
    quoted = server.dialect.identifier_preparer.quote_identifier(name)
    try:
        with server.connect() as connection:
            # FORCE ends connections left over from an earlier run.
            connection.execute(text(f"DROP DATABASE IF EXISTS {quoted} WITH (FORCE)"))
            connection.execute(text(f"CREATE DATABASE {quoted} {CREATE_OPTIONS}"))
    finally:
        server.dispose()
    # alembic/env.py takes its engine from DATABASE_URL on import, so migrate in a fresh process.
    subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"],
                   cwd=BACKEND_DIR, env={**os.environ, "DATABASE_URL": url}, check=True)
