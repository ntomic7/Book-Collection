from pydantic import BaseModel, Field, field_validator, model_validator
from genres import GENRES
from typing import Literal

class BookCreate(BaseModel):
    title: str = Field(max_length=100)
    author: str = Field(max_length=100)
    genre: str = Field(max_length=100)
    rating: int | None = Field(default=None, ge=1, le=5)
    status: Literal["want_to_read", "reading", "finished"] = "want_to_read"

    @field_validator("genre")
    @classmethod
    def genre_is_in_list(cls, value):
        if value not in GENRES:
            raise ValueError("Genre must be one of the listed genres")
        return value

    @model_validator(mode="after")
    def rating_matches_status(self):
        if self.status == "finished" and self.rating is None:
            raise ValueError("A finished book needs a rating")
        if self.status != "finished" and self.rating is not None:
            raise ValueError("Only finished books can have a rating")
        return self

class Book(BookCreate):
    id: int

class CreateUser(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    password: str = Field(min_length=8, max_length=100)

class LoginUser(BaseModel):
    username: str
    password: str