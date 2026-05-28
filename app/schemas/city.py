from pydantic import BaseModel, Field

from .base import Schema


class CityBase(BaseModel):
    name: str = Field(max_length=100)


class CityCreate(CityBase):
    pass


class CityUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=100)


class CityRead(CityBase, Schema):
    id: int



