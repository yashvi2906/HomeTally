# HomeTally project handover

## Purpose of this document

This is the detailed working record for people and coding agents continuing HomeTally. It describes the original product goal, the code currently in the repository, decisions made during development, local operations, verification, and outstanding work. The repository and migrations are the source of truth if this document becomes outdated.

## Product goal

HomeTally is intended to be a complete, responsive family finance management web application. Families should be able to maintain shared financial records manually, organize multiple members and groups, track bank and cash balances, manage fixed deposits, and understand income, expenses and savings. The default currency is INR and the intended timezone is Asia/Kolkata. Amounts should use Indian number grouping.

The original master prompt calls for a production-ready application with authentication, group administration, invitations, transaction history, financial reporting, budgets, recurring entries, notifications, audit history, tests, documentation and deployment automation. It also specifies PostgreSQL, FastAPI, React, TypeScript, Vite, Tailwind CSS and shadcn/ui. The user explicitly requested no Docker and no paid APIs or services. The present implementation is a local development application and does not yet meet the full production goal.

The app is intended to be manually maintained. It must not connect to banking APIs or collect internet banking passwords, PINs, OTPs or card credentials.

## Current scope

The application has a working local frontend and API backed by PostgreSQL. A family workspace can be created and opened from the home page. A member directory can store several names and email addresses per family. Accounts can reference a member as their responsible person. Transaction forms select the person who made an expense, received income, or is responsible for a transfer. The reports screen can filter by member and dates.

Bank and cash accounts share a model. Each account has an opening amount and date. Posted income and expense transactions create ledger entries. Transfers create paired entries with equal and opposite amounts. Cancellation adds compensating entries. Fixed deposits are recorded separately and display estimated maturity values. The dashboard shows bank, cash and FD principal totals, overall income and expenses, and recent transactions. Reports show monthly income and expenses and expense categories and can download CSV rows.

The member directory contains records for testing. It does not create login accounts, send email, or grant access. The app currently has no authenticated user, admin role enforcement or invitation acceptance flow. All groups are visible through the local API. These limitations must remain clear in user-facing documentation.

## Architecture

### Components

| Component | Location | Responsibility |
| --- | --- | --- |
| Browser app | `frontend/` | React screens, forms, navigation, formatting and API calls |
| Vite | `frontend/vite.config.ts` | Development server and local proxy for `/api` |
| API | `backend/app/main.py` | FastAPI routes, request validation, calculations and persistence operations |
| Models | `backend/app/models.py` | SQLAlchemy relational mappings and constraints |
| Database connection | `backend/app/database.py` | Engine, session factory and connection URL |
| Migrations | `backend/alembic/` | Schema creation and evolution |
| PostgreSQL | `database/` | Windows binary package, local data directory and creation helper |
| Tests | `backend/tests/` | API and financial behavior tests using temporary SQLite |
| Automation | `scripts/` | Setup, launch, database operations and Windows supervisor |
| CI | `.github/workflows/ci.yml` | Backend tests and frontend build on pushes and pull requests |
| Documentation | `docs/` | Architecture, database, API and roadmap notes |

The frontend calls relative `/api/v1/` URLs. During development Vite forwards those requests to the FastAPI process on port 8000. FastAPI creates SQLAlchemy sessions for database operations. PostgreSQL persists the data. Responses include decimal amounts as strings to preserve the backend representation. The UI formats values using the Indian locale.

The frontend currently keeps its main components and state in `frontend/src/main.tsx` and its styles in `frontend/src/style.css`. There is no separate router or state library. The UI uses a selected group ID to fetch the corresponding accounts, transactions, deposits, members and summary. It uses a reusable `MemberSelect` for account responsibility, transaction attribution and report filtering.

The backend currently uses one main route module. There is no separate repository or service layer. When the application grows, split the routes and financial operations into focused modules while preserving the existing API behavior and tests.

### Request flow

1. The browser loads the home page and requests the group list.
2. Selecting a family opens its overview and fetches group data.
3. The user enters a form and submits it to the matching API route.
4. Pydantic validates the request shape. The route checks referenced records and performs the database operation.
5. SQLAlchemy commits the operation when the session context exits successfully.
6. The browser refreshes the affected workspace data.

### Data model

| Table | Fields and relationships |
| --- | --- |
| `groups` | UUID string ID and family name |
| `family_members` | ID, group ID, name and email; email is unique within a group |
| `accounts` | ID, group ID, name, BANK or CASH kind, opening amount and date, holder name, optional holder member ID and active flag |
| `transactions` | ID, group ID, source account, optional destination account, kind, amount, description, category, member name, optional member ID, date, status and creation time |
| `ledger_entries` | ID, group ID, transaction ID, account ID, signed amount and phase; transaction/account/phase is unique |
| `deposits` | ID, group ID, bank, principal, rate, start and maturity dates, compounding frequency and status |

