from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    Date,
    DateTime,
    Enum as SqlEnum,
    ForeignKey,
    Index,
    Numeric,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base
from .enum import StayStatus


class Stay(Base):
    __tablename__ = "stays"
    __table_args__ = (
        Index(
            "ix_stays_room_id_status_check_in_date_actual_check_out_date",
            "room_id",
            "status",
            "check_in_date",
            "actual_check_out_date",
        ),
        Index("ix_stays_check_in_date", "check_in_date"),
        Index("ix_stays_actual_check_out_date", "actual_check_out_date"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    room_id: Mapped[int] = mapped_column(
        ForeignKey("rooms.id"),
        nullable=False,
    )

    booking_id: Mapped[int | None] = mapped_column(
        ForeignKey("bookings.id"),
        unique=True,
        nullable=True,
    )

    check_in_date: Mapped[date] = mapped_column(Date, nullable=False)

    planned_check_out_date: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    actual_check_out_date: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    status: Mapped[StayStatus] = mapped_column(
        SqlEnum(StayStatus),
        default=StayStatus.active,
        nullable=False,
    )

    price_per_day: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        nullable=False,
    )
    comment: Mapped[str | None] = mapped_column(String(500), nullable=True)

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

    room: Mapped["Room"] = relationship(back_populates="stays")

    booking: Mapped["Booking | None"] = relationship(back_populates="stay")

    guests: Mapped[list["StayGuest"]] = relationship(
        back_populates="stay",
        cascade="all, delete-orphan",
    )

    invoice: Mapped["Invoice | None"] = relationship(
        back_populates="stay",
        uselist=False,
    )



