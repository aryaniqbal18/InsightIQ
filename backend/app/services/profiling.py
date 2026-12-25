import io

import pandas as pd

MAX_BYTES = 5 * 1024 * 1024
MAX_ROWS = 50_000
ROLES = ("date", "numeric", "category", "identifier", "text")


def read_csv(data: bytes) -> pd.DataFrame:
    """Turn uploaded bytes into a table, or raise ValueError with a readable message."""
    if len(data) > MAX_BYTES:
        raise ValueError("The file is larger than 5 MB.")
    if b"\x00" in data:
        raise ValueError("This doesn't look like a text CSV file.")
    try:
        # Read everything as text so IDs like 00123 keep their zeros.
        frame = pd.read_csv(io.BytesIO(data), dtype=str, encoding="utf-8-sig", index_col=False)
    except UnicodeDecodeError:
        raise ValueError("Save the file as 'CSV UTF-8' and try again.")
    except (pd.errors.ParserError, pd.errors.EmptyDataError):
        raise ValueError("The CSV is empty or its rows are malformed.")
    if frame.empty:
        raise ValueError("The file has no data rows.")
    if len(frame) > MAX_ROWS or len(frame.columns) > 50:
        raise ValueError("The limit is 50,000 rows and 50 columns.")
    return frame


def fits(values: pd.Series, role: str) -> bool:
    """Can every non-empty value be treated as this role?"""
    values = values.dropna()
    if role == "numeric":
        return not values.empty and bool(pd.to_numeric(values, errors="coerce").notna().all())
    if role == "date":
        return not values.empty and any(
            pd.to_datetime(values, format=fmt, errors="coerce", utc=True).notna().all()
            for fmt in ("ISO8601", "%d/%m/%Y", "%d-%m-%Y")
        )
    return True


def guess_role(name: str, values: pd.Series) -> str:
    key = name.strip().lower().replace(" ", "_")
    if key == "id" or key.endswith("_id"):
        return "identifier"
    for role in ("numeric", "date"):
        if fits(values, role):
            return role
    return "category" if values.nunique() <= max(20, len(values) // 2) else "text"


def profile(frame: pd.DataFrame) -> dict:
    return {
        "columns": [
            {"name": name, "role": guess_role(name, frame[name]), "missing": int(frame[name].isna().sum())}
            for name in frame.columns
        ],
        "rows": frame.astype(object).where(frame.notna(), None).to_dict("records"),
        "row_count": len(frame),
        "duplicate_rows": int(frame.duplicated().sum()),
    }
