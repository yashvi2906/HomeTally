# API

Interactive schemas are available at `http://127.0.0.1:8000/docs`. All routes below begin with `/api/v1`.

| Method | Route | Purpose |
| --- | --- | --- |
| GET, POST | /groups | List or create a group with `{"name":"Family"}` |
| GET, POST | /groups/{id}/members | List members or add a batch of directory entries |
| GET, POST | /groups/{id}/accounts | List or create bank/cash accounts |
| GET, POST | /groups/{id}/transactions | List or post transactions |
| POST | /groups/{id}/transactions/{tid}/cancel | Reverse a posted transaction |
| GET, POST | /groups/{id}/deposits | List or add fixed deposits |
| GET | /groups/{id}/summary | Aggregate balances and posted income/expenses |
| GET | /groups/{id}/reports | Monthly totals and expense categories |
| GET | /groups/{id}/reports.csv | Export transaction rows |

Reports accept `start`, `end`, `kind`, `member_id`, `member` and `account` query parameters. Dates use YYYY-MM-DD. Amounts may be supplied as decimal strings.

A member batch looks like `{"members":[{"name":"Example Member","email":"member@example.com"}]}`. Duplicate emails within a group are rejected. Directory entries do not create login accounts.

An account request contains `name`, `kind` (BANK or CASH), `opening`, `opening_date` and optional `holder_member_id`. A transaction request contains a client-generated UUID `id`, `account_id`, `kind` (Income, Expense or Transfer), `amount`, `description`, `date` and optional `category` and `member_id`. Transfers also require `destination_id`. Repeating an identical transaction ID and payload returns the existing record. The older `holder` and `member` text fields remain available for compatibility.

Deposit requests contain `bank`, `principal`, `rate`, `start`, `maturity` and `frequency` (1, 2, 4 or 12). Maturity estimates use compound interest with elapsed days divided by 365.25.

The API currently has no user authentication and must remain local.
