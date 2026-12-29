import random
import time
from datetime import date, datetime
from decimal import Decimal
from urllib.parse import quote
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event

from app.database import engine

# long enough for two saves to get different creation times on Windows
CLOCK_TICK = 0.05


def created(api: TestClient, path: str, body: dict) -> dict:
    response = api.post(path, json=body)
    assert response.status_code == 201, response.text
    return response.json()


def open_account(api: TestClient, family: str, name: str = "Cash", opening: str = "1000",
                 opened: str = "2026-01-01") -> str:
    return created(api, family + "/accounts", {
        "name": name, "kind": "CASH", "opening": opening, "opening_date": opened})["id"]


def post(api: TestClient, family: str, account: str, amount: str, on: str = "2026-12-05",
         kind: str = "Expense", **details: str) -> dict:
    return created(api, family + "/transactions", {
        "id": str(uuid4()), "account_id": account, "kind": kind, "amount": amount,
        "description": "Entry", "date": on, **details})


def add_members(api: TestClient, family: str, *names: str) -> list[str]:
    members = [{"name": name, "email": f"m{number}@example.com"}
               for number, name in enumerate(names)]
    return [m["id"] for m in created(api, family + "/members", {"members": members})]


def summary(api: TestClient, family: str, month: str = "2026-12") -> dict:
    response = api.get(f"{family}/months/{month}")
    assert response.status_code == 200, response.text
    return response.json()


def statement(api: TestClient, family: str, month: str = "2026-12",
              account: str | None = None) -> dict:
    params = {"month": month, **({"account_id": account} if account else {})}
    response = api.get(family + "/statement", params=params)
    assert response.status_code == 200, response.text
    return response.json()


def account_ids(api: TestClient, family: str) -> dict[str, str]:
    return {a["name"]: a["id"] for a in api.get(family + "/accounts").json()}


def slots(month: dict) -> list[tuple]:
    return [(c["name"], c["slot"], c["amount"]) for c in month["categories"]]


def test_december_summary(api: TestClient, mehra: str) -> None:
    month = summary(api, mehra)
    assert [month[key] for key in ("month", "income", "expense", "kept")] == [
        "2026-12", "142000.00", "84500.00", "57500.00"]
    assert month["income_by_member"] == [
        {"member": "Vikram", "amount": "96000.00"}, {"member": "Anita", "amount": "46000.00"}]
    assert slots(month) == [
        ("Rent", 1, "32000.00"), ("School fees", 2, "18500.00"), ("Groceries", 3, "14860.00"),
        ("Travel", 4, "6400.00"), ("Utilities", 5, "5240.00"), ("Dining", 6, "4350.00"),
        ("Medical", 7, "3150.00")]
    assert month["categories"][2]["entries"] == [
        {"date": "2026-12-05", "description": "Monthly ration", "amount": "6480.00"},
        {"date": "2026-12-07", "description": "Monthly groceries", "amount": "2900.00"},
        {"date": "2026-12-18", "description": "Fruit, milk and vegetables", "amount": "3340.00"},
        {"date": "2026-12-28", "description": "Weekly groceries", "amount": "2140.00"}]


def test_family_statement(api: TestClient, mehra: str) -> None:
    page = statement(api, mehra)
    assert [page[key] for key in ("month", "brought_forward", "closing", "change",
                                  "total_in", "total_out")] == [
        "2026-12", "487600.00", "545100.00", "57500.00", "142000.00", "84500.00"]
    assert len(page["rows"]) == 19
    assert page["rows"][-1]["balance"] == page["closing"]
    withdrawal = next(r for r in page["rows"] if r["kind"] == "Transfer")
    assert withdrawal.pop("id")
    assert withdrawal == {
        "date": "2026-12-26", "description": "Cash withdrawal", "category": "Transfer",
        "member": "Vikram", "kind": "Transfer", "in": None, "out": None, "moved": "10000.00",
        "balance": "550660.00"}


def test_account_statement(api: TestClient, mehra: str) -> None:
    accounts = account_ids(api, mehra)
    page = statement(api, mehra, account=accounts["Salary account"])
    assert [page[key] for key in ("brought_forward", "closing", "change",
                                  "total_in", "total_out")] == [
        "146740.00", "186400.00", "39660.00", "96000.00", "56340.00"]
    assert len(page["rows"]) == 8
    salary, withdrawal = page["rows"][0], page["rows"][6]
    assert [salary[key] for key in ("category", "in", "out", "moved", "balance")] == [
        "Income", "96000.00", None, None, "242740.00"]
    assert [withdrawal[key] for key in ("category", "in", "out", "moved")] == [
        "Transfer to Household cash", None, "10000.00", None]

    cash = statement(api, mehra, account=accounts["Household cash"])
    received = next(r for r in cash["rows"] if r["kind"] == "Transfer")
    assert [received[key] for key in ("category", "in", "out", "moved")] == [
        "Transfer from Salary account", "10000.00", None, None]
    assert cash["total_in"] == "10000.00"


