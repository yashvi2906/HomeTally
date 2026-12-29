import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from decimal import Decimal
from threading import Barrier
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from httpx import Response
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.database import Session, engine
from app.main import app
from app.models import Account, FamilyMember

pytestmark = pytest.mark.postgres

SENDERS = 8
# one round can pass by luck
ROUNDS = 10


def open_account(api: TestClient, family: str) -> str:
    response = api.post(family + "/accounts", json={"name": "Cash", "kind": "CASH",
                        "opening": "1000", "opening_date": "2026-01-01"})
    assert response.status_code == 201, response.text
    return response.json()["id"]


def balance_of(api: TestClient, family: str, account: str) -> str:
    return next(a["balance"] for a in api.get(family + "/accounts").json() if a["id"] == account)


def expense(account: str) -> dict:
    return {"id": str(uuid4()), "account_id": account, "kind": "Expense", "amount": "100",
            "description": "Groceries", "date": "2026-02-01"}


def send_at_once(path: str, bodies: list[dict]) -> list[Response]:
    # a server crash has to reach the assertions as a 500
    api = TestClient(app, raise_server_exceptions=False)
    barrier = Barrier(len(bodies))

    def send(body: dict) -> Response:
        barrier.wait()
        return api.post(path, json=body)

    with ThreadPoolExecutor(len(bodies)) as pool:
        return list(pool.map(send, bodies))


def test_same_entry_sent_at_once_is_saved_once(api: TestClient, family: str) -> None:
    for _ in range(ROUNDS):
        account = open_account(api, family)
        body = expense(account)
        responses = send_at_once(family + "/transactions", [body] * SENDERS)
        assert [r.status_code for r in responses] == [201] * SENDERS
        assert {r.json()["id"] for r in responses} == {body["id"]}
        assert balance_of(api, family, account) == "900.00"


def test_same_id_with_other_details_sent_at_once(api: TestClient, family: str) -> None:
    for _ in range(ROUNDS):
        account = open_account(api, family)
        body = expense(account)
        bodies = [body, {**body, "amount": "200"}] * (SENDERS // 2)
        responses = send_at_once(family + "/transactions", bodies)
        saved = Decimal("1000") - Decimal(balance_of(api, family, account))
        # whichever amount got there first, nobody may be told the other one was saved
        assert [r.status_code for r in responses] == [
            201 if Decimal(b["amount"]) == saved else 409 for b in bodies]


def test_same_entry_cancelled_at_once_is_reversed_once(api: TestClient, family: str) -> None:
    for _ in range(ROUNDS):
        account = open_account(api, family)
        entry = api.post(family + "/transactions", json=expense(account)).json()
        path = f"{family}/transactions/{entry['id']}/cancel"
        responses = send_at_once(path, [None] * SENDERS)
        assert [r.status_code for r in responses] == [200] * SENDERS
        assert balance_of(api, family, account) == "1000.00"


def test_other_integrity_errors_are_not_hidden(
        api: TestClient, family: str, monkeypatch: pytest.MonkeyPatch) -> None:
    attempts = []

    # skip the account check so that the database itself refuses the entry
    def unchecked_account(db, gid, aid):
        attempts.append(aid)
        return Account(id=aid, opening_date=date(2026, 1, 1))

    monkeypatch.setattr("app.ledger.account_for", unchecked_account)
    with pytest.raises(IntegrityError):
        api.post(family + "/transactions", json=expense("no-such-account"))
    # nothing was stored, so the first error is raised without a second attempt
    assert len(attempts) == 1


def members(*emails: str) -> dict:
    return {"members": [{"name": "Child", "email": email} for email in emails]}


def listed_emails(api: TestClient, family: str) -> set[str]:
    return {m["email"] for m in api.get(family + "/members").json()}


def assert_one_saved(responses: list[Response], taken: str) -> None:
    assert sorted(r.status_code for r in responses) == [201] + [409] * (len(responses) - 1)
    assert {r.json()["detail"] for r in responses if r.status_code == 409} == {
        "Email already listed in this family: " + taken}


def test_same_member_added_at_once_is_listed_once(api: TestClient, family: str) -> None:
    for number in range(ROUNDS):
        email = f"child{number}@example.com"
        responses = send_at_once(family + "/members", [members(email)] * SENDERS)
        assert_one_saved(responses, email)
    assert len(api.get(family + "/members").json()) == ROUNDS


def test_batch_that_loses_saves_no_member(api: TestClient, family: str) -> None:
    for number in range(ROUNDS):
        shared = f"shared{number}@example.com"
        batches = [members(f"own{number}-{sender}@example.com", shared)
                   for sender in range(SENDERS)]
        before = listed_emails(api, family)
        responses = send_at_once(family + "/members", batches)
        assert_one_saved(responses, shared)
        winner = next(r for r in responses if r.status_code == 201)
        assert listed_emails(api, family) - before == {m["email"] for m in winner.json()}


def wait_until_queued(requests: int) -> None:
    blocked = text("SELECT count(*) FROM pg_stat_activity "
                   "WHERE datname = current_database() AND wait_event_type = 'Lock'")
    deadline = time.monotonic() + 10
    while True:
        with engine.connect() as connection:
            if connection.scalar(blocked) == requests:
                return
        assert time.monotonic() < deadline, "the requests never queued behind the held email"
        time.sleep(0.05)


def test_members_sent_in_another_order_do_not_deadlock(api: TestClient, family: str) -> None:
    emails = ["a@example.com", "b@example.com", "c@example.com"]
    client = TestClient(app, raise_server_exceptions=False)
    # an unsaved row for the middle email stops both requests halfway, so they always overlap
    with ThreadPoolExecutor(2) as pool, Session() as holder:
        holder.add(FamilyMember(group_id=family.rsplit("/", 1)[1], name="Held", email=emails[1]))
        holder.flush()
        sends = [pool.submit(client.post, family + "/members", json=members(*order))
                 for order in (emails, emails[::-1])]
        wait_until_queued(len(sends))
        holder.rollback()
        responses = [send.result() for send in sends]
    assert sorted(r.status_code for r in responses) == [201, 409]
    assert listed_emails(api, family) == set(emails)


def test_other_member_errors_are_not_hidden(
        api: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    # skip the family check so that the database itself refuses the member
    monkeypatch.setattr("app.routes.members.require_group", lambda db, gid: None)
    with pytest.raises(IntegrityError):
        api.post("/api/v1/groups/no-such-family/members", json=members("child@example.com"))
