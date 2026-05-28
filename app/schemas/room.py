from decimal import Decimal

from pydantic import BaseModel, Field

from .base import Schema
from .floor import FloorRead
from .photo import PhotoRead
from .room_service import RoomServiceReadFull
from .room_type import RoomTypeRead


class RoomBase(BaseModel):
    number: str = Field(max_length=20)
    floor_id: int = Field(gt=0)
    room_type_id: int = Field(gt=0)
    capacity: int = Field(gt=0)
    daily_price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    phone: str | None = Field(default=None, max_length=30)
    is_active: bool = True


class RoomCreate(RoomBase):
    pass


class RoomUpdate(BaseModel):
    number: str | None = Field(default=None, max_length=20)
    floor_id: int | None = Field(default=None, gt=0)
    room_type_id: int | None = Field(default=None, gt=0)
    capacity: int | None = Field(default=None, gt=0)
    daily_price: Decimal | None = Field(
        default=None, ge=0, max_digits=10, decimal_places=2
    )
    phone: str | None = Field(default=None, max_length=30)
    is_active: bool | None = None


class RoomRead(RoomBase, Schema):
    id: int


class RoomReadFull(RoomRead):
    floor: FloorRead
    room_type: RoomTypeRead
    room_services: list[RoomServiceReadFull] = Field(default_factory=list)
    photos: list[PhotoRead] = Field(default_factory=list)



