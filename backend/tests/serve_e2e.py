"""The API for the browser tests: a fresh hometally_e2e_test database, served on 127.0.0.1:8010.

frontend/playwright.config.ts starts and stops it.
"""
import os
import sys
import threading

import uvicorn

from postgres import BACKEND_DIR, recreate_database

DATABASE_URL = "postgresql+psycopg://postgres@127.0.0.1:15432/hometally_e2e_test"
PORT = 8010


def exit_when_input_closes() -> None:
    """Playwright holds the other end of the input pipe, so it closes even if the run is killed."""
    sys.stdin.buffer.read()
    os._exit(0)


if __name__ == "__main__":
    recreate_database(DATABASE_URL)
    # app.database reads DATABASE_URL on import, so it is set first.
    os.environ["DATABASE_URL"] = DATABASE_URL
    sys.path.insert(0, str(BACKEND_DIR))
    from app.main import app

    if os.environ.get("HOMETALLY_E2E"):
        # Started last: on Windows a pending read of the pipe can stall the migration subprocess.
        threading.Thread(target=exit_when_input_closes, daemon=True).start()
    uvicorn.run(app, host="127.0.0.1", port=PORT)
