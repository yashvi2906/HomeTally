from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func, select

from .dates import check_entry_date
from .lookups import account_for, member_for, require_group
from .models import Account, Entry, Transaction
from .schemas import TransactionInput
from .wire import wire

def balance(db, account: Account) -> Decimal:
    total = db.scalar(select(func.coalesce(func.sum(Entry.amount), 0)).where(
        Entry.account_id == account.id, Entry.group_id == account.group_id))
    return account.opening + Decimal(total)

def save_entry(db, gid: str, data: TransactionInput) -> dict:
    require_group(db, gid)
    values = data.model_dump()
    if data.member_id:
        values["member"] = member_for(db, gid, data.member_id).name
    old = db.get(Transaction, str(data.id))
    if old:
        fields = {k: v for k, v in values.items() if k != "id"}
        if old.group_id != gid or any(getattr(old, k) != v for k, v in fields.items()):
            raise HTTPException(409, "This entry was already saved with different details. "
                                     "Check the list before saving again.")
        return wire(old)
    check_entry_date(data.date)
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

def cancel_entry(db, gid: str, tid: str) -> dict:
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
