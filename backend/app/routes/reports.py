from datetime import date

from fastapi import APIRouter
from fastapi.responses import Response

from ..database import Session
from ..lookups import require_group
from ..reporting import (csv_export, monthly_totals, posted_category_names, report_rows,
                         summary_totals)
from ..wire import wire

router = APIRouter()

@router.get("/api/v1/groups/{gid}/summary")
def summary(gid: str):
    with Session() as db:
        require_group(db, gid)
        return wire(summary_totals(db, gid))

@router.get("/api/v1/groups/{gid}/reports")
def reports(gid: str, start: date | None = None, end: date | None = None,
            kind: str | None = None, member: str | None = None, account: str | None = None,
            member_id: str | None = None):
    with Session() as db:
        rows = report_rows(db, gid, start, end, kind, member, account, member_id)
        return wire(monthly_totals(rows, posted_category_names(db, gid)))

@router.get("/api/v1/groups/{gid}/reports.csv")
def report_csv(gid: str, start: date | None = None, end: date | None = None,
               kind: str | None = None, member: str | None = None, account: str | None = None,
               member_id: str | None = None):
    with Session() as db:
        rows = report_rows(db, gid, start, end, kind, member, account, member_id)
        return Response(csv_export(rows), media_type="text/csv",
                        headers={"Content-Disposition": "attachment; filename=hometally-report.csv"})
