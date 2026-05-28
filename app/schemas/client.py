from datetime import datetime

from pydantic import BaseModel, Field

from .base import Schema
from .city import CityRead
from .person import PersonCreate, PersonRead


class ClientBase(BaseModel):
    city_id: int = Field(gt=0)


class ClientCreate(ClientBase):
    person_id: int = Field(gt=0)


class ClientCreateWithPerson(ClientBase):
    person: PersonCreate


class ClientUpdate(BaseModel):
    city_id: int | None = Field(default=None, gt=0)


class ClientRead(ClientBase, Schema):
    id: int
    person_id: int
    created_at: datetime
    updated_at: datetime


class ClientReadFull(ClientRead):
    person: PersonRead
    city: CityRead



