from sqlalchemy import (
    ForeignKey,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base


class RoomService(Base):
    __tablename__ = "room_services"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    room_id: Mapped[int] = mapped_column(
        ForeignKey("rooms.id", ondelete="CASCADE"),
        nullable=False,
    )

    service_id: Mapped[int] = mapped_column(
        ForeignKey("additional_services.id"),
        nullable=False,
    )

    quantity: Mapped[int] = mapped_column(default=1, nullable=False)

    comment: Mapped[str | None] = mapped_column(String(255), nullable=True)

    room: Mapped["Room"] = relationship(back_populates="room_services")

    service: Mapped["AdditionalService"] = relationship(
        back_populates="room_services",
    )

    __table_args__ = (
        UniqueConstraint(
            "room_id",
            "service_id",
            name="uq_room_service",
        ),
    )



