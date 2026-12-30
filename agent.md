# HomeTally project handover

## Start here

Last updated: 30 December 2026. This section is the live tracker. Everything below it is the detailed handover.

### Golden rules for this project

1. Before any work, read this section, then `C:/Users/admin/Desktop/skills.txt`, then [rules.md](rules.md). Load every skill that applies.
2. Update this file in the same turn as any decision, finished task, new problem or changed plan.
3. This file may grow to 10,000 lines. Before it passes that, summarise it to under 2,000 lines, then let it grow again. Never drop open tasks, decisions, risks or the next step.
4. The main session is the orchestrator. Workers are Sonnet 5.6 at extra high effort, used when pieces are independent. The orchestrator re-checks their work.
5. Plan first, wait for Rajiv's yes, then code. Ask when in doubt. **Only Rajiv commits and pushes.** Claude and its workers never do.

### Where things stand

- **Goal:** finish HomeTally so it runs completely on this PC. Cloud deployment is not part of the goal.
- **Copy:** `C:/Users/admin/Desktop/HomeTally`, branch `rajiv-dev`, from commit `04dcc13`. Claude made one local commit, `b6097dd`, for task 1. Rajiv then ruled that only he commits, and chose to leave this one as it is. The rest of phase 1 is in commit `c0fa3e1`, which is on GitHub.
- **Branches:** development happens on `rajiv-dev`. Finished work goes from there into `main`, where Rajiv's friend copies, reviews and changes it. Before new work starts, and before each merge, bring changes from `main` into `rajiv-dev` (`git pull --no-rebase origin main`), so neither side overwrites the other. Rajiv does this, not Claude.
- **For anyone whose copy is older than phase 1:** the database port changed from 55432 to 15432 and packages were added. Run `scripts/stop-db.ps1` before pulling, then `scripts/setup.ps1` after. The saved data stays in `database/pgdata`.
- **Works today:** everything under "Current scope" below, in the new design, on desktop and phone sizes. Checks on 30 December 2026: backend 110 passed on PostgreSQL (101 passed and 9 skipped on SQLite), 77 unit tests, 96 browser tests in Chromium and WebKit, `npm audit` 0, and two final reviews approved.
- **Set up here:** the app is installed and runs on this PC. The database `hometally` is empty; all made-up data was deleted. `scripts/setup.ps1` was changed after its last full run and has not been run again since.
- **Design:** approved on 29 December 2026. See [the design](docs/superpowers/specs/2026-12-29-new-ui-design.md) and the clickable mock-ups in `docs/design/`.
- **How to run it:** the PowerShell commands are in [run.txt](run.txt).
- **Now:** [phase 1](docs/superpowers/plans/2026-12-29-phase-1-run-here-and-new-ui.md) is finished and committed. Rajiv is bringing it into `main`.
- **Next step:** paused by Rajiv on 30 December 2026. When he wants to go on: a plan for sign-in, roles and invitations (W05, W06). It needs the answer to Q5.

### Problems confirmed on 29 December 2026

| ID | Problem | Evidence | Status |
| --- | --- | --- | --- |
| P1 | The database cannot start on this PC. Windows reserves ports 55415 to 55514, which includes the project's 55432. | Binding 55432 fails with WinError 10013. 15432 works. | Fixed: the project now uses 15432 |
| P2 | Identical saves arriving together crash with a server error. The balance stays right. | 8 at once on PostgreSQL: 3 returned 201, 5 returned 500, balance correct. | Fixed: 80 of 80 repeated saves succeed, balance correct |
| P3 | Retrying a failed save can post it twice, because the form makes a new ID on every submit. | Reproduced in a browser: two entries and ₹800 instead of ₹900. | Fixed: the form keeps one ID until the save succeeds |
| P4 | CSV export writes text that a spreadsheet runs as a formula. | A description of `=HYPERLINK(1)` is exported unchanged. | Fixed: such text now starts with an apostrophe |
| P5 | A family name of only spaces is accepted. | `POST /groups` returned 201. | Fixed: blank names are refused and names are trimmed |
| P6 | Frontend packages have known security warnings. | `npm audit`: 1 critical, 1 moderate, through Vite and esbuild. Tried in a throwaway copy: Vite 8.4.6 builds with no code change and clears both. | Fixed: Vite 8.4.6, audit shows 0 |
| P7 | An account can be overspent below zero. | Spending 5,000 from 1,000 gave -4,000. | Needs a decision, see Q3 |
| P8 | `setup.ps1` stopped with "Virtual environment creation failed" when run a second time. It checked the result of a command it had skipped. | Seen on the second run. | Fixed |
| P9 | Escape does not close a dialog. | Seen in the browser walk. | Fixed: dialogs close with Escape, except while saving |
| P10 | Adding the same member twice at once crashed. Two batches could also block each other. | 18 of 80 returned 500 on PostgreSQL. | Fixed |
| P11 | An empty member or destination ID crashed the server. | Seen on PostgreSQL. | Fixed: treated as not given |
| P12 | A NUL character in a text field crashed the server. | Seen on PostgreSQL. | Fixed: refused with 422 |
| P13 | Broken text (lone surrogates) or `%00` in a web address still gives a server error. | Only a hand-made request can send it, and nothing is stored. | Accepted for now, look again with sign-in |
| P14 | A retried family, account or deposit save can create two, because these carry no request ID. | Read in the code. | Open, do with W08 |
| P15 | A mistyped year in a deposit (0026 for 2026) was saved, and then no screen of that family loaded any more. | Reproduced by the final review. | Fixed: dates are checked before saving |
| P16 | An entry dated in the future changed the balance but was not visible in any month. | Reproduced by the final review. | Fixed: future dates are refused |
| P17 | Another website could reach the local app through a manipulated address (DNS rebinding). | A foreign Host header got an answer. | Fixed: other hosts and other websites are refused |
| P18 | `setup.ps1` could damage the database programs if run while the database is on. | Read in the script. | Fixed: the programs are installed only when missing. Read, not run |

