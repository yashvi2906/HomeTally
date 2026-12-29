# HomeTally

HomeTally is a local family finance workspace for manually recording bank and cash balances, transactions and fixed deposits. It uses free, open-source components and makes no paid API calls.

## Current status

This is an **unfinished local development application**. It has no sign-in or membership authorization. Anyone who can reach the API can read or change all records. Do not enter real financial data or deploy it to a network.

Implemented features include family workspaces, a member directory, bank and cash accounts, ledger-based income, expenses and transfers, cancellation, fixed deposit estimates, monthly reports and CSV export. The browser interface uses React, TypeScript and Vite. The API uses FastAPI, SQLAlchemy, Alembic and PostgreSQL 17.

The member directory stores names and emails for local testing. Adding a member does not create a login, send an invitation or grant access. Account and transaction forms select members from the current family. Reports can filter by member.

## Open the app

Visit [HomeTally](http://127.0.0.1:5173). API documentation is at [Swagger UI](http://127.0.0.1:8000/docs).

After setup, run `scripts\start.cmd` from the project root to start PostgreSQL and open separate API and web windows. Close those windows to stop the API and web server. PostgreSQL can be stopped with `pg_ctl.exe -D database/pgdata stop` from its binary directory, using the absolute path to the data directory if needed.

## Automatic startup on Windows

The **HomeTally Local Supervisor** scheduled task on the configured Windows development machine starts at sign-in and checks the local services every 15 seconds. It also runs on battery power. Open http://127.0.0.1:5173/ after signing in. The laptop must be powered on and awake. The task is machine-local and is not installed by cloning the repository.

View status with `Get-ScheduledTask -TaskName 'HomeTally Local Supervisor'`. Logs are in `runtime-logs/`. The task can be stopped or disabled in Windows Task Scheduler. Avoid running the manual launcher alongside the supervisor.

## Windows setup

Install Python 3.12 or newer and Node.js 22.12 or newer with npm. From the project directory, run the following commands in PowerShell. The scripts under `scripts/` provide equivalent shortcuts where script execution is permitted.

```powershell
python -m venv .venv
./.venv/Scripts/python.exe -m pip install -r backend/requirements.txt
Set-Location database
npm ci
Set-Location ..
Set-Location frontend
npm ci
Set-Location ..
```

Start PostgreSQL with the following commands. Initialize the cluster only if `database/pgdata/PG_VERSION` does not exist.

```powershell
$bin = './database/node_modules/@embedded-postgres/windows-x64/native/bin'
& "$bin/initdb.exe" -D ./database/pgdata -U postgres -E UTF8 --locale=C
& "$bin/pg_ctl.exe" -D ./database/pgdata -l ./database/postgres.log -o "-p 15432" start
./.venv/Scripts/python.exe database/create_database.py
Set-Location backend
../.venv/Scripts/alembic.exe upgrade head
```

The included Windows PostgreSQL binaries are for local development. The initialized cluster uses PostgreSQL's default local trust authentication. The app is unsuitable for shared machines or deployment with this configuration. Skip initialization if the cluster already exists.

For a manually managed session, start the API and frontend in separate terminals from the project root. Do not start duplicate services if the supervisor is already running.

```powershell
Set-Location backend
../.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

```powershell
Set-Location frontend
npm run dev
```

## Tests and build

```powershell
Set-Location backend
../.venv/Scripts/python.exe -m pytest -q
Set-Location ../frontend
npm run build
```

Backend tests use a temporary SQLite database. The migration has also been applied to the local PostgreSQL instance. The frontend build includes TypeScript checking.

## Using the workspace

1. Create a family using **+ Family**, then open its card on Home.
2. Open **Members** and choose **+ Add members**. Use **+ Another member** to enter multiple names and emails.
3. Open **Accounts** and add a BANK or CASH account with its opening balance, date and responsible member.
4. Open **Transactions** to record income, expenses or transfers. Select the relevant member from the family list. Transfers require a destination account.
5. Open **Fixed deposits** to record a deposit. Maturity values are estimates.
6. Open **Reports** to filter by dates and member or download a CSV.

Transfers and opening balances do not count as income. Cancellation preserves the transaction and adds compensating ledger entries. Fixed deposits do not yet move money from a bank account automatically.

## Documentation

See the detailed [project handover](agent.md), [architecture](docs/ARCHITECTURE.md), [API](docs/API_DOCUMENTATION.md), [database operations](docs/DATABASE.md) and [status and roadmap](docs/DEVELOPMENT_ROADMAP.md).

The handover includes the product goal, architecture, data model, API inventory, development history, verification and remaining work. No screenshots or cloud deployment are included yet.

## Project layout

```text
HomeTally/
  agent.md                 Detailed project handover
  backend/app/             FastAPI routes, models and database sessions
  backend/alembic/         Database migrations
  backend/tests/           Automated API and finance tests
  frontend/src/            React screens and styles
  database/                Local PostgreSQL package and creation helper
  scripts/                 Setup, launch and Windows supervisor
  docs/                    Architecture, API, database and roadmap notes
  .github/workflows/       CI checks
```

## Git and CI

The configured repository is [yashvi2906/HomeTally](https://github.com/yashvi2906/HomeTally), using the `main` branch. The workflow in `.github/workflows/ci.yml` runs tests and builds on pushes and pull requests. GitHub-hosted runner usage may have limits or charges depending on your plan. Local development requires no paid services.

```powershell
git status
git add .
git commit -m "Describe your changes"
git push origin main
```

For a fresh clone, check `git remote -v` to see the configured remote. Keep local database files, virtual environments and runtime logs out of commits.
