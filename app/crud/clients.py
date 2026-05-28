from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models import Client, Person, Stay, StayGuest


def _client_options():
    return (
        selectinload(Client.city),
        selectinload(Client.person).selectinload(Person.photos),
        selectinload(Client.stay_guests).selectinload(StayGuest.stay).selectinload(Stay.room),
    )


async def list_clients(session: AsyncSession, *, limit: int = 100, offset: int = 0) -> list[Client]:
    stmt = (
        select(Client)
        .options(*_client_options())
        .order_by(Client.id)
        .limit(limit)
        .offset(offset)
    )
    return (await session.scalars(stmt)).all()


async def get_client_full(session: AsyncSession, client_id: int) -> Client | None:
    stmt = select(Client).where(Client.id == client_id).options(*_client_options())
    return (await session.scalars(stmt)).one_or_none()


async def get_client_simple(session: AsyncSession, client_id: int) -> Client | None:
    return await session.get(Client, client_id)


__all__ = ["get_client_full", "get_client_simple", "list_clients"]

