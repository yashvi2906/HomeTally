# Phase 1: Runs here, with the new UI. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** HomeTally runs on Rajiv's PC, its known defects are fixed, and every current feature works in the approved new UI.

**Architecture:** The backend keeps its routes and database schema, is split into small modules, and gains two read-only endpoints: a month summary and a statement. The frontend is split into pages and components, then restyled with CSS variables. All money arithmetic stays on the backend.

**Tech Stack:** FastAPI, SQLAlchemy, PostgreSQL 17, React 18, TypeScript, Vite 8, plain CSS, Vitest, Playwright.

**Spec:** [2026-12-29-new-ui-design.md](../specs/2026-12-29-new-ui-design.md)

## Global Constraints

- Work on branch `rajiv-dev` in `C:/Users/admin/Desktop/HomeTally`. Never push.
- One local commit per task, only if Rajiv has allowed commits. Workers never commit; the orchestrator does after re-checking.
- Every worker first reads `rules.md`, `C:/Users/admin/Desktop/skills.txt`, the spec and its own task. Workers do not edit `agent.md` or `rules.md`.
- Workers are Sonnet 5.6 at extra high effort. At most two run at once, one per lane.
- Python 3.12 or newer. Node 22.12 or newer. No Docker, no paid service, and the running app makes no request outside this PC.
- Ports: database 15432, API 8000, web 5173. Browser tests use API 8010 and web 5183.
- New packages, and no others: `vite@8.4.6`, `vitest@5.1.2`, `@playwright/test@1.66.0` (matches the browsers already installed), `@fontsource/ibm-plex-sans@6.0.1`, `@fontsource-variable/literata@6.0.2`.
- Money is `Decimal` in Python and a string on the wire. The frontend formats amounts; it does not add or subtract them.
- No migration in this phase. The four existing backend tests keep their assertions.
- Never run a test against the `hometally` database. Test databases end in `_test`.
- Files stay under 500 lines, functions under 100.

## Review Focus

1. **More went out than came in.** Expect the second sentence in the spec, no Kept slice, and shares of the spending. Tasks 6, 10, 11.
2. **A month with nothing recorded.** Expect "Nothing is recorded for December yet.", an Add entry button and no pie. Tasks 6, 11.
3. **One slice is more than half, or all, of the pie.** The mock-up's drawing breaks at 180 degrees or more; expect a correct shape. Task 10.
4. **Categories typed differently, left blank, or more than seven.** Expect one slice for "Groceries" and " groceries", "Uncategorized" for blank, and "Other" for the rest. Task 6.
5. **An account opened during the month, or a month before it opened.** Expect an opening row that is not counted as income, and an empty statement before that. Task 6.

## Files

| Path | Responsibility |
| --- | --- |
| `backend/app/main.py` | Create the app and include the routers, nothing else |
| `backend/app/schemas.py` | Request models and shared field types |
| `backend/app/wire.py` | Turn records and decimals into JSON values |
| `backend/app/lookups.py` | Find a group, account or member, or raise |
| `backend/app/ledger.py` | Balance, posting, cancelling |
| `backend/app/deposits.py` | Maturity estimate |
| `backend/app/reporting.py` | Report rows, monthly totals, CSV |
| `backend/app/months.py` | Month summary and statement |
| `backend/app/routes/*.py` | `groups`, `members`, `accounts`, `transactions`, `deposits`, `reports`, `months` |
| `backend/tests/conftest.py`, `postgres.py`, `mehra_family.py`, `serve_e2e.py` | Test database, demo family, API for browser tests |
| `frontend/src/api.ts`, `format.ts`, `months.ts`, `sentences.ts`, `appearance.ts` | Calls and types, amounts, months, copy, theme |
| `frontend/src/App.tsx`, `pages/*.tsx`, `components/*.tsx` | Selected family, page and month; screens; shared parts |
| `frontend/src/components/pie/geometry.ts`, `IncomePie.tsx` | Pie shapes; pie behaviour |
| `frontend/src/styles/*.css` | `tokens`, `base`, `shell`, `pages` |
| `frontend/e2e/*.spec.ts` | Browser journeys and the screen size sweep |

## Order