def test_closing_matches_account_balances(api: TestClient, mehra: str) -> None:
    balances = [Decimal(a["balance"]) for a in api.get(mehra + "/accounts").json()]
    assert Decimal(statement(api, mehra)["closing"]) == sum(balances)


def test_spending_more_than_income(api: TestClient, family: str) -> None:
    account = open_account(api, family)
    post(api, family, account, "40000", kind="Income")
    post(api, family, account, "52000")
    assert summary(api, family)["kept"] == "-12000.00"


def test_empty_month(api: TestClient, family: str) -> None:
    account = open_account(api, family)
    post(api, family, account, "100", on="2026-11-10")
    assert summary(api, family) == {
        "month": "2026-12", "income": "0.00", "expense": "0.00", "kept": "0.00",
        "income_by_member": [], "categories": []}
    assert statement(api, family) == {
        "month": "2026-12", "brought_forward": "900.00", "closing": "900.00", "change": "0.00",
        "total_in": "0.00", "total_out": "0.00", "rows": []}
    # the last month there is has no month after it
    assert statement(api, family, "9999-12")["closing"] == "900.00"
    assert summary(api, family, "9999-12")["categories"] == []


def test_family_without_accounts(api: TestClient, family: str) -> None:
    assert statement(api, family)["brought_forward"] == "0.00"
    assert statement(api, family)["closing"] == "0.00"


def test_category_spelling_and_blank(api: TestClient, family: str) -> None:
    account = open_account(api, family)
    # the spelling saved first wins, although its entry is dated last
    post(api, family, account, "10", on="2026-12-20", category="Groceries")
    time.sleep(CLOCK_TICK)
    post(api, family, account, "20", on="2026-12-01", category=" groceries ")
    post(api, family, account, "30", on="2026-12-02", category="GROCERIES")
    post(api, family, account, "5", category="   ")
    post(api, family, account, "1", category="")
    month = summary(api, family)
    assert slots(month) == [("Groceries", 1, "60.00"), ("Uncategorized", 2, "6.00")]
    assert [e["date"] for e in month["categories"][0]["entries"]] == [
        "2026-12-01", "2026-12-02", "2026-12-20"]


def test_ties_are_ranked_by_name(api: TestClient, family: str) -> None:
    account = open_account(api, family)
    for name in ("travel", "Books", "Rent"):
        post(api, family, account, "100", category=name)
    assert [(c["name"], c["slot"]) for c in summary(api, family)["categories"]] == [
        ("Books", 1), ("Rent", 2), ("travel", 3)]


def nine_categories(api: TestClient, family: str, account: str) -> None:
    for number, name in enumerate("ABCDEFGHI"):
        post(api, family, account, str(900 - number * 100), category=name,
             description="Spent on " + name, on=f"2026-12-{number + 1:02}")


def test_more_than_seven_categories(api: TestClient, family: str) -> None:
    account = open_account(api, family)
    nine_categories(api, family, account)
    month = summary(api, family)
    assert slots(month) == [
        ("A", 1, "900.00"), ("B", 2, "800.00"), ("C", 3, "700.00"), ("D", 4, "600.00"),
        ("E", 5, "500.00"), ("F", 6, "400.00"), ("Other", 7, "600.00")]
    assert [e["description"] for e in month["categories"][-1]["entries"]] == [
        "Spent on G", "Spent on H", "Spent on I"]


@pytest.mark.usefixtures("later_today")
def test_slots_follow_all_time_spending(api: TestClient, family: str) -> None:
    account = open_account(api, family)
    nine_categories(api, family, account)
    post(api, family, account, "1", on="2027-01-05", category="B")
    assert slots(summary(api, family, "2027-01")) == [("B", 2, "1.00")]
    post(api, family, account, "2", on="2027-02-05", category="H")
    assert slots(summary(api, family, "2027-02")) == [("Other", 7, "2.00")]


def test_a_category_called_other_joins_the_rest(api: TestClient, family: str) -> None:
    account = open_account(api, family)
    nine_categories(api, family, account)
    post(api, family, account, "5000", category="other")
    assert slots(summary(api, family)) == [
        ("A", 1, "900.00"), ("B", 2, "800.00"), ("C", 3, "700.00"), ("D", 4, "600.00"),
        ("E", 5, "500.00"), ("F", 6, "400.00"), ("Other", 7, "5600.00")]


