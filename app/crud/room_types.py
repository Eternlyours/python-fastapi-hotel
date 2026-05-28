from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models import RoomType


async def list_room_types(
    session: AsyncSession,
    *,
    limit: int = 100,
    offset: int = 0,
) -> list[RoomType]:
    stmt = (
        select(RoomType)
        .options(selectinload(RoomType.rooms))
        .order_by(RoomType.id)
        .limit(limit)
        .offset(offset)
    )
    return (await session.scalars(stmt)).all()


async def get_room_type(session: AsyncSession, room_type_id: int) -> RoomType | None:
    stmt = (
        select(RoomType)
        .where(RoomType.id == room_type_id)
        .options(selectinload(RoomType.rooms))
    )
    return (await session.scalars(stmt)).one_or_none()


__all__ = ["get_room_type", "list_room_types"]

