import csv
import io
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import or_, select

from .categories import category_key, category_names, category_spelling
from .deposits import estimate
from .ledger import balance
from .lookups import member_for, require_group
from .models import Account, Deposit, Transaction

# a spreadsheet runs a cell that starts with one of these as a formula
FORMULA_STARTS = ("=", "+", "-", "@", "\t", "\r", "\n")

def csv_text(value: str) -> str:
    return "'" + value if value.startswith(FORMULA_STARTS) else value

def summary_totals(db, gid: str) -> dict:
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
    return result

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
        query = query.where(or_(Transaction.account_id == account,
                                Transaction.destination_id == account))
    return db.scalars(query.order_by(Transaction.date, Transaction.created, Transaction.id)).all()

def posted_category_names(db, gid: str) -> dict[str, str]:
    return category_names(db.scalars(select(Transaction).where(
        Transaction.group_id == gid, Transaction.status == "Posted",
        Transaction.kind == "Expense")))

def monthly_totals(rows: list[Transaction], names: dict[str, str]) -> dict:
    monthly = {}
    categories = {}
    for t in rows:
        if t.status != "Posted" or t.kind not in ("Income", "Expense"):
            continue
        month = t.date.strftime("%Y-%m")
        bucket = monthly.setdefault(month, {"Income": Decimal(0), "Expense": Decimal(0)})
        bucket[t.kind] += t.amount
        if t.kind == "Expense":
            # names is read after rows, so a cancel in between can take a category out of it
            name = names.setdefault(category_key(t), category_spelling(t))
            categories[name] = categories.get(name, Decimal(0)) + t.amount
    return {"monthly": monthly, "expense_categories": categories, "count": len(rows)}

def csv_export(rows: list[Transaction]) -> str:
    out = io.StringIO(newline="")
    writer = csv.writer(out)
    writer.writerow(["Date", "Description", "Type", "Amount", "Category", "Member", "Status"])
    for t in rows:
        writer.writerow([t.date, csv_text(t.description), t.kind, str(t.amount),
                         csv_text(t.category), csv_text(t.member), t.status])
    return out.getvalue()
