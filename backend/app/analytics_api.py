from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.datasets import find, session
from app.services import analytics

router = APIRouter(prefix="/datasets/{dataset_id}")


def rows_for(dataset_id: int, db: Session, needed: dict[str, str | None]) -> list[dict]:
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
    return item.rows


@router.get("/summary")
def summary(dataset_id: int, revenue: str, cost: str | None = None, order: str | None = None,
            db: Session = Depends(session)):
    rows = rows_for(dataset_id, db, {"revenue": revenue, "cost": cost, "order": order})
    return analytics.summary(rows, revenue, cost, order)


@router.get("/timeseries")
def timeseries(dataset_id: int, date: str, revenue: str, cost: str | None = None,
               db: Session = Depends(session)):
    rows = rows_for(dataset_id, db, {"date": date, "revenue": revenue, "cost": cost})
    return analytics.monthly(rows, date, revenue, cost)


@router.get("/breakdown")
def breakdown(dataset_id: int, group: str, revenue: str, cost: str | None = None,
              db: Session = Depends(session)):
    rows = rows_for(dataset_id, db, {"group": group, "revenue": revenue, "cost": cost})
    return analytics.breakdown(rows, group, revenue, cost)
