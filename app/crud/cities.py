from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models import City


async def list_cities(session: AsyncSession, *, limit: int = 100, offset: int = 0) -> list[City]:
    stmt = select(City).order_by(City.id).limit(limit).offset(offset)
    return (await session.scalars(stmt)).all()


async def get_city(session: AsyncSession, city_id: int) -> City | None:
    return await session.get(City, city_id)


__all__ = ["get_city", "list_cities"]

