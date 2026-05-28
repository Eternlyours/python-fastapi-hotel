from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from crud.floors import get_floor, list_floors
from models import Floor
from schemas.floor import FloorCreate, FloorRead, FloorUpdate
from schemas.master_data import FloorReadWithRooms
from schemas.room import RoomRead
from service.errors import AppServiceError


async def floor_create(session: AsyncSession, payload: FloorCreate) -> FloorRead:
    floor = Floor(number=payload.number, description=payload.description)
    session.add(floor)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError("Не удалось создать этаж (возможно, номер этажа уже существует)", 400) from exc
    await session.refresh(floor)
    return FloorRead.model_validate(floor)


async def floor_list(session: AsyncSession, *, limit: int = 100, offset: int = 0) -> list[FloorReadWithRooms]:
    floors = await list_floors(session, limit=limit, offset=offset)
    return [
        FloorReadWithRooms(
            **FloorRead.model_validate(floor).model_dump(),
            rooms=[RoomRead.model_validate(room) for room in floor.rooms],
        )
        for floor in floors
    ]


async def floor_detail(session: AsyncSession, floor_id: int) -> FloorReadWithRooms:
    floor = await get_floor(session, floor_id)
    if floor is None:
        raise AppServiceError("Floor не найден", 404)
    return FloorReadWithRooms(
        **FloorRead.model_validate(floor).model_dump(),
        rooms=[RoomRead.model_validate(room) for room in floor.rooms],
    )


async def floor_update(session: AsyncSession, floor_id: int, payload: FloorUpdate) -> FloorRead:
    floor = await get_floor(session, floor_id)
    if floor is None:
        raise AppServiceError("Floor не найден", 404)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(floor, key, value)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError("Не удалось обновить этаж", 400) from exc
    await session.refresh(floor)
    return FloorRead.model_validate(floor)


async def floor_delete(session: AsyncSession, floor_id: int) -> None:
    floor = await get_floor(session, floor_id)
    if floor is None:
        raise AppServiceError("Floor не найден", 404)
    await session.delete(floor)
    await session.commit()


__all__ = ["floor_create", "floor_delete", "floor_detail", "floor_list", "floor_update"]