```
1 → 2 ┬ backend lane:  3 → 5 → 6 ─────────────┐
      └ frontend lane: 4 → 7 → 8 → 9 → 10 ────┴→ 11 → 12 → 13
```

Task 1 and Task 13 are done by the orchestrator, because they use the shared database, ports and browser.

---

### Task 1: The app runs on this PC

Work items W01, W02. Problem P1.

**Files:** Modify `.env.example`, `backend/app/database.py`, `database/create_database.py`, `scripts/setup.ps1`, `scripts/start-db.ps1`, `scripts/start.ps1`, `scripts/start.cmd`, `scripts/supervise.py`, `docs/DATABASE.md`, `README.md`

- [ ] **Step 1:** `git grep -n 55432 -- . ':!agent.md' ':!docs/superpowers'` prints 17 lines. This is the failing check.
- [ ] **Step 2:** Replace all 17 with `15432`. In `README.md`, change the requirement to Python 3.12 or newer and Node.js 22.12 or newer.
- [ ] **Step 3:** Run the Step 1 command again. Expected: no output.
- [ ] **Step 4:** Run `scripts/setup.ps1`. Expected: ends without an error, and `alembic current` prints `f87c8011504d (head)`.
- [ ] **Step 5:** Start the API and web app. Expected: `http://127.0.0.1:8000/api/v1/groups` returns `[]` and `http://127.0.0.1:5173` returns 200.
- [ ] **Step 6:** In a browser, use every current screen once with a family named "Setup check". Record what works and what does not in `agent.md`. Any new defect becomes a row in the problems table.
- [ ] **Step 7:** Commit `Use a database port Windows does not reserve`.

Your friend's data is safe: the port is only a start option. Their supervisor must be restarted once after they pull this.

### Task 2: Tests can run on PostgreSQL

**Files:** Create `backend/tests/conftest.py`, `backend/tests/postgres.py`, `backend/tests/test_database.py`. Modify `backend/tests/test_finance.py` (setup lines 1 to 16 only).

**Interfaces, produces:**
- `postgres.recreate_database(url: str) -> None`: drops, creates and migrates to head. Raises `ValueError` unless the database name ends in `_test`.
- Fixtures `api: TestClient`, `family: str` (path `/api/v1/groups/<id>` of a new family), and marker `postgres` that skips on SQLite.
- `TEST_DATABASE_URL` selects PostgreSQL. Without it, a temporary SQLite file is used, as today.

- [ ] **Step 1: Failing tests** in `test_database.py`:

```python
def test_refuses_a_real_database():
    with pytest.raises(ValueError):
        recreate_database("postgresql+psycopg://postgres@127.0.0.1:15432/hometally")

@pytest.mark.postgres
def test_models_match_migrations():
    command.check(Config("alembic.ini"))
```

- [ ] **Step 2:** Run `python -m pytest -q` in `backend`. Expected: import error for `postgres`.
- [ ] **Step 3:** Implement. `conftest.py` must set `DATABASE_URL` before `app` is imported.
- [ ] **Step 4:** Without the variable: `5 passed, 1 skipped`. With `TEST_DATABASE_URL=postgresql+psycopg://postgres@127.0.0.1:15432/hometally_test`: `6 passed`.
- [ ] **Step 5:** Commit `Run backend tests on PostgreSQL as well as SQLite`.

### Task 3: Fix the backend defects

Problems P2, P4, P5, and the message for P3.

**Files:** Modify `backend/app/main.py`. Create `backend/tests/test_input_safety.py`, `backend/tests/test_concurrency.py`.

**Interfaces, produces:** `csv_text(value: str) -> str`; field types `Name` (1 to 120 characters after trimming) and `Description` (1 to 250 after trimming).

- [ ] **Step 1: Failing tests:**
  - `test_same_entry_sent_at_once_is_saved_once` (postgres): 8 threads post the same expense of 100 from an account opened with 1000. All return 201 with the same `id`; the balance is `900.00`.
  - `test_reused_id_with_other_details`: 409 with `This entry was already saved with different details. Check the list before saving again.`
  - `test_blank_names_are_rejected`, for a family, member, account, deposit bank and entry description of `"   "`: 422.
  - `test_names_are_trimmed`: `" Mehra "` is stored as `Mehra`.
  - `test_csv_text`: `=1+1`, `+1`, `-1`, `@a`, `\t=1` and `\r=1` gain a leading `'`; `Rent` and an empty string do not change.
  - `test_csv_export_is_safe`: a description of `=HYPERLINK(1)` is exported as `'=HYPERLINK(1)`.
