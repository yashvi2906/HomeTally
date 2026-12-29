"""One month of a family's money: the summary behind the pie and the passbook statement."""
from calendar import monthrange
from datetime import date
from decimal import Decimal

from sqlalchemy import func, or_, select

from .categories import UNCATEGORIZED, category_key, category_names
from .lookups import account_for, require_group
from .models import Account, Entry, Transaction

ZERO = Decimal("0.00")  # keeps two decimals on a total of nothing
CHART_SLOTS = 7
OTHER = "Other"
NO_MEMBER = "Family"

def month_bounds(month: str) -> tuple[date, date]:
    first = date.fromisoformat(month + "-01")
    return first, first.replace(day=monthrange(first.year, first.month)[1])

def member_name(t: Transaction) -> str:
    return t.member.strip() or NO_MEMBER

def total(rows: list[Transaction]) -> Decimal:
    return sum((t.amount for t in rows), ZERO)

def month_summary(db, gid: str, month: str) -> dict:
    require_group(db, gid)
    first, last = month_bounds(month)
    # One read, so the ranking and the month cannot disagree about an entry saved in between.
    # shortcut: loads every expense the family ever posted; sum in SQL once that is slow
    posted = db.scalars(select(Transaction).where(
        Transaction.group_id == gid, Transaction.status == "Posted",
        Transaction.kind.in_(("Income", "Expense")),
        or_(Transaction.kind == "Expense", Transaction.date.between(first, last)))
        .order_by(Transaction.date, Transaction.created, Transaction.id)).all()
    expenses = [t for t in posted if t.kind == "Expense"]
    spent = [t for t in expenses if first <= t.date <= last]
    received = [t for t in posted if t.kind == "Income" and first <= t.date <= last]
    return {"month": month, "income": total(received), "expense": total(spent),
            "kept": total(received) - total(spent),
            "income_by_member": income_by_member(received),
            "categories": category_slices(expenses, spent)}

def income_by_member(received: list[Transaction]) -> list[dict]:
    grouped = {}
    for t in received:
        name = member_name(t)
        # members may share a name, so the ID tells them apart
        key = ("id", t.member_id) if t.member_id else ("name", name)
        grouped.setdefault(key, {"member": name, "amount": ZERO})["amount"] += t.amount
    return sorted(grouped.values(), key=lambda item: (-item["amount"], item["member"]))

def category_slices(expenses: list[Transaction], spent: list[Transaction]) -> list[dict]:
    """The month's spending as pie slices; `expenses` is all time and fixes slots and names."""
    names = category_names(expenses)
    ever = {}
    for t in expenses:
        key = category_key(t)
        ever[key] = ever.get(key, ZERO) + t.amount
    ranked = sorted(ever, key=lambda key: (-ever[key], key))
    if len(ranked) > CHART_SLOTS:
        # a category the family calls "Other" joins the rest, so only one slice has that name
        ranked = [key for key in ranked if key != OTHER.casefold()][:CHART_SLOTS - 1]
    slots = {key: number for number, key in enumerate(ranked, 1)}
    slices = {}
    for t in spent:
        key = category_key(t)
        slot = slots.get(key, CHART_SLOTS)
        item = slices.setdefault(slot, {"name": names[key] if key in slots else OTHER,
                                        "slot": slot, "amount": ZERO, "entries": []})
        item["amount"] += t.amount
        item["entries"].append(
            {"date": t.date, "description": t.description, "amount": t.amount})
    return [slices[slot] for slot in sorted(slices)]

def statement(db, gid: str, month: str, account_id: str | None) -> dict:
    require_group(db, gid)
    first, last = month_bounds(month)
    chosen = account_for(db, gid, account_id).id if account_id else None
    in_scope = [Entry.group_id == gid, Entry.account_id == chosen] if chosen else [
        Entry.group_id == gid]
    before = db.scalar(select(func.coalesce(func.sum(Entry.amount), 0))
                       .join(Transaction, Transaction.id == Entry.transaction_id)
                       .where(*in_scope, Transaction.date < first))
    posted = db.execute(select(Transaction, Entry.amount)
                        .join(Entry, Entry.transaction_id == Transaction.id)
                        .where(*in_scope, Transaction.status == "Posted", Entry.phase == "post",
                               Transaction.date.between(first, last))
                        .order_by(Transaction.date, Transaction.created, Transaction.id)).all()
    # read after the entries, so that every account they name is already listed
    accounts = {a.id: a for a in db.scalars(select(Account).where(Account.group_id == gid)
                                            .order_by(Account.name, Account.id))}
    listed = [accounts[chosen]] if chosen else list(accounts.values())
    brought_forward = sum((a.opening for a in listed if a.opening_date < first),
                          ZERO) + Decimal(before)

    moves = {}  # a family transfer has two ledger entries, which cancel each other out
    for t, amount in posted:
        moves[t.id] = (t, moves.get(t.id, (t, ZERO))[1] + amount)
    lines = [(opening_row(a, chosen), a.opening) for a in listed if first <= a.opening_date <= last]
    lines += [(entry_row(t, delta, accounts, chosen), delta) for t, delta in moves.values()]
    # stable: within a day, opening rows stay first and entries stay in the order saved
    lines.sort(key=lambda line: line[0]["date"])

    balance = brought_forward
    for row, delta in lines:
        balance += delta
        row["balance"] = balance
    rows = [row for row, _ in lines]
    entries = [row for row in rows if row["kind"] != "Opening"]
    return {"month": month, "brought_forward": brought_forward, "closing": balance,
            "change": balance - brought_forward,
            "total_in": sum((row["in"] or ZERO for row in entries), ZERO),
            "total_out": sum((row["out"] or ZERO for row in entries), ZERO),
            "rows": rows}

def opening_row(a: Account, chosen: str | None) -> dict:
    description = "Opening balance" if chosen else "Opening balance, " + a.name
    return {"id": a.id, "date": a.opening_date, "description": description,
            "category": "Opening", "member": "", "kind": "Opening",
            "in": a.opening, "out": None, "moved": None}

def entry_row(t: Transaction, delta: Decimal, accounts: dict[str, Account],
              chosen: str | None) -> dict:
    moved = t.amount if t.kind == "Transfer" and not chosen else None
    if moved:
        category = "Transfer"
    elif t.kind == "Transfer":
        category = ("Transfer to " + accounts[t.destination_id].name if t.account_id == chosen
                    else "Transfer from " + accounts[t.account_id].name)
    else:
        category = t.category.strip() or ("Income" if t.kind == "Income" else UNCATEGORIZED)
    return {"id": t.id, "date": t.date, "description": t.description, "category": category,
            "member": member_name(t), "kind": t.kind,
            "in": delta if delta > 0 else None, "out": -delta if delta < 0 else None,
            "moved": moved}
