import hashlib
import secrets
import time
from datetime import datetime, timedelta, timezone

from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.database import engine
from app.models import Dataset, LoginSession, User

router = APIRouter(prefix="/auth")
hasher = PasswordHasher()  # Argon2: slow on purpose, with a random salt per password
DUMMY_HASH = hasher.hash("not-a-real-password")
COOKIE = "insightiq_session"
LIFETIME = timedelta(days=7)
failures: dict[str, list[float]] = {}  # in memory: resets on restart, fine for one server


class Credentials(BaseModel):
    email: str = Field(max_length=254, pattern=r"^\s*[^@\s]+@[^@\s]+\.[^@\s]+\s*$")
    password: str = Field(min_length=8, max_length=128)


def digest(token: str) -> str:
    # Only this fingerprint is stored, so a leaked database can't be used to log in.
    return hashlib.sha256(token.encode()).hexdigest()


def user_for(request: Request, db: Session) -> User:
    token = request.cookies.get(COOKIE)
    found = db.get(LoginSession, digest(token)) if token else None
    if not found or found.expires_at < datetime.now(timezone.utc):
        raise HTTPException(401, "Please log in.")
    return db.get(User, found.user_id)


def start_session(user: User, response: Response, db: Session) -> dict:
    token = secrets.token_urlsafe(32)
    db.execute(delete(LoginSession).where(LoginSession.expires_at < func.now()))
    db.add(LoginSession(token_hash=digest(token), user_id=user.id, expires_at=datetime.now(timezone.utc) + LIFETIME))
    db.commit()
    # HttpOnly: page scripts can't read it. SameSite: other websites can't send it.
    response.set_cookie(COOKIE, token, max_age=int(LIFETIME.total_seconds()), httponly=True,
                        samesite="lax", secure=settings.cookie_secure)
    return {"email": user.email}


@router.post("/register", status_code=201)
def register(body: Credentials, response: Response):
    with Session(engine) as db:
        count = db.scalar(select(func.count(User.id)))
        if count >= settings.max_users:
            raise HTTPException(403, "Sign-ups are closed for now.")
        first = count == 0
        user = User(email=body.email.strip().lower(), password_hash=hasher.hash(body.password))
        db.add(user)
        try:
            db.flush()
        except IntegrityError:
            raise HTTPException(409, "That email already has an account.")
        if first:  # datasets uploaded before accounts existed go to the first account
            db.execute(update(Dataset).where(Dataset.user_id.is_(None)).values(user_id=user.id))
        return start_session(user, response, db)


@router.post("/login")
def login(body: Credentials, response: Response):
    email = body.email.strip().lower()
    recent = [at for at in failures.get(email, []) if time.monotonic() - at < 900]
    if len(recent) >= 5:
        raise HTTPException(429, "Too many wrong attempts. Wait 15 minutes.")
    with Session(engine) as db:
        user = db.scalar(select(User).where(User.email == body.email.strip().lower()))
        try:
            # Checking a dummy hash keeps the timing similar for unknown emails.
            hasher.verify(user.password_hash if user else DUMMY_HASH, body.password)
        except Argon2Error:
            user = None
        if not user:
            failures[email] = [*recent, time.monotonic()]
            raise HTTPException(401, "Wrong email or password.")
        failures.pop(email, None)
        return start_session(user, response, db)


@router.get("/me")
def me(request: Request):
    with Session(engine) as db:
        return {"email": user_for(request, db).email}


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response):
    with Session(engine) as db:
        db.execute(delete(LoginSession).where(LoginSession.token_hash == digest(request.cookies.get(COOKIE, ""))))
        db.commit()
    response.delete_cookie(COOKIE)


class Confirmation(BaseModel):
    password: str = Field(max_length=128)


@router.post("/delete", status_code=204)
def delete_account(body: Confirmation, request: Request, response: Response):
    with Session(engine) as db:
        user = user_for(request, db)
        try:
            hasher.verify(user.password_hash, body.password)
        except Argon2Error:
            raise HTTPException(403, "Wrong password.")
        # The database removes their sessions, datasets and usage counts with them.
        db.execute(delete(User).where(User.id == user.id))
        db.commit()
    response.delete_cookie(COOKIE)
