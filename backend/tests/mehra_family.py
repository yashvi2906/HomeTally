"""The made-up Mehra family of the design mock-ups.

`python tests/mehra_family.py <base URL>` adds it to a running server and prints the family ID.
Every run adds a new family, so it works on a database that is already in use.
"""
import json
import sys
from collections.abc import Callable
from urllib.request import Request, urlopen
from uuid import uuid4

REQUEST_TIMEOUT_SECONDS = 30
MEMBERS = ("Vikram", "Anita", "Riya")
OPENED = "2026-11-30"
# name, kind, holder, opening balance
ACCOUNTS = (
    ("Salary account", "BANK", "Vikram", "146740"),
    ("Joint savings", "BANK", "Anita", "323130"),
    ("Household cash", "CASH", "Anita", "13580"),
    ("Pocket money", "CASH", "Riya", "4150"),
)
# bank, principal, rate, start, maturity
DEPOSITS = (
    ("State bank deposit", "300000", "7.1", "2026-03-14", "2027-03-14"),
    ("Post office deposit", "200000", "6.8", "2026-09-02", "2027-09-02"),
)
QUARTERLY = 4
# day of December 2026, description, category, member, account, amount (+ is income),
# and the receiving account of a transfer
ENTRIES = (
    (1, "Salary, December", "", "Vikram", "Salary account", "+96000"),
    (1, "Salary, December", "", "Anita", "Joint savings", "+46000"),
    (3, "Rent", "Rent", "Vikram", "Salary account", "32000"),
    (5, "Monthly ration", "Groceries", "Anita", "Joint savings", "6480"),
    (7, "Monthly groceries", "Groceries", "Vikram", "Salary account", "2900"),
    (9, "Auto and metro", "Travel", "Anita", "Household cash", "1200"),
    (10, "School fees, term 3", "School fees", "Anita", "Joint savings", "18500"),
    (12, "Anniversary dinner", "Dining", "Vikram", "Salary account", "2000"),
    (14, "Bus pass", "Travel", "Riya", "Pocket money", "1000"),
    (15, "Internet and gas", "Utilities", "Vikram", "Salary account", "1820"),
    (16, "Dental check-up", "Medical", "Anita", "Joint savings", "2000"),
    (18, "Fruit, milk and vegetables", "Groceries", "Anita", "Household cash", "3340"),
    (19, "Lunch with colleagues", "Dining", "Anita", "Household cash", "1500"),
    (20, "Pharmacy", "Medical", "Anita", "Household cash", "1150"),
    (22, "Train tickets", "Travel", "Vikram", "Salary account", "4200"),
    (24, "Dinner with friends", "Dining", "Riya", "Pocket money", "850"),
    (26, "Cash withdrawal", "", "Vikram", "Salary account", "10000", "Household cash"),
    (27, "Electricity bill", "Utilities", "Vikram", "Salary account", "3420"),
    (28, "Weekly groceries", "Groceries", "Anita", "Household cash", "2140"),
)


def seed(send: Callable[[str, dict], dict]) -> str:
    """Create the family through `send(path, body)` and return its ID."""
    family_id = send("/api/v1/groups", {"name": "Mehra"})["id"]
    family = "/api/v1/groups/" + family_id
    listed = send(family + "/members", {"members": [
        {"name": name, "email": f"{name.lower()}@example.com"} for name in MEMBERS]})
    members = {member["name"]: member["id"] for member in listed}
    accounts = {}
    for name, kind, holder, opening in ACCOUNTS:
        accounts[name] = send(family + "/accounts", {
            "name": name, "kind": kind, "opening": opening, "opening_date": OPENED,
            "holder_member_id": members[holder]})["id"]
    for bank, principal, rate, start, maturity in DEPOSITS:
        send(family + "/deposits", {"bank": bank, "principal": principal, "rate": rate,
                                    "start": start, "maturity": maturity, "frequency": QUARTERLY})
    for day, description, category, member, account, amount, *destination in ENTRIES:
        kind = "Transfer" if destination else "Income" if amount.startswith("+") else "Expense"
        send(family + "/transactions", {
            "id": str(uuid4()), "kind": kind, "amount": amount.lstrip("+"),
            "account_id": accounts[account],
            "destination_id": accounts[destination[0]] if destination else None,
            "description": description, "category": category, "member_id": members[member],
            "date": f"2026-12-{day:02}"})
    return family_id


def http_sender(base_url: str) -> Callable[[str, dict], dict]:
    def send(path: str, body: dict) -> dict:
        request = Request(base_url.rstrip("/") + path, json.dumps(body).encode(),
                          {"Content-Type": "application/json"})
        with urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:
            return json.load(response)
    return send


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python tests/mehra_family.py <base URL>")
    print(seed(http_sender(sys.argv[1])))
