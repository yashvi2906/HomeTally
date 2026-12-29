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
| GET | /groups/{id}/months/{month} | One month: income, spending, and the categories behind the pie |
| GET | /groups/{id}/statement | One month as a passbook, with a running balance |

Reports accept `start`, `end`, `kind`, `member_id`, `member` and `account` query parameters. Dates use YYYY-MM-DD. Amounts may be supplied as decimal strings.

`expense_categories` in `/reports` groups categories as the month summary does (below): case and outer spaces are ignored, a blank category is `Uncategorized`, and the name is the spelling saved first, even if that entry is outside the filters. The CSV export keeps each category as it was saved.

A member batch looks like `{"members":[{"name":"Example Member","email":"member@example.com"}]}`. Duplicate emails within a group are rejected. Directory entries do not create login accounts.

An account request contains `name`, `kind` (BANK or CASH), `opening`, `opening_date` and optional `holder_member_id`. A transaction request contains a client-generated UUID `id`, `account_id`, `kind` (Income, Expense or Transfer), `amount`, `description`, `date` and optional `category` and `member_id`. Transfers also require `destination_id`. Repeating an identical transaction ID and payload returns the existing record. The older `holder` and `member` text fields remain available for compatibility.

Deposit requests contain `bank`, `principal`, `rate`, `start`, `maturity` and `frequency` (1, 2, 4 or 12). Maturity estimates use compound interest with elapsed days divided by 365.25.

## Refused requests

Each answers with a `detail` text, except 422, whose `detail` lists the fields.

| Status | When |
| --- | --- |
| 400 | An account `opening_date` or an entry `date` after today (the date of this PC): "The date is in the future. Check the day and year." Before 1900: "Check the year of the date." |
| 400 | A deposit `start` or `maturity` outside 1900 to 2100: "Check the year of the start date." (or "maturity date"). A term over 20 years: "A deposit can run for at most 20 years." |
| 400 | The `Host` header is not `127.0.0.1` or `localhost`. The body is plain text, "Invalid host header". |
| 403 | A POST or other change with an `Origin` header other than `http://127.0.0.1` or `http://localhost` (any port). A request without `Origin`, such as from a script, is accepted. |
| 409 | An entry `id` already saved with different details, or a member email already listed in the family. |
| 422 | A field of the wrong shape, including a family, member, account or bank name or an entry description that is empty or only spaces. |

`GET /groups/{id}/summary` answers `bank`, `cash`, `fd` (active deposit principal), `maturity_estimate`, `income`, `expense` and `assets` (`bank` + `cash` + `fd`). `/reports.csv` rows are sorted by date, then by when they were saved.

## Month summary and statement

`month` is `YYYY-MM`, anything else gives 422. An unknown family gives 404. Amounts are strings with two decimals. Only posted entries count, so cancelled ones are left out.

`GET /groups/{id}/months/2026-12`:

```json
{"month": "2026-12", "income": "142000.00", "expense": "84500.00", "kept": "57500.00",
 "income_by_member": [{"member": "Vikram", "amount": "96000.00"}],
 "categories": [{"name": "Rent", "slot": 1, "amount": "32000.00",
   "entries": [{"date": "2026-12-03", "description": "Rent", "amount": "32000.00"}]}]}
```

- Transfers and opening balances are neither income nor spending. `kept` is negative when more went out than came in.
- `income_by_member` is largest first, one item per member (two members may share a name). Income without a member is `Family`.
- Categories are matched ignoring case and outer spaces and show the spelling saved first. A blank category is `Uncategorized`.
- `slot` is the chart colour, 1 to 7. Categories are ranked by everything the family has ever spent on them, ties by name, so a category keeps its colour from month to month. With more than seven, the first six keep their own slot and the rest are `Other` in slot 7. A category the family itself calls "Other" is then part of that slice.
- Categories are in slot order and only those with spending in the month are listed. Their entries are sorted by date, then by when they were saved.

`GET /groups/{id}/statement?month=2026-12&account_id=<optional>`:

```json
{"month": "2026-12", "brought_forward": "487600.00", "closing": "545100.00", "change": "57500.00",
 "total_in": "142000.00", "total_out": "84500.00",
 "rows": [{"id": "...", "date": "2026-12-26", "description": "Cash withdrawal", "category": "Transfer",
   "member": "Vikram", "kind": "Transfer", "in": null, "out": null, "moved": "10000.00", "balance": "550660.00"}]}
```

- Without `account_id` all bank and cash accounts are combined: a transfer fills `moved` only and leaves the balance unchanged. Deposits are not included.
- With `account_id` a transfer fills `in` or `out`, counts in the totals, and its category is `Transfer to <account>` or `Transfer from <account>`. An account that is inactive or belongs to another family gives 400.
- An account opened before the month is part of `brought_forward`. One opened during the month adds a row with `kind` `Opening`, category `Opening` and the account's ID as `id`; its amount is in `in` but not in `total_in`, so `change` can differ from `total_in - total_out`.
- Rows are sorted by date, opening rows first, then by when they were saved. `category` of income saved without one is `Income`.
- `member` is `Family` for an entry saved without one, and empty on an opening row.

The API currently has no user authentication and must remain local.
