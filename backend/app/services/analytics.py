import pandas as pd


def number(rows: list[dict], column: str) -> pd.Series:
    return pd.to_numeric(pd.Series([row.get(column) for row in rows], dtype=object), errors="coerce")


def money(value) -> float:
    return round(float(value), 2)


def frame_for(rows: list[dict], revenue: str, cost: str | None) -> pd.DataFrame:
    """One line per row that has revenue. Profit is blank where cost is missing."""
    frame = pd.DataFrame({"revenue": number(rows, revenue)})
    frame["profit"] = frame["revenue"] - number(rows, cost) if cost else float("nan")
    return frame


def total(series: pd.Series) -> float | None:
    return money(series.sum()) if series.notna().any() else None


def summary(rows, revenue, cost=None, order=None) -> dict:
    frame = frame_for(rows, revenue, cost)
    orders = average = None
    if order:
        frame["order"] = [row.get(order) for row in rows]
        used = frame.dropna(subset=["revenue", "order"])
        orders = int(used["order"].nunique())
        average = money(used["revenue"].sum() / orders) if orders else None
    return {
        "revenue": total(frame["revenue"]),
        "profit": total(frame["profit"]),
        "orders": orders,
        "average_order_value": average,
        "rows_without_revenue": int(frame["revenue"].isna().sum()),
        "rows_without_profit": int((frame["revenue"].notna() & frame["profit"].isna()).sum()) if cost else 0,
    }


def grouped(frame: pd.DataFrame, labels: pd.Series) -> list[dict]:
    frame = frame.assign(label=labels).dropna(subset=["revenue", "label"])
    return [
        {"label": str(label), "revenue": money(part["revenue"].sum()), "profit": total(part["profit"])}
        for label, part in frame.groupby("label")
    ]


def monthly(rows, date, revenue, cost=None) -> list[dict]:
    text = pd.Series([row.get(date) for row in rows], dtype=object)
    parsed = None
    # Same date formats that the upload check accepts.
    for fmt in ("ISO8601", "%d/%m/%Y", "%d-%m-%Y"):
        attempt = pd.to_datetime(text, format=fmt, errors="coerce", utc=True)
        if parsed is None or attempt.notna().sum() > parsed.notna().sum():
            parsed = attempt
    return grouped(frame_for(rows, revenue, cost), parsed.dt.strftime("%Y-%m"))


def breakdown(rows, group, revenue, cost=None) -> list[dict]:
    labels = pd.Series([row.get(group) for row in rows], dtype=object)
    result = grouped(frame_for(rows, revenue, cost), labels)
    return sorted(result, key=lambda item: item["revenue"], reverse=True)[:10]