Small points left for later: CI runs the backend tests on SQLite only and no browser tests. `alembic check` does not compare CHECK constraints. An archived account has no statement yet (with W08). A message about a failed reload can appear inside a form that was opened right after a save. In a small family, the last pie slice touches "Kept", and some of those colour pairs are close for colour-blind people; names, gaps and amounts tell them apart.

### Work list

Status is To do, In progress, Done or Blocked.

| ID | Phase | Work | Status |
| --- | --- | --- | --- |
| W01 | 0 Run here | Move the database port to one Windows does not reserve, in every script, setting and document (P1) | Done |
| W02 | 0 Run here | Install, start the app and walk through every current screen | Done |
| W03 | 0 Run here | Fix P2 to P6, each with a test | Done |
| W04 | 1 Base | Split `main.py` and `main.tsx` into focused modules with no change in behaviour | Done |
| W05 | 1 Base | Accounts, sign-in, profile, password recovery | To do |
| W06 | 1 Base | Membership, roles, invitation codes, join requests, approval, and access checks on every route | To do |
| W07 | 1 Base | New UI shell and shared components from the chosen direction, with light and dark mode and the colour choice | Done |
| W08 | 2 Money | Edit and archive accounts | To do |
| W09 | 2 Money | Edit transactions, filters, full history, pagination | To do |
| W10 | 2 Money | Cash reconciliation with explicit adjustment entries | To do |
| W11 | 2 Money | Fixed deposits: funding from an account, maturity credit, renewal, calendar | To do |
| W12 | 2 Money | Categories and monthly budgets | To do |
| W13 | 2 Money | Recurring transactions | To do |
| W14 | 3 Insight | Notifications inside the app | To do |
| W15 | 3 Insight | Wider reports, including the April to March financial year | To do |
| W16 | 3 Insight | Excel export of reports (no PDF), CSV import with preview and duplicate check | To do |
| W17 | 3 Insight | Audit history | To do |
| W18 | 4 Finish | PostgreSQL concurrency tests and browser tests of the main journeys | Done for phase 1, extend with each feature |
| W19 | 4 Finish | Loading and empty states, confirmations, all screen sizes in rule 31 | Done for phase 1, extend with each feature |
| W20 | 4 Finish | Clean install check, CI, final documents | To do |

### Decisions

