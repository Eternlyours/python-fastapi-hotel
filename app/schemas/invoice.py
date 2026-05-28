from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field

from .base import Schema
from .enums import InvoiceStatus
from .stay import StayReadFull


class InvoiceBase(BaseModel):
    stay_id: int = Field(gt=0)
    invoice_number: str = Field(max_length=50)
    days_count: int = Field(gt=0)
    price_per_day: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    total_amount: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    status: InvoiceStatus = InvoiceStatus.created


class InvoiceCreate(BaseModel):
    stay_id: int = Field(gt=0)


class InvoiceUpdate(BaseModel):
    status: InvoiceStatus | None = None


class InvoiceRead(InvoiceBase, Schema):
    id: int
    issued_at: datetime


class InvoiceReadFull(InvoiceRead):
    stay: StayReadFull



