from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from dependencies import get_db_session, require_staff_roles
from models.enum import UserRole
from schemas.additional_service import AdditionalServiceCreate, AdditionalServiceRead, AdditionalServiceUpdate
from service.errors import AppServiceError
from service.additional_services import (
    additional_service_create,
    additional_service_delete,
    additional_service_detail,
    additional_service_list,
    additional_service_update,
)

from routers.common import raise_service_error

router = APIRouter()


@router.post(
    "/additional-services",
    response_model=AdditionalServiceRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def create_additional_service_endpoint(payload: AdditionalServiceCreate, session: AsyncSession = Depends(get_db_session)):
    try:
        return await additional_service_create(session, payload)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.get(
    "/additional-services",
    response_model=list[AdditionalServiceRead],
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def list_additional_services_endpoint(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    session: AsyncSession = Depends(get_db_session),
):
    return await additional_service_list(session, limit=limit, offset=offset)


@router.get(
    "/additional-services/{service_id}",
    response_model=AdditionalServiceRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def get_additional_service_endpoint(service_id: int, session: AsyncSession = Depends(get_db_session)):
    try:
        return await additional_service_detail(session, service_id)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.patch(
    "/additional-services/{service_id}",
    response_model=AdditionalServiceRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def update_additional_service_endpoint(
    service_id: int,
    payload: AdditionalServiceUpdate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await additional_service_update(session, service_id, payload)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.delete(
    "/additional-services/{service_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def delete_additional_service_endpoint(service_id: int, session: AsyncSession = Depends(get_db_session)):
    try:
        await additional_service_delete(session, service_id)
    except AppServiceError as exc:
        raise_service_error(exc)




