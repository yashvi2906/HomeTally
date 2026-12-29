"""Keep the local HomeTally development services running during Windows sign-in."""
import logging
import os
from pathlib import Path
import shutil
import subprocess
import time
import urllib.request

import psycopg

ROOT = Path(__file__).resolve().parents[1]
PG = ROOT / "database/node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe"
DATA = ROOT / "database/pgdata"
LOGS = ROOT / "runtime-logs"
LOGS.mkdir(exist_ok=True)
logging.basicConfig(filename=LOGS / "supervisor.log", level=logging.INFO,
                    format="%(asctime)s %(levelname)s %(message)s")
FLAGS = subprocess.CREATE_NO_WINDOW
children = {}
env = os.environ.copy()
env["DATABASE_URL"] = "postgresql+psycopg://postgres@127.0.0.1:55432/hometally"

def database_ready():
    try:
        with psycopg.connect("postgresql://postgres@127.0.0.1:55432/hometally",
                             connect_timeout=2):
            return True
    except psycopg.Error:
        return False

def responding(url):
    try:
        with urllib.request.urlopen(url, timeout=3) as response:
            return response.status == 200
    except (OSError, ValueError):
        return False

def ensure_database():
    if database_ready():
        return True
    status = subprocess.run([str(PG), "-D", str(DATA), "status"],
                            capture_output=True, creationflags=FLAGS)
    if status.returncode != 0:
        result = subprocess.run(
            [str(PG), "-D", str(DATA), "-l", str(LOGS / "postgres.log"),
             "-o", "-p 55432", "start"], capture_output=True, creationflags=FLAGS)
        logging.info("PostgreSQL start returned %s", result.returncode)
    return database_ready()

def ensure_service(name, url, command, cwd):
    if responding(url):
        return
    child = children.get(name)
    if child and child.poll() is None:
        return
    with (LOGS / (name + ".log")).open("ab", buffering=0) as log:
        children[name] = subprocess.Popen(command, cwd=cwd, env=env, stdout=log,
                                          stderr=log, creationflags=FLAGS)
    logging.info("Started %s", name)

def main():
    node = shutil.which("node") or r"C:\Program Files\nodejs\node.exe"
    while True:
        try:
            if ensure_database():
                ensure_service("api", "http://127.0.0.1:8000/api/v1/groups",
                               [str(ROOT / ".venv/Scripts/python.exe"), "-m", "uvicorn",
                                "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
                               ROOT / "backend")
                ensure_service("web", "http://127.0.0.1:5173",
                               [node, "node_modules/vite/bin/vite.js", "--host",
                                "127.0.0.1", "--port", "5173", "--strictPort"],
                               ROOT / "frontend")
            else:
                logging.warning("Database unavailable")
        except Exception:
            logging.exception("Service check failed")
        time.sleep(15)

if __name__ == "__main__":
    main()
