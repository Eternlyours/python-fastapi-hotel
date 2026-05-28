from datetime import date, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from crud.cleaning_schedules import (
    find_cleaning_schedules_for_floor_on_date,
    find_client_stay_on_date,
    find_employee_schedule_on_date,
    get_cleaning_schedule,
    has_cleaning_schedule_overlap,
    list_cleaning_schedules,
)
from crud.clients import get_client_simple
from crud.employees import get_employee_simple
from crud.floors import get_floor
from crud.rooms import get_room_simple
from models import CleaningSchedule
from schemas.cleaning_schedule import (
    CleaningEmployeeOnDateRead,
    CleaningScheduleCreate,
    CleaningScheduleTemporaryChangeCreate,
    CleaningScheduleUpdate,
    ClientCleaningByDateRead,
)
from schemas.master_data import CleaningScheduleDetailedRead
from service.errors import AppServiceError


def _employee_full_name(employee) -> str:
    person = employee.person
    return f"{person.last_name} {person.first_name} {person.middle_name}".strip()


async def _validate_cleaning_schedule_conflict(
    session: AsyncSession,
    *,
    employee_id: int,
    start_date: date,
    end_date: date,
    exclude_id: int | None = None,
) -> None:
    # Для одного сотрудника периоды уборки не должны пересекаться.
    has_overlap = await has_cleaning_schedule_overlap(
        session,
        employee_id=employee_id,
        start_date=start_date,
        end_date=end_date,
        exclude_id=exclude_id,
    )
    if has_overlap:
        raise AppServiceError(
            "Нельзя сохранить график: у сотрудника уже есть пересекающийся период уборки",
            400,
        )


async def cleaning_schedule_create(
    session: AsyncSession,
    payload: CleaningScheduleCreate,
) -> CleaningScheduleDetailedRead:
    if await get_employee_simple(session, payload.employee_id) is None:
        raise AppServiceError("Employee не найден", 404)
    if await get_floor(session, payload.floor_id) is None:
        raise AppServiceError("Floor не найден", 404)
    await _validate_cleaning_schedule_conflict(
        session,
        employee_id=payload.employee_id,
        start_date=payload.start_date,
        end_date=payload.end_date,
    )
    item = CleaningSchedule(**payload.model_dump())
    session.add(item)
    await session.commit()
    return await cleaning_schedule_detail(session, item.id)


async def cleaning_schedule_list(
    session: AsyncSession,
    *,
    limit: int = 100,
    offset: int = 0,
    employee_id: int | None = None,
    floor_id: int | None = None,
    target_date: date | None = None,
) -> list[CleaningScheduleDetailedRead]:
    rows = await list_cleaning_schedules(
        session,
        limit=limit,
        offset=offset,
        employee_id=employee_id,
        floor_id=floor_id,
        target_date=target_date,
    )
    return [CleaningScheduleDetailedRead.model_validate(row) for row in rows]


async def cleaning_schedule_detail(
    session: AsyncSession,
    cleaning_schedule_id: int,
) -> CleaningScheduleDetailedRead:
    row = await get_cleaning_schedule(session, cleaning_schedule_id)
    if row is None:
        raise AppServiceError("CleaningSchedule не найден", 404)
    return CleaningScheduleDetailedRead.model_validate(row)


async def cleaning_schedule_update(
    session: AsyncSession,
    cleaning_schedule_id: int,
    payload: CleaningScheduleUpdate,
) -> CleaningScheduleDetailedRead:
    row = await get_cleaning_schedule(session, cleaning_schedule_id)
    if row is None:
        raise AppServiceError("CleaningSchedule не найден", 404)
    data = payload.model_dump(exclude_unset=True)
    if "employee_id" in data and await get_employee_simple(session, data["employee_id"]) is None:
        raise AppServiceError("Employee не найден", 404)
    if "floor_id" in data and await get_floor(session, data["floor_id"]) is None:
        raise AppServiceError("Floor не найден", 404)

    target_employee_id = data.get("employee_id", row.employee_id)
    target_start_date = data.get("start_date", row.start_date)
    target_end_date = data.get("end_date", row.end_date)
    if target_end_date < target_start_date:
        raise AppServiceError("Дата окончания графика не может быть раньше даты начала", 400)
    await _validate_cleaning_schedule_conflict(
        session,
        employee_id=target_employee_id,
        start_date=target_start_date,
        end_date=target_end_date,
        exclude_id=row.id,
    )

    for key, value in data.items():
        setattr(row, key, value)
    await session.commit()
    return await cleaning_schedule_detail(session, cleaning_schedule_id)


async def cleaning_schedule_delete(session: AsyncSession, cleaning_schedule_id: int) -> None:
    row = await get_cleaning_schedule(session, cleaning_schedule_id)
    if row is None:
        raise AppServiceError("CleaningSchedule не найден", 404)
    await session.delete(row)
    await session.commit()


