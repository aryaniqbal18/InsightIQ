import pytest

from app.services.profiling import profile, read_csv


def test_detects_roles_missing_and_duplicates():
    result = profile(read_csv(b"order_id,day,amount\n001,2026-01-05,10\n001,2026-01-05,10\n002,2026-01-06,\n"))
    assert [c["role"] for c in result["columns"]] == ["identifier", "date", "numeric"]
    assert result["columns"][2]["missing"] == 1
    assert result["duplicate_rows"] == 1
    assert result["rows"][0]["order_id"] == "001"


def test_rejects_file_without_rows():
    with pytest.raises(ValueError):
        read_csv(b"a,b\n")
