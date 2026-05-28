"""cleaning schedule constraints and indexes

Revision ID: b7e3c9f1a2d4
Revises: 9a4e2d1c6b7f
Create Date: 2026-05-18 12:00:00

"""

from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = "b7e3c9f1a2d4"
down_revision: Union[str, Sequence[str], None] = "9a4e2d1c6b7f"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_check_constraint(
        "ck_cleaning_schedules_valid_date_range",
        "cleaning_schedules",
        "start_date <= end_date",
    )
    op.create_index(
        "ix_cleaning_schedules_employee_id_start_date_end_date",
        "cleaning_schedules",
        ["employee_id", "start_date", "end_date"],
        unique=False,
    )
    op.create_index(
        "ix_cleaning_schedules_floor_id",
        "cleaning_schedules",
        ["floor_id"],
        unique=False,
    )
    op.create_index(
        "ix_cleaning_schedules_start_date",
        "cleaning_schedules",
        ["start_date"],
        unique=False,
    )
    op.create_index(
        "ix_cleaning_schedules_end_date",
        "cleaning_schedules",
        ["end_date"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_cleaning_schedules_end_date", table_name="cleaning_schedules")
    op.drop_index("ix_cleaning_schedules_start_date", table_name="cleaning_schedules")
    op.drop_index("ix_cleaning_schedules_floor_id", table_name="cleaning_schedules")
    op.drop_index(
        "ix_cleaning_schedules_employee_id_start_date_end_date",
        table_name="cleaning_schedules",
    )
    op.drop_constraint(
        "ck_cleaning_schedules_valid_date_range",
        "cleaning_schedules",
        type_="check",
    )


