from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models import Floor


async def list_floors(session: AsyncSession, *, limit: int = 100, offset: int = 0) -> list[Floor]:
    stmt = (
        select(Floor)
        .options(selectinload(Floor.rooms))
        .order_by(Floor.number)
        .limit(limit)
        .offset(offset)
    )
    return (await session.scalars(stmt)).all()


async def get_floor(session: AsyncSession, floor_id: int) -> Floor | None:
    stmt = select(Floor).where(Floor.id == floor_id).options(selectinload(Floor.rooms))
    return (await session.scalars(stmt)).one_or_none()


__all__ = ["get_floor", "list_floors"]

