from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from typing import Annotated, Literal
from uuid import UUID
import re
import csv
import io
from fastapi.responses import Response
from sqlalchemy.inspection import inspect
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select, func
from .database import Base, engine, Session
from .models import Group, Account, Transaction, Entry, Deposit, FamilyMember

app = FastAPI(title="HomeTally", version="0.1")
Money = Annotated[Decimal, Field(max_digits=18, decimal_places=2)]
PositiveMoney = Annotated[Decimal, Field(gt=0, max_digits=18, decimal_places=2)]

def wire(value):
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, dict):
        return {k: wire(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [wire(v) for v in value]
    if isinstance(value, (Group, Account, Transaction, Deposit, FamilyMember)):
        return {c.key: wire(getattr(value, c.key)) for c in inspect(value).mapper.column_attrs}
    return value

class GroupInput(BaseModel):
    name: str = Field(min_length=1, max_length=120)

class MemberInput(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=254)

class MemberBatch(BaseModel):
    members: Annotated[list[MemberInput], Field(min_length=1, max_length=100)]

class AccountInput(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    kind: Literal["BANK", "CASH"]
    opening: Annotated[Money, Field(ge=0)]
    opening_date: date
    holder: str = Field(default="", max_length=120)
    holder_member_id: str | None = None

class TransactionInput(BaseModel):
    id: UUID
    account_id: str
    destination_id: str | None = None
    kind: Literal["Income", "Expense", "Transfer"]
    amount: PositiveMoney
    description: str = Field(min_length=1, max_length=250)
    category: str = Field(default="", max_length=120)
    member: str = Field(default="", max_length=120)
    member_id: str | None = None
    date: date

class DepositInput(BaseModel):
    bank: str = Field(min_length=1, max_length=120)
    principal: PositiveMoney
    rate: Annotated[Decimal, Field(ge=0, le=100, decimal_places=4)]
    start: date
    maturity: date
    frequency: Literal[1, 2, 4, 12] = 4

def require_group(db, gid):
    if not db.get(Group, gid):
        raise HTTPException(404, "Group not found")

def account_for(db, gid, aid):
    a = db.scalar(select(Account).where(Account.id == aid, Account.group_id == gid))
    if not a or not a.active:
        raise HTTPException(400, "Account is unavailable in this group")
    return a

def member_for(db, gid, mid):
    member = db.scalar(select(FamilyMember).where(
        FamilyMember.id == mid, FamilyMember.group_id == gid))
    if not member:
        raise HTTPException(400, "Select a member of this family")
    return member

def balance(db, a):
    total = db.scalar(select(func.coalesce(func.sum(Entry.amount), 0)).where(
        Entry.account_id == a.id, Entry.group_id == a.group_id))
    return a.opening + Decimal(total)

def estimate(d):
    years = Decimal((d.maturity - d.start).days) / Decimal("365.25")
    n = Decimal(d.frequency)
    return (d.principal * (1 + d.rate / 100 / n) ** (n * years)).quantize(
        Decimal(".01"), rounding=ROUND_HALF_UP)

@app.get("/api/v1/groups")
def groups():
    with Session() as db:
        return wire(list(db.scalars(select(Group)).all()))

@app.post("/api/v1/groups", status_code=201)
def create_group(data: GroupInput):
    with Session.begin() as db:
        g = Group(**data.model_dump())
        db.add(g)
        db.flush()
        return wire(g)

@app.get("/api/v1/groups/{gid}/members")
def list_members(gid: str):
    with Session() as db:
        require_group(db, gid)
        return wire(list(db.scalars(select(FamilyMember).where(
            FamilyMember.group_id == gid).order_by(FamilyMember.name))))

@app.post("/api/v1/groups/{gid}/members", status_code=201)
def add_members(gid: str, data: MemberBatch):
    with Session.begin() as db:
        require_group(db, gid)
        existing = set(db.scalars(select(FamilyMember.email).where(FamilyMember.group_id == gid)))
        records = []
        for member in data.members:
            name, email = member.name.strip(), member.email.strip().lower()
            if not name or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
                raise HTTPException(400, "Enter a name and valid email for every member")
            if email in existing:
                raise HTTPException(409, "Email already listed in this family: " + email)
            existing.add(email)
            record = FamilyMember(group_id=gid, name=name, email=email)
            db.add(record)
            records.append(record)
        db.flush()
        return wire(records)

@app.get("/api/v1/groups/{gid}/accounts")
def accounts(gid: str):
    with Session() as db:
        require_group(db, gid)
        return wire([{**{c.name: getattr(a, c.name) for c in Account.__table__.columns},
                 "balance": balance(db, a)} for a in db.scalars(
                     select(Account).where(Account.group_id == gid))])

@app.post("/api/v1/groups/{gid}/accounts", status_code=201)
def create_account(gid: str, data: AccountInput):
    with Session.begin() as db:
        require_group(db, gid)
        values = data.model_dump()
        if data.holder_member_id:
            member = db.scalar(select(FamilyMember).where(
                FamilyMember.id == data.holder_member_id, FamilyMember.group_id == gid))
            if not member:
                raise HTTPException(400, "Select a member of this family")
            values["holder"] = member.name
        a = Account(group_id=gid, **values)
        db.add(a)
        db.flush()
        return wire(a)

@app.get("/api/v1/groups/{gid}/transactions")
def transactions(gid: str):
    with Session() as db:
        require_group(db, gid)
        return wire(list(db.scalars(select(Transaction).where(Transaction.group_id == gid)
                               .order_by(Transaction.date.desc(), Transaction.created.desc()))))

@app.post("/api/v1/groups/{gid}/transactions", status_code=201)
def post_transaction(gid: str, data: TransactionInput):
    with Session.begin() as db:
        require_group(db, gid)
        values = data.model_dump()
        if data.member_id:
            values["member"] = member_for(db, gid, data.member_id).name
        old = db.get(Transaction, str(data.id))
        if old:
            fields = {k: v for k, v in values.items() if k != "id"}
            if old.group_id != gid or any(getattr(old, k) != v for k, v in fields.items()):
                raise HTTPException(409, "Transaction ID already used")
            return wire(old)
        a = account_for(db, gid, data.account_id)
        if data.date < a.opening_date:
            raise HTTPException(400, "Date precedes account opening")
        if data.kind == "Transfer":
            if not data.destination_id or data.destination_id == a.id:
                raise HTTPException(400, "Select a different destination")
            dest = account_for(db, gid, data.destination_id)
            if data.date < dest.opening_date:
                raise HTTPException(400, "Date precedes destination opening")
        elif data.destination_id:
            raise HTTPException(400, "Destination is only for transfers")
        t = Transaction(group_id=gid, **{**values, "id": str(data.id)})
        db.add(t)
        db.flush()
        signed = data.amount if data.kind == "Income" else -data.amount
        db.add(Entry(group_id=gid, transaction_id=t.id, account_id=a.id, amount=signed))
        if data.kind == "Transfer":
            db.add(Entry(group_id=gid, transaction_id=t.id,
                         account_id=data.destination_id, amount=data.amount))
        return wire(t)

@app.post("/api/v1/groups/{gid}/transactions/{tid}/cancel")
def cancel(gid: str, tid: str):
    with Session.begin() as db:
        t = db.scalar(select(Transaction).where(Transaction.id == tid,
                     Transaction.group_id == gid).with_for_update())
        if not t:
            raise HTTPException(404, "Transaction not found")
        if t.status == "Cancelled":
            return wire(t)
        entries = db.scalars(select(Entry).where(Entry.transaction_id == tid,
                            Entry.phase == "post")).all()
        for e in entries:
            db.add(Entry(group_id=gid, transaction_id=tid, account_id=e.account_id,
                         amount=-e.amount, phase="cancel"))
        t.status = "Cancelled"
        return wire(t)

@app.get("/api/v1/groups/{gid}/deposits")
def deposits(gid: str):
    with Session() as db:
        require_group(db, gid)
        return wire([{**{c.name: getattr(d, c.name) for c in Deposit.__table__.columns},
                 "estimated_maturity": estimate(d)} for d in db.scalars(
                     select(Deposit).where(Deposit.group_id == gid))])

@app.post("/api/v1/groups/{gid}/deposits", status_code=201)
def create_deposit(gid: str, data: DepositInput):
    if data.maturity <= data.start:
        raise HTTPException(400, "Maturity must follow opening date")
    with Session.begin() as db:
        require_group(db, gid)
        d = Deposit(group_id=gid, **data.model_dump())
        db.add(d)
        db.flush()
        return wire(d)

@app.get("/api/v1/groups/{gid}/summary")
def summary(gid: str):
    with Session() as db:
        require_group(db, gid)
        aa = db.scalars(select(Account).where(Account.group_id == gid)).all()
        tt = db.scalars(select(Transaction).where(Transaction.group_id == gid,
                        Transaction.status == "Posted")).all()
        dd = db.scalars(select(Deposit).where(Deposit.group_id == gid,
                        Deposit.status == "Active")).all()
        result = {"bank": sum((balance(db, a) for a in aa if a.kind == "BANK"), Decimal(0)),
                "cash": sum((balance(db, a) for a in aa if a.kind == "CASH"), Decimal(0)),
                "fd": sum((d.principal for d in dd), Decimal(0)),
                "maturity_estimate": sum((estimate(d) for d in dd), Decimal(0)),
                "income": sum((t.amount for t in tt if t.kind == "Income"), Decimal(0)),
                "expense": sum((t.amount for t in tt if t.kind == "Expense"), Decimal(0))}
        result["assets"] = result["bank"] + result["cash"] + result["fd"]
        return wire(result)

def report_rows(db, gid, start, end, kind, member, account, member_id=None):
    require_group(db, gid)
    if start and end and start > end:
        raise HTTPException(400, "Start date must precede end date")
    query = select(Transaction).where(Transaction.group_id == gid)
    if start:
        query = query.where(Transaction.date >= start)
    if end:
        query = query.where(Transaction.date <= end)
    if kind:
        query = query.where(Transaction.kind == kind)
    if member:
        query = query.where(Transaction.member == member)
    if member_id:
        member_for(db, gid, member_id)
        query = query.where(Transaction.member_id == member_id)
    if account:
        from sqlalchemy import or_
        query = query.where(or_(Transaction.account_id == account,
                                Transaction.destination_id == account))
    return db.scalars(query.order_by(Transaction.date)).all()

@app.get("/api/v1/groups/{gid}/reports")
def reports(gid: str, start: date | None = None, end: date | None = None,
            kind: str | None = None, member: str | None = None, account: str | None = None,
            member_id: str | None = None):
    with Session() as db:
        rows = report_rows(db, gid, start, end, kind, member, account, member_id)
        monthly = {}
        categories = {}
        for t in rows:
            if t.status != "Posted" or t.kind not in ("Income", "Expense"):
                continue
            month = t.date.strftime("%Y-%m")
            bucket = monthly.setdefault(month, {"Income": Decimal(0), "Expense": Decimal(0)})
            bucket[t.kind] += t.amount
            if t.kind == "Expense":
                key = t.category or "Uncategorized"
                categories[key] = categories.get(key, Decimal(0)) + t.amount
        return wire({"monthly": monthly, "expense_categories": categories, "count": len(rows)})

@app.get("/api/v1/groups/{gid}/reports.csv")
def report_csv(gid: str, start: date | None = None, end: date | None = None,
               kind: str | None = None, member: str | None = None, account: str | None = None,
               member_id: str | None = None):
    with Session() as db:
        rows = report_rows(db, gid, start, end, kind, member, account, member_id)
        out = io.StringIO(newline="")
        writer = csv.writer(out)
        writer.writerow(["Date", "Description", "Type", "Amount", "Category", "Member", "Status"])
        for t in rows:
            writer.writerow([t.date, t.description, t.kind, str(t.amount),
                             t.category, t.member, t.status])
        return Response(out.getvalue(), media_type="text/csv",
                        headers={"Content-Disposition": "attachment; filename=hometally-report.csv"})
