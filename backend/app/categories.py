"""How expense categories are grouped, the same way for the overview and for Reports."""
from collections.abc import Iterable

from .models import Transaction

UNCATEGORIZED = "Uncategorized"

def category_spelling(t: Transaction) -> str:
    return t.category.strip() or UNCATEGORIZED

def category_key(t: Transaction) -> str:
    """Entries with the same key are one category: outer spaces and case do not count."""
    return category_spelling(t).casefold()

def category_names(expenses: Iterable[Transaction]) -> dict[str, str]:
    """The name shown for each key, the spelling saved first. Pass every posted expense."""
    names = {}
    for t in sorted(expenses, key=lambda t: (t.created, t.id)):
        names.setdefault(category_key(t), category_spelling(t))
    return names
