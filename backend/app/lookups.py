from fastapi import HTTPException
from sqlalchemy import select

from .models import Account, FamilyMember, Group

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

def reject_listed_emails(db, gid: str, emails: list[str]) -> None:
    listed = set(db.scalars(select(FamilyMember.email).where(FamilyMember.group_id == gid)))
    for email in emails:
        if email in listed:
            raise HTTPException(409, "Email already listed in this family: " + email)
        listed.add(email)
