from fastapi import APIRouter
from sqlalchemy import select

from ..database import Session
from ..models import Group
from ..schemas import GroupInput
from ..wire import wire

router = APIRouter()

@router.get("/api/v1/groups")
def groups():
    with Session() as db:
        return wire(list(db.scalars(select(Group)).all()))

@router.post("/api/v1/groups", status_code=201)
def create_group(data: GroupInput):
    with Session.begin() as db:
        g = Group(**data.model_dump())
        db.add(g)
        db.flush()
        return wire(g)
