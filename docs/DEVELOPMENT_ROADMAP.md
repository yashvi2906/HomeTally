# Status and roadmap

## Implemented and tested

- Ledger posting, transfer cancellation, duplicate submission and group account validation in automated tests on SQLite and PostgreSQL.
- Fixed deposit estimates and report aggregation in automated tests.
- Family directory batches, duplicate email checks and member selection for accounts, transactions and reports.
- PostgreSQL 17 local installation, database creation and migrations.
- React production build and TypeScript checking.
- Git repository initialization, GitHub push and a CI workflow for backend tests and frontend builds.
- Windows sign-in supervisor script for local services. The scheduled task has to be registered on each PC.

## Added in phase 1 (30 December 2026)

- New design for every screen, light and dark mode, a colour choice and phone layouts.
- Month overview with an interactive 3D pie, and statements with a running balance.
- Backend tests on PostgreSQL, including saves that arrive together, and browser tests in Chromium and WebKit.
- Repeated saves of an entry are stored once. Blank names are refused. CSV text cannot run as a formula.

The full work list, with problems, decisions and status, is in [agent.md](../agent.md).

## Implemented with limited verification

- iPhone and Android behaviour. WebKit and phone sizes are tested, real devices are not.
- Screen readers and Windows high contrast.

## Pending

- User registration, login, password recovery, profiles and group membership and permissions.
- Invitations, approvals, audit history, notifications and cash reconciliation.
- Transaction editing, account archival, deposit lifecycle and linked funding or maturity.
- Budgets, recurring transactions, CSV import, calendar and broader analytics.
- PDF and Excel exports, fuller reporting filters and pagination.
- Deployment review.
- GitHub deployment configuration and verification on a hosted runner.

## Limitations

The current API exposes all groups without user access controls. The local database uses default trust authentication. Avoid real data and keep the application on the local machine. CSV exports contain user-entered text. Text that a spreadsheet would run as a formula starts with an apostrophe. FD calculations are estimates and do not reproduce bank-specific rules.