- [ ] **Step 2:** Run on both databases. Expected: these fail, the earlier ones pass.
- [ ] **Step 3:** Implement. For the race, catch `IntegrityError` outside the failed session, read the stored entry in a new session, and apply the same comparison as today. If no entry exists, raise the original error. Use `csv_text` for description, category and member.
- [ ] **Step 4:** Run on both databases. Expected: all pass; the race test is skipped only on SQLite.
- [ ] **Step 5:** Commit `Fix duplicate saves, blank names and unsafe CSV text`.

### Task 4: Update the frontend tools

Problem P6.

**Files:** Modify `frontend/package.json`, `frontend/package-lock.json`, `frontend/src/main.tsx`, `.github/workflows/ci.yml`. Create `frontend/src/format.ts`, `frontend/src/format.test.ts`.

**Interfaces, produces:** `rupees(value: string | number | undefined): string`; `npm test` runs `vitest run`.

- [ ] **Step 1:** Install the five packages in Global Constraints at those exact versions.
- [ ] **Step 2: Failing test** `format.test.ts`:

```ts
test.each([
  ['142000.00', '₹1,42,000'], ['1250.5', '₹1,250.50'], ['-4000', '−₹4,000'],
  ['0', '₹0'], ['-0.00', '₹0'], [undefined, '₹0'], ['1045100', '₹10,45,100'],
])('rupees(%s) is %s', (value, text) => expect(rupees(value)).toBe(text))
```

- [ ] **Step 3:** Move `rupees` out of `main.tsx` into `format.ts` and make the test pass.
- [ ] **Step 4:** Set CI to Node 22 and add `npm test` before the build.
- [ ] **Step 5:** Expected: `npm test` 7 passed; `npm run build` succeeds; `npm audit` prints `found 0 vulnerabilities`.
- [ ] **Step 6:** Commit `Update Vite, clear security warnings and add unit tests`.

### Task 5: Split the backend

Work item W04. No change in behaviour.

**Files:** All `backend/app` files in the table above except `months.py` and `routes/months.py`.

**Interfaces, produces:** `wire(value)`, `require_group(db, gid)`, `account_for(db, gid, aid)`, `member_for(db, gid, mid)`, `balance(db, account) -> Decimal`, `estimate(deposit) -> Decimal`, `report_rows(...)`, all with today's behaviour. Each route file exposes `router`.

- [ ] **Step 1:** Save `app.openapi()` as JSON outside the repository.
- [ ] **Step 2:** Move the code. Keep route function names, since they are part of the schema. Replace the repeated member lookup in `create_account` with `member_for`.
- [ ] **Step 3:** Expected: `app.openapi()` equals the saved JSON, both test runs give the Task 3 counts, and no file exceeds 200 lines.
- [ ] **Step 4:** Commit `Split the backend into focused modules`.

### Task 6: Month summary and statement

**Files:** Create `backend/app/months.py`, `backend/app/routes/months.py`, `backend/tests/mehra_family.py`, `backend/tests/test_months.py`. Modify `backend/app/main.py`, `docs/API_DOCUMENTATION.md`.

**Interfaces, produces:**

`GET /api/v1/groups/{gid}/months/{month}`, where `month` is `YYYY-MM`, otherwise 422:

```json
{"month": "2026-12", "income": "142000.00", "expense": "84500.00", "kept": "57500.00",
 "income_by_member": [{"member": "Vikram", "amount": "96000.00"}],
 "categories": [{"name": "Rent", "slot": 1, "amount": "32000.00",
   "entries": [{"date": "2026-12-03", "description": "Rent", "amount": "32000.00"}]}]}
```

`GET /api/v1/groups/{gid}/statement?month=2026-12&account_id=<optional>`:

