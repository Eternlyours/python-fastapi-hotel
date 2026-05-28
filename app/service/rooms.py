from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from crud.floors import get_floor
from crud.room_types import get_room_type
from crud.rooms import get_room_full, get_room_simple, list_rooms
from models import Room
from schemas.room import RoomCreate, RoomRead, RoomReadFull, RoomUpdate
from serializers.rooms import serialize_room_with_photos
from service.errors import AppServiceError


def _room_read_full_from_model(room: Room) -> RoomReadFull:
    room_with_photos = serialize_room_with_photos(room)
    return RoomReadFull(**room_with_photos.model_dump())


async def room_create(session: AsyncSession, payload: RoomCreate) -> RoomRead:
    if await get_floor(session, payload.floor_id) is None:
        raise AppServiceError("Floor не найден", 404)
    if await get_room_type(session, payload.room_type_id) is None:
        raise AppServiceError("RoomType не найден", 404)

    room = Room(
        number=payload.number,
        floor_id=payload.floor_id,
        room_type_id=payload.room_type_id,
        capacity=payload.capacity,
        daily_price=payload.daily_price,
        phone=payload.phone,
        is_active=payload.is_active,
    )
    session.add(room)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError("Не удалось создать номер (возможно, номер уже существует)", 400) from exc
    await session.refresh(room)
    return RoomRead.model_validate(room)


async def room_list(session: AsyncSession, *, limit: int = 100, offset: int = 0) -> list[RoomReadFull]:
    rooms = await list_rooms(session, limit=limit, offset=offset)
    return [_room_read_full_from_model(room) for room in rooms]


async def room_detail(session: AsyncSession, room_id: int) -> RoomReadFull:
    room = await get_room_full(session, room_id)
    if room is None:
        raise AppServiceError("Room не найден", 404)
    return _room_read_full_from_model(room)


async def room_update(session: AsyncSession, room_id: int, payload: RoomUpdate) -> RoomRead:
    room = await get_room_simple(session, room_id)
    if room is None:
        raise AppServiceError("Room не найден", 404)
    data = payload.model_dump(exclude_unset=True)
    if "floor_id" in data and await get_floor(session, data["floor_id"]) is None:
        raise AppServiceError("Floor не найден", 404)
    if "room_type_id" in data and await get_room_type(session, data["room_type_id"]) is None:
        raise AppServiceError("RoomType не найден", 404)
    for key, value in data.items():
        setattr(room, key, value)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError("Не удалось обновить номер", 400) from exc
    await session.refresh(room)
    return RoomRead.model_validate(room)


async def room_delete(session: AsyncSession, room_id: int) -> None:
    room = await get_room_simple(session, room_id)
    if room is None:
        raise AppServiceError("Room не найден", 404)
    await session.delete(room)
    await session.commit()


__all__ = ["room_create", "room_delete", "room_detail", "room_list", "room_update"]


