"""Daily AI quota, stored in the database so restarts don't reset it."""
from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.config import settings
from app.models import AIUsage


def use_ai_question(db: Session) -> None:
    today = func.current_date()
    statement = insert(AIUsage).values(day=today, user_id=db.info["user_id"], count=1)
    mine = db.scalar(statement.on_conflict_do_update(
        index_elements=["day", "user_id"], set_={"count": AIUsage.count + 1}
    ).returning(AIUsage.count))
    everyone = db.scalar(select(func.sum(AIUsage.count)).where(AIUsage.day == today))
    if mine > settings.ai_user_limit or everyone > settings.ai_total_limit:
        db.rollback()
        raise HTTPException(429, "Today's AI question limit is used up. Try again tomorrow.")
    db.commit()