```json
{"month": "2026-12", "brought_forward": "487600.00", "closing": "545100.00", "change": "57500.00",
 "total_in": "142000.00", "total_out": "84500.00",
 "rows": [{"id": "...", "date": "2026-12-26", "description": "Cash withdrawal", "category": "Transfer",
   "member": "Vikram", "kind": "Transfer", "in": null, "out": null, "moved": "10000.00", "balance": "550660.00"}]}
```

**Rules:**
- Only posted entries count. Cancelled ones are left out; they net to zero.
- Categories group by trimmed, case-insensitive name and show the earliest spelling. Blank is `Uncategorized`, as in today's reports. Slots follow the ranking in the spec, ties by name. The list is in slot order.
- An account opened before the month adds its opening balance to `brought_forward`. One opened within the month adds a row with `kind: "Opening"`, description `Opening balance` (family: `Opening balance, <account>`), and `in` set, left out of `total_in`. One opened later adds nothing.
- Without `account_id`, all bank and cash accounts are combined, transfers fill only `moved`, and deposits are left out.
- With `account_id`, a transfer fills `in` or `out`, counts in the totals, and its category reads `Transfer to <account>` or `Transfer from <account>`.
- Rows sort by date, opening rows first, then by creation time.

`mehra_family.seed(send: Callable[[str, dict], dict]) -> str` creates the family below and returns its ID. `python tests/mehra_family.py <base URL>` does the same over HTTP and prints the ID.

Members Vikram, Anita, Riya. Accounts opened 2026-11-30: Salary account (bank, Vikram) 146740; Joint savings (bank, Anita) 323130; Household cash (cash, Anita) 13580; Pocket money (cash, Riya) 4150. Deposits: State bank deposit 300000 at 7.1, 2026-03-14 to 2027-03-14; Post office deposit 200000 at 6.8, 2026-09-02 to 2027-09-02; both quarterly.

| Dec | Description | Category | Member | Account | Amount |
| --- | --- | --- | --- | --- | --- |
| 1 | Salary, December | | Vikram | Salary account | +96000 |
| 1 | Salary, December | | Anita | Joint savings | +46000 |
| 3 | Rent | Rent | Vikram | Salary account | 32000 |
| 5 | Monthly ration | Groceries | Anita | Joint savings | 6480 |
| 7 | Monthly groceries | Groceries | Vikram | Salary account | 2900 |
| 9 | Auto and metro | Travel | Anita | Household cash | 1200 |
| 10 | School fees, term 3 | School fees | Anita | Joint savings | 18500 |
| 12 | Anniversary dinner | Dining | Vikram | Salary account | 2000 |
| 14 | Bus pass | Travel | Riya | Pocket money | 1000 |
| 15 | Internet and gas | Utilities | Vikram | Salary account | 1820 |
| 16 | Dental check-up | Medical | Anita | Joint savings | 2000 |
| 18 | Fruit, milk and vegetables | Groceries | Anita | Household cash | 3340 |
| 19 | Lunch with colleagues | Dining | Anita | Household cash | 1500 |
| 20 | Pharmacy | Medical | Anita | Household cash | 1150 |
| 22 | Train tickets | Travel | Vikram | Salary account | 4200 |
| 24 | Dinner with friends | Dining | Riya | Pocket money | 850 |
| 26 | Cash withdrawal | | Vikram | Salary account to Household cash | 10000 |
| 27 | Electricity bill | Utilities | Vikram | Salary account | 3420 |
| 28 | Weekly groceries | Groceries | Anita | Household cash | 2140 |

- [ ] **Step 1: Failing tests** in `test_months.py`:
  - `test_december_summary`: the totals above; members Vikram 96000 and Anita 46000; slots 1 to 7 are Rent 32000, School fees 18500, Groceries 14860, Travel 6400, Utilities 5240, Dining 4350, Medical 3150; Groceries has 4 entries.
  - `test_family_statement`: brought forward 487600, closing 545100, 19 rows, and the last balance equals closing.
  - `test_account_statement`, Salary account: 146740 to 186400, change 39660, in 96000, out 56340, 8 rows.
  - `test_closing_matches_account_balances`: the family closing equals the sum of balances from `/accounts`.
  - `test_spending_more_than_income`: income 40000 and spending 52000 give `kept` of `-12000.00`.
  - `test_empty_month`: zero totals, empty lists, closing equals brought forward.
  - `test_category_spelling_and_blank`: `Groceries`, ` groceries ` and `GROCERIES` are one item named `Groceries`; blank is `Uncategorized`.
  - `test_more_than_seven_categories`: with 9, slots 1 to 6 are the largest and slot 7 is `Other` with the other three added up.
  - `test_account_opened_mid_month` and `test_month_before_opening`: as in the rules.
  - `test_cancelled_entry_is_left_out`, `test_bad_month_is_422` for `2026-13` and `december`, `test_account_of_another_family_is_400`.
