from decimal import Decimal

from pydantic import BaseModel, Field

from .base import Schema


class RoomTypeBase(BaseModel):
    name: str = Field(max_length=100)
    default_capacity: int = Field(gt=0)
    default_price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    description: str | None = None


class RoomTypeCreate(RoomTypeBase):
    pass


class RoomTypeUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=100)
    default_capacity: int | None = Field(default=None, gt=0)
    default_price: Decimal | None = Field(
        default=None, ge=0, max_digits=10, decimal_places=2
    )
    description: str | None = None


class RoomTypeRead(RoomTypeBase, Schema):
    id: int



