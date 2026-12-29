"""Which dates a record may have."""
from datetime import date

from fastapi import HTTPException

EARLIEST_YEAR = 1900

def today() -> date:
    """The local date of this PC; tests replace it."""
    return date.today()

def check_entry_date(day: date) -> None:
    """Entries and account openings: the month tabs end today, so a later one is out of sight."""
    if day > today():
        raise HTTPException(400, "The date is in the future. Check the day and year.")
    if day.year < EARLIEST_YEAR:
        raise HTTPException(400, "Check the year of the date.")
