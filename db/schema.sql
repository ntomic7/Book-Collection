CREATE TABLE users
(
    id            SERIAL PRIMARY KEY,
    username      VARCHAR(50) NOT NULL UNIQUE,
    password_hash TEXT        NOT NULL
);

CREATE TABLE books
(
    id      SERIAL PRIMARY KEY,
    title   VARCHAR(100) NOT NULL,
    author  VARCHAR(100) NOT NULL,
    genre   VARCHAR(100) NOT NULL,
    rating  INTEGER CHECK (rating BETWEEN 1 AND 5),
    status VARCHAR(20) NOT NULL DEFAULT 'want_to_read'
        CHECK (status IN ('want_to_read', 'reading', 'finished')),
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT rating_only_when_finished CHECK (
            (status = 'finished' AND rating IS NOT NULL)
                OR (status <> 'finished' AND rating IS NULL)
            )
);