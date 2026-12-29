# HomeTally

HomeTally is a local family finance workspace for manually recording bank and cash balances, transactions and fixed deposits. It uses free, open-source components and makes no paid API calls.

## Current status

This is an **unfinished local development application**. It has no sign-in or membership authorization. Anyone who can reach the API can read or change all records. Do not enter real financial data or deploy it to a network.

Implemented features include family workspaces, a member directory, bank and cash accounts, ledger-based income, expenses and transfers, cancellation, fixed deposit estimates, monthly reports and CSV export. Each month has an overview with a sentence, an interactive 3D pie and a statement with a running balance. The app has light and dark mode and a colour choice. The browser interface uses React, TypeScript and Vite. The API uses FastAPI, SQLAlchemy, Alembic and PostgreSQL 17.

The member directory stores names and emails for local testing. Adding a member does not create a login, send an invitation or grant access. Account and transaction forms select members from the current family. Reports can filter by member.

## Open the app

Visit [HomeTally](http://127.0.0.1:5173). API documentation for developers is at [Swagger UI](http://127.0.0.1:8000/docs). That page loads its own scripts from the internet; the app itself does not.

The PowerShell commands to run it by hand are in [run.txt](run.txt). Or, after setup, run `scripts\start.cmd` from the project root to start PostgreSQL and open separate API and web windows. Close those windows to stop the API and web server. `scripts\stop-db.ps1` stops PostgreSQL.

## Automatic startup on Windows

This is optional and is not set up by the setup script. On a PC where the **HomeTally Local Supervisor** scheduled task has been registered, it starts at sign-in and checks the local services every 15 seconds. It also runs on battery power. Open http://127.0.0.1:5173/ after signing in. The laptop must be powered on and awake. The task is machine-local and is not installed by cloning the repository.

View status with `Get-ScheduledTask -TaskName 'HomeTally Local Supervisor'`. Logs are in `runtime-logs/`. The task can be stopped or disabled in Windows Task Scheduler. Avoid running the manual launcher alongside the supervisor.

## Windows setup

Install Python 3.12 or newer and Node.js 22.12 or newer with npm (22 or 24; the unit test runner does not support 23 and 25). From the project directory, run the following commands in PowerShell. The scripts under `scripts/` provide equivalent shortcuts where script execution is permitted.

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

Backend, from `backend/`. Without the variable the tests use a temporary SQLite file, and the tests that need PostgreSQL are skipped. With it they use a separate database, which is created again on every run. Its name must end in `_test`.

```powershell
../.venv/Scripts/python.exe -m pytest -q
$env:TEST_DATABASE_URL = "postgresql+psycopg://postgres@127.0.0.1:15432/hometally_test"
../.venv/Scripts/python.exe -m pytest -q
Remove-Item Env:TEST_DATABASE_URL
```

Frontend, from `frontend/`:

```powershell
npm test
npm run build
npm run e2e
```

`npm run e2e` runs the browser tests in Chromium and WebKit with their own API, web server and database. PostgreSQL must be running. Stop `npm run dev` first, because Vite allows one development server per project folder. On a new PC, run `npx playwright install chromium webkit` once.

CI runs the backend tests on SQLite, the frontend unit tests and the build. It does not run the browser tests.

## Using the workspace

1. Choose **Add family**, then open the family.
2. Open **Members** and choose **Add members**. One window takes several names and emails.
3. Open **Accounts** and choose **Add account**: bank or cash, opening balance, date and responsible member.
4. Choose **Add entry** at the top for an income, an expense or a transfer.
5. **Overview** shows one month: what came in, what went out, what stayed, and the statement. Pick a month in the tabs. Drag the pie to turn it, or click a slice to see its entries.
6. **Transactions** lists the month with a search. An entry is corrected by cancelling it and adding it again.
7. Open **Fixed deposits** to record a deposit. Maturity values are estimates.
8. Open **Reports** to filter by dates and member, or to download a CSV.
9. **Appearance** switches between light and dark and sets the colour of buttons and key amounts. The choice is remembered in that browser. The family name at the top leads back to the list of families.

Transfers and opening balances do not count as income. Cancellation preserves the transaction and adds compensating ledger entries. Fixed deposits do not yet move money from a bank account automatically.

## Documentation

See the detailed [project handover](agent.md), [architecture](docs/ARCHITECTURE.md), [API](docs/API_DOCUMENTATION.md), [database operations](docs/DATABASE.md) and [status and roadmap](docs/DEVELOPMENT_ROADMAP.md).

The handover includes the product goal, architecture, data model, API inventory, development history, verification and remaining work. No screenshots or cloud deployment are included yet.

## Project layout

```text
HomeTally/
  agent.md                 Detailed project handover
  run.txt                  Commands to run the app by hand
  rules.md                 Working rules
  backend/app/             FastAPI routes, money rules, models and database sessions
  backend/alembic/         Database migrations
  backend/tests/           Automated API and finance tests
  frontend/src/            React pages, components and styles
  frontend/e2e/            Browser tests
  database/                Local PostgreSQL package and creation helper
  scripts/                 Setup, launch and Windows supervisor
  docs/                    Architecture, API, database, design and roadmap notes
  .github/workflows/       CI checks
```

## Git and CI

The configured repository is [yashvi2906/HomeTally](https://github.com/yashvi2906/HomeTally). Current work is on the `rajiv-dev` branch. Rajiv makes all commits and pushes for it. The workflow in `.github/workflows/ci.yml` runs on pushes and pull requests. GitHub-hosted runner usage may have limits or charges depending on your plan. Local development requires no paid services.

For a fresh clone, check `git remote -v` to see the configured remote. Keep local database files, virtual environments and runtime logs out of commits.
