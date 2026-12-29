# Architecture

The React application calls versioned FastAPI endpoints through Vite's local proxy. SQLAlchemy persists records in PostgreSQL. Alembic manages schema changes.

Groups contain accounts, transactions and deposits. A posted transaction creates signed ledger entries in the same database transaction. Transfers create equal and opposite entries. Cancellation appends compensating entries. Account balance equals the opening amount plus the sum of ledger entries. Amounts are stored as numeric values with two decimal places.

The current API validates that accounts referenced by transactions belong to the selected group. This is not user access control. Authentication and membership enforcement remain unimplemented.

The schema is defined in `backend/app/models.py` and its initial migration in `backend/alembic/versions/`.

| Table | Purpose |
| --- | --- |
| groups | Family workspace names and IDs |
| family_members | Group, name and email, with unique email per group |
| accounts | Group, name, bank/cash kind, opening amount and date, holder name, optional member reference and active flag |
| transactions | Group, source and optional destination, type, amount, description, category, member name and optional member reference, date, status and creation time |
| ledger_entries | Signed amounts linked to group, account and transaction; phase distinguishes posting and cancellation |
| deposits | Group, bank, principal, annual rate, start and maturity dates, compounding frequency and status |

IDs are UUID strings. Foreign keys connect records. Ledger entries have a unique transaction/account/phase constraint. The database does not yet enforce composite group foreign keys.

The frontend uses a shared member dropdown for account responsibility, transaction attribution and report filtering. Historical records containing only a member name retain that name and do not automatically acquire a directory reference. See [agent.md](../agent.md) for the full handover.