- [ ] **Step 2:** Run. Expected: all fail with 404 or an import error.
- [ ] **Step 3:** Implement `month_summary(db, gid: str, month: str) -> dict` and `statement(db, gid: str, month: str, account_id: str | None) -> dict` in `months.py`. The routes only open a session and call them.
- [ ] **Step 4:** Run on both databases. Expected: all pass.
- [ ] **Step 5:** Commit `Add month summary and statement`.

### Task 7: Browser tests and safe retry

Problem P3. Done on the old screens first, so the test proves the defect.

**Files:** Create `frontend/playwright.config.ts`, `frontend/e2e/journey.spec.ts`, `frontend/e2e/retry.spec.ts`, `backend/tests/serve_e2e.py`. Modify `frontend/vite.config.ts`, `frontend/src/main.tsx`, `frontend/package.json`, `.gitignore` (Playwright output).

**Interfaces, produces:**
- `serve_e2e.py` recreates `hometally_e2e_test` and serves the API on 8010.
- `vite.config.ts` sends `/api` to `process.env.HOMETALLY_API`, or `http://127.0.0.1:8000` when unset.
- `npm run e2e` starts both servers and runs Chromium and WebKit. PostgreSQL must already be running.

- [ ] **Step 1:** `journey.spec.ts`: create a family, a member, an account with 1000 and an expense of 100; see 900; cancel it; see 1000. Expected: pass on the old screens.
- [ ] **Step 2: Failing test** `retry.spec.ts`: the first save reaches the server but its reply is dropped (`route.fetch()` then `route.abort()`). Press Save again. Expected in the end: one entry and a balance of 900. Today it fails with two entries and 800.
- [ ] **Step 3:** Create the entry ID when the dialog opens and keep it until a save succeeds. After a 409, reload the list and keep the dialog open with the server's message.
- [ ] **Step 4:** `npm run e2e`. Expected: 4 passed (2 tests in 2 browsers).
- [ ] **Step 5:** Commit `Stop a retried save from posting twice`.

### Task 8: Split the frontend

Work item W04. No change in behaviour.

**Files:** Create `frontend/src/api.ts`, `App.tsx`, `pages/{Home,Overview,Transactions,Accounts,Deposits,Members,Reports}Page.tsx`, `components/{MemberSelect,TransactionRows}.tsx`, `components/dialogs/{Family,Members,Account,Entry,Deposit}Dialog.tsx`. Reduce `main.tsx` to mounting `App`.

**Interfaces, produces:** `api<T>(path: string, body?: unknown): Promise<T>`; types `Family`, `Member`, `Account`, `Entry`, `Deposit`, `Summary`, `Report`; `App` owns the family, page and loaded data and passes them down as props.

- [ ] **Step 1:** Move the code. Do not add a router or a state library.
- [ ] **Step 2:** Expected: `npm test`, `npm run build` and `npm run e2e` give the same results as Task 7; no file exceeds 200 lines.
- [ ] **Step 3:** Commit `Split the frontend into pages and components`.

### Task 9: Shell, months and appearance

**Files:** Create `frontend/src/styles/{tokens,base,shell}.css`, `appearance.ts`, `appearance.test.ts`, `months.ts`, `months.test.ts`, `components/{Shell,MonthTabs,AppearanceMenu,Icon}.tsx`, `e2e/appearance.spec.ts`. Modify `App.tsx`, `main.tsx`, `index.html`. Delete `style.css` once nothing uses it.