| Date | Decision | Why |
| --- | --- | --- |
| 30 Dec 2026 | Entries and account openings cannot be dated after today | The month tabs end with the current month, so such an entry would vanish while the balance changes. Planning ahead belongs to recurring entries (W13). Claude's decision, open to change |
| 30 Dec 2026 | Develop on `rajiv-dev`, review on `main` | Rajiv's choice. His friend copies the work from `main` and can change or review it there |
| 30 Dec 2026 | Reports are exported to Excel only, no PDF | Rajiv's choice. The CSV download that exists today stays until the Excel export replaces it |
| 30 Dec 2026 | Family invitations use a code, not email | Rajiv's choice. No paid service is needed |
| 30 Dec 2026 | Only Rajiv commits and pushes | Rajiv's rule. Changes are left uncommitted, with a note of what is ready |
| 29 Dec 2026 | Finish locally, no cloud | Rajiv's goal |
| 29 Dec 2026 | The current UI will be replaced | Rajiv's request |
| 29 Dec 2026 | The new UI is the mix of directions 4 and 1 | Approved by Rajiv after seeing it |
| 29 Dec 2026 | The new UI is built before sign-in | It does not depend on Q5, and Rajiv can use it sooner. Sign-in touches every route, so it gets its own plan |
| 30 Dec 2026 | Plain CSS with variables, not Tailwind or shadcn/ui | Confirmed by Rajiv. Users would see no difference, and a switch means restyling every screen |
| 29 Dec 2026 | Database port 15432 | Windows can reserve ports from 49152 up. This one is below that and was tested |
| 29 Dec 2026 | The new UI has light and dark mode, a black-and-white base, and a colour the user picks inside the app | Rajiv's request |
| 29 Dec 2026 | The whole site is monochrome; the pie and all other charts are colourful | Rajiv's request |
| 29 Dec 2026 | The overview chart is an interactive 3D pie, not the flow graph | Rajiv's request. The flow graph also needed a sideways scrollbar in smaller windows |
| 30 Dec 2026 | This file: at most 10k lines, then compressed to 2k with all main points kept, and repeat | Rajiv's rule |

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
- **Q2.** Can your friend share the original master prompt? This file refers to it, but it is not in the repository. It asked for Tailwind CSS and shadcn/ui, and the app uses neither. The styling is decided (plain CSS), but the rest of the prompt would still help with later phases.
- **Q3.** Should an account be allowed to go below zero: yes, yes with a warning, or never?
- **Q4.** Answered on 30 December 2026: at most 10k, then compress to 2k with all main points kept, and repeat. Counted in lines.
- **Q5.** Partly answered on 30 December 2026: invitations use a code. Still open: is a code shown on screen also enough for a password reset?

### Log

- **29 Dec 2026.** Confirmed access to the private repository, including push (dry run only). Cloned `rajiv-dev`. Read all code and documents. Ran the baseline checks above. Added `rules.md` (same copy on the Desktop) and this section. Made five UI directions. Removed the throwaway test copy and its database. Made the mix of 4 and 1 with light and dark mode and a colour choice, then replaced its flow graph with an interactive 3D pie in its own colours. Rajiv approved it. Wrote the design record and the phase 1 plan, and saved the mock-ups in `docs/design/`.
- **29 Dec 2026.** Rajiv approved the plan. Task 1 done: new database port, setup script fixed, app installed and walked through.
- **30 Dec 2026.** Tasks 2, 3 and 4 done and checked: backend tests run on SQLite (40 passed, 8 skipped) and PostgreSQL (48 passed), saving is safe when requests repeat, frontend tools updated with 7 unit tests. All uncommitted, for Rajiv.
- **30 Dec 2026.** Tasks 5, 6, 7 and 10 done and reviewed: backend split into modules, month summary and statement (SQLite 80 passed and 8 skipped, PostgreSQL 88 passed), safe retry with browser tests (8 passed in Chromium and WebKit), and the 3D pie. Added `run.txt`. The app runs for Rajiv with a made-up family in the database `hometally_demo_test`. Tasks 8 and 9 in progress.
- **30 Dec 2026.** Tasks 8, 9, 11, 12 and 13 done. The final review found a critical old fault (P15) and P16 to P18; all fixed and reviewed again. All made-up data and test databases deleted at Rajiv's request. Phase 1 finished, uncommitted.
- **30 Dec 2026.** Phase 1 committed as `c0fa3e1` and pushed to `rajiv-dev`. Rajiv asked to bring it into `main`. Checked first: `main` has nothing that `rajiv-dev` lacks, so there can be no conflict; no secrets or installed files are in the commit; 101 backend tests passed and 9 skipped on SQLite, 77 unit tests and the build passed. PostgreSQL and browser tests were not repeated.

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
| API | `backend/app/routes/` and the modules beside it | FastAPI routes, request validation, calculations and persistence operations |
| Models | `backend/app/models.py` | SQLAlchemy relational mappings and constraints |
| Database connection | `backend/app/database.py` | Engine, session factory and connection URL |
| Migrations | `backend/alembic/` | Schema creation and evolution |
| PostgreSQL | `database/` | Windows binary package, local data directory and creation helper |
| Tests | `backend/tests/` | API and financial behavior tests using temporary SQLite |
| Automation | `scripts/` | Setup, launch, database operations and Windows supervisor |
| CI | `.github/workflows/ci.yml` | Backend tests and frontend build on pushes and pull requests |
| Documentation | `docs/` | Architecture, database, API and roadmap notes |

The frontend calls relative `/api/v1/` URLs. During development Vite forwards those requests to the FastAPI process on port 8000. FastAPI creates SQLAlchemy sessions for database operations. PostgreSQL persists the data. Responses include decimal amounts as strings to preserve the backend representation. The UI formats values using the Indian locale.

The frontend keeps the open family, page, month and lists in `App.tsx`. `components/Shell.tsx` is the frame with header, month tabs and phone bar, `pages/` has one file per screen, `components/dialogs/` one per form, and `components/pie/` the 3D pie. Colours are CSS variables in `styles/tokens.css`. There is no router or state library.

