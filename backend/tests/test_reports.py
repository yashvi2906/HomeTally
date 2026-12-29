import csv
import io
import time
from datetime import datetime, timezone
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from app.database import Session
from app.models import Transaction
from test_months import CLOCK_TICK, account_ids, open_account, post, summary


def test_report_categories_group_like_the_overview(api: TestClient, family: str) -> None:
    account = open_account(api, family)
    wrong = post(api, family, account, "1", on="2026-01-01", category="gRoCeRiEs")
    assert api.post(f"{family}/transactions/{wrong['id']}/cancel").status_code == 200
    time.sleep(CLOCK_TICK)
    # saved first, and outside the reported month
    post(api, family, account, "1", on="2026-01-05", category="Groceries")
    time.sleep(CLOCK_TICK)
    post(api, family, account, "20", category=" groceries ")
    post(api, family, account, "30", category="GROCERIES")
    post(api, family, account, "4", category="   ")
    post(api, family, account, "2", category="")
    report = api.get(family + "/reports?start=2026-12-01&end=2026-12-31").json()
    assert report["expense_categories"] == {"Groceries": "50.00", "Uncategorized": "6.00"}
    assert {c["name"]: c["amount"] for c in summary(api, family)["categories"]} == (
        report["expense_categories"])


def test_report_survives_a_name_that_is_not_listed(
        api: TestClient, family: str, monkeypatch: pytest.MonkeyPatch) -> None:
    account = open_account(api, family)
    post(api, family, account, "1", on="2026-12-01", category="Rent")
    post(api, family, account, "2", on="2026-12-02", category="rent ")
    # as when the category's entries are cancelled between the two reads
    monkeypatch.setattr("app.routes.reports.posted_category_names", lambda db, gid: {})
    assert api.get(family + "/reports").json()["expense_categories"] == {"Rent": "3.00"}


ALL_SPENDING = {"Rent": 32000, "School fees": 18500, "Groceries": 14860, "Travel": 6400,
                "Utilities": 5240, "Dining": 4350, "Medical": 3150}
ANITA = {"School fees": 18500, "Groceries": 11960, "Medical": 3150, "Dining": 1500,
         "Travel": 1200}
HOUSEHOLD_CASH = {"Groceries": 5480, "Dining": 1500, "Travel": 1200, "Medical": 1150}


@pytest.mark.parametrize("filters,count,amounts,month,categories", [
    ({"kind": "Income"}, 2, 142000, (142000, 0), {}),
    ({"kind": "Expense"}, 16, 84500, (0, 84500), ALL_SPENDING),
    ({"kind": "Transfer"}, 1, 10000, None, {}),
    ({"member": "Anita"}, 9, 82310, (46000, 36310), ANITA),
    # one of the six is the transfer into this account
    ({"account": "Household cash"}, 6, 19330, (0, 9330), HOUSEHOLD_CASH),
])
def test_report_filters(api: TestClient, mehra: str, filters: dict, count: int, amounts: int,
                        month: tuple | None, categories: dict) -> None:
    if "account" in filters:
        filters = {"account": account_ids(api, mehra)[filters["account"]]}
    report = api.get(mehra + "/reports", params=filters).json()
    assert report["count"] == count
    assert {name: (Decimal(sides["Income"]), Decimal(sides["Expense"]))
            for name, sides in report["monthly"].items()} == ({"2026-12": month} if month else {})
    assert {name: Decimal(a) for name, a in report["expense_categories"].items()} == categories
    export = api.get(mehra + "/reports.csv", params=filters).text
    rows = list(csv.DictReader(io.StringIO(export, newline="")))
    assert [len(rows), sum(Decimal(row["Amount"]) for row in rows)] == [count, amounts]


def test_summary_of_the_mehra_family(api: TestClient, mehra: str) -> None:
    # Maturity estimate by the formula in agent.md: compound interest on elapsed days / 365.25,
    # rounded to paise. Both deposits run 365 days and compound quarterly, which is
    # 4 * 365 / 365.25 = 3.997262149 quarters.
    #   State bank:  300000 * 1.01775 ** 3.997262149 = 300000 * 1.072861162 = 321858.35
    #   Post office: 200000 * 1.017 ** 3.997262149 = 200000 * 1.069704365 = 213940.87
    assert api.get(mehra + "/summary").json() == {
        "bank": "528550.00", "cash": "16550.00", "fd": "500000.00",
        "maturity_estimate": "535799.22", "income": "142000.00", "expense": "84500.00",
        "assets": "1045100.00"}


def test_csv_rows_of_one_day_are_in_the_order_they_were_saved(
        api: TestClient, family: str) -> None:
    account = open_account(api, family)
    post(api, family, account, "1", description="stored first")
    second = post(api, family, account, "2", description="stored second")
    # as if saved earlier, so the order of the table and the order of saving disagree
    with Session.begin() as db:
        db.get(Transaction, second["id"]).created = datetime(2026, 1, 1, tzinfo=timezone.utc)
    export = api.get(family + "/reports.csv").text
    assert [row["Description"] for row in csv.DictReader(io.StringIO(export, newline=""))] == [
        "stored second", "stored first"]
