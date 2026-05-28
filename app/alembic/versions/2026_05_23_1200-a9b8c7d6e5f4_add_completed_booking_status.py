"""add completed booking status

Revision ID: a9b8c7d6e5f4
Revises: c1d2e3f4a5b6
Create Date: 2026-05-23 12:00:00.000000

"""

from typing import Sequence, Union

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a9b8c7d6e5f4"
down_revision: Union[str, Sequence[str], None] = "c1d2e3f4a5b6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Добавляем новое значение enum для статуса бронирования.
    op.execute("ALTER TYPE bookingstatus ADD VALUE IF NOT EXISTS 'completed'")


def downgrade() -> None:
    # PostgreSQL не поддерживает простое удаление отдельного значения enum.
    # Оставляем no-op.
    pass

