from fastapi import APIRouter
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from ..database import Session
from ..ledger import cancel_entry, save_entry
from ..lookups import require_group
from ..models import Transaction
from ..schemas import TransactionInput
from ..wire import wire

router = APIRouter()

@router.get("/api/v1/groups/{gid}/transactions")
def transactions(gid: str):
    with Session() as db:
        require_group(db, gid)
        return wire(list(db.scalars(select(Transaction).where(Transaction.group_id == gid)
                               .order_by(Transaction.date.desc(), Transaction.created.desc()))))

@router.post("/api/v1/groups/{gid}/transactions", status_code=201)
def post_transaction(gid: str, data: TransactionInput):
    try:
        with Session.begin() as db:
            return save_entry(db, gid, data)
    except IntegrityError:
        # a copy sent at the same moment was saved first, so answer as for any repeat
        # begin, so that whatever save_entry reports as saved is committed
        with Session.begin() as db:
            if not db.get(Transaction, str(data.id)):
                raise
            return save_entry(db, gid, data)

@router.post("/api/v1/groups/{gid}/transactions/{tid}/cancel")
def cancel(gid: str, tid: str):
    with Session.begin() as db:
        return cancel_entry(db, gid, tid)
