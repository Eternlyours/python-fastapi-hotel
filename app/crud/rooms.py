from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models import Room, RoomService


async def get_room_by_id(
    session: AsyncSession,
    room_id: int,
) -> Room | None:
    return await session.get(Room, room_id)


def room_full_options():
    return (
        selectinload(Room.floor),
        selectinload(Room.room_type),
        selectinload(Room.room_services).selectinload(RoomService.service),
        selectinload(Room.photos),
    )


async def list_rooms(session: AsyncSession, *, limit: int = 100, offset: int = 0) -> list[Room]:
    stmt = (
        select(Room)
        .options(*room_full_options())
        .order_by(Room.id)
        .limit(limit)
        .offset(offset)
    )
    return (await session.scalars(stmt)).all()


async def get_room_full(session: AsyncSession, room_id: int) -> Room | None:
    stmt = select(Room).where(Room.id == room_id).options(*room_full_options())
    return (await session.scalars(stmt)).one_or_none()


async def get_room_simple(session: AsyncSession, room_id: int) -> Room | None:
    return await session.get(Room, room_id)


__all__ = [
    "get_room_by_id",
    "get_room_full",
    "get_room_simple",
    "list_rooms",
    "room_full_options",
]

