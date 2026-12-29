import os
from tempfile import TemporaryDirectory
from uuid import uuid4
from decimal import Decimal
import atexit

temp = TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + temp.name.replace("\\", "/") + "/test.db"

from fastapi.testclient import TestClient
from app.main import app
from app.database import Base, engine
atexit.register(engine.dispose)

Base.metadata.create_all(engine)
client = TestClient(app)

def test_ledger_and_transfers():
    g = client.post("/api/v1/groups", json={"name": "Family"}).json()["id"]
    root = "/api/v1/groups/" + g
    def account(name, kind, opening):
        return client.post(root+"/accounts", json={"name": name, "kind": kind,
            "opening": opening, "opening_date": "2026-01-01"}).json()["id"]
    bank = account("Bank", "BANK", "50000")
    cash = account("Cash", "CASH", "15000")
    def balances():
        return {a["id"]: Decimal(str(a["balance"])) for a in client.get(root+"/accounts").json()}
    def post(kind, amount, source, destination=None):
        body = {"id": str(uuid4()), "kind": kind, "amount": amount, "account_id": source,
                "destination_id": destination, "description": kind, "date": "2026-02-01"}
        response = client.post(root+"/transactions", json=body)
        assert response.status_code == 201, response.text
        assert client.post(root+"/transactions", json=body).status_code == 201
        return body["id"]
    assert balances()[cash] == 15000
    post("Income", "10000", bank)
    expense = post("Expense", "5000", bank)
    assert balances()[bank] == 55000
    assert client.post(root+"/transactions/"+expense+"/cancel").status_code == 200
    assert client.post(root+"/transactions/"+expense+"/cancel").status_code == 200
    assert balances()[bank] == 60000
    transfer = post("Transfer", "10000", bank, cash)
    assert balances() == {bank: 50000, cash: 25000}
    client.post(root+"/transactions/"+transfer+"/cancel")
    assert balances() == {bank: 60000, cash: 15000}
    post("Transfer", "5000", cash, bank)
    post("Expense", "1500", cash)
    post("Income", "2000", cash)
    assert balances() == {bank: 65000, cash: 10500}
    summary = client.get(root+"/summary").json()
    assert Decimal(str(summary["income"])) == 12000
    assert Decimal(str(summary["expense"])) == 1500
    report = client.get(root+"/reports?start=2026-02-01&end=2026-02-28").json()
    assert Decimal(str(report["monthly"]["2026-02"]["Expense"])) == 1500
    assert client.get(root+"/reports.csv").status_code == 200

def test_cross_group_account_rejected():
    ids = [client.post("/api/v1/groups", json={"name": n}).json()["id"] for n in ["A", "B"]]
    a = client.post("/api/v1/groups/"+ids[0]+"/accounts", json={"name": "Cash",
        "kind": "CASH", "opening": "10", "opening_date": "2026-01-01"}).json()
    response = client.post("/api/v1/groups/"+ids[1]+"/transactions", json={
        "id": str(uuid4()), "account_id": a["id"], "kind": "Expense",
        "amount": "1", "description": "Test", "date": "2026-02-01"})
    assert response.status_code == 400

def test_deposit_estimate():
    gid = client.post("/api/v1/groups", json={"name": "FD family"}).json()["id"]
    path = "/api/v1/groups/"+gid+"/deposits"
    body = {"bank": "Bank", "principal": "100000", "rate": "8",
            "start": "2025-01-01", "maturity": "2026-01-01", "frequency": 4}
    assert client.post(path, json=body).status_code == 201
    estimate = Decimal(str(client.get(path).json()[0]["estimated_maturity"]))
    assert Decimal("108000") < estimate < Decimal("109000")
    assert client.post(path, json={**body, "maturity": "2024-01-01"}).status_code == 400

def test_family_directory():
    gid = client.post("/api/v1/groups", json={"name": "Directory"}).json()["id"]
    path = "/api/v1/groups/" + gid + "/members"
    batch = {"members": [{"name": "Parent", "email": "parent@example.com"},
                         {"name": "Child", "email": "child@example.com"}]}
    assert client.post(path, json=batch).status_code == 201
    assert len(client.get(path).json()) == 2
    assert client.post(path, json=batch).status_code == 409
    assert client.post(path, json={"members": [{"name": "Bad", "email": "invalid"}]}).status_code == 400
    member = client.get(path).json()[0]
    account = {"name": "Cash", "kind": "CASH", "opening": "15000",
               "opening_date": "2026-01-01", "holder_member_id": member["id"]}
    response = client.post("/api/v1/groups/" + gid + "/accounts", json=account)
    assert response.status_code == 201
    assert response.json()["holder"] == member["name"]
    other = client.post("/api/v1/groups", json={"name": "Other"}).json()["id"]
    assert client.post("/api/v1/groups/" + other + "/accounts", json=account).status_code == 400
    tx = {"id": str(uuid4()), "account_id": response.json()["id"], "kind": "Expense",
          "amount": "100", "description": "Groceries", "date": "2026-02-01",
          "member_id": member["id"]}
    path = "/api/v1/groups/" + gid + "/transactions"
    posted = client.post(path, json=tx)
    assert posted.status_code == 201
    assert posted.json()["member"] == member["name"]
    assert client.post(path, json=tx).status_code == 201
    assert client.post(path, json={**tx, "id": str(uuid4()), "member_id": "missing"}).status_code == 400
    report = client.get("/api/v1/groups/" + gid + "/reports?member_id=" + member["id"])
    assert report.json()["count"] == 1
