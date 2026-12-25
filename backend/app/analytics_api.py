import json
from datetime import date as Day

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.datasets import find, session
from app.services import analytics

router = APIRouter(prefix="/datasets/{dataset_id}")


def chosen(filters: str = "{}", date: str | None = None, start: Day | None = None, end: Day | None = None):
    """The filter settings shared by all three calculations."""
    try:
        values = json.loads(filters)
        assert isinstance(values, dict) and all(isinstance(v, str) for v in values.values())
    except (ValueError, AssertionError):
        raise HTTPException(422, "The filters are not valid.")
    if start and end and start > end:
        raise HTTPException(422, "The start date is after the end date.")
    if (start or end) and not date:
        raise HTTPException(422, "Choose a date column to filter by date.")
    return {"filters": values, "date": date, "start": start, "end": end}


def rows_for(dataset_id: int, db: Session, needed: dict[str, str | None], choice: dict) -> list[dict]:
    """Load rows after checking the dataset is confirmed and each column has the right type."""
    item = find(dataset_id, db)
    if item.status != "ready":
        raise HTTPException(409, "Confirm the column types first.")
    roles = {column["name"]: column["role"] for column in item.columns}
    for use, name in needed.items():
        if name is None:
            continue
        if name not in roles:
            raise HTTPException(422, f"There is no column called '{name}'.")
        if use in ("revenue", "cost") and roles[name] != "numeric":
            raise HTTPException(422, f"The {use} column must be numeric.")
        if use == "date" and roles[name] != "date":
            raise HTTPException(422, "The date column must have the date type.")
    if choice["date"] and roles.get(choice["date"]) != "date":
        raise HTTPException(422, "The date column must have the date type.")
    if not set(choice["filters"]) <= set(roles):
        raise HTTPException(422, "A filter uses a column that doesn't exist.")
    return analytics.filter_rows(item.rows, **choice)


@router.get("/options")
def options(dataset_id: int, db: Session = Depends(session)):
    item = find(dataset_id, db)
    return {
        column["name"]: sorted({row[column["name"]] for row in item.rows if row.get(column["name"])})
        for column in item.columns if column["role"] == "category"
    }


@router.get("/summary")
def summary(dataset_id: int, revenue: str, cost: str | None = None, order: str | None = None,
            choice: dict = Depends(chosen), db: Session = Depends(session)):
    rows = rows_for(dataset_id, db, {"revenue": revenue, "cost": cost, "order": order}, choice)
    return analytics.summary(rows, revenue, cost, order)


@router.get("/timeseries")
def timeseries(dataset_id: int, date: str, revenue: str, cost: str | None = None,
               choice: dict = Depends(chosen), db: Session = Depends(session)):
    rows = rows_for(dataset_id, db, {"date": date, "revenue": revenue, "cost": cost}, choice)
    return analytics.monthly(rows, date, revenue, cost)


@router.get("/breakdown")
def breakdown(dataset_id: int, group: str, revenue: str, cost: str | None = None,
              choice: dict = Depends(chosen), db: Session = Depends(session)):
    rows = rows_for(dataset_id, db, {"group": group, "revenue": revenue, "cost": cost}, choice)
    return analytics.breakdown(rows, group, revenue, cost)
