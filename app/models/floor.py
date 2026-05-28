
from sqlalchemy import (
    String,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base


class Floor(Base):
    __tablename__ = "floors"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    number: Mapped[int] = mapped_column(
        unique=True,
        nullable=False,
        index=True,
    )

    description: Mapped[str | None] = mapped_column(String(255), nullable=True)

    rooms: Mapped[list["Room"]] = relationship(back_populates="floor")

    cleaning_schedules: Mapped[list["CleaningSchedule"]] = relationship(
        back_populates="floor",
    )



