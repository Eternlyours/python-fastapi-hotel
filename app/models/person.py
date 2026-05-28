from datetime import datetime

from sqlalchemy import (
    DateTime,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base


class Person(Base):
    __tablename__ = "persons"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    middle_name: Mapped[str | None] = mapped_column(String(100), nullable=True)

    passport_number: Mapped[str] = mapped_column(
        String(30),
        unique=True,
        nullable=False,
        index=True,
    )

    phone: Mapped[str] = mapped_column(String(30), nullable=False)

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
    
    photos: Mapped[list["Photo"]] = relationship(
        back_populates="person",
        cascade="all, delete-orphan",
    )

    user: Mapped["User | None"] = relationship(
        back_populates="person",
        uselist=False,
    )

    client: Mapped["Client | None"] = relationship(
        back_populates="person",
        uselist=False,
    )

    employee: Mapped["Employee | None"] = relationship(
        back_populates="person",
        uselist=False,
    )



