from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from crud.room_types import get_room_type, list_room_types
from models import RoomType
from schemas.master_data import RoomTypeReadWithRooms
from schemas.room import RoomRead
from schemas.room_type import RoomTypeCreate, RoomTypeRead, RoomTypeUpdate
from service.errors import AppServiceError


async def room_type_create(session: AsyncSession, payload: RoomTypeCreate) -> RoomTypeRead:
    room_type = RoomType(
        name=payload.name,
        default_capacity=payload.default_capacity,
        default_price=payload.default_price,
        description=payload.description,
    )
    session.add(room_type)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError("Не удалось создать тип номера (возможно, имя уже существует)", 400) from exc
    await session.refresh(room_type)
    return RoomTypeRead.model_validate(room_type)


async def room_type_list(
    session: AsyncSession,
    *,
    limit: int = 100,
    offset: int = 0,
) -> list[RoomTypeReadWithRooms]:
    room_types = await list_room_types(session, limit=limit, offset=offset)
    return [
        RoomTypeReadWithRooms(
            **RoomTypeRead.model_validate(item).model_dump(),
            rooms=[RoomRead.model_validate(room) for room in item.rooms],
        )
        for item in room_types
    ]


async def room_type_detail(session: AsyncSession, room_type_id: int) -> RoomTypeReadWithRooms:
    room_type = await get_room_type(session, room_type_id)
    if room_type is None:
        raise AppServiceError("RoomType не найден", 404)
    return RoomTypeReadWithRooms(
        **RoomTypeRead.model_validate(room_type).model_dump(),
        rooms=[RoomRead.model_validate(room) for room in room_type.rooms],
    )


async def room_type_update(
    session: AsyncSession,
    room_type_id: int,
    payload: RoomTypeUpdate,
) -> RoomTypeRead:
    room_type = await get_room_type(session, room_type_id)
    if room_type is None:
        raise AppServiceError("RoomType не найден", 404)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(room_type, key, value)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError("Не удалось обновить тип номера", 400) from exc
    await session.refresh(room_type)
    return RoomTypeRead.model_validate(room_type)


async def room_type_delete(session: AsyncSession, room_type_id: int) -> None:
    room_type = await get_room_type(session, room_type_id)
    if room_type is None:
        raise AppServiceError("RoomType не найден", 404)
    await session.delete(room_type)
    await session.commit()


__all__ = [
    "room_type_create",
    "room_type_delete",
    "room_type_detail",
    "room_type_list",
    "room_type_update",
]


