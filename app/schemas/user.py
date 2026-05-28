from datetime import datetime

from pydantic import BaseModel, Field

from .base import Schema
from .enums import UserRole
from .person import PersonRead


class UserBase(BaseModel):
    username: str = Field(max_length=50)
    role: UserRole
    is_active: bool = True


class UserCreate(UserBase):
    person_id: int | None = Field(default=None, gt=0)
    password: str


class UserUpdate(BaseModel):
    username: str | None = Field(default=None, max_length=50)
    password: str | None = None
    role: UserRole | None = None
    is_active: bool | None = None


class UserRead(UserBase, Schema):
    id: int
    person_id: int | None = None
    created_at: datetime
    updated_at: datetime


class UserReadFull(UserRead):
    person: PersonRead



