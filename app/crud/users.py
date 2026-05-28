from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models import Person, User


async def get_user_with_person_employee_by_id(
    session: AsyncSession,
    user_id: int,
) -> User | None:
    stmt = (
        select(User)
        .options(selectinload(User.person).selectinload(Person.employee))
        .where(User.id == user_id)
    )
    return await session.scalar(stmt)


async def get_user_with_person_employee_by_username(
    session: AsyncSession,
    username: str,
) -> User | None:
    stmt = (
        select(User)
        .options(selectinload(User.person).selectinload(Person.employee))
        .where(User.username == username)
    )
    return await session.scalar(stmt)


async def get_user_by_username(
    session: AsyncSession,
    username: str,
) -> User | None:
    stmt = select(User).where(User.username == username)
    return await session.scalar(stmt)


async def get_user_by_id(
    session: AsyncSession,
    user_id: int,
) -> User | None:
    stmt = select(User).where(User.id == user_id)
    return await session.scalar(stmt)


async def get_person_with_user_employee_by_id(
    session: AsyncSession,
    person_id: int,
) -> Person | None:
    stmt = (
        select(Person)
        .options(selectinload(Person.user), selectinload(Person.employee))
        .where(Person.id == person_id)
    )
    return await session.scalar(stmt)


async def users_count(session: AsyncSession) -> int:
    stmt = select(func.count(User.id))
    count = await session.scalar(stmt)
    return int(count or 0)



