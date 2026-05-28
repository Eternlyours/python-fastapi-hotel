from typing import Literal

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from crud.persons import (
    create_person as create_person_crud,
    get_person_by_id,
    get_person_full_by_id,
    list_persons as list_persons_crud,
)
from models import Person
from schemas.person import PersonCreate, PersonUpdate
from service.errors import AppServiceError


async def create_person(
    session: AsyncSession,
    payload: PersonCreate,
) -> Person:
    person = await create_person_crud(
        session,
        last_name=payload.last_name,
        first_name=payload.first_name,
        middle_name=payload.middle_name,
        passport_number=payload.passport_number,
        phone=payload.phone,
    )

    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError(
            "Не удалось создать person (возможно, паспорт уже существует)",
            status_code=400,
        ) from exc

    await session.refresh(person)
    return person


async def list_persons(
    session: AsyncSession,
    *,
    kind: Literal["all", "employee", "client"] = "all",
    limit: int = 100,
    offset: int = 0,
) -> list[Person]:
    return await list_persons_crud(
        session,
        kind=kind,
        limit=limit,
        offset=offset,
    )


async def list_employee_persons(
    session: AsyncSession,
    *,
    limit: int = 100,
    offset: int = 0,
) -> list[Person]:
    return await list_persons(session, kind="employee", limit=limit, offset=offset)


async def list_client_persons(
    session: AsyncSession,
    *,
    limit: int = 100,
    offset: int = 0,
) -> list[Person]:
    return await list_persons(session, kind="client", limit=limit, offset=offset)


async def get_person_full(
    session: AsyncSession,
    person_id: int,
) -> Person:
    person = await get_person_full_by_id(session, person_id)
    if person is None:
        raise AppServiceError("Person не найден", status_code=404)
    return person


async def update_person(
    session: AsyncSession,
    person_id: int,
    payload: PersonUpdate,
) -> Person:
    person = await get_person_by_id(session, person_id)
    if person is None:
        raise AppServiceError("Person не найден", status_code=404)

    update_data = payload.model_dump(exclude_unset=True)
    for field_name, value in update_data.items():
        setattr(person, field_name, value)

    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError(
            "Не удалось обновить person (возможно, паспорт уже существует)",
            status_code=400,
        ) from exc

    await session.refresh(person)
    return person



