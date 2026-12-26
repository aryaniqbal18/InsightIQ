"""The whole flow through the real API. Runs only against a throwaway database (see CI)."""
import os
import uuid

import pytest
from fastapi.testclient import TestClient

from app.main import app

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
