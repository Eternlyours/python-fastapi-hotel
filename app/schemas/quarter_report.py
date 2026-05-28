from datetime import date
from decimal import Decimal

from pydantic import BaseModel, Field


class QuarterReportRequest(BaseModel):
    quarter: int = Field(ge=1, le=4)
    year: int | None = None


class RoomQuarterReportItem(BaseModel):
    room_id: int
    room_number: str
    occupied_days: int
    free_days: int


class QuarterReportRead(BaseModel):
    quarter: int
    year: int
    period_start: date
    period_end: date
    period_days: int
    clients_count: int
    total_income: Decimal
    rooms: list[RoomQuarterReportItem]