All IDs are UUID strings. Monetary database columns use numeric precision and scale. Account and transaction member references are nullable for older records. New UI selections use member IDs and retain the member name in the account or transaction record. Existing text-only records are not automatically matched to directory entries because names may be ambiguous.

The initial migration creates the core tables. Subsequent migrations add the family directory, account responsible-member reference and transaction member reference. Apply migrations in revision order with Alembic. Review generated revisions before running them.

### Financial behavior

The balance is calculated from the account opening amount plus the sum of its signed ledger entries. The application does not keep a separately edited current-balance column. Opening amounts are supplied at creation and there is no account edit endpoint for changing them.

Income creates a positive entry and expenses create a negative entry. A transfer creates a negative source entry and a positive destination entry in the same database transaction. Source and destination must differ and belong to the selected group. Transaction dates cannot precede the relevant account opening dates. Transfers are excluded from income and expense totals.

Cancellation locks the transaction row where supported, adds opposite entries for the original posting and marks the transaction cancelled. Repeating cancellation returns the existing cancelled record. A client-generated UUID identifies a posting request. Repeating an identical completed request returns the existing record; reusing the ID for different data produces a conflict. Concurrent duplicate posting has not been fully tested on PostgreSQL.

Fixed deposit estimates use compound interest with the elapsed number of days divided by 365.25 and the selected frequency. The estimate is rounded to two decimal places. It does not implement bank-specific day counts, tax, premature withdrawal rules or actual maturity accounting. Deposits entered directly do not move funds from bank accounts. The dashboard adds active FD principal to bank and cash balances, so users must understand that linked funding is not implemented.

## API inventory

All application routes are under `/api/v1`. Interactive API schemas are available at `http://127.0.0.1:8000/docs` when the local API is running.

| Method | Route | Behavior |
| --- | --- | --- |
| GET, POST | `/groups` | List or create family groups |
| GET, POST | `/groups/{gid}/members` | List directory entries or add a batch of names and emails |
| GET, POST | `/groups/{gid}/accounts` | List calculated balances or create an account |
| GET, POST | `/groups/{gid}/transactions` | List or post income, expense or transfer records |
| POST | `/groups/{gid}/transactions/{tid}/cancel` | Cancel a transaction with compensating entries |
| GET, POST | `/groups/{gid}/deposits` | List or record fixed deposits |
| GET | `/groups/{gid}/summary` | Aggregate account balances and posted totals |
| GET | `/groups/{gid}/reports` | Monthly totals and expense category aggregation |
| GET | `/groups/{gid}/reports.csv` | Export matching transaction rows |

Member batches contain a `members` array of objects with `name` and `email`. Emails are trimmed and lowercased. The same email cannot be added twice to one group. Account creation accepts `holder_member_id`. Transaction creation accepts `member_id`. When an ID is supplied, the corresponding member must belong to that group.

Report query parameters include `start`, `end`, `kind`, `member_id`, `member` and `account`. The UI uses member IDs. The older name parameter remains available for historical records. CSV exports include user-entered text and should be treated as untrusted when opened in spreadsheet applications.

## User workflow

1. Open HomeTally and create a family using **+ Family**.
2. Open the family card, then select **Members**.
3. Use **+ Add members** and **+ Another member** to enter several names and emails.
4. Open **Accounts**, choose **+ Account**, select BANK or CASH, enter the opening amount and date, and choose the responsible member.
5. Open **Transactions** and choose **+ Transaction**. Select the type, source account, date, category and relevant family member. Transfers also require a destination account.
6. Cancel a posted transaction using its Cancel action if needed. The original record remains in the history.
7. Open **Fixed deposits** to record principal, rate, dates and compounding frequency.
8. Open **Reports** to choose dates or a member and export the matching CSV.

## Local environment

The Windows development setup uses Python 3.13, a virtual environment in `.venv`, Node.js with npm, PostgreSQL 17.12 binaries under `database/node_modules/`, and a data directory under `database/pgdata/`. Dependencies are pinned in `backend/requirements.txt` and npm lock files.

The web app uses port 5173, the API uses port 8000, and PostgreSQL uses port 55432. The database is named `hometally`. `DATABASE_URL` can override the backend connection. The example URL and bundled local cluster are for development. Local database data, virtual environments, installed packages and runtime logs are excluded from Git.

See [README.md](README.md) for setup commands and [docs/DATABASE.md](docs/DATABASE.md) for migration and backup commands. The Windows launcher requires the dependencies and database to have been initialized first.

### Windows supervisor

The Windows scheduled task named `HomeTally Local Supervisor` runs `scripts/supervise.py` with the virtual environment's Python windowless executable. It is triggered at the user's Windows sign-in and is allowed to run on battery power. Its execution time limit is disabled. It checks the database connection and local HTTP endpoints every 15 seconds.

