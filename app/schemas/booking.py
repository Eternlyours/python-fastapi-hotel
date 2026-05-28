from datetime import date, datetime

from pydantic import BaseModel, Field, model_validator

from .base import Schema
from .client import ClientReadFull
from .enums import BookingStatus
from .room import RoomRead


class BookingBase(BaseModel):
    room_id: int = Field(gt=0)
    main_client_id: int = Field(gt=0)
    date_from: date
    date_to: date
    guest_count: int = Field(default=1, gt=0)
    status: BookingStatus = BookingStatus.created

    @model_validator(mode="after")
    def validate_dates(self):
        # Бронирование должно заканчиваться строго после даты начала.
        if self.date_to <= self.date_from:
            raise ValueError("Дата окончания бронирования должна быть позже даты начала")
        return self


class BookingCreate(BookingBase):
    pass


class BookingUpdate(BaseModel):
    room_id: int | None = Field(default=None, gt=0)
    main_client_id: int | None = Field(default=None, gt=0)
    date_from: date | None = None
    date_to: date | None = None
    guest_count: int | None = Field(default=None, gt=0)
    status: BookingStatus | None = None

    @model_validator(mode="after")
    def validate_dates(self):
        # Для обновления сравниваем даты только если обе пришли в запросе.
        if (
            self.date_from is not None
            and self.date_to is not None
            and self.date_to <= self.date_from
        ):
            raise ValueError("Дата окончания бронирования должна быть позже даты начала")
        return self


class BookingRead(BookingBase, Schema):
    id: int
    created_at: datetime
    updated_at: datetime


class BookingReadFull(BookingRead):
    room: RoomRead
    main_client: ClientReadFull



