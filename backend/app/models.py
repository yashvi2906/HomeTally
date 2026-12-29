from datetime import date, datetime, timezone
from decimal import Decimal
from uuid import uuid4
from sqlalchemy import String, Numeric, Date, DateTime, ForeignKey, CheckConstraint, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column
from .database import Base

def uid():
    return str(uuid4())

class Group(Base):
    __tablename__ = "groups"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    name: Mapped[str] = mapped_column(String(120))

class FamilyMember(Base):
    __tablename__ = "family_members"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    group_id: Mapped[str] = mapped_column(ForeignKey("groups.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(254))
    __table_args__ = (UniqueConstraint("group_id", "email"),)

class Account(Base):
    __tablename__ = "accounts"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    group_id: Mapped[str] = mapped_column(ForeignKey("groups.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    kind: Mapped[str] = mapped_column(String(8))
    opening: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    opening_date: Mapped[date] = mapped_column(Date)
    holder: Mapped[str] = mapped_column(String(120), default="")
    holder_member_id: Mapped[str | None] = mapped_column(ForeignKey("family_members.id"))
    active: Mapped[bool] = mapped_column(default=True)
    __table_args__ = (CheckConstraint("kind IN ('BANK','CASH')"),)

class Transaction(Base):
    __tablename__ = "transactions"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    group_id: Mapped[str] = mapped_column(ForeignKey("groups.id"), index=True)
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id"))
    destination_id: Mapped[str | None] = mapped_column(ForeignKey("accounts.id"))
    kind: Mapped[str] = mapped_column(String(12))
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    description: Mapped[str] = mapped_column(String(250))
    category: Mapped[str] = mapped_column(String(120), default="")
    member: Mapped[str] = mapped_column(String(120), default="")
    member_id: Mapped[str | None] = mapped_column(ForeignKey("family_members.id", name="transactions_member_id_fkey"))
    date: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(12), default="Posted")
    created: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    __table_args__ = (CheckConstraint("amount > 0"),)

class Entry(Base):
    __tablename__ = "ledger_entries"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    group_id: Mapped[str] = mapped_column(ForeignKey("groups.id"), index=True)
    transaction_id: Mapped[str] = mapped_column(ForeignKey("transactions.id"))
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id"), index=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    phase: Mapped[str] = mapped_column(String(12), default="post")
    __table_args__ = (UniqueConstraint("transaction_id", "account_id", "phase"),)

class Deposit(Base):
    __tablename__ = "deposits"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    group_id: Mapped[str] = mapped_column(ForeignKey("groups.id"), index=True)
    bank: Mapped[str] = mapped_column(String(120))
    principal: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    rate: Mapped[Decimal] = mapped_column(Numeric(8, 4))
    start: Mapped[date] = mapped_column(Date)
    maturity: Mapped[date] = mapped_column(Date)
    frequency: Mapped[int] = mapped_column(default=4)
    status: Mapped[str] = mapped_column(String(12), default="Active")
