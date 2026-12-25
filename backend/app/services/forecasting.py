import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression

from app.services.analytics import monthly, parse_dates

MIN_MONTHS = 8
TEST_MONTHS = 3
AHEAD = 3


def trend(history: np.ndarray, steps: int) -> np.ndarray:
    """A straight line through the past, extended forward (never below zero)."""
    model = LinearRegression().fit(np.arange(len(history)).reshape(-1, 1), history)
    future = np.arange(len(history), len(history) + steps).reshape(-1, 1)
    return np.clip(model.predict(future), 0, None)


def baseline(history: np.ndarray, steps: int) -> np.ndarray:
    """The simple rival: repeat the average of the last three months."""
    return np.full(steps, history[-3:].mean())


def forecast(rows: list[dict], date: str, revenue: str) -> dict:
    totals = {item["label"]: item["revenue"] for item in monthly(rows, date, revenue)}
    notes = []
    if totals:
        last_day = parse_dates(rows, date).max()
        month = last_day.strftime("%Y-%m")
        # A half-finished month would look like a sudden drop.
        if last_day.day < last_day.days_in_month - 3 and month in totals:
            del totals[month]
            notes.append(f"{month} was left out because it looks incomplete.")
    if totals:
        months = pd.period_range(min(totals), max(totals), freq="M").astype(str)
        empty = sum(m not in totals for m in months)
        if empty:
            notes.append(f"{empty} month(s) with no sales data were counted as zero.")
    else:
        months = []
    if len(months) < MIN_MONTHS:
        raise ValueError(f"Forecasting needs at least {MIN_MONTHS} complete months; this data has {len(months)}.")

    values = np.array([totals.get(m, 0) for m in months], dtype=float)
    train, test = values[:-TEST_MONTHS], values[-TEST_MONTHS:]
    # Average miss when each method predicts months it hasn't seen.
    errors = {
        name: round(float(np.abs(method(train, TEST_MONTHS) - test).mean()), 2)
        for name, method in (("trend", trend), ("baseline", baseline))
    }
    future = pd.period_range(months[-1], periods=AHEAD + 1, freq="M")[1:].astype(str)
    return {
        "history": [{"month": m, "revenue": round(float(v), 2)} for m, v in zip(months, values)],
        "forecast": [
            {"month": m, "trend": round(float(t), 2), "baseline": round(float(b), 2)}
            for m, t, b in zip(future, trend(values, AHEAD), baseline(values, AHEAD))
        ],
        "average_error": errors,
        "better": min(errors, key=errors.get),
        "notes": notes,
    }
