from datetime import date, datetime

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    Enum as SqlEnum,
    ForeignKey,
    Index,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base
from .enum import CleaningScheduleType


class CleaningSchedule(Base):
    __tablename__ = "cleaning_schedules"
    __table_args__ = (
        CheckConstraint(
            "start_date <= end_date",
            name="ck_cleaning_schedules_valid_date_range",
        ),
        Index(
            "ix_cleaning_schedules_employee_id_start_date_end_date",
            "employee_id",
            "start_date",
            "end_date",
        ),
        Index(
            "ix_cleaning_schedules_floor_id_start_date_end_date",
            "floor_id",
            "start_date",
            "end_date",
        ),
        Index("ix_cleaning_schedules_floor_id", "floor_id"),
        Index("ix_cleaning_schedules_start_date", "start_date"),
        Index("ix_cleaning_schedules_end_date", "end_date"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    employee_id: Mapped[int] = mapped_column(
        ForeignKey("employees.id"),
        nullable=False,
    )

    floor_id: Mapped[int] = mapped_column(
        ForeignKey("floors.id"),
        nullable=False,
    )

    start_date: Mapped[date] = mapped_column(Date, nullable=False)

    end_date: Mapped[date] = mapped_column(Date, nullable=False)

    schedule_type: Mapped[CleaningScheduleType] = mapped_column(
        SqlEnum(CleaningScheduleType),
        default=CleaningScheduleType.regular,
        nullable=False,
    )

    comment: Mapped[str | None] = mapped_column(String(255), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    employee: Mapped["Employee"] = relationship(
        back_populates="cleaning_schedules",
    )

    floor: Mapped["Floor"] = relationship(
        back_populates="cleaning_schedules",
    )



