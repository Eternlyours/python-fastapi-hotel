from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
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
from .enum import InvoiceStatus


class Invoice(Base):
    __tablename__ = "invoices"
    __table_args__ = (
        # Ускоряет выборки неоплаченных/оплаченных счетов.
        Index("ix_invoices_status", "status"),
        # Ускоряет сортировки и фильтры по дате выставления счета.
        Index("ix_invoices_issued_at", "issued_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    stay_id: Mapped[int] = mapped_column(
        ForeignKey("stays.id"),
        unique=True,
        nullable=False,
    )

    invoice_number: Mapped[str] = mapped_column(
        String(50),
        unique=True,
        nullable=False,
    )

    issued_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        nullable=False,
    )

    days_count: Mapped[int] = mapped_column(nullable=False)

    price_per_day: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        nullable=False,
    )

    total_amount: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        nullable=False,
    )

    status: Mapped[InvoiceStatus] = mapped_column(
        SqlEnum(InvoiceStatus),
        default=InvoiceStatus.created,
        nullable=False,
    )

    stay: Mapped["Stay"] = relationship(back_populates="invoice")



