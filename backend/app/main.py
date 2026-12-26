from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import OperationalError, SQLAlchemyError

from app.auth import router as auth_router
from app.database import engine
from app.analytics_api import router as analytics_router
from app.datasets import router
from app.forecast_api import router as forecast_router
from app.insights_api import router as insights_router

app = FastAPI(title="InsightIQ API", version="0.1.0")
app.include_router(auth_router)
app.include_router(router)
app.include_router(insights_router)
app.include_router(forecast_router)
app.include_router(analytics_router)


@app.exception_handler(OperationalError)
def database_down(request: Request, error: OperationalError) -> JSONResponse:
    return JSONResponse({"detail": "The database is unavailable. Open Postgres.app and try again."}, status_code=503)


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "insightiq-api"}


@app.get("/health/db")
def database_check() -> dict[str, str]:
    # Succeeds only if PostgreSQL is running AND the migration has created the table.
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1 FROM datasets LIMIT 1"))
    except SQLAlchemyError:
        raise HTTPException(status_code=503, detail="Database is not ready")
    return {"status": "ok"}
