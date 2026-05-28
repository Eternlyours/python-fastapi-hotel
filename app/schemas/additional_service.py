from decimal import Decimal

from pydantic import BaseModel, Field

from .base import Schema


class AdditionalServiceBase(BaseModel):
    name: str = Field(max_length=100)
    description: str | None = None
    price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    is_paid: bool = False
    is_active: bool = True


class AdditionalServiceCreate(AdditionalServiceBase):
    pass


class AdditionalServiceUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=100)
    description: str | None = None
    price: Decimal | None = Field(
        default=None, ge=0, max_digits=10, decimal_places=2
    )
    is_paid: bool | None = None
    is_active: bool | None = None


class AdditionalServiceRead(AdditionalServiceBase, Schema):
    id: int



