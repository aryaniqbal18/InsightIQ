from datetime import datetime
from pathlib import PurePath

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Request, Response, UploadFile
from pydantic import BaseModel, ConfigDict
from sqlalchemy import func, select
from sqlalchemy.orm import Session, defer

from app.auth import user_for
from app.config import settings
from app.database import engine
from app.models import Dataset
from app.services.profiling import MAX_BYTES, ROLES, fits, profile, read_csv
from app.services.sample import sample_csv

router = APIRouter(prefix="/datasets")


def session(request: Request):
    """A database connection for a logged-in user. Every dataset route depends on this."""
    with Session(engine) as db:
        db.info["user_id"] = user_for(request, db).id
        yield db


class Summary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    row_count: int
    status: str
    created_at: datetime


class Detail(Summary):
    columns: list[dict]
    duplicate_rows: int
    preview: list[dict]


def detail(item: Dataset) -> Detail:
    summary = Summary.model_validate(item).model_dump()
    return Detail(**summary, columns=item.columns, duplicate_rows=item.duplicate_rows, preview=item.rows[:10])


def find(dataset_id: int, db: Session) -> Dataset:
    item = db.get(Dataset, dataset_id)
    if not item or item.user_id != db.info["user_id"]:
        raise HTTPException(404, "Dataset not found.")
    return item


def save(filename: str, data: bytes, db: Session) -> Detail:
    owned = db.scalar(select(func.count(Dataset.id)).where(Dataset.user_id == db.info["user_id"]))
    if owned >= settings.max_datasets:
        raise HTTPException(409, f"You can keep {settings.max_datasets} datasets. Delete one first.")
    try:
        result = profile(read_csv(data))
    except ValueError as error:
        raise HTTPException(422, str(error))
    item = Dataset(name=filename[:200], original_filename=filename[:255], status="needs_review",
                   user_id=db.info["user_id"], **result)
    db.add(item)
    db.commit()
    return detail(item)


@router.get("", response_model=list[Summary])
def list_datasets(db: Session = Depends(session)):
    return db.scalars(select(Dataset).where(Dataset.user_id == db.info["user_id"]).options(defer(Dataset.rows)).order_by(Dataset.id.desc())).all()


@router.post("", response_model=Detail, status_code=201)
def upload(file: UploadFile, db: Session = Depends(session)):
    name = PurePath(file.filename or "").name  # kept only as a label, never used as a path
    if not name.lower().endswith(".csv"):
        raise HTTPException(422, "Choose a file ending in .csv.")
    return save(name, file.file.read(MAX_BYTES + 1), db)


@router.post("/sample", response_model=Detail, status_code=201)
def load_sample(db: Session = Depends(session)):
    return save("sample_sales.csv", sample_csv(), db)


@router.get("/sample.csv")
def download_sample():
    headers = {"Content-Disposition": "attachment; filename=sample_sales.csv"}
    return Response(sample_csv(), media_type="text/csv", headers=headers)


@router.get("/{dataset_id}", response_model=Detail)
def get_dataset(dataset_id: int, db: Session = Depends(session)):
    return detail(find(dataset_id, db))


@router.patch("/{dataset_id}/columns", response_model=Detail)
def confirm_columns(dataset_id: int, roles: dict[str, str], db: Session = Depends(session)):
    item = find(dataset_id, db)
    if set(roles) != {column["name"] for column in item.columns}:
        raise HTTPException(422, "Send one role for every column.")
    frame = pd.DataFrame(item.rows)
    for name, role in roles.items():
        if role not in ROLES or not fits(frame[name], role):
            raise HTTPException(422, f"Column '{name}' can't be used as {role}.")
    item.columns = [{**column, "role": roles[column["name"]]} for column in item.columns]
    item.status = "ready"
    db.commit()
    return detail(item)


@router.delete("/{dataset_id}", status_code=204)
def delete_dataset(dataset_id: int, db: Session = Depends(session)):
    db.delete(find(dataset_id, db))
    db.commit()
