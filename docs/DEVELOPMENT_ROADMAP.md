# Status and roadmap

## Implemented and tested

- Ledger posting, transfer cancellation, duplicate submission and group account validation in automated SQLite tests.
- Fixed deposit estimates and report aggregation in automated tests.
- Family directory batches, duplicate email checks and member selection for accounts, transactions and reports.
- PostgreSQL 17 local installation, database creation and migrations.
- React production build and TypeScript checking.
- Git repository initialization, GitHub push and a CI workflow for backend tests and frontend builds.
- Windows sign-in supervisor for local services on the configured machine.

## Implemented with limited verification

- Browser screens for groups, accounts, transactions, deposits and reports. The local HTTP endpoints were checked, with no full browser interaction test.
- CSV report export and date filtering.

## Pending

- User registration, login, password recovery, profiles and group membership and permissions.
- Invitations, approvals, audit history, notifications and cash reconciliation.
- Transaction editing, account archival, deposit lifecycle and linked funding or maturity.
- Budgets, recurring transactions, CSV import, calendar and broader analytics.
- PDF and Excel exports, fuller reporting filters and pagination.
- PostgreSQL concurrency tests, automated frontend interaction tests and deployment review.
- GitHub deployment configuration and verification on a hosted runner.

## Limitations

The current API exposes all groups without user access controls. The local database uses default trust authentication. Avoid real data and keep the application on the local machine. CSV exports contain user-entered text, which should be treated as untrusted when opened in spreadsheet software. FD calculations are estimates and do not reproduce bank-specific rules.
