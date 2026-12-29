import re

from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from ..database import Session
from ..lookups import reject_listed_emails, require_group
from ..models import FamilyMember
from ..schemas import MemberBatch
from ..wire import wire

router = APIRouter()

@router.get("/api/v1/groups/{gid}/members")
def list_members(gid: str):
    with Session() as db:
        require_group(db, gid)
        return wire(list(db.scalars(select(FamilyMember).where(
            FamilyMember.group_id == gid).order_by(FamilyMember.name))))

@router.post("/api/v1/groups/{gid}/members", status_code=201)
def add_members(gid: str, data: MemberBatch):
    emails = [member.email.strip().lower() for member in data.members]
    try:
        with Session.begin() as db:
            require_group(db, gid)
            # the schema checks the length as typed, and lower() can make an email longer
            if not all(len(email) <= FamilyMember.email.type.length
                       and re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email) for email in emails):
                raise HTTPException(400, "Enter a name and valid email for every member")
            reject_listed_emails(db, gid, emails)
            records = [FamilyMember(group_id=gid, name=member.name, email=email)
                       for member, email in zip(data.members, emails)]
            # one insert order for every request, or two copies of a batch can deadlock
            db.add_all(sorted(records, key=lambda record: record.email))
            db.flush()
            return wire(records)
    except IntegrityError:
        # another request listed one of these emails first, so answer with the usual 409
        with Session() as db:
            reject_listed_emails(db, gid, emails)
        raise
