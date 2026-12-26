"""The whole flow through the real API. Runs only against a throwaway database (see CI)."""
import os
import uuid

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.config import settings
from app.main import app
from app.services import gemini

pytestmark = pytest.mark.skipif(not os.getenv("RUN_API_TESTS"), reason="needs a throwaway database")


def account():
    client = TestClient(app)
    body = {"email": f"{uuid.uuid4().hex}@example.com", "password": "password123"}
    assert client.post("/auth/register", json=body).status_code == 201
    return client, body


def test_upload_to_dashboard_and_privacy():
    owner, _ = account()
    data = owner.post("/datasets/sample").json()
    url = f"/datasets/{data['id']}"
    roles = {column["name"]: column["role"] for column in data["columns"]}
    assert owner.patch(f"{url}/columns", json=roles).status_code == 200
    assert owner.get(f"{url}/summary", params={"revenue": "revenue", "order": "order_id"}).json()["orders"] == 240

    stranger, _ = account()
    assert stranger.get(url).status_code == 404
    assert TestClient(app).get(url).status_code == 401


def test_repeated_wrong_passwords_are_blocked():
    client, body = account()
    wrong = {**body, "password": "wrongpassword"}
    codes = [client.post("/auth/login", json=wrong).status_code for _ in range(6)]
    assert codes == [401] * 5 + [429]


def test_ai_questions_have_a_daily_limit(monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", SecretStr("fake"))
    monkeypatch.setattr(settings, "ai_user_limit", 2)
    monkeypatch.setattr(gemini, "ask", lambda *args: "ok")
    client, _ = account()
    data = client.post("/datasets/sample").json()
    url = f"/datasets/{data['id']}"
    client.patch(f"{url}/columns", json={c["name"]: c["role"] for c in data["columns"]})
    body = {"question": "Why?", "revenue": "revenue"}
    assert [client.post(f"{url}/insights", json=body).status_code for _ in range(3)] == [200, 200, 429]


def test_deleting_an_account_removes_everything():
    client, body = account()
    client.post("/datasets/sample")
    assert client.post("/auth/delete", json={"password": "wrongpassword"}).status_code == 403
    assert client.post("/auth/delete", json={"password": body["password"]}).status_code == 204
    assert client.get("/datasets").status_code == 401
    assert client.post("/auth/login", json=body).status_code == 401
