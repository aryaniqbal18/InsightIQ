from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.analytics_api import chosen, rows_for
from app.datasets import session
from app.services import forecasting

router = APIRouter(prefix="/datasets/{dataset_id}")


@router.get("/forecast")
def forecast(dataset_id: int, date: str, revenue: str, db: Session = Depends(session)):
    rows = rows_for(dataset_id, db, {"date": date, "revenue": revenue}, chosen())
    try:
        return forecasting.forecast(rows, date, revenue)
    except ValueError as error:
        raise HTTPException(422, str(error))
