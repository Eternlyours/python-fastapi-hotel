"""drop original_file_name/content_type/size_bytes from photos

Revision ID: c1d2e3f4a5b6
Revises: 4f2a1b8c9d0e
Create Date: 2026-05-21 12:00:00

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


# revision identifiers, used by Alembic.
revision: str = "c1d2e3f4a5b6"
down_revision: Union[str, Sequence[str], None] = "4f2a1b8c9d0e"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Удаляем лишние метаданные файла из таблицы photos.
    op.drop_column("photos", "original_file_name")
    op.drop_column("photos", "content_type")
    op.drop_column("photos", "size_bytes")


def downgrade() -> None:
    # Возвращаем поля обратно с безопасными значениями для существующих строк.
    op.add_column(
        "photos",
        sa.Column(
            "content_type",
            sa.String(length=100),
            nullable=False,
            server_default="application/octet-stream",
        ),
    )
    op.add_column(
        "photos",
        sa.Column(
            "size_bytes",
            sa.Integer(),
            nullable=False,
            server_default="0",
        ),
    )
    op.add_column(
        "photos",
        sa.Column("original_file_name", sa.String(length=255), nullable=True),
    )

    op.alter_column("photos", "content_type", server_default=None)
    op.alter_column("photos", "size_bytes", server_default=None)
