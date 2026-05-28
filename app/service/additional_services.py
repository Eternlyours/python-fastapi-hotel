from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from crud.additional_services import get_additional_service, list_additional_services
from models import AdditionalService
from schemas.additional_service import AdditionalServiceCreate, AdditionalServiceRead, AdditionalServiceUpdate
from service.errors import AppServiceError


async def additional_service_create(
    session: AsyncSession,
    payload: AdditionalServiceCreate,
) -> AdditionalServiceRead:
    service = AdditionalService(**payload.model_dump())
    session.add(service)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError("Не удалось создать услугу (возможно, такое имя уже существует)", 400) from exc
    await session.refresh(service)
    return AdditionalServiceRead.model_validate(service)


async def additional_service_list(
    session: AsyncSession,
    *,
    limit: int = 100,
    offset: int = 0,
) -> list[AdditionalServiceRead]:
    services = await list_additional_services(session, limit=limit, offset=offset)
    return [AdditionalServiceRead.model_validate(item) for item in services]


async def additional_service_detail(session: AsyncSession, service_id: int) -> AdditionalServiceRead:
    service = await get_additional_service(session, service_id)
    if service is None:
        raise AppServiceError("AdditionalService не найден", 404)
    return AdditionalServiceRead.model_validate(service)


async def additional_service_update(
    session: AsyncSession,
    service_id: int,
    payload: AdditionalServiceUpdate,
) -> AdditionalServiceRead:
    service = await get_additional_service(session, service_id)
    if service is None:
        raise AppServiceError("AdditionalService не найден", 404)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(service, key, value)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError("Не удалось обновить услугу", 400) from exc
    await session.refresh(service)
    return AdditionalServiceRead.model_validate(service)


async def additional_service_delete(session: AsyncSession, service_id: int) -> None:
    service = await get_additional_service(session, service_id)
    if service is None:
        raise AppServiceError("AdditionalService не найден", 404)
    await session.delete(service)
    await session.commit()


__all__ = [
    "additional_service_create",
    "additional_service_delete",
    "additional_service_detail",
    "additional_service_list",
    "additional_service_update",
]


