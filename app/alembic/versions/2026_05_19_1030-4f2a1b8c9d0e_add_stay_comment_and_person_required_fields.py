"""add stay comment and make person passport/phone required

Revision ID: 4f2a1b8c9d0e
Revises: b7e3c9f1a2d4
Create Date: 2026-05-19 10:30:00

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


# revision identifiers, used by Alembic.
revision: str = "4f2a1b8c9d0e"
down_revision: Union[str, Sequence[str], None] = "b7e3c9f1a2d4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Добавляем необязательный комментарий к проживанию.
    op.add_column("stays", sa.Column("comment", sa.String(length=500), nullable=True))

    bind = op.get_bind()
    persons = sa.table(
        "persons",
        sa.column("id", sa.Integer),
        sa.column("passport_number", sa.String(length=30)),
        sa.column("phone", sa.String(length=30)),
    )

    # Перед установкой NOT NULL заполняем отсутствующие значения техническими данными.
    person_ids_without_passport = [
        row[0]
        for row in bind.execute(
            sa.select(persons.c.id).where(persons.c.passport_number.is_(None))
        ).fetchall()
    ]
    for person_id in person_ids_without_passport:
        bind.execute(
            sa.update(persons)
            .where(persons.c.id == person_id)
            .values(passport_number=f"TEMP-PASSPORT-{person_id}")
        )

    person_ids_without_phone = [
        row[0]
        for row in bind.execute(
            sa.select(persons.c.id).where(persons.c.phone.is_(None))
        ).fetchall()
    ]
    for person_id in person_ids_without_phone:
        bind.execute(
            sa.update(persons)
            .where(persons.c.id == person_id)
            .values(phone=f"+7-000-000-{person_id:04d}")
        )

    op.alter_column(
        "persons",
        "passport_number",
        existing_type=sa.String(length=30),
        nullable=False,
    )
    op.alter_column(
        "persons",
        "phone",
        existing_type=sa.String(length=30),
        nullable=False,
    )


def downgrade() -> None:
    op.alter_column(
        "persons",
        "phone",
        existing_type=sa.String(length=30),
        nullable=True,
    )
    op.alter_column(
        "persons",
        "passport_number",
        existing_type=sa.String(length=30),
        nullable=True,
    )

    op.drop_column("stays", "comment")

