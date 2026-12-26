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


def parse_dates(rows: list[dict], date: str) -> pd.Series:
    text = pd.Series([row.get(date) for row in rows], dtype=object)
    # Same date formats that the upload check accepts.
    attempts = [
        pd.to_datetime(text, format=fmt, errors="coerce", utc=True)
        for fmt in ("ISO8601", "%d/%m/%Y", "%d-%m-%Y")
    ]
    return max(attempts, key=lambda parsed: parsed.notna().sum())


def filter_rows(rows, filters: dict[str, str], date=None, start=None, end=None) -> list[dict]:
    """Keep rows matching every chosen value and the inclusive date range."""
    if date and (start or end):
        days = parse_dates(rows, date).dt.date
        rows = [
            row for row, day in zip(rows, days)
            if pd.notna(day) and (not start or day >= start) and (not end or day <= end)
        ]
    return [row for row in rows if all(row.get(column) == value for column, value in filters.items())]


def monthly(rows, date, revenue, cost=None) -> list[dict]:
    days = parse_dates(rows, date)
    result = grouped(frame_for(rows, revenue, cost), days.dt.strftime("%Y-%m"))
    # Mark a latest month that stops early, so it isn't compared with full months.
    last = days.max()
    if result and result[-1]["label"] == last.strftime("%Y-%m") and last.day < last.days_in_month - 3:
        result[-1]["partial"] = True
    return result


def breakdown(rows, group, revenue, cost=None) -> list[dict]:
    labels = pd.Series([row.get(group) for row in rows], dtype=object)
    result = grouped(frame_for(rows, revenue, cost), labels)
    return sorted(result, key=lambda item: item["revenue"], reverse=True)[:10]