def test_seven_categories_keep_one_called_other(api: TestClient, family: str) -> None:
    account = open_account(api, family)
    post(api, family, account, "20", category="other")
    post(api, family, account, "10", category="Rent")
    assert slots(summary(api, family)) == [("other", 1, "20.00"), ("Rent", 2, "10.00")]


def test_income_is_grouped_by_member(api: TestClient, family: str) -> None:
    account = open_account(api, family)
    first, second = add_members(api, family, "Asha", "Asha")
    post(api, family, account, "100", kind="Income", member_id=first)
    post(api, family, account, "300", kind="Income", member_id=second)
    post(api, family, account, "50", kind="Income", member_id=first)
    post(api, family, account, "20", kind="Income")
    post(api, family, account, "500", kind="Income", member="Tenant")
    post(api, family, account, "30", kind="Income", member="  ")
    assert [(i["member"], i["amount"]) for i in summary(api, family)["income_by_member"]] == [
        ("Tenant", "500.00"), ("Asha", "300.00"), ("Asha", "150.00"), ("Family", "50.00")]


def test_rows_without_a_member_say_family(api: TestClient, family: str) -> None:
    account = open_account(api, family, opened="2026-12-01")
    post(api, family, account, "10", on="2026-12-02")
    post(api, family, account, "20", kind="Income", member="  ", on="2026-12-03")
    post(api, family, account, "30", member="Guest", on="2026-12-04")
    assert [(r["kind"], r["member"]) for r in statement(api, family)["rows"]] == [
        ("Opening", ""), ("Expense", "Family"), ("Income", "Family"), ("Expense", "Guest")]


@pytest.mark.usefixtures("later_today")
def test_account_opened_mid_month(api: TestClient, family: str) -> None:
    old = open_account(api, family, "Old", "1000", "2026-11-30")
    new = open_account(api, family, "New", "500", "2026-12-10")
    open_account(api, family, "Later", "9999", "2027-01-01")
    post(api, family, old, "100", on="2026-12-10")
    page = statement(api, family)
    assert [page[key] for key in ("brought_forward", "closing", "change",
                                  "total_in", "total_out")] == [
        "1000.00", "1400.00", "400.00", "0.00", "100.00"]
    opening = page["rows"][0]
    assert [opening[key] for key in ("id", "date", "description", "kind", "in", "out", "moved",
                                     "balance")] == [
        new, "2026-12-10", "Opening balance, New", "Opening", "500.00", None, None, "1500.00"]
    assert [r["kind"] for r in page["rows"]] == ["Opening", "Expense"]

    own = statement(api, family, account=new)
    assert [own[key] for key in ("brought_forward", "closing", "total_in")] == [
        "0.00", "500.00", "0.00"]
    assert [(r["description"], r["in"]) for r in own["rows"]] == [("Opening balance", "500.00")]


def test_month_before_opening(api: TestClient, family: str) -> None:
    account = open_account(api, family, opened="2026-12-10")
    for page in (statement(api, family, "2026-11"), statement(api, family, "2026-11", account)):
        assert [page["brought_forward"], page["closing"], page["rows"]] == ["0.00", "0.00", []]


def test_cancelled_entry_is_left_out(api: TestClient, family: str) -> None:
    account = open_account(api, family)
    wrong = [post(api, family, account, "900", on=on, category="RENT")
             for on in ("2026-11-05", "2026-12-05")]
    wrong.append(post(api, family, account, "700", kind="Income"))
    for entry in wrong:
        assert api.post(f"{family}/transactions/{entry['id']}/cancel").status_code == 200
    time.sleep(CLOCK_TICK)
    post(api, family, account, "10", category="Food")
    post(api, family, account, "20", category="Rent")
    month = summary(api, family)
    assert [month["income"], month["expense"], month["income_by_member"]] == ["0.00", "30.00", []]
    assert slots(month) == [("Rent", 1, "20.00"), ("Food", 2, "10.00")]
    page = statement(api, family)
    assert [page["brought_forward"], page["closing"], len(page["rows"])] == [
        "1000.00", "970.00", 2]


@pytest.mark.parametrize("month", [
    "2026-13", "december", "2026-00", "2026-1", "2026-12-01", "0000-01", "2026-12\n",
    "٢٠٢٦-١٢",  # 2026-12 in Arabic digits
])
def test_bad_month_is_422(api: TestClient, family: str, month: str) -> None:
    assert api.get(f"{family}/months/{quote(month)}").status_code == 422
    assert api.get(family + "/statement", params={"month": month}).status_code == 422