The backend is split by job: `main.py` starts the app, `routes/` holds the endpoints, `schemas.py` the input rules, `ledger.py` posting and cancelling, `months.py` the month summary and statement, `reporting.py` reports and CSV, `categories.py` the shared grouping of categories, `deposits.py` the maturity estimate, `lookups.py` finding records, and `wire.py` turning results into JSON.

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

Cancellation locks the transaction row where supported, adds opposite entries for the original posting and marks the transaction cancelled. Repeating cancellation returns the existing cancelled record. A client-generated UUID identifies a posting request. Repeating an identical request returns the existing record, also when copies arrive at the same moment; reusing the ID for different data produces a conflict. Both are tested on PostgreSQL.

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
| GET | `/groups/{gid}/months/{month}` | One month: income, spending, what was kept, and categories with their chart slot |
| GET | `/groups/{gid}/statement?month=&account_id=` | One month as a passbook with a running balance, for the family or one account |

Member batches contain a `members` array of objects with `name` and `email`. Emails are trimmed and lowercased. The same email cannot be added twice to one group. Account creation accepts `holder_member_id`. Transaction creation accepts `member_id`. When an ID is supplied, the corresponding member must belong to that group.

Report query parameters include `start`, `end`, `kind`, `member_id`, `member` and `account`. The UI uses member IDs. The older name parameter remains available for historical records. CSV exports include user-entered text and should be treated as untrusted when opened in spreadsheet applications.

## User workflow

1. Choose **Add family**, then open it.
2. **Members**, **Add members**: several names and emails in one window.
3. **Accounts**, **Add account**: bank or cash, opening amount and date, responsible member.
4. **Add entry** at the top: expense, income or transfer. A transfer also needs a destination.
5. **Overview**: the month as a sentence, a pie and a statement. The tabs change the month.
6. **Transactions**: the month's entries with search. A wrong entry is cancelled and added again; the cancelled one stays visible.
7. **Fixed deposits**: principal, rate, dates and compounding.
8. **Reports**: dates or a member, and a CSV download.
9. **Appearance**: light or dark, and the colour of buttons and key amounts.

## Local environment

The Windows development setup uses Python 3.12 or newer, a virtual environment in `.venv`, Node.js with npm, PostgreSQL 17.12 binaries under `database/node_modules/`, and a data directory under `database/pgdata/`. Dependencies are pinned in `backend/requirements.txt` and npm lock files.

The web app uses port 5173, the API uses port 8000, and PostgreSQL uses port 15432. The database is named `hometally`. `DATABASE_URL` can override the backend connection. The example URL and bundled local cluster are for development. Local database data, virtual environments, installed packages and runtime logs are excluded from Git.

See [README.md](README.md) for setup commands and [docs/DATABASE.md](docs/DATABASE.md) for migration and backup commands. The Windows launcher requires the dependencies and database to have been initialized first.

### Windows supervisor

The Windows scheduled task named `HomeTally Local Supervisor` runs `scripts/supervise.py` with the virtual environment's Python windowless executable. It is triggered at the user's Windows sign-in and is allowed to run on battery power. Its execution time limit is disabled. It checks the database connection and local HTTP endpoints every 15 seconds.

The supervisor starts PostgreSQL with `pg_ctl` if it is stopped, then launches the API and Vite when their endpoints are unavailable. It writes logs under `runtime-logs/`. It does not keep a powered-off or sleeping laptop accessible. It is triggered at Windows sign-in, independent of ChatGPT. If the project directory moves, the scheduled task's absolute paths must be updated.

The supervisor can start stopped processes. It does not currently recover a child process that remains alive while hung, and task registration is a machine-local setting that is not recreated by cloning the repository. The manual launcher is `scripts/start.cmd`; avoid running it while the supervisor is active. Task state can be viewed in Windows Task Scheduler or with `Get-ScheduledTask -TaskName 'HomeTally Local Supervisor'`.

## Verification performed

Last full run on 30 December 2026, on this PC with Python 3.12.10 and Node 24.16.

| What | Result |
| --- | --- |
| Backend on PostgreSQL 17 | 110 passed |
| Backend on SQLite | 101 passed, 9 skipped (they need PostgreSQL) |
| Frontend unit tests | 77 passed |
| Browser tests, Chromium and WebKit | 96 passed |
| Build and type check | passed |
| `npm audit` | 0 vulnerabilities |

The browser tests cover every dialog, repeated and lost saves, the overview and account figures against the API, light and dark, the menus, and all pages and dialogs at nine widths from 1920 to 320 for sideways scrolling, cut text, control size and contrast. Backend tests cover saves and cancels that arrive together, month and statement figures against a separate calculation, and that models match the migrations.

Not checked: a real iPhone or Android phone, a screen reader, Firefox, Windows high contrast, the CSV file in a spreadsheet program, hosted CI, and a first installation on another PC.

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
