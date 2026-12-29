# Architecture

The React application calls versioned FastAPI endpoints through Vite's local proxy. SQLAlchemy persists records in PostgreSQL. Alembic manages schema changes.

Groups contain accounts, transactions and deposits. A posted transaction creates signed ledger entries in the same database transaction. Transfers create equal and opposite entries. Cancellation appends compensating entries. Account balance equals the opening amount plus the sum of ledger entries. Amounts are stored as numeric values with two decimal places.

The current API validates that accounts referenced by transactions belong to the selected group. This is not user access control. Authentication and membership enforcement remain unimplemented.

The backend is split by job. `routes/` holds thin endpoints. `schemas.py` checks input, `ledger.py` posts and cancels, `months.py` builds the month summary and the statement, `reporting.py` the reports and CSV, `categories.py` groups categories for both, `deposits.py` estimates maturity, `lookups.py` finds records and `wire.py` prepares answers. All money arithmetic happens here, in decimals.

The frontend keeps the open family, page, month and lists in `App.tsx`. `components/Shell.tsx` is the frame: header, month tabs, phone bar. `pages/` has one file per screen and `components/dialogs/` one per form. `sentences.ts` writes the sentences, `useLoaded.ts` loads the data of one page, and `components/pie/` draws the pie. Colours are CSS variables in `styles/tokens.css`. The design is described in [the design record](superpowers/specs/2026-12-29-new-ui-design.md).

Saving an entry is safe to repeat. The form gives each entry an ID when it opens and keeps it until the save succeeds, and the API answers a repeated ID with the stored entry.

The schema is defined in `backend/app/models.py` and created by the four migrations in `backend/alembic/versions/`.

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