def test_unknown_family_is_404(api: TestClient) -> None:
    missing = "/api/v1/groups/no-such-family"
    assert api.get(missing + "/months/2026-12").status_code == 404
    assert api.get(missing + "/statement?month=2026-12").status_code == 404


def test_account_of_another_family_is_400(api: TestClient, family: str) -> None:
    other = "/api/v1/groups/" + created(api, "/api/v1/groups", {"name": "Other"})["id"]
    account = open_account(api, other)
    response = api.get(family + "/statement", params={"month": "2026-12", "account_id": account})
    assert response.status_code == 400
    assert response.json()["detail"] == "Account is unavailable in this group"


def test_a_month_needs_a_handful_of_queries(api: TestClient, mehra: str) -> None:
    account = account_ids(api, mehra)["Salary account"]
    queries = []

    def count(*arguments: object) -> None:
        queries.append(arguments)

    event.listen(engine, "before_cursor_execute", count)
    try:
        for request in (lambda: summary(api, mehra), lambda: statement(api, mehra),
                        lambda: statement(api, mehra, account=account)):
            queries.clear()
            request()
            assert 0 < len(queries) <= 6
    finally:
        event.remove(engine, "before_cursor_execute", count)


# The check below adds up random entries in plain Python and compares every figure.
OPENINGS = {"Early": ("12000.55", "2026-08-01"), "Eve": ("0", "2026-10-31"),
            "First": ("310.10", "2026-11-01"), "Middle": ("4999.99", "2026-11-17"),
            "After": ("75000", "2026-12-05")}
MONTHS = {"2026-10": ("2026-10-01", "2026-10-31"), "2026-11": ("2026-11-01", "2026-11-30"),
          "2026-12": ("2026-12-01", "2026-12-31")}
CATEGORIES = ["Rent", "rent ", "Groceries", " groceries", "GROCERIES", "", "  ", "Travel",
              "School fees", "Utilities", "Dining", "Medical", "Gifts", "Other", "Uncategorized"]


def as_live(body: dict) -> dict:
    """A posted entry as the plain Python sums want it."""
    return {**body, "amount": Decimal(body["amount"]),
            "order": (datetime.fromisoformat(body["created"]), body["id"])}


def random_ledger(api: TestClient, family: str) -> tuple[dict, list[dict]]:
    pick = random.Random(20261230)
    accounts = {open_account(api, family, name, opening, opened):
                {"name": name, "opening": Decimal(opening), "opened": opened}
                for name, (opening, opened) in OPENINGS.items()}
    members = add_members(api, family, "Asha", "Asha", "Ravi")
    who = [{"member_id": m} for m in members] + [{}, {"member": "Tenant"}]
    entries = []
    for number in range(220):
        kind = pick.choice(["Income", "Expense", "Expense", "Expense", "Transfer"])
        source, destination = pick.sample(list(accounts), 2)
        used = [source, destination] if kind == "Transfer" else [source]
        first_day = date.fromisoformat(max(accounts[a]["opened"] for a in used))
        on = date.fromordinal(pick.randint(first_day.toordinal(), date(2026, 12, 31).toordinal()))
        body = post(api, family, source, str(Decimal(pick.randrange(1, 900000)) / 100),
                    on=on.isoformat(), kind=kind, category=pick.choice(CATEGORIES),
                    description=f"Entry {number}", **pick.choice(who),
                    **({"destination_id": destination} if kind == "Transfer" else {}))
        if pick.random() < 0.15:
            assert api.post(f"{family}/transactions/{body['id']}/cancel").status_code == 200
        else:
            entries.append(as_live(body))
    # no random transfer lands on an opening day; this one is on the first of a month too
    ids = {account["name"]: account_id for account_id, account in accounts.items()}
    entries.append(as_live(post(
        api, family, ids["Early"], "123.45", on=OPENINGS["First"][1], kind="Transfer",
        destination_id=ids["First"], description="Opening day")))
    return accounts, entries


def money(value: Decimal | None) -> str | None:
    return None if value is None else f"{value:.2f}"


