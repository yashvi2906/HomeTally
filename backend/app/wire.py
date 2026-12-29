from decimal import Decimal

from sqlalchemy.inspection import inspect

from .models import Account, Deposit, FamilyMember, Group, Transaction

def wire(value):
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, dict):
        return {k: wire(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [wire(v) for v in value]
    if isinstance(value, (Group, Account, Transaction, Deposit, FamilyMember)):
        return {c.key: wire(getattr(value, c.key)) for c in inspect(value).mapper.column_attrs}
    return value
