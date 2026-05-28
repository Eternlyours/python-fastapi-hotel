from pydantic import BaseModel, Field

from .base import Schema


class FloorBase(BaseModel):
    number: int = Field(gt=0)
    description: str | None = Field(default=None, max_length=255)


class FloorCreate(FloorBase):
    pass


class FloorUpdate(BaseModel):
    number: int | None = Field(default=None, gt=0)
    description: str | None = Field(default=None, max_length=255)


class FloorRead(FloorBase, Schema):
    id: int



