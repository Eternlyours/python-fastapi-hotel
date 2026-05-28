from datetime import date, datetime

from pydantic import BaseModel, Field, model_validator

from .base import Schema
from .enums import EmployeePosition
from .person import PersonCreate, PersonRead


class EmployeeBase(BaseModel):
    position: EmployeePosition
    is_active: bool = True
    hired_at: date
    fired_at: date | None = None

    @model_validator(mode="after")
    def validate_dates(self):
        # Не допускаем увольнение раньше даты приема.
        if self.fired_at is not None and self.fired_at < self.hired_at:
            raise ValueError("Дата увольнения не может быть раньше даты приёма")
        return self


class EmployeeCreate(EmployeeBase):
    person_id: int = Field(gt=0)


class EmployeeCreateWithPerson(EmployeeBase):
    person: PersonCreate


class EmployeeUpdate(BaseModel):
    position: EmployeePosition | None = None
    is_active: bool | None = None
    hired_at: date | None = None
    fired_at: date | None = None

    @model_validator(mode="after")
    def validate_dates(self):
        # В partial-update проверяем даты только если обе переданы.
        if (
            self.hired_at is not None
            and self.fired_at is not None
            and self.fired_at < self.hired_at
        ):
            raise ValueError("Дата увольнения не может быть раньше даты приёма")
        return self


class EmployeeHireRequest(BaseModel):
    hired_at: date | None = None


class EmployeeFireRequest(BaseModel):
    fired_at: date | None = None


class EmployeeRead(EmployeeBase, Schema):
    id: int
    person_id: int
    created_at: datetime
    updated_at: datetime


class EmployeeReadFull(EmployeeRead):
    person: PersonRead



