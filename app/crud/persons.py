from typing import Literal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models import Client, Person


def _full_person_options():
    return (
        selectinload(Person.user),
        selectinload(Person.employee),
        selectinload(Person.client).selectinload(Client.city),
    )


async def create_person(
    session: AsyncSession,
    *,
    last_name: str,
    first_name: str,
    middle_name: str | None,
    passport_number: str | None,
    phone: str | None,
) -> Person:
    person = Person(
        last_name=last_name,
        first_name=first_name,
        middle_name=middle_name,
        passport_number=passport_number,
        phone=phone,
    )
    session.add(person)
    return person


async def list_persons(
    session: AsyncSession,
    *,
    kind: Literal["all", "employee", "client"] = "all",
    limit: int = 100,
    offset: int = 0,
) -> list[Person]:
    stmt = (
        select(Person)
        .options(*_full_person_options())
        .order_by(Person.id)
        .limit(limit)
        .offset(offset)
    )

    if kind == "employee":
        stmt = stmt.where(Person.employee.has())
    elif kind == "client":
        stmt = stmt.where(Person.client.has())

    return (await session.scalars(stmt)).all()


async def get_person_full_by_id(
    session: AsyncSession,
    person_id: int,
) -> Person | None:
    stmt = (
        select(Person)
        .where(Person.id == person_id)
        .options(*_full_person_options())
    )
    return (await session.scalars(stmt)).one_or_none()


async def get_person_by_id(
    session: AsyncSession,
    person_id: int,
) -> Person | None:
    return await session.get(Person, person_id)



