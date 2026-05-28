from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models import AdditionalService


async def list_additional_services(
    session: AsyncSession,
    *,
    limit: int = 100,
    offset: int = 0,
) -> list[AdditionalService]:
    stmt = (
        select(AdditionalService)
        .order_by(AdditionalService.id)
        .limit(limit)
        .offset(offset)
    )
    return (await session.scalars(stmt)).all()


async def get_additional_service(
    session: AsyncSession,
    service_id: int,
) -> AdditionalService | None:
    return await session.get(AdditionalService, service_id)


__all__ = ["get_additional_service", "list_additional_services"]

