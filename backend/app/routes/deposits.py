from fastapi import APIRouter
from sqlalchemy import select

from ..database import Session
from ..deposits import check_dates, estimate
from ..lookups import require_group
from ..models import Deposit
from ..schemas import DepositInput
from ..wire import wire

router = APIRouter()

@router.get("/api/v1/groups/{gid}/deposits")
def deposits(gid: str):
    with Session() as db:
        require_group(db, gid)
        return wire([{**{c.name: getattr(d, c.name) for c in Deposit.__table__.columns},
                 "estimated_maturity": estimate(d)} for d in db.scalars(
                     select(Deposit).where(Deposit.group_id == gid))])

@router.post("/api/v1/groups/{gid}/deposits", status_code=201)
def create_deposit(gid: str, data: DepositInput):
    check_dates(data.start, data.maturity)
    with Session.begin() as db:
        require_group(db, gid)
        d = Deposit(group_id=gid, **data.model_dump())
        db.add(d)
        db.flush()
        estimate(d)  # raises before the commit, so nothing is stored that the lists cannot show
        return wire(d)
