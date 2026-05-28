from pydantic import BaseModel, Field

from .additional_service import AdditionalServiceRead
from .base import Schema


class RoomServiceBase(BaseModel):
    room_id: int = Field(gt=0)
    service_id: int = Field(gt=0)
    quantity: int = Field(default=1, gt=0)
    comment: str | None = Field(default=None, max_length=255)


class RoomServiceCreate(RoomServiceBase):
    pass


class RoomServiceUpdate(BaseModel):
    quantity: int | None = Field(default=None, gt=0)
    comment: str | None = Field(default=None, max_length=255)


class RoomServiceRead(RoomServiceBase, Schema):
    id: int


class RoomServiceReadFull(RoomServiceRead):
    service: AdditionalServiceRead



