from datetime import date, datetime

from pydantic import BaseModel, Field, model_validator

from .base import Schema
from .employee import EmployeeReadFull
from .enums import CleaningScheduleType
from .floor import FloorRead


class CleaningScheduleBase(BaseModel):
    employee_id: int = Field(gt=0)
    floor_id: int = Field(gt=0)
    start_date: date
    end_date: date
    schedule_type: CleaningScheduleType = CleaningScheduleType.regular
    comment: str | None = Field(default=None, max_length=255)

    @model_validator(mode="after")
    def validate_dates(self):
        # Период графика должен быть валидным.
        if self.end_date < self.start_date:
            raise ValueError("Дата окончания графика не может быть раньше даты начала")
        return self


class CleaningScheduleCreate(CleaningScheduleBase):
    pass


class CleaningScheduleUpdate(BaseModel):
    employee_id: int | None = Field(default=None, gt=0)
    floor_id: int | None = Field(default=None, gt=0)
    start_date: date | None = None
    end_date: date | None = None
    schedule_type: CleaningScheduleType | None = None
    comment: str | None = Field(default=None, max_length=255)

    @model_validator(mode="after")
    def validate_dates(self):
        # Для частичного обновления период проверяем только если переданы обе даты.
        if (
            self.start_date is not None
            and self.end_date is not None
            and self.end_date < self.start_date
        ):
            raise ValueError("Дата окончания графика не может быть раньше даты начала")
        return self


class CleaningScheduleRead(CleaningScheduleBase, Schema):
    id: int
    created_at: datetime
    updated_at: datetime


class CleaningScheduleReadFull(CleaningScheduleRead):
    employee: EmployeeReadFull
    floor: FloorRead


class CleaningScheduleTemporaryChangeCreate(BaseModel):
    employee_id: int = Field(gt=0)
    change_date: date
    new_floor_id: int = Field(gt=0)
    schedule_type: CleaningScheduleType = CleaningScheduleType.temporary
    comment: str | None = Field(default=None, max_length=255)


class CleaningEmployeeOnDateRead(Schema):
    employee_id: int
    full_name: str
    position: str
    schedule_id: int
    schedule_type: CleaningScheduleType


class ClientCleaningByDateRead(Schema):
    client_id: int | None = None
    date: date
    stay_id: int | None = None
    room_id: int
    room_number: str
    floor_id: int
    schedule_ids: list[int] = Field(default_factory=list)
    cleaners: list[CleaningEmployeeOnDateRead] = Field(default_factory=list)



