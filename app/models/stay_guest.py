from sqlalchemy import (
    Enum as SqlEnum,
    ForeignKey,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base
from .enum import GuestType


class StayGuest(Base):
    __tablename__ = "stay_guests"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    stay_id: Mapped[int] = mapped_column(
        ForeignKey("stays.id", ondelete="CASCADE"),
        nullable=False,
    )

    client_id: Mapped[int] = mapped_column(
        ForeignKey("clients.id"),
        nullable=False,
    )

    guest_type: Mapped[GuestType] = mapped_column(
        SqlEnum(GuestType),
        default=GuestType.additional,
        nullable=False,
    )

    stay: Mapped["Stay"] = relationship(back_populates="guests")

    client: Mapped["Client"] = relationship(back_populates="stay_guests")

    __table_args__ = (
        UniqueConstraint(
            "stay_id",
            "client_id",
            name="uq_stay_client",
        ),
    )



