from datetime import date

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models import CleaningSchedule, Employee, Room, Stay, StayGuest
from models.enum import StayStatus


async def list_cleaning_schedules(
    session: AsyncSession,
    *,
    limit: int = 100,
    offset: int = 0,
    employee_id: int | None = None,
    floor_id: int | None = None,
    target_date: date | None = None,
) -> list[CleaningSchedule]:
    stmt = select(CleaningSchedule).options(
        selectinload(CleaningSchedule.employee).selectinload(Employee.person),
        selectinload(CleaningSchedule.floor),
    )
    if employee_id is not None:
        stmt = stmt.where(CleaningSchedule.employee_id == employee_id)
    if floor_id is not None:
        stmt = stmt.where(CleaningSchedule.floor_id == floor_id)
    if target_date is not None:
        stmt = stmt.where(
            CleaningSchedule.start_date <= target_date,
            CleaningSchedule.end_date >= target_date,
        )
    stmt = stmt.order_by(CleaningSchedule.id).limit(limit).offset(offset)
    return (await session.scalars(stmt)).all()


async def get_cleaning_schedule(
    session: AsyncSession,
    cleaning_schedule_id: int,
) -> CleaningSchedule | None:
    stmt = (
        select(CleaningSchedule)
        .where(CleaningSchedule.id == cleaning_schedule_id)
        .options(
            selectinload(CleaningSchedule.employee).selectinload(Employee.person),
            selectinload(CleaningSchedule.floor),
        )
    )
    return (await session.scalars(stmt)).one_or_none()


async def has_cleaning_schedule_overlap(
    session: AsyncSession,
    *,
    employee_id: int,
    start_date: date,
    end_date: date,
    exclude_id: int | None = None,
) -> bool:
    stmt = select(CleaningSchedule.id).where(
        CleaningSchedule.employee_id == employee_id,
        CleaningSchedule.start_date <= end_date,
        CleaningSchedule.end_date >= start_date,
    )
    if exclude_id is not None:
        stmt = stmt.where(CleaningSchedule.id != exclude_id)
    stmt = stmt.limit(1)
    return (await session.scalar(stmt)) is not None


async def find_employee_schedule_on_date(
    session: AsyncSession,
    *,
    employee_id: int,
    target_date: date,
) -> CleaningSchedule | None:
    stmt = (
        select(CleaningSchedule)
        .where(
            CleaningSchedule.employee_id == employee_id,
            CleaningSchedule.start_date <= target_date,
            CleaningSchedule.end_date >= target_date,
        )
        .order_by(CleaningSchedule.start_date.desc(), CleaningSchedule.id.desc())
        .limit(1)
    )
    return (await session.scalars(stmt)).one_or_none()


async def find_cleaning_schedules_for_floor_on_date(
    session: AsyncSession,
    *,
    floor_id: int,
    target_date: date,
) -> list[CleaningSchedule]:
    stmt = (
        select(CleaningSchedule)
        .where(
            CleaningSchedule.floor_id == floor_id,
            CleaningSchedule.start_date <= target_date,
            CleaningSchedule.end_date >= target_date,
        )
        .options(selectinload(CleaningSchedule.employee).selectinload(Employee.person))
        .order_by(CleaningSchedule.id)
    )
    return (await session.scalars(stmt)).all()


async def find_client_stay_on_date(
    session: AsyncSession,
    *,
    client_id: int,
    target_date: date,
) -> Stay | None:
    stmt = (
        select(Stay)
        .join(StayGuest, StayGuest.stay_id == Stay.id)
        .join(Room, Room.id == Stay.room_id)
        .where(
            StayGuest.client_id == client_id,
            Stay.status != StayStatus.cancelled,
            Stay.check_in_date <= target_date,
            (
                ((Stay.actual_check_out_date.is_not(None)) & (Stay.actual_check_out_date >= target_date))
                | (
                    Stay.actual_check_out_date.is_(None)
                    & (
                        (Stay.planned_check_out_date.is_(None))
                        | (Stay.planned_check_out_date >= target_date)
                    )
                )
            ),
        )
        .options(selectinload(Stay.room))
        .order_by(Stay.check_in_date.desc(), Stay.id.desc())
        .limit(1)
    )
    return (await session.scalars(stmt)).one_or_none()


__all__ = [
    "find_cleaning_schedules_for_floor_on_date",
    "find_client_stay_on_date",
    "find_employee_schedule_on_date",
    "get_cleaning_schedule",
    "has_cleaning_schedule_overlap",
    "list_cleaning_schedules",
]
