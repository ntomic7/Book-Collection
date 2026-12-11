# Book Collection


![Tests](https://github.com/ntomic7/Book-Collection/actions/workflows/tests.yml/badge.svg)

A full-stack app for managing a
personal book library. Each user registers,
logs in, and sees only their books.

![Demo of the app](docs/demo.gif)
![Book list](docs/books.png)

## Features

- Register and log in, with passwords hashed with Argon2 and sessions handled with JWTs
- Per-user collections: every query is scoped to the logged-in user
- Add, edit and delete books, with a confirmation before deleting
- Reading status (want to read, reading, finished), with tabs to filter by it
- Ratings only for finished books, enforced in the database, the API and the form
- Live search by title, and sorting by title, author, genre, rating or date added
- Searchable, scrollable genre picker, validated on the backend
- Loading, empty and "server unreachable" states, plus an error banner showing messages from the API

## Screenshots

| Login | Add a book |
|---|---|
| ![Login](docs/login.png) | ![Add a book](docs/add-modal.png) |

## Tech stack

- **Backend:** Python, FastAPI, Pydantic, psycopg (raw SQL, no ORM)
- **Database:** PostgreSQL
- **Frontend:** plain HTML, CSS, and JavaScript (ES modules)
- **Packaging:** Docker and Docker Compose

## Run it

You need Docker Desktop installed and running.

```
git clone https://github.com/ntomic7/Book-Collection.git
cd Book-Collection
copy .env.example .env      # use "cp" on Mac/Linux
```

Open `.env` and set your own `DB_PASSWORD` and `JWT_SECRET`, then run:

```
docker compose up --build
```

Open http://localhost:8081.

The API docs are at http://localhost:8000/docs.

To stop it, press Ctrl+C. To also delete the database and start fresh, run `docker compose down -v`.


## Demo accounts

| Username | Password |
|---|---|
| demo_1 | demo12345 |
| demo_2 | demo12345 |

The two accounts have different collections, which shows that data is isolated per user.
Their books are reset each time the containers start. You can also register your own account.

## Tests

```
cd backend
pip install -r requirements-dev.txt
pytest
```

The tests need a local Postgres with an empty database called `book_collection_test`,
and use the connection settings from `backend/.env`. They rebuild the tables from 
`db/schema.sql` and refuse to run against any database whose name doesn't end in `_test`.

## Project structure

```
backend/     FastAPI app
             main.py (routes), auth.py (hashing, JWT), models.py (validation),
             genres.py, database.py, seed.py (demo data), Dockerfile
frontend/    static site
             index.html, style.css
             partials/  HTML fragments loaded into the page (login, controls, book modal)
             js/        ES modules: auth, books, genres, modals, errors, config
db/          schema.sql, run automatically when the database is first created
docs/        screenshots used in this README
```

## Design notes

- **Authentication:** passwords are hashed with Argon2. Login returns a signed 
    JWT that expires after 60 minutes, and every book route reads the user id 
    from the verified token, never from the request body.
- **Authorization:** book queries include `AND user_id = ...`, so asking for 
    another user's book returns 404, the same as for a book that doesn't exist.
- **One rule, three layers:** a book has a rating only if it is finished. 
    This is enforced by a database `CHECK` constraint, by a Pydantic validator 
    in the API, and by the form, which only shows the rating field for finished books.
- **Database:** the schema also enforces the rating range and the allowed statuses 
    with `CHECK` constraints, and links books to users with a foreign key.
- **Frontend safety:** user text is HTML-escaped before it is rendered, and the 
    Edit and Delete buttons carry only a book id, so nothing a user types ends up 
    inside inline JavaScript.
- **Frontend structure:** one reusable modal handles both adding and editing, 
    and one listener on the book list handles every Edit and Delete button.
- **Token storage:** the token lives in `localStorage`. That's simple, 
    but an XSS bug could expose it. HttpOnly cookies would be the more secure choice for production.

## Known limitations and possible improvements

- Database migrations: `schema.sql` only runs when the database is first created, 
    so a schema change needs `docker compose down -v` or a migration tool like Alembic
- Pagination for large collections, with sorting done on the server
- Rate limiting on the login route
- Refresh tokens and httpOnly cookies
- Deployment to a hosted service