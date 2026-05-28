from datetime import date, datetime

from pydantic import BaseModel, Field

from .base import Schema
from .city import CityRead
from .enums import EmployeePosition, UserRole


class PersonBase(BaseModel):
    last_name: str = Field(max_length=100)
    first_name: str = Field(max_length=100)
    middle_name: str | None = Field(default=None, max_length=100)
    passport_number: str = Field(max_length=30)
    phone: str = Field(max_length=30)


class PersonCreate(PersonBase):
    pass


class PersonUpdate(BaseModel):
    last_name: str | None = Field(default=None, max_length=100)
    first_name: str | None = Field(default=None, max_length=100)
    middle_name: str | None = Field(default=None, max_length=100)
    passport_number: str | None = Field(default=None, max_length=30)
    phone: str | None = Field(default=None, max_length=30)


class PersonRead(PersonBase, Schema):
    id: int
    created_at: datetime
    updated_at: datetime


class PersonUserInfoRead(Schema):
    id: int
    person_id: int | None = None
    username: str
    role: UserRole
    is_active: bool
    created_at: datetime
    updated_at: datetime


class PersonEmployeeInfoRead(Schema):
    id: int
    person_id: int
    position: EmployeePosition
    is_active: bool
    hired_at: date
    fired_at: date | None = None
    created_at: datetime
    updated_at: datetime


class PersonClientInfoRead(Schema):
    id: int
    person_id: int
    city_id: int
    created_at: datetime
    updated_at: datetime
    city: CityRead | None = None


class PersonFullRead(PersonRead):
    user: PersonUserInfoRead | None = None
    employee: PersonEmployeeInfoRead | None = None
    client: PersonClientInfoRead | None = None



