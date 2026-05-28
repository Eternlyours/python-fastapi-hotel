"""add indexes for dashboard filters and overlap checks

Revision ID: d4e5f6a7b8c9
Revises: a9b8c7d6e5f4
Create Date: 2026-05-23 15:00:00
"""

from collections.abc import Sequence

from alembic import op


# revision identifiers, used by Alembic.
revision: str = "d4e5f6a7b8c9"
down_revision: str | Sequence[str] | None = "a9b8c7d6e5f4"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Индексы для пересечений брони и выборки бронирований на дату.
    op.create_index(
        "ix_bookings_room_id_status_date_from_date_to",
        "bookings",
        ["room_id", "status", "date_from", "date_to"],
        unique=False,
    )
    op.create_index(
        "ix_bookings_date_from",
        "bookings",
        ["date_from"],
        unique=False,
    )

    # Индексы для проверок занятости и событий заезда/выезда.
    op.create_index(
        "ix_stays_room_id_status_check_in_date_actual_check_out_date",
        "stays",
        ["room_id", "status", "check_in_date", "actual_check_out_date"],
        unique=False,
    )
    op.create_index(
        "ix_stays_check_in_date",
        "stays",
        ["check_in_date"],
        unique=False,
    )
    op.create_index(
        "ix_stays_actual_check_out_date",
        "stays",
        ["actual_check_out_date"],
        unique=False,
    )

    # Индексы для фильтров по счетам.
    op.create_index(
        "ix_invoices_status",
        "invoices",
        ["status"],
        unique=False,
    )
    op.create_index(
        "ix_invoices_issued_at",
        "invoices",
        ["issued_at"],
        unique=False,
    )

    # Индекс для выборок графика уборки по этажу и диапазону дат.
    op.create_index(
        "ix_cleaning_schedules_floor_id_start_date_end_date",
        "cleaning_schedules",
        ["floor_id", "start_date", "end_date"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_cleaning_schedules_floor_id_start_date_end_date",
        table_name="cleaning_schedules",
    )
    op.drop_index("ix_invoices_issued_at", table_name="invoices")
    op.drop_index("ix_invoices_status", table_name="invoices")
    op.drop_index("ix_stays_actual_check_out_date", table_name="stays")
    op.drop_index("ix_stays_check_in_date", table_name="stays")
    op.drop_index(
        "ix_stays_room_id_status_check_in_date_actual_check_out_date",
        table_name="stays",
    )
    op.drop_index("ix_bookings_date_from", table_name="bookings")
    op.drop_index(
        "ix_bookings_room_id_status_date_from_date_to",
        table_name="bookings",
    )