**Interfaces, produces:**
- `type Theme = 'light' | 'dark'`; `type UiColour = 'mono' | 'green' | 'teal' | 'blue' | 'plum' | 'red' | 'orange'`; `type Appearance = { theme: Theme; colour: UiColour }`
- `readAppearance(storage: Pick<Storage, 'getItem'>, prefersDark: boolean): Appearance`, keys `hometally.theme` and `hometally.colour`
- `useAppearance(): [Appearance, (change: Partial<Appearance>) => void]`, which also sets `data-theme` and `data-colour` on `<html>`
- `monthWindow(last: string, count?: number): string[]`, `monthTab(month: string): string`, `monthName(month: string): string`, `currentMonth(now: Date): string`
- Tokens named as in the spec, `--c0` to `--c7` for chart slots, and `--accent` for the UI colour

- [ ] **Step 1: Failing unit tests:** `monthWindow('2026-12')` is July to December 2026; `monthWindow('2027-02')` starts at `2026-09`; `monthTab('2027-01')` is `Jan 27` and `monthTab('2026-12')` is `Dec`; `currentMonth` uses local time, so 1 January 00:30 in India is January. `readAppearance` returns the device mode with `mono` when storage is empty, the saved values when present, and ignores an unknown value or a storage that throws.
- [ ] **Step 2: Failing browser test:** choose Dark and Blue, reload, and both are still set before the first paint; Escape and a click outside close the menu and focus returns to the button; the family name goes to the list of families; Earlier moves the tabs back six months and Later returns; at 390 wide, More opens Fixed deposits, Members and Families.
- [ ] **Step 3:** Implement from the mock-ups and the spec. A short inline script in `index.html` sets the two attributes before the page paints. Icons are the inline SVG paths from the mock-ups.
- [ ] **Step 4:** Unit and browser tests pass. The network log shows no request outside `127.0.0.1`.
- [ ] **Step 5:** Commit `Add the new shell, month tabs and appearance menu`.

### Task 10: The 3D pie

**Files:** Create `frontend/src/components/pie/geometry.ts`, `geometry.test.ts`, `IncomePie.tsx`, `pie.css`.

**Interfaces, produces:**
- `type PieSlice = { name: string; slot: number; amount: string; note: string }`
- `type PieView = { turn: number; tilt: number; lift: number[] }` with `turn` in radians and `tilt` in degrees
- `pieShapes(values: number[], view: PieView): { slice: number; part: 'wall' | 'side' | 'top'; d: string }[]` in painting order
- `labelSpot(values, view, slice): { x: number; y: number }`; `turnToFront(values, slice, from: number): number` by the shortest way
- `<IncomePie heading: string; intro: string; slices: PieSlice[] />`

**Approach:** Port `draw`, `run`, `choose` and the pointer handlers from `docs/design/mix-desktop.html`, with radius 180, height 42, lift 26 and 11, and view box 400 by 340. Change three things:
1. Split every arc into pieces of at most 90 degrees, so a slice of 180 to 360 degrees draws correctly. A single slice of 100% has no cut lines.
2. Start each raised side wall at the height of the neighbour that shares that edge, so a lifted slice never paints over a lifted neighbour.
3. Render the shapes from React state instead of setting attributes by hand.

Name a slice on the pie only when it is in slots 0 to 3 and at least 8% of the total.

- [ ] **Step 1: Failing unit tests:**
  - The area of each top, sampled from its path, matches its share within 0.2 points, for the December values and for `[60, 40]`, `[97, 3]` and `[1]`.
  - No path contains `NaN`, for turns from -10 to 10 radians and tilts of 35, 50 and 65.
  - `[100]` gives one top and a front wall, and no `side`.
  - `turnToFront` never moves more than half a turn, and puts the middle of the slice at the front.
- [ ] **Step 2:** Implement until they pass.
- [ ] **Step 3:** The list rows are buttons with `aria-pressed`, the detail text is `aria-live="polite"`, and with reduced motion the final position appears in one frame.
- [ ] **Step 4:** Commit `Add the interactive 3D pie`.

### Task 11: Overview and account pages

