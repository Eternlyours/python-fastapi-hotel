from decimal import Decimal

from sqlalchemy import (
    Boolean,
    ForeignKey,
    Numeric,
    String,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base


class Room(Base):
    __tablename__ = "rooms"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    number: Mapped[str] = mapped_column(
        String(20),
        unique=True,
        nullable=False,
        index=True,
    )

    floor_id: Mapped[int] = mapped_column(
        ForeignKey("floors.id"),
        nullable=False,
    )

    room_type_id: Mapped[int] = mapped_column(
        ForeignKey("room_types.id"),
        nullable=False,
    )

    capacity: Mapped[int] = mapped_column(nullable=False)

    daily_price: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        nullable=False,
    )

    phone: Mapped[str | None] = mapped_column(String(30), nullable=True)

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
    )

    floor: Mapped["Floor"] = relationship(back_populates="rooms")

    room_type: Mapped["RoomType"] = relationship(back_populates="rooms")

    room_services: Mapped[list["RoomService"]] = relationship(
        back_populates="room",
        cascade="all, delete-orphan",
    )

    bookings: Mapped[list["Booking"]] = relationship(back_populates="room")

    stays: Mapped[list["Stay"]] = relationship(back_populates="room")

    photos: Mapped[list["Photo"]] = relationship(
        back_populates="room",
        cascade="all, delete-orphan",
    )



