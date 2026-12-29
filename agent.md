# HomeTally project handover

## Start here

Last updated: 29 December 2026. This section is the live tracker. Everything below it is the detailed handover.

### Golden rules for this project

1. Before any work, read this section, then `C:/Users/admin/Desktop/skills.txt`, then [rules.md](rules.md). Load every skill that applies.
2. Update this file in the same turn as any decision, finished task, new problem or changed plan.
3. This file may grow to 10,000 lines. Before it passes that, summarise it to under 2,000 lines, then let it grow again. Never drop open tasks, decisions, risks or the next step.
4. The main session is the orchestrator. Workers are Sonnet 5.6 at extra high effort, used when pieces are independent. The orchestrator re-checks their work.
5. Plan first, wait for Rajiv's yes, then code. Ask when in doubt. Commit and push only when Rajiv asks.

### Where things stand

- **Goal:** finish HomeTally so it runs completely on this PC. Cloud deployment is not part of the goal.
- **Copy:** `C:/Users/admin/Desktop/HomeTally`, branch `rajiv-dev`, from commit `04dcc13`. Phase 1 work is committed locally, one commit per task. Nothing is pushed.
- **Works today:** the features under "Current scope" below. Checked on 29 December 2026 in a throwaway copy with Python 3.12.10 and Node 24.16: 4 of 4 backend tests pass, the frontend builds, and all 4 migrations apply to PostgreSQL 17 and match the models.
- **Set up here:** `scripts/setup.ps1` installs everything and can be run again safely. `scripts/start.cmd` starts the app at http://127.0.0.1:5173. Every current screen was walked in a browser on 29 December 2026 and works, apart from P9.
- **Design:** approved on 29 December 2026. See [the design](docs/superpowers/specs/2026-12-29-new-ui-design.md) and the clickable mock-ups in `docs/design/`.
- **Now:** Rajiv approved [the phase 1 plan](docs/superpowers/plans/2026-12-29-phase-1-run-here-and-new-ui.md) on 29 December 2026 and it is being carried out. The work list shows progress. Sign-in (W05, W06) gets its own plan after it.

### Problems confirmed on 29 December 2026

| ID | Problem | Evidence | Status |
| --- | --- | --- | --- |
| P1 | The database cannot start on this PC. Windows reserves ports 55415 to 55514, which includes the project's 55432. | Binding 55432 fails with WinError 10013. 15432 works. | Fixed: the project now uses 15432 |
| P2 | Identical saves arriving together crash with a server error. The balance stays right. | 8 at once on PostgreSQL: 3 returned 201, 5 returned 500, balance correct. | Open |
| P3 | Retrying a failed save can post it twice, because the form makes a new ID on every submit. | Read in `submit()` in `frontend/src/main.tsx`. Not reproduced. | Open |
| P4 | CSV export writes text that a spreadsheet runs as a formula. | A description of `=HYPERLINK(1)` is exported unchanged. | Open |
| P5 | A family name of only spaces is accepted. | `POST /groups` returned 201. | Open |
| P6 | Frontend packages have known security warnings. | `npm audit`: 1 critical, 1 moderate, through Vite and esbuild. Tried in a throwaway copy: Vite 8.4.6 builds with no code change and clears both. | Open |
| P7 | An account can be overspent below zero. | Spending 5,000 from 1,000 gave -4,000. | Needs a decision, see Q3 |
| P8 | `setup.ps1` stopped with "Virtual environment creation failed" when run a second time. It checked the result of a command it had skipped. | Seen on the second run. | Fixed |
| P9 | Escape does not close a dialog. | Seen in the browser walk. | Open, task 12 |

### Work list

Status is To do, In progress, Done or Blocked.

| ID | Phase | Work | Status |
| --- | --- | --- | --- |
| W01 | 0 Run here | Move the database port to one Windows does not reserve, in every script, setting and document (P1) | Done |
| W02 | 0 Run here | Install, start the app and walk through every current screen | Done |
| W03 | 0 Run here | Fix P2 to P6, each with a test | In progress |
| W04 | 1 Base | Split `main.py` and `main.tsx` into focused modules with no change in behaviour | To do |
| W05 | 1 Base | Accounts, sign-in, profile, password recovery | To do |
| W06 | 1 Base | Membership, roles, invitation codes, join requests, approval, and access checks on every route | To do |
| W07 | 1 Base | New UI shell and shared components from the chosen direction, with light and dark mode and the colour choice | To do |
| W08 | 2 Money | Edit and archive accounts | To do |
| W09 | 2 Money | Edit transactions, filters, full history, pagination | To do |
| W10 | 2 Money | Cash reconciliation with explicit adjustment entries | To do |
| W11 | 2 Money | Fixed deposits: funding from an account, maturity credit, renewal, calendar | To do |
| W12 | 2 Money | Categories and monthly budgets | To do |
| W13 | 2 Money | Recurring transactions | To do |
| W14 | 3 Insight | Notifications inside the app | To do |
| W15 | 3 Insight | Wider reports, including the April to March financial year | To do |
| W16 | 3 Insight | PDF and Excel export, CSV import with preview and duplicate check | To do |
| W17 | 3 Insight | Audit history | To do |
| W18 | 4 Finish | PostgreSQL concurrency tests and browser tests of the main journeys | To do |
| W19 | 4 Finish | Loading and empty states, confirmations, all screen sizes in rule 31 | To do |
| W20 | 4 Finish | Clean install check, CI, final documents | To do |

### Decisions

