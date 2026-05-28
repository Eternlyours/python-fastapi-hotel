from datetime import datetime

from sqlalchemy import (
    DateTime,
    String,
    func,
    ForeignKey,
    CheckConstraint,
    Boolean
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base


class Photo(Base):
    __tablename__ = "photos"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    person_id: Mapped[int | None] = mapped_column(
        ForeignKey("persons.id", ondelete="CASCADE"),
        nullable=True,
    )

    room_id: Mapped[int | None] = mapped_column(
        ForeignKey("rooms.id", ondelete="CASCADE"),
        nullable=True,
    )

    file_name: Mapped[str] = mapped_column(String(255), nullable=False)

    file_path: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    is_main: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )

    description: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        nullable=False,
    )

    person: Mapped["Person | None"] = relationship(
        back_populates="photos"
    )

    room: Mapped["Room | None"] = relationship(
        back_populates="photos"
    )

    __table_args__ = (
        CheckConstraint(
            """
            (person_id IS NOT NULL AND room_id IS NULL)
            OR
            (person_id IS NULL AND room_id IS NOT NULL)
            """,
            name="ck_photo_owner",
        ),
    )



