import pytest

from genres import GENRES

GENRE = GENRES[0]


def new_book(**overrides):
    book = {
        "title": "Dune",
        "author": "Frank Herbert",
        "genre": GENRE,
        "status": "finished",
        "rating": 5,
    }
    book.update(overrides)
    return book


def add(client, headers, **overrides):
    return client.post("/books", json=new_book(**overrides), headers=headers)


# ---------- basic CRUD ----------

def test_add_book_returns_book_with_id(client, user_1):
    response = add(client, user_1)

    assert response.status_code == 200
    data = response.json()
    assert data["id"]
    assert data["title"] == "Dune"
    assert data["status"] == "finished"
    assert data["rating"] == 5


def test_add_unfinished_book_without_rating(client, user_1):
    response = add(client, user_1, status="reading", rating=None)

    assert response.status_code == 200
    assert response.json()["rating"] is None


def test_each_user_sees_only_their_own_books(client, user_1, user_2):
    add(client, user_1, title="User 1's book")
    add(client, user_2, title="User 2's book")

    user_1_titles = [b["title"] for b in client.get("/books", headers=user_1).json()]
    user_2_titles = [b["title"] for b in client.get("/books", headers=user_2).json()]

    assert user_1_titles == ["User 1's book"]
    assert user_2_titles == ["User 2's book"]


def test_get_book(client, user_1):
    book_id = add(client, user_1).json()["id"]

    response = client.get(f"/books/{book_id}", headers=user_1)

    assert response.status_code == 200
    assert response.json()["title"] == "Dune"


def test_get_missing_book_returns_404(client, user_1):
    response = client.get("/books/99999", headers=user_1)

    assert response.status_code == 404


def test_update_book(client, user_1):
    book_id = add(client, user_1).json()["id"]

    response = client.put(
        f"/books/{book_id}",
        json=new_book(title="Dune Messiah", rating=4),
        headers=user_1,
    )

    assert response.status_code == 200
    assert response.json()["title"] == "Dune Messiah"
    assert client.get(f"/books/{book_id}", headers=user_1).json()["rating"] == 4


def test_update_missing_book_returns_404(client, user_1):
    response = client.put("/books/99999", json=new_book(), headers=user_1)

    assert response.status_code == 404


def test_delete_book(client, user_1):
    book_id = add(client, user_1).json()["id"]

    response = client.delete(f"/books/{book_id}", headers=user_1)

    assert response.status_code == 200
    assert client.get(f"/books/{book_id}", headers=user_1).status_code == 404


def test_delete_missing_book_returns_404(client, user_1):
    response = client.delete("/books/99999", headers=user_1)

    assert response.status_code == 404


# ---------- validation rules ----------

@pytest.mark.parametrize("overrides", [
    {"rating": None},          # finished book without a rating
    {"status": "reading"},     # unfinished book with a rating
    {"rating": 0},             # below the allowed range
    {"rating": 6},             # above the allowed range
    {"genre": "Not A Genre"},  # genre not in the list
    {"status": "banana"},      # status not allowed
])
def test_invalid_books_are_rejected(client, user_1, overrides):
    response = add(client, user_1, **overrides)

    assert response.status_code == 422


# ---------- one user can never touch another user's books ----------

def test_other_user_cannot_get_book(client, user_1, user_2):
    book_id = add(client, user_1).json()["id"]

    response = client.get(f"/books/{book_id}", headers=user_2)

    assert response.status_code == 404


def test_other_user_cannot_update_book(client, user_1, user_2):
    book_id = add(client, user_1).json()["id"]

    response = client.put(f"/books/{book_id}", json=new_book(title="Hacked"), headers=user_2)

    assert response.status_code == 404
    assert client.get(f"/books/{book_id}", headers=user_1).json()["title"] == "Dune"


def test_other_user_cannot_delete_book(client, user_1, user_2):
    book_id = add(client, user_1).json()["id"]

    response = client.delete(f"/books/{book_id}", headers=user_2)

    assert response.status_code == 404
    assert client.get(f"/books/{book_id}", headers=user_1).status_code == 200


def test_user_id_in_body_is_ignored(client, user_1, user_2):
    add(client, user_1, user_id=999)

    assert len(client.get("/books", headers=user_1).json()) == 1
    assert client.get("/books", headers=user_2).json() == []