"""Tests need a PostgreSQL database (the models use ARRAY and UUID columns).

Point TEST_DATABASE_URL at an empty one; its tables are dropped afterwards.
"""

import os

import pytest

os.environ["DATABASE_URL"] = os.getenv(
    "TEST_DATABASE_URL", "postgresql://postgres@localhost:5432/linknest_test"
)
os.environ["JWT_SECRET"] = "test-only-secret-that-is-long-enough-000"
os.environ["GOOGLE_CLIENT_ID"] = "test-client.apps.googleusercontent.com"
os.environ["COOKIE_DOMAIN"] = ""
os.environ["SECURE_COOKIES"] = "false"

from fastapi.testclient import TestClient  # noqa: E402

from app.database import Base, engine  # noqa: E402
from main import app  # noqa: E402


@pytest.fixture(autouse=True)
def schema():
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture
def new_client():
    return lambda: TestClient(app)


@pytest.fixture
def client(new_client):
    client = new_client()
    sign_up(client, "ada")
    return client


def sign_up(client, username):
    password = "Correct-Horse-1"
    response = client.post(
        "/auth/register",
        json={"username": username, "email": f"{username}@example.com", "password": password},
    )
    assert response.status_code < 300, response.text
    response = client.post("/auth/login", data={"username": username, "password": password})
    assert response.status_code == 200, response.text
