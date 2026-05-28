from datetime import date

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from crud.employees import get_employee_full, get_employee_simple, list_employees
from models import Employee, Person
from schemas.employee import (
    EmployeeCreate,
    EmployeeFireRequest,
    EmployeeHireRequest,
    EmployeeRead,
    EmployeeUpdate,
)
from schemas.master_data import EmployeeReadDetailed
from serializers.persons import serialize_person_with_photos
from service.errors import AppServiceError


async def employee_create(session: AsyncSession, payload: EmployeeCreate) -> EmployeeReadDetailed:
    person = await session.get(Person, payload.person_id)
    if person is None:
        raise AppServiceError("Person не найден", 404)

    employee = Employee(
        person_id=payload.person_id,
        position=payload.position,
        is_active=payload.is_active,
        hired_at=payload.hired_at,
        fired_at=payload.fired_at,
    )
    session.add(employee)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError("Не удалось создать сотрудника (возможно, person уже привязан)", 400) from exc
    return await employee_detail(session, employee.id)


async def employee_list(session: AsyncSession, *, limit: int = 100, offset: int = 0) -> list[EmployeeReadDetailed]:
    employees = await list_employees(session, limit=limit, offset=offset)
    return [
        EmployeeReadDetailed(
            **EmployeeRead.model_validate(item).model_dump(),
            person=serialize_person_with_photos(item.person),
        )
        for item in employees
    ]


async def employee_detail(session: AsyncSession, employee_id: int) -> EmployeeReadDetailed:
    employee = await get_employee_full(session, employee_id)
    if employee is None:
        raise AppServiceError("Employee не найден", 404)
    return EmployeeReadDetailed(
        **EmployeeRead.model_validate(employee).model_dump(),
        person=serialize_person_with_photos(employee.person),
    )


async def employee_update(
    session: AsyncSession,
    employee_id: int,
    payload: EmployeeUpdate,
) -> EmployeeReadDetailed:
    employee = await get_employee_simple(session, employee_id)
    if employee is None:
        raise AppServiceError("Employee не найден", 404)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(employee, key, value)
    await session.commit()
    return await employee_detail(session, employee_id)


async def employee_delete(session: AsyncSession, employee_id: int) -> None:
    employee = await get_employee_simple(session, employee_id)
    if employee is None:
        raise AppServiceError("Employee не найден", 404)
    await session.delete(employee)
    await session.commit()


async def employee_hire(
    session: AsyncSession,
    employee_id: int,
    payload: EmployeeHireRequest,
) -> EmployeeReadDetailed:
    employee = await get_employee_simple(session, employee_id)
    if employee is None:
        raise AppServiceError("Employee не найден", 404)
    if employee.is_active:
        raise AppServiceError("Сотрудник уже активен", 400)

    hire_date = payload.hired_at or date.today()
    # Повторный прием сотрудника: возвращаем в активный штат.
    employee.is_active = True
    employee.hired_at = hire_date
    employee.fired_at = None
    await session.commit()
    return await employee_detail(session, employee_id)


async def employee_fire(
    session: AsyncSession,
    employee_id: int,
    payload: EmployeeFireRequest,
) -> EmployeeReadDetailed:
    employee = await get_employee_simple(session, employee_id)
    if employee is None:
        raise AppServiceError("Employee не найден", 404)
    if not employee.is_active:
        raise AppServiceError("Сотрудник уже неактивен", 400)

    fire_date = payload.fired_at or date.today()
    if fire_date < employee.hired_at:
        raise AppServiceError("Дата увольнения не может быть раньше даты приёма", 400)

    employee.is_active = False
    employee.fired_at = fire_date
    await session.commit()
    return await employee_detail(session, employee_id)


__all__ = [
    "employee_create",
    "employee_delete",
    "employee_detail",
    "employee_fire",
    "employee_hire",
    "employee_list",
    "employee_update",
]
