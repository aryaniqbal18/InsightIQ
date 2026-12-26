from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.analytics_api import chosen, rows_for
from app.config import settings
from app.datasets import find, session
from app.services import analytics, gemini
from app.services.limits import use_ai_question

router = APIRouter(prefix="/datasets/{dataset_id}")


class Question(BaseModel):
    question: str = Field(min_length=3, max_length=500)
    revenue: str
    cost: str | None = None
    order: str | None = None
    date: str | None = None


def build_figures(rows, columns, ask: Question) -> dict:
    """Totals only: individual rows are never included."""
    groups = [c["name"] for c in columns if c["role"] == "category"][:5]
    figures = {
        "columns_used": {"revenue": ask.revenue, "cost": ask.cost, "date": ask.date},
        "totals": analytics.summary(rows, ask.revenue, ask.cost, ask.order),
        "top_groups": {g: analytics.breakdown(rows, g, ask.revenue, ask.cost) for g in groups},
    }
    if ask.date:
        months = analytics.monthly(rows, ask.date, ask.revenue, ask.cost)
        figures["monthly"] = months[-24:]
        dates = analytics.parse_dates(rows, ask.date)
        figures["latest_date_in_data"] = str(dates.max().date()) if dates.notna().any() else None
        # Groups for the two latest months, to explain what moved.
        labels = dates.dt.strftime("%Y-%m")
        for month in [m["label"] for m in months[-2:]]:
            subset = [row for row, label in zip(rows, labels) if label == month]
            figures[f"groups_in_{month}"] = {g: analytics.breakdown(subset, g, ask.revenue) for g in groups}
    return figures


@router.post("/insights")
def insights(dataset_id: int, ask: Question, db: Session = Depends(session)):
    key = settings.gemini_api_key.get_secret_value()
    if not key:
        raise HTTPException(503, "Add GEMINI_API_KEY to the .env file, then restart the backend.")
    needed = {"revenue": ask.revenue, "cost": ask.cost, "order": ask.order, "date": ask.date}
    rows = rows_for(dataset_id, db, needed, chosen())
    figures = build_figures(rows, find(dataset_id, db).columns, ask)
    use_ai_question(db)
    try:
        answer = gemini.ask(ask.question, figures, key, settings.gemini_model)
    except gemini.AIError as error:
        raise HTTPException(error.status, str(error))
    return {"answer": answer, "figures": figures, "model": settings.gemini_model}
