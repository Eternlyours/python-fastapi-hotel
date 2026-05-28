from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field, model_validator

from .base import Schema
from .booking import BookingRead
from .enums import StayStatus
from .room import RoomRead
from .stay_guest import StayGuestReadFull


class StayBase(BaseModel):
    room_id: int = Field(gt=0)
    booking_id: int | None = Field(default=None, gt=0)
    check_in_date: date
    planned_check_out_date: date | None = None
    actual_check_out_date: date | None = None
    comment: str | None = Field(default=None, max_length=500)
    status: StayStatus = StayStatus.active
    price_per_day: Decimal = Field(ge=0, max_digits=10, decimal_places=2)

    @model_validator(mode="after")
    def validate_dates(self):
        # Плановый выезд не может быть раньше заселения.
        if (
            self.planned_check_out_date is not None
            and self.planned_check_out_date < self.check_in_date
        ):
            raise ValueError("Плановая дата выезда не может быть раньше даты заселения")

        # Фактический выезд не может быть раньше заселения.
        if (
            self.actual_check_out_date is not None
            and self.actual_check_out_date < self.check_in_date
        ):
            raise ValueError("Фактическая дата выезда не может быть раньше даты заселения")

        # Связка статуса и фактической даты выезда.
        if self.status == StayStatus.checked_out and self.actual_check_out_date is None:
            raise ValueError(
                "Для статуса «Выселен» необходимо указать фактическую дату выезда"
            )
        if self.status != StayStatus.checked_out and self.actual_check_out_date is not None:
            raise ValueError(
                "Фактическая дата выезда может быть заполнена только при статусе «Выселен»"
            )
        return self


class StayCreate(StayBase):
    pass


class StayUpdate(BaseModel):
    room_id: int | None = Field(default=None, gt=0)
    booking_id: int | None = Field(default=None, gt=0)
    check_in_date: date | None = None
    planned_check_out_date: date | None = None
    actual_check_out_date: date | None = None
    comment: str | None = Field(default=None, max_length=500)
    status: StayStatus | None = None
    price_per_day: Decimal | None = Field(
        default=None, ge=0, max_digits=10, decimal_places=2
    )

    @model_validator(mode="after")
    def validate_dates(self):
        # Для обновления сравниваем только если есть дата заселения и дата выезда.
        if (
            self.check_in_date is not None
            and self.planned_check_out_date is not None
            and self.planned_check_out_date < self.check_in_date
        ):
            raise ValueError("Плановая дата выезда не может быть раньше даты заселения")

        if (
            self.check_in_date is not None
            and self.actual_check_out_date is not None
            and self.actual_check_out_date < self.check_in_date
        ):
            raise ValueError("Фактическая дата выезда не может быть раньше даты заселения")

        # Для update разрешаем не передавать фактическую дату выезда вместе
        # со статусом "Выселен": сервер подставит текущую дату автоматически.
        if self.status != StayStatus.checked_out and self.actual_check_out_date is not None:
            raise ValueError(
                "Фактическая дата выезда может быть передана только со статусом «Выселен»"
            )
        return self


class StayRead(StayBase, Schema):
    id: int
    created_at: datetime
    updated_at: datetime


class StayReadFull(StayRead):
    room: RoomRead
    booking: BookingRead | None = None
    guests: list[StayGuestReadFull] = Field(default_factory=list)



