from app.services import analytics

ROWS = [
    {"id": "A", "day": "2026-01-05", "region": "East", "sales": "100", "cost": "60"},
    {"id": "A", "day": "2026-01-05", "region": "East", "sales": "50", "cost": "30"},
    {"id": "B", "day": "2026-02-01", "region": "West", "sales": "250", "cost": None},
]


def test_summary_counts_unique_orders():
    result = analytics.summary(ROWS, "sales", "cost", "id")
    assert (result["revenue"], result["profit"], result["orders"]) == (400, 60, 2)
    assert result["average_order_value"] == 200
    assert result["rows_without_profit"] == 1


def test_groups_by_month_and_region():
    assert [m["label"] for m in analytics.monthly(ROWS, "day", "sales")] == ["2026-01", "2026-02"]
    assert analytics.breakdown(ROWS, "region", "sales")[0]["label"] == "West"
