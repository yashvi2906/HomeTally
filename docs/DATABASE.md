# Database operations

The default connection is `postgresql+psycopg://postgres@127.0.0.1:15432/hometally`. Override it using the `DATABASE_URL` environment variable in the shell running Alembic and the API. The example cluster is for local development only.

Windows commands from the project root

```powershell
$bin = './database/node_modules/@embedded-postgres/windows-x64/native/bin'
& "$bin/pg_ctl.exe" -D ./database/pgdata status
& "$bin/pg_ctl.exe" -D ./database/pgdata -l ./database/postgres.log -o "-p 15432" start
./.venv/Scripts/python.exe database/create_database.py
Set-Location backend
../.venv/Scripts/alembic.exe upgrade head
../.venv/Scripts/alembic.exe current
```

Generate a migration after changing models with `alembic revision --autogenerate -m "description"` from the backend directory. Review the generated file before applying it. `alembic downgrade -1` reverses the last migration and may delete data. Back up before downgrading.

For Linux or macOS, install PostgreSQL using your system package manager, create a local database named `hometally`, and set `DATABASE_URL` to its connection URL. From the project root

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
cd backend
../.venv/bin/alembic upgrade head
../.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Use `pg_dump` and `pg_restore` from your PostgreSQL installation for backups and restoration. For example, with the PostgreSQL client tools on PATH

```powershell
pg_dump -h 127.0.0.1 -p 15432 -U postgres -Fc -f hometally-backup.dump hometally
createdb -h 127.0.0.1 -p 15432 -U postgres hometally_restore
pg_restore -h 127.0.0.1 -p 15432 -U postgres -d hometally_restore hometally-backup.dump
```

The same commands work in a POSIX shell. The bundled Windows package may omit client utilities. Install PostgreSQL client tools separately if needed. Restore into a new database and verify it before switching connections. No automatic reset is provided.

## Databases on this server

| Name | Use |
| --- | --- |
| `hometally` | The real data |
| `hometally_test`, `hometally_e2e_test` | Made-up data for the backend and browser tests. They exist only after a test run, are erased on every run, and can be deleted at any time |

The test helper refuses any database whose name does not end in `_test`. Never give real data such a name.