| Date | Decision | Why |
| --- | --- | --- |
| 29 Dec 2026 | Finish locally, no cloud | Rajiv's goal |
| 29 Dec 2026 | The current UI will be replaced | Rajiv's request |
| 29 Dec 2026 | The new UI is the mix of directions 4 and 1 | Approved by Rajiv after seeing it |
| 29 Dec 2026 | The new UI is built before sign-in | It does not depend on Q5, and Rajiv can use it sooner. Sign-in touches every route, so it gets its own plan |
| 29 Dec 2026 | Plain CSS with variables, as today, unless Q2 changes it | The approved design is a small set of variables. Tailwind and shadcn/ui would add packages without changing the result |
| 29 Dec 2026 | Database port 15432 | Windows can reserve ports from 49152 up. This one is below that and was tested |
| 29 Dec 2026 | The new UI has light and dark mode, a black-and-white base, and a colour the user picks inside the app | Rajiv's request |
| 29 Dec 2026 | The whole site is monochrome; the pie and all other charts are colourful | Rajiv's request |
| 29 Dec 2026 | The overview chart is an interactive 3D pie, not the flow graph | Rajiv's request. The flow graph also needed a sideways scrollbar in smaller windows |
| 29 Dec 2026 | The size limit is counted in lines | Same numbers and wording as rule 24 in the Claimd `rules.md`. To be confirmed, see Q4 |

### UI directions

[Canvas with all five](https://claude.ai/artifact/YWhxbLmZyydfBa2pvidCaP), private to Rajiv. Same made-up family and figures in each, and only features the app already has. Checked at the nine widths in rule 31 with no sideways overflow of the page. On phones, wide tables and charts scroll inside their own box.

| No. | Name | Idea | Main trade-off |
| --- | --- | --- | --- |
| 1 | Passbook | The account statement with a running balance is the screen | Plain; little overview |
| 2 | Night desk | Dark, dense dashboard with chart, categories and table | Familiar look; heavy for less technical members |
| 3 | Household | Everything grouped by family member | Table gets wide with many members |
| 4 | Month story | One sentence and one flow of the month's money | Best for reviewing, weaker for daily entry |
| 5 | Counter | The add-entry form is always open beside the entries | Form takes a third of the screen |

Rajiv asked to see a mix of 4 and 1 before deciding. It is on the same canvas, in the second row:

- **Idea:** each month is a page in the family passbook. Month tabs, then one sentence and a 3D pie of where the month's income went, then the ruled statement with a running balance.
- **Appearance menu** in the header: Light or Dark, and black and white (the default) or green, teal, blue, plum, red, orange. The colour is used only for the main button, the key amount in the headline, and money coming in. It never changes a chart.
- **3D pie** (Rajiv's request, replaces the flow graph): drag to turn and tilt, hover to lift a slice, click a slice or a list row to bring it to the front and see its entries. It is drawn without perspective, so the top of each slice keeps its true share. A list beside it always shows exact amounts. Plain SVG, no chart library.
- **Chart colours:** the site is pure grey; only charts are colourful. Each item keeps its colour in every chart. Validated for colour blindness, neighbours included, in both modes.

| Item | Light | Dark |
| --- | --- | --- |
| Kept | `#008a17` | `#0aac23` |
| Rent | `#6a4ce2` | `#9887ef` |
| School fees | `#ec4647` | `#eb6263` |
| Groceries | `#257de0` | `#338ced` |
| Travel | `#f47230` | `#e76624` |
| Utilities | `#00b894` | `#00a888` |
| Dining | `#f2a600` | `#d28e05` |
| Medical | `#ee7fac` | `#e24d8b` |

- **Limit:** eight colours is the most that stay easy to tell apart. With more categories, the smallest must be grouped as "Other".
- **Checked:** every control clicked in a local copy, text contrast at least 4.5 to 1 in all 14 mode and colour combinations, no overflow at the widths in rule 31. Chromium only.
- **Not in the mock-up:** other months, other accounts, and remembering the choice. The real app must remember it.

### Open questions for Rajiv

- **Q1.** Answered: yes, the mix of 4 and 1 is final.
- **Q2.** Can your friend share the original master prompt? This file refers to it, but it is not in the repository. It asked for Tailwind CSS and shadcn/ui, and the app uses neither. Needed before task 9 of the plan.
- **Q3.** Should an account be allowed to go below zero: yes, yes with a warning, or never?
- **Q4.** Is the 10k and 2k limit in lines?
- **Q5.** Password recovery and invitations normally send email. With no paid services, is a code shown on screen enough?

### Log

- **29 Dec 2026.** Confirmed access to the private repository, including push (dry run only). Cloned `rajiv-dev`. Read all code and documents. Ran the baseline checks above. Added `rules.md` (same copy on the Desktop) and this section. Made five UI directions. Removed the throwaway test copy and its database. Made the mix of 4 and 1 with light and dark mode and a colour choice, then replaced its flow graph with an interactive 3D pie in its own colours. Rajiv approved it. Wrote the design record and the phase 1 plan, and saved the mock-ups in `docs/design/`.
- **29 Dec 2026.** Rajiv approved the plan. Task 1 done: new database port, setup script fixed, app installed and walked through.

---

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

The Windows development setup uses Python 3.12 or newer, a virtual environment in `.venv`, Node.js with npm, PostgreSQL 17.12 binaries under `database/node_modules/`, and a data directory under `database/pgdata/`. Dependencies are pinned in `backend/requirements.txt` and npm lock files.

The web app uses port 5173, the API uses port 8000, and PostgreSQL uses port 15432. The database is named `hometally`. `DATABASE_URL` can override the backend connection. The example URL and bundled local cluster are for development. Local database data, virtual environments, installed packages and runtime logs are excluded from Git.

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