The supervisor starts PostgreSQL with `pg_ctl` if it is stopped, then launches the API and Vite when their endpoints are unavailable. It writes logs under `runtime-logs/`. It does not keep a powered-off or sleeping laptop accessible. It is triggered at Windows sign-in, independent of ChatGPT. If the project directory moves, the scheduled task's absolute paths must be updated.

The supervisor can start stopped processes. It does not currently recover a child process that remains alive while hung, and task registration is a machine-local setting that is not recreated by cloning the repository. The manual launcher is `scripts/start.cmd`; avoid running it while the supervisor is active. Task state can be viewed in Windows Task Scheduler or with `Get-ScheduledTask -TaskName 'HomeTally Local Supervisor'`.

## Verification performed

The backend test suite has four tests covering ledger balances, repeated posting and cancellation, transfers, group account references, FD estimates, reports, member directory batches, duplicate email detection and member selection. Tests use a temporary SQLite database. They do not prove PostgreSQL concurrency behavior.

The frontend production build runs TypeScript checking and Vite compilation. Both the backend test suite and frontend build passed after member selection was added. The PostgreSQL migrations were applied locally. The local page and API were checked for successful HTTP responses. The scheduled task was observed running on the development machine.

The CI workflow installs Python dependencies, runs the backend tests, installs frontend dependencies and builds the frontend. Hosted CI execution has not been independently verified in this record. No full browser interaction test suite exists yet.

## Development history

1. Inspected the initially empty workspace and selected a local, free stack without Docker.
2. Created a Python virtual environment and installed FastAPI, Uvicorn, SQLAlchemy, Alembic, psycopg, pytest and HTTP test dependencies.
3. Installed React, TypeScript and Vite dependencies. Created the frontend build and local API proxy.
4. Installed PostgreSQL binaries into the project after the system installer did not complete. Initialized the local cluster, created the database and applied the initial migration.
5. Built group workspaces, unified bank and cash accounts, opening balances, ledger posting, transfers, cancellation and basic fixed deposit estimates.
6. Added dashboard totals, recent transactions, transaction search, monthly reports and CSV export.
7. Added automated financial tests, frontend build checks, Git ignore rules, a CI workflow and initial documentation.
8. Made Home the first screen with clickable family cards and workspace navigation.
9. Diagnosed local startup failures. Moved PostgreSQL to port 55432 after the original port could not bind on Windows. Updated the local connection settings and launch scripts.
10. Added a Windows sign-in scheduled supervisor and checked that the app and API responded. Added logs and a manual launcher.
11. Added the family directory with batch entry and duplicate-email checks. Added migrations for account responsibility and transaction member references.
12. Replaced free-text member entry in account and transaction forms with family-member selection. Added member filtering to reports.
13. Applied local migrations, reran tests and the frontend build, and reloaded the API through the supervisor.
14. Initialized Git on `main` and pushed the implementation to the configured [HomeTally repository](https://github.com/yashvi2906/HomeTally). The member-selection commit was `8c910db`.

## Remaining work

### Product functionality

- User accounts, sign-in, profiles, password recovery and actual multi-user group membership.
- Group administration, invitation codes, join requests, approval and member roles.
- Account editing and archival, transaction editing and richer transaction history.
- Cash reconciliation with explicit adjustment records and approval history.
- Fixed deposit lifecycle, funding from accounts, maturity credits, renewal tracking and calendar.
- Category management, monthly budgets, recurring transactions and notifications.
- Broader analytics, financial-year filters, PDF and spreadsheet exports, CSV import preview and duplicate handling.
- Audit history and operational reporting for important changes.

### Delivery and verification

- Complete the original design requirements, including dark mode, richer responsive screens, loading states, confirmation dialogs and pagination.
- Expand automated tests to cover PostgreSQL behavior, concurrent submissions, full browser workflows and the remaining modules.
- Add deployment configuration and complete the requested operational documentation before cloud use.
- Verify installation on a clean machine and hosted CI. No cloud deployment has been performed.

## Guidance for future changes

- Read the current models, routes, frontend and latest migration before changing behavior.
- Keep financial amounts as decimals in the backend and preserve ledger history when changing financial workflows.
- Add migrations for schema changes. Do not recreate or reset the existing local database to apply a change.
- Use member IDs for new member selections and preserve historical names where appropriate.
- Test changes with the existing suite and add tests for new behavior.
- Keep the local supervisor and the API process in mind when reloading the backend. Frontend Vite changes usually reload automatically.
- Update this handover, the README and relevant documents when behavior or setup changes.
- Do not commit local database files, installed dependencies, runtime logs or environment-specific secrets.
