from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from crud.cities import get_city, list_cities
from models import City
from schemas.city import CityCreate, CityRead, CityUpdate
from service.errors import AppServiceError


async def city_create(session: AsyncSession, payload: CityCreate) -> CityRead:
    city = City(name=payload.name)
    session.add(city)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError("Не удалось создать город (возможно, такое имя уже существует)", 400) from exc
    await session.refresh(city)
    return CityRead.model_validate(city)


async def city_list(session: AsyncSession, *, limit: int = 100, offset: int = 0) -> list[CityRead]:
    return [CityRead.model_validate(item) for item in await list_cities(session, limit=limit, offset=offset)]


async def city_detail(session: AsyncSession, city_id: int) -> CityRead:
    city = await get_city(session, city_id)
    if city is None:
        raise AppServiceError("City не найден", 404)
    return CityRead.model_validate(city)


async def city_update(session: AsyncSession, city_id: int, payload: CityUpdate) -> CityRead:
    city = await get_city(session, city_id)
    if city is None:
        raise AppServiceError("City не найден", 404)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(city, key, value)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError("Не удалось обновить город (возможно, такое имя уже существует)", 400) from exc
    await session.refresh(city)
    return CityRead.model_validate(city)


async def city_delete(session: AsyncSession, city_id: int) -> None:
    city = await get_city(session, city_id)
    if city is None:
        raise AppServiceError("City не найден", 404)
    await session.delete(city)
    await session.commit()


__all__ = ["city_create", "city_delete", "city_detail", "city_list", "city_update"]