def expected_statement(accounts: dict, entries: list[dict], month: str,
                       chosen: str | None) -> dict:
    first, last = MONTHS[month]
    scope = [chosen] if chosen else list(accounts)

    def change_to_scope(entry: dict) -> Decimal:
        total = Decimal(0)
        if entry["account_id"] in scope:
            total += entry["amount"] if entry["kind"] == "Income" else -entry["amount"]
        if entry["destination_id"] in scope:
            total += entry["amount"]
        return total

    brought_forward = sum(accounts[a]["opening"] for a in scope if accounts[a]["opened"] < first)
    brought_forward += sum(change_to_scope(e) for e in entries if e["date"] < first)
    lines = [((accounts[a]["opened"], 0, accounts[a]["name"]), a, accounts[a]["opening"], None)
             for a in scope if first <= accounts[a]["opened"] <= last]
    lines += [((e["date"], 1, e["order"]), e["id"], change_to_scope(e), e) for e in entries
              if first <= e["date"] <= last and {e["account_id"], e["destination_id"]} & set(scope)]
    balance, total_in, total_out, rows = brought_forward, Decimal(0), Decimal(0), []
    for key, row_id, change, entry in sorted(lines, key=lambda line: line[0]):
        balance += change
        moved = entry["amount"] if entry and entry["kind"] == "Transfer" and not chosen else None
        money_in = change if moved is None and (entry is None or change > 0) else None
        money_out = -change if moved is None and entry and change < 0 else None
        if entry:
            total_in += money_in or 0
            total_out += money_out or 0
        rows.append({"id": row_id, "date": key[0], "in": money(money_in),
                     "out": money(money_out), "moved": money(moved), "balance": money(balance)})
    return {"month": month, "brought_forward": money(brought_forward), "closing": money(balance),
            "change": money(balance - brought_forward), "total_in": money(total_in),
            "total_out": money(total_out), "rows": rows}


def expected_summary(entries: list[dict], month: str) -> dict:
    first, last = MONTHS[month]
    in_order = sorted(entries, key=lambda e: e["order"])
    expenses = [e for e in in_order if e["kind"] == "Expense"]
    spelling, totals = {}, {}
    for e in expenses:
        name = e["category"].strip() or "Uncategorized"
        spelling.setdefault(name.casefold(), name)
        totals[name.casefold()] = totals.get(name.casefold(), Decimal(0)) + e["amount"]
    assert len(totals) > 7, "the random entries should reach the Other slot"
    ranked = sorted(totals, key=lambda key: (-totals[key], key))
    own = [key for key in ranked if key != "other"][:6]
    slot_of = {key: own.index(key) + 1 if key in own else 7 for key in ranked}
    categories = []
    for slot in range(1, 8):
        found = [e for e in sorted(expenses, key=lambda e: (e["date"], e["order"]))
                 if first <= e["date"] <= last
                 and slot_of[(e["category"].strip() or "Uncategorized").casefold()] == slot]
        if found:
            categories.append({
                "name": "Other" if slot == 7 else spelling[own[slot - 1]], "slot": slot,
                "amount": money(sum(e["amount"] for e in found)),
                "entries": [{"date": e["date"], "description": e["description"],
                             "amount": money(e["amount"])} for e in found]})
    received = [e for e in in_order if e["kind"] == "Income" and first <= e["date"] <= last]
    by_member = {}
    for e in received:
        who = e["member_id"] or e["member"] or "Family"
        name, total = by_member.get(who, (e["member"] or "Family", Decimal(0)))
        by_member[who] = (name, total + e["amount"])
    income = sum(e["amount"] for e in received)
    expense = sum(e["amount"] for e in expenses if first <= e["date"] <= last)
    return {"month": month, "income": money(income), "expense": money(expense),
            "kept": money(income - expense),
            "income_by_member": [{"member": name, "amount": money(total)} for name, total in
                                 sorted(by_member.values(), key=lambda v: (-v[1], v[0]))],
            "categories": categories}


@pytest.mark.usefixtures("later_today")
def test_random_entries_add_up(api: TestClient, family: str) -> None:
    accounts, entries = random_ledger(api, family)
    assert {e["kind"] for e in entries} == {"Income", "Expense", "Transfer"}
    # a new seed or list must not quietly lose the edges of a month or of an opening
    assert {last for _, last in MONTHS.values()} <= {e["date"] for e in entries}
    assert any(e["kind"] == "Transfer" and e["date"] in (
        accounts[e["account_id"]]["opened"], accounts[e["destination_id"]]["opened"])
        for e in entries)
    for month in MONTHS:
        assert summary(api, family, month) == expected_summary(entries, month)
        for chosen in (None, *accounts):
            page = statement(api, family, month, chosen)
            compared = ("id", "date", "in", "out", "moved", "balance")
            page["rows"] = [{key: row[key] for key in compared} for row in page["rows"]]
            assert page == expected_statement(accounts, entries, month, chosen), (month, chosen)
    balances = [Decimal(a["balance"]) for a in api.get(family + "/accounts").json()]
    assert Decimal(statement(api, family)["closing"]) == sum(balances)