**Files:** Create `frontend/src/sentences.ts`, `sentences.test.ts`, `components/{StatementTable,AccountList}.tsx`, `styles/pages.css`, `e2e/overview.spec.ts`. Modify `pages/OverviewPage.tsx`, `pages/AccountsPage.tsx`, `api.ts`, `App.tsx`.

**Interfaces:**
- Consumes: both endpoints from Task 6, `IncomePie`, `monthName`, `rupees`.
- Produces: `overviewSentence(month: MonthSummary): Sentence` and `accountSentence(name: string, statement: Statement, isCurrentMonth: boolean): Sentence`, where `Sentence = { before: string; key: string; after: string }`; `<StatementTable statement={...} last={6} view="family" | "account" />`.

- [ ] **Step 1: Failing unit tests:** one per row of the spec's sentence table, with its exact text.
- [ ] **Step 2: Failing browser tests** on the Mehra family, with the clock fixed at 28 December 2026:
  - The overview shows the exact first sentence, `40.5%` beside Kept, and `₹10,45,100`; the last statement row shows `₹5,45,100`.
  - Clicking the Groceries row shows its 4 entries. Dragging the pie changes its shapes and does not select a slice.
  - Salary account shows its exact sentence and 8 entries. The Nov tab changes the sentence and the statement, and the overview heading reads "sits today".
  - A family with no entries shows the empty text and no pie. One that spent more than it earned shows the second sentence and no Kept. One that spent exactly what it earned shows the third sentence and no Kept.
  - Every amount on the overview equals the API response, formatted.
- [ ] **Step 3:** Implement. Below 768 wide the statement renders as two-line rows, newest first. If a request fails, show the error with a Try again button and keep the last loaded data.
- [ ] **Step 4:** All tests pass in Chromium and WebKit.
- [ ] **Step 5:** Commit `Add the new overview and account pages`.

### Task 12: The other screens and dialogs

**Files:** Modify the remaining pages and dialogs, `styles/pages.css`, `e2e/journey.spec.ts`. Create `components/Dialog.tsx`.

- [ ] **Step 1:** Update the journey to the new labels and extend it to all five dialogs, a deposit, a CSV download, and a report filtered by member. Expected: fails.
- [ ] **Step 2:** Families, Transactions, Fixed deposits, Members and Reports use the same sheet, table, list and type styles as the overview. Transactions shows the selected month, with search and cancel; cancelled entries stay visible and say so. "All 19 December entries" on the overview opens it. Reports has the income and spending bars from the spec, with a legend and amounts.
- [ ] **Step 3:** Dialogs use the native `<dialog>` with `showModal()`: Escape closes, focus stays inside and then returns. Labels name the action: Add family, Add members, Add account, Add entry, Add deposit. Inputs are at least 16px.
- [ ] **Step 4:** Each list has an empty text that says what to do next, and a loading state.
- [ ] **Step 5:** All tests pass. Commit `Move every screen to the new design`.

### Task 13: Full check and documents

**Files:** Create `frontend/e2e/sizes.spec.ts`. Modify `README.md`, `docs/*.md`, `agent.md`.

- [ ] **Step 1:** `sizes.spec.ts`: every page at 1920, 1366, 1280, 911, 768, 412, 393, 360 and 320 wide, in light and dark. No sideways page scroll, no clipped text, controls at least 44 by 44 up to 768 wide, text contrast at least 4.5 to 1.
- [ ] **Step 2:** Run everything: backend on both databases, unit tests, build, browser tests, `npm audit`. Record the printed counts.
- [ ] **Step 3:** A fresh worker reviews the whole branch for correctness, security, duplicated code and missing tests. Fix what is confirmed.
- [ ] **Step 4:** The orchestrator walks the real app at 1280 and 390 wide, compares it with the mock-ups, and checks the amounts against the database.
- [ ] **Step 5:** Update the README, the documents and `agent.md`. Say clearly that there is still no sign-in. Stop every server and database that was started.
- [ ] **Step 6:** Commit `Document the new UI and local setup`. Show Rajiv the running app.

---

## Not in this phase

- **Sign-in, roles and invitations** (W05, W06) get their own plan next. They touch every route and depend on the answer about codes instead of email.
- **Spending below zero** stays as it is today until Rajiv decides.
- **iPhone and Android devices:** WebKit is tested, a real phone is not.
