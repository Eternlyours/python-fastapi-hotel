"""make user person optional

Revision ID: 9a4e2d1c6b7f
Revises: 2d4b89837c51
Create Date: 2026-05-11 12:58:00

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "9a4e2d1c6b7f"
down_revision: Union[str, Sequence[str], None] = "2d4b89837c51"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column(
        "users",
        "person_id",
        existing_type=sa.Integer(),
        nullable=True,
    )


def downgrade() -> None:
    op.alter_column(
        "users",
        "person_id",
        existing_type=sa.Integer(),
        nullable=False,
    )



