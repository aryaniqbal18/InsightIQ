import pytest

from app.services.forecasting import forecast


def rows(months):
    return [{"day": f"2026-{m:02}-28", "sales": str(m * 100)} for m in range(1, months + 1)]


def test_follows_a_steady_trend():
    result = forecast(rows(9), "day", "sales")
    assert [f["month"] for f in result["forecast"]] == ["2026-10", "2026-11", "2026-12"]
    assert result["forecast"][0]["trend"] == pytest.approx(1000)
    assert result["better"] == "trend"


def test_refuses_too_little_data():
    with pytest.raises(ValueError):
        forecast(rows(5), "day", "sales")


def test_leaves_out_an_incomplete_month():
    result = forecast(rows(9) + [{"day": "2026-10-02", "sales": "5"}], "day", "sales")
    assert result["history"][-1]["month"] == "2026-09"
