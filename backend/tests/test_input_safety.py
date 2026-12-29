import csv
import io
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete
from sqlalchemy.exc import IntegrityError

from app.database import Session
from app.ledger import save_entry
from app.models import Entry, Transaction
from app.reporting import csv_text

BLANK = "   "


def account_body(**changes: str) -> dict:
    return {"name": "Cash", "kind": "CASH", "opening": "1000",
            "opening_date": "2026-01-01", **changes}


def entry_body(api: TestClient, family: str, **changes: str) -> dict:
    account = api.post(family + "/accounts", json=account_body()).json()["id"]
    return {"id": str(uuid4()), "account_id": account, "kind": "Expense", "amount": "100",
            "description": "Rent", "date": "2026-02-01", **changes}


def test_reused_id_with_other_details(api: TestClient, family: str) -> None:
    body = entry_body(api, family)
    assert api.post(family + "/transactions", json=body).status_code == 201
    response = api.post(family + "/transactions", json={**body, "amount": "200"})
    assert response.status_code == 409
    assert response.json()["detail"] == (
        "This entry was already saved with different details. Check the list before saving again.")


def test_entry_removed_during_a_repeat_save_is_stored_again(
        api: TestClient, family: str, monkeypatch: pytest.MonkeyPatch) -> None:
    body = entry_body(api, family)
    path = family + "/transactions"
    assert api.post(path, json=body).status_code == 201
    attempts = []

    # as a delete feature could: the entry goes after the reread has seen it
    def save_around_a_delete(db, gid, data):
        attempts.append(gid)
        if len(attempts) == 1:
            raise IntegrityError("INSERT", {}, Exception("saved by another request"))
        with Session.begin() as other:
            other.execute(delete(Entry).where(Entry.transaction_id == body["id"]))
            other.execute(delete(Transaction).where(Transaction.id == body["id"]))
        return save_entry(db, gid, data)

    monkeypatch.setattr("app.routes.transactions.save_entry", save_around_a_delete)
    assert api.post(path, json=body).status_code == 201
    # a reported save has to be in the list
    assert [t["id"] for t in api.get(path).json()] == [body["id"]]


def test_email_length_is_checked_after_lower_casing(api: TestClient, family: str) -> None:
    def add(email: str):
        return api.post(family + "/members",
                        json={"members": [{"name": "Child", "email": email}]})

    # "İ" becomes two characters in lower case, so these 254 become 264
    response = add("İ" * 10 + "a" * 232 + "@example.com")
    assert response.status_code == 400, response.text
    assert response.json()["detail"] == "Enter a name and valid email for every member"
    assert add("A" * 242 + "@example.com").status_code == 201


def valid_request(api: TestClient, family: str, kind: str) -> tuple[str, dict]:
    if kind == "family":
        return "/api/v1/groups", {"name": "Home"}
    if kind == "member":
        return family + "/members", {"members": [{"name": "Child", "email": "a@example.com"}]}
    if kind == "account":
        return family + "/accounts", account_body()
    if kind == "deposit":
        return family + "/deposits", {"bank": "Bank", "principal": "100", "rate": "8",
                                      "start": "2025-01-01", "maturity": "2026-01-01"}
    return family + "/transactions", entry_body(api, family)


def assert_field_rejected(api: TestClient, family: str, kind: str, field: str, value: str) -> None:
    path, body = valid_request(api, family, kind)
    (body["members"][0] if kind == "member" else body)[field] = value
    response = api.post(path, json=body)
    assert response.status_code == 422, response.text
    # any other broken field would also give 422
    assert [error["loc"][-1] for error in response.json()["detail"]] == [field]


@pytest.mark.parametrize("kind,field", [
    ("family", "name"), ("member", "name"), ("account", "name"),
    ("deposit", "bank"), ("entry", "description"),
])
def test_blank_names_are_rejected(api: TestClient, family: str, kind: str, field: str) -> None:
    assert_field_rejected(api, family, kind, field, BLANK)


@pytest.mark.parametrize("kind,field", [
    ("family", "name"), ("member", "name"), ("member", "email"),
    ("account", "name"), ("account", "holder"), ("account", "holder_member_id"),
    ("deposit", "bank"),
    ("entry", "account_id"), ("entry", "destination_id"), ("entry", "member_id"),
    ("entry", "description"), ("entry", "category"), ("entry", "member"),
])
def test_nul_character_is_rejected(api: TestClient, family: str, kind: str, field: str) -> None:
    # the @ part keeps the email otherwise valid
    assert_field_rejected(api, family, kind, field, "a\x00@example.com")


def test_empty_ids_mean_not_given(api: TestClient, family: str) -> None:
    body = entry_body(api, family, destination_id="", member_id="", member="Guest")
    path = family + "/transactions"
    saved = api.post(path, json=body)
    assert saved.status_code == 201, saved.text
    assert [saved.json()[key] for key in ("destination_id", "member_id", "member")] == [
        None, None, "Guest"]
    # the same request with null is the same entry
    again = api.post(path, json={**body, "destination_id": None, "member_id": None})
    assert again.status_code == 201, again.text
    account = api.post(family + "/accounts",
                       json=account_body(holder="Guest", holder_member_id=""))
    assert account.status_code == 201, account.text
    assert [account.json()["holder_member_id"], account.json()["holder"]] == [None, "Guest"]


@pytest.mark.parametrize("changes", [
    {"account_id": ""}, {"kind": "Transfer", "destination_id": ""},
])
def test_required_account_cannot_be_left_empty(
        api: TestClient, family: str, changes: dict) -> None:
    body = entry_body(api, family, **changes)
    assert api.post(family + "/transactions", json=body).status_code == 400


def test_names_are_trimmed(api: TestClient) -> None:
    response = api.post("/api/v1/groups", json={"name": " Mehra "})
    assert response.json()["name"] == "Mehra"


def test_name_length_is_checked_after_trimming(api: TestClient) -> None:
    padded = " " + "a" * 120 + " "
    assert api.post("/api/v1/groups", json={"name": padded}).status_code == 201
    assert api.post("/api/v1/groups", json={"name": "a" * 121}).status_code == 422


def test_repeat_of_a_trimmed_entry_is_recognised(api: TestClient, family: str) -> None:
    body = entry_body(api, family, description=" " + "a" * 250 + " ")
    first = api.post(family + "/transactions", json=body)
    again = api.post(family + "/transactions", json=body)
    assert [first.status_code, again.status_code] == [201, 201], again.text
    assert again.json()["id"] == first.json()["id"]
    assert again.json()["description"] == "a" * 250


@pytest.mark.parametrize("value,expected", [
    ("=1+1", "'=1+1"), ("+1", "'+1"), ("-1", "'-1"), ("@a", "'@a"),
    ("\t=1", "'\t=1"), ("\r=1", "'\r=1"), ("\n=1", "'\n=1"), ("Rent", "Rent"), ("", ""),
])
def test_csv_text(value: str, expected: str) -> None:
    assert csv_text(value) == expected


def test_csv_export_is_safe(api: TestClient, family: str) -> None:
    body = entry_body(api, family, description="=HYPERLINK(1)", category="+1", member="@a")
    assert api.post(family + "/transactions", json=body).status_code == 201
    export = api.get(family + "/reports.csv").text
    rows = list(csv.DictReader(io.StringIO(export, newline="")))
    assert [(row["Description"], row["Category"], row["Member"]) for row in rows] == [
        ("'=HYPERLINK(1)", "'+1", "'@a")]