async def apply_temporary_cleaning_change(
    session: AsyncSession,
    payload: CleaningScheduleTemporaryChangeCreate,
) -> list[CleaningScheduleDetailedRead]:
    # По ТЗ временное изменение делаем разбиением исходного периода на части.
    if await get_employee_simple(session, payload.employee_id) is None:
        raise AppServiceError("Employee не найден", 404)
    if await get_floor(session, payload.new_floor_id) is None:
        raise AppServiceError("Floor не найден", 404)

    base = await find_employee_schedule_on_date(
        session,
        employee_id=payload.employee_id,
        target_date=payload.change_date,
    )
    if base is None:
        raise AppServiceError("Для сотрудника нет базового графика на указанную дату", 404)

    await _validate_cleaning_schedule_conflict(
        session,
        employee_id=payload.employee_id,
        start_date=payload.change_date,
        end_date=payload.change_date,
        exclude_id=base.id,
    )

    segments: list[CleaningSchedule] = []

    if base.start_date < payload.change_date:
        segments.append(
            CleaningSchedule(
                employee_id=base.employee_id,
                floor_id=base.floor_id,
                start_date=base.start_date,
                end_date=payload.change_date - timedelta(days=1),
                schedule_type=base.schedule_type,
                comment=base.comment,
            )
        )

    segments.append(
        CleaningSchedule(
            employee_id=base.employee_id,
            floor_id=payload.new_floor_id,
            start_date=payload.change_date,
            end_date=payload.change_date,
            schedule_type=payload.schedule_type,
            comment=payload.comment,
        )
    )

    if base.end_date > payload.change_date:
        segments.append(
            CleaningSchedule(
                employee_id=base.employee_id,
                floor_id=base.floor_id,
                start_date=payload.change_date + timedelta(days=1),
                end_date=base.end_date,
                schedule_type=base.schedule_type,
                comment=base.comment,
            )
        )

    await session.delete(base)
    session.add_all(segments)
    await session.commit()

    result: list[CleaningScheduleDetailedRead] = []
    for segment in segments:
        await session.refresh(segment)
        result.append(await cleaning_schedule_detail(session, segment.id))
    return result


async def get_client_room_cleaners_on_date(
    session: AsyncSession,
    *,
    client_id: int | None,
    room_id: int | None,
    target_date: date,
) -> ClientCleaningByDateRead:
    if client_id is None and room_id is None:
        raise AppServiceError("Нужно передать client_id или room_id", 400)

    resolved_room_id: int
    resolved_room_number: str
    resolved_floor_id: int
    resolved_stay_id: int | None = None
    resolved_client_id: int | None = client_id

    if client_id is not None:
        if await get_client_simple(session, client_id) is None:
            raise AppServiceError("Client не найден", 404)

        stay = await find_client_stay_on_date(session, client_id=client_id, target_date=target_date)
        if stay is None or stay.room is None:
            raise AppServiceError("На указанную дату клиент не проживал в гостинице", 404)

        if room_id is not None and stay.room_id != room_id:
            raise AppServiceError(
                "На указанную дату клиент не проживал в выбранном номере",
                400,
            )

        resolved_room_id = stay.room_id
        resolved_room_number = stay.room.number
        resolved_floor_id = stay.room.floor_id
        resolved_stay_id = stay.id
    else:
        # В этом режиме ищем сотрудников по комнате и дате без привязки к клиенту.
        room = await get_room_simple(session, room_id)
        if room is None:
            raise AppServiceError("Room не найден", 404)
        resolved_room_id = room.id
        resolved_room_number = room.number
        resolved_floor_id = room.floor_id

    schedules = await find_cleaning_schedules_for_floor_on_date(
        session,
        floor_id=resolved_floor_id,
        target_date=target_date,
    )

    cleaners = [
        CleaningEmployeeOnDateRead(
            employee_id=item.employee_id,
            full_name=_employee_full_name(item.employee),
            position=item.employee.position.value,
            schedule_id=item.id,
            schedule_type=item.schedule_type,
        )
        for item in schedules
    ]

    return ClientCleaningByDateRead(
        client_id=resolved_client_id,
        date=target_date,
        stay_id=resolved_stay_id,
        room_id=resolved_room_id,
        room_number=resolved_room_number,
        floor_id=resolved_floor_id,
        schedule_ids=[item.id for item in schedules],
        cleaners=cleaners,
    )


__all__ = [
    "apply_temporary_cleaning_change",
    "cleaning_schedule_create",
    "cleaning_schedule_delete",
    "cleaning_schedule_detail",
    "cleaning_schedule_list",
    "cleaning_schedule_update",
    "get_client_room_cleaners_on_date",
]
