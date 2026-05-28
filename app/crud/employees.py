from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models import Employee, Person


async def list_employees(
    session: AsyncSession,
    *,
    limit: int = 100,
    offset: int = 0,
) -> list[Employee]:
    stmt = (
        select(Employee)
        .options(selectinload(Employee.person).selectinload(Person.photos))
        .order_by(Employee.id)
        .limit(limit)
        .offset(offset)
    )
    return (await session.scalars(stmt)).all()


async def get_employee_full(session: AsyncSession, employee_id: int) -> Employee | None:
    stmt = (
        select(Employee)
        .where(Employee.id == employee_id)
        .options(selectinload(Employee.person).selectinload(Person.photos))
    )
    return (await session.scalars(stmt)).one_or_none()


async def get_employee_simple(session: AsyncSession, employee_id: int) -> Employee | None:
    return await session.get(Employee, employee_id)


__all__ = ["get_employee_full", "get_employee_simple", "list_employees"]

