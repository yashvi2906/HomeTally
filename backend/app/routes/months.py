from typing import Annotated

from fastapi import APIRouter
from pydantic import StringConstraints

from ..database import Session
from ..months import month_summary, statement
from ..wire import wire

router = APIRouter()

# [0-9], because \d also matches digits of other scripts
Month = Annotated[str, StringConstraints(pattern=r"^[1-9][0-9]{3}-(0[1-9]|1[0-2])$")]

@router.get("/api/v1/groups/{gid}/months/{month}")
def month_page(gid: str, month: Month):
    with Session() as db:
        return wire(month_summary(db, gid, month))

@router.get("/api/v1/groups/{gid}/statement")
def statement_page(gid: str, month: Month, account_id: str | None = None):
    with Session() as db:
        return wire(statement(db, gid, month, account_id))
