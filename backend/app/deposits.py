from datetime import date
from decimal import Decimal, ROUND_HALF_UP

from fastapi import HTTPException

from .dates import EARLIEST_YEAR
from .models import Deposit

LATEST_YEAR = 2100
# a longer term can push the estimate of a large deposit past what Decimal can round to paise
LONGEST_TERM_YEARS = 20

def check_dates(start: date, maturity: date) -> None:
    for label, day in (("start", start), ("maturity", maturity)):
        if not EARLIEST_YEAR <= day.year <= LATEST_YEAR:
            raise HTTPException(400, f"Check the year of the {label} date.")
    if maturity <= start:
        raise HTTPException(400, "Maturity must follow opening date")
    # compared as numbers, because 20 years after 29 February may not be a date
    latest = (start.year + LONGEST_TERM_YEARS, start.month, start.day)
    if (maturity.year, maturity.month, maturity.day) > latest:
        raise HTTPException(400, f"A deposit can run for at most {LONGEST_TERM_YEARS} years.")

def estimate(deposit: Deposit) -> Decimal:
    years = Decimal((deposit.maturity - deposit.start).days) / Decimal("365.25")
    n = Decimal(deposit.frequency)
    return (deposit.principal * (1 + deposit.rate / 100 / n) ** (n * years)).quantize(
        Decimal(".01"), rounding=ROUND_HALF_UP)
