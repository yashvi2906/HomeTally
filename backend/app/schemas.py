from datetime import date
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AfterValidator, BaseModel, Field, StringConstraints, field_validator

Money = Annotated[Decimal, Field(max_digits=18, decimal_places=2)]
PositiveMoney = Annotated[Decimal, Field(gt=0, max_digits=18, decimal_places=2)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=250)]
# forms send "" for a choice left empty
OptionalId = Annotated[str | None, AfterValidator(lambda value: value or None)]

class InputModel(BaseModel):
    @field_validator("*")
    @classmethod
    def reject_nul(cls, value: object) -> object:
        if isinstance(value, str) and "\x00" in value:
            raise ValueError("Text cannot contain a NUL character")  # PostgreSQL refuses it
        return value

class GroupInput(InputModel):
    name: Name

class MemberInput(InputModel):
    name: Name
    email: str = Field(min_length=3, max_length=254)

class MemberBatch(BaseModel):
    members: Annotated[list[MemberInput], Field(min_length=1, max_length=100)]

class AccountInput(InputModel):
    name: Name
    kind: Literal["BANK", "CASH"]
    opening: Annotated[Money, Field(ge=0)]
    opening_date: date
    holder: str = Field(default="", max_length=120)
    holder_member_id: OptionalId = None

class TransactionInput(InputModel):
    id: UUID
    account_id: str
    destination_id: OptionalId = None
    kind: Literal["Income", "Expense", "Transfer"]
    amount: PositiveMoney
    description: Description
    category: str = Field(default="", max_length=120)
    member: str = Field(default="", max_length=120)
    member_id: OptionalId = None
    date: date

class DepositInput(InputModel):
    bank: Name
    principal: PositiveMoney
    rate: Annotated[Decimal, Field(ge=0, le=100, decimal_places=4)]
    start: date
    maturity: date
    frequency: Literal[1, 2, 4, 12] = 4
