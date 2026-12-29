from fastapi import APIRouter
from sqlalchemy import select

from ..database import Session
from ..dates import check_entry_date
from ..ledger import balance
from ..lookups import member_for, require_group
from ..models import Account
from ..schemas import AccountInput
from ..wire import wire

router = APIRouter()

@router.get("/api/v1/groups/{gid}/accounts")
def accounts(gid: str):
    with Session() as db:
        require_group(db, gid)
        return wire([{**{c.name: getattr(a, c.name) for c in Account.__table__.columns},
                 "balance": balance(db, a)} for a in db.scalars(
                     select(Account).where(Account.group_id == gid))])

@router.post("/api/v1/groups/{gid}/accounts", status_code=201)
def create_account(gid: str, data: AccountInput):
    with Session.begin() as db:
        require_group(db, gid)
        check_entry_date(data.opening_date)
        values = data.model_dump()
        if data.holder_member_id:
            values["holder"] = member_for(db, gid, data.holder_member_id).name
        a = Account(group_id=gid, **values)
        db.add(a)
        db.flush()
        return wire(a)
