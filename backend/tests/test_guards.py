from datetime import date
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app import dates

FUTURE = "The date is in the future. Check the day and year."


def deposit_body(**changes: object) -> dict:
    return {"bank": "Bank", "principal": "100000", "rate": "8", "start": "2026-03-14",
            "maturity": "2027-03-14", **changes}


def assert_family_loads(api: TestClient, family: str) -> None:
    for path in ("/deposits", "/summary"):
        assert api.get(family + path).status_code == 200


@pytest.mark.parametrize("start,maturity,message", [
    ("0026-03-14", "2027-03-14", "Check the year of the start date."),
    ("2026-03-14", "2927-03-14", "Check the year of the maturity date."),
    ("2026-03-14", "2046-03-15", "A deposit can run for at most 20 years."),
])
def test_deposit_dates_that_cannot_be_right_are_refused(
        api: TestClient, family: str, start: str, maturity: str, message: str) -> None:
    response = api.post(family + "/deposits", json=deposit_body(start=start, maturity=maturity))
    assert (response.status_code, response.json().get("detail")) == (400, message)
    assert api.get(family + "/deposits").json() == []
    assert_family_loads(api, family)


def test_largest_deposit_can_be_shown(api: TestClient, family: str) -> None:
    body = deposit_body(principal="9999999999999999.99", rate="100", frequency=12,
                        maturity="2046-03-14")
    assert api.post(family + "/deposits", json=body).status_code == 201
    assert_family_loads(api, family)


@pytest.mark.parametrize("day,message", [
    ("2026-06-15", None), ("2026-06-16", FUTURE), ("2062-06-15", FUTURE),
    ("1900-01-01", None), ("1899-12-31", "Check the year of the date."),
])
def test_entry_and_opening_dates(api: TestClient, family: str, monkeypatch: pytest.MonkeyPatch,
                                 day: str, message: str | None) -> None:
    monkeypatch.setattr(dates, "today", lambda: date(2026, 6, 15))
    account = {"name": "Cash", "kind": "CASH", "opening": "100", "opening_date": "1900-01-01"}
    account_id = api.post(family + "/accounts", json=account).json()["id"]
    entry = {"id": str(uuid4()), "account_id": account_id, "kind": "Expense", "amount": "1",
             "description": "Entry", "date": day}
    for path, body in (("/accounts", {**account, "opening_date": day}), ("/transactions", entry)):
        response = api.post(family + path, json=body)
        expected = (201, None) if message is None else (400, message)
        assert (response.status_code, response.json().get("detail")) == expected, path


def test_today_is_the_date_of_this_pc() -> None:
    assert dates.today() == date.today()


def test_a_foreign_host_is_refused(api: TestClient) -> None:
    # a web page whose name was re-pointed to 127.0.0.1
    response = api.get("/api/v1/groups", headers={"Host": "attacker.example:8000"})
    assert response.status_code == 400
    for host in ("127.0.0.1:8000", "localhost:5173"):
        assert api.get("/api/v1/groups", headers={"Host": host}).status_code == 200


@pytest.mark.parametrize("origin", [
    "http://attacker.example", "https://127.0.0.1:5173", "http://127.0.0.1.attacker.example",
    "http://localhost:5173.attacker.example", "null", "",
])
def test_a_change_from_another_origin_is_refused(
        api: TestClient, family: str, origin: str) -> None:
    before = api.get("/api/v1/groups").json()
    response = api.post("/api/v1/groups", json={"name": "Foreign"}, headers={"Origin": origin})
    assert response.status_code == 403, response.text
    # the cancel has no body, so a browser sends it from any page without asking first
    cancel = api.post(family + "/transactions/any/cancel", headers={"Origin": origin})
    assert cancel.status_code == 403
    assert api.get("/api/v1/groups", headers={"Origin": origin}).json() == before


@pytest.mark.parametrize("origin", ["http://127.0.0.1:5173", "http://localhost", None])
def test_a_change_from_the_app_or_a_script_passes(api: TestClient, origin: str | None) -> None:
    headers = {} if origin is None else {"Origin": origin}
    response = api.post("/api/v1/groups", json={"name": "Home"}, headers=headers)
    assert response.status_code == 201, response.text
