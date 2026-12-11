import os
from pathlib import Path

import pytest
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BACKEND_DIR / ".env");

os.environ["DB_NAME"] = "book_collection_test"

from fastapi.testclient import TestClient
from database import get_connection
from main import app

@pytest.fixture(scope="session", autouse=True)
def create_schema():
    assert os.environ["DB_NAME"].endswith("_test"), "refusing to touch a non-test database"

    schema = (BACKEND_DIR.parent / "db" / "schema.sql").read_text()
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("DROP TABLE IF EXISTS books, users CASCADE")
            cur.execute(schema)
        conn.commit()

@pytest.fixture(autouse=True)
def clean_tables():
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("TRUNCATE users, books RESTART IDENTITY CASCADE")
        conn.commit()

def create_user_headers(client, username):
    password = "password123"
    client.post("/register", json={"username":username, "password":password})
    response = client.post("/login", json={"username":username, "password":password})
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}

@pytest.fixture
def user_1(client):
    return create_user_headers(client, "user_1")

@pytest.fixture
def user_2(client):
    return create_user_headers(client, "user_2")

@pytest.fixture
def client():
    return TestClient(app)