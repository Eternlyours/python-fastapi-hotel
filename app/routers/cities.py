from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from dependencies import get_db_session, require_staff_roles
from models.enum import UserRole
from schemas.city import CityCreate, CityRead, CityUpdate
from service.errors import AppServiceError
from service.cities import city_create, city_delete, city_detail, city_list, city_update

from routers.common import raise_service_error

router = APIRouter()


@router.post(
    "/cities",
    response_model=CityRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def create_city_endpoint(payload: CityCreate, session: AsyncSession = Depends(get_db_session)):
    try:
        return await city_create(session, payload)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.get(
    "/cities",
    response_model=list[CityRead],
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def list_cities_endpoint(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    session: AsyncSession = Depends(get_db_session),
):
    return await city_list(session, limit=limit, offset=offset)


@router.get(
    "/cities/{city_id}",
    response_model=CityRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def get_city_endpoint(city_id: int, session: AsyncSession = Depends(get_db_session)):
    try:
        return await city_detail(session, city_id)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.patch(
    "/cities/{city_id}",
    response_model=CityRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def update_city_endpoint(city_id: int, payload: CityUpdate, session: AsyncSession = Depends(get_db_session)):
    try:
        return await city_update(session, city_id, payload)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.delete(
    "/cities/{city_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def delete_city_endpoint(city_id: int, session: AsyncSession = Depends(get_db_session)):
    try:
        await city_delete(session, city_id)
    except AppServiceError as exc:
        raise_service_error(exc)



