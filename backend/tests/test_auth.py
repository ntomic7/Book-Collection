from datetime import datetime, timedelta, timezone

import jwt
import pytest

from auth import JWT_ALGORITHM, JWT_SECRET
from database import get_connection


def register(client, username="user_1", password="password123"):
    return client.post("/register", json={"username": username, "password": password})

def login(client, username="user_1", password="password123"):
    return client.post("/login", json={"username": username, "password": password})


def test_register_creates_user(client):
    response = register(client)

    assert response.status_code == 201
    assert response.json()["username"] == "user_1"
    assert "password_hash" not in response.json()

def test_register_duplicate_username_returns_409(client):
    register(client)
    response = register(client)

    assert response.status_code == 409

def test_password_is_stored_hashed(client):
    register(client, password="password123")

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT password_hash FROM users WHERE username = %s", ("user_1",))
            stored = cur.fetchone()["password_hash"]

    assert stored != "password123"
    assert stored.startswith("$argon2")

@pytest.mark.parametrize("username, password", [
    ("user_1", "short"),         # password under 8 characters
    ("al", "password123"),      # username under 3 characters
    ("", "password123"),        # empty username
    ("user_1", ""),              # empty password
])
def test_register_invalid_input_returns_422(client, username, password):
    response = register(client, username=username, password=password)

    assert response.status_code == 422


def test_login_returns_token(client):
    register(client)
    response = login(client)

    assert response.status_code == 200
    assert response.json()["access_token"]

def test_login_wrong_password_returns_401(client):
    register(client)
    response = login(client, password="wrongpassword")

    assert response.status_code == 401

def test_login_unknown_user_returns_same_error(client):
    register(client)
    wrong_password = login(client, password="wrongpassword")
    unknown_user = login(client, username="nobody")

    assert unknown_user.status_code == 401
    assert unknown_user.json() == wrong_password.json()


def test_books_require_a_token(client):
    response = client.get("/books")

    assert response.status_code in (401, 403)

def test_invalid_token_is_rejected(client):
    response = client.get("/books", headers={"Authorization": "Bearer not-a-real-token"})

    assert response.status_code == 401

def test_expired_token_is_rejected(client):
    expired = jwt.encode(
        {"sub": "1", "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        JWT_SECRET,
        algorithm=JWT_ALGORITHM,
    )
    response = client.get("/books", headers={"Authorization": f"Bearer {expired}"})

    assert response.status_code == 401

def test_valid_token_is_accepted(client, user_1):
    response = client.get("/books", headers=user_1)

    assert response.status_code == 200
    assert response.json() == []