from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from dependencies import get_db_session, require_staff_roles
from models.enum import UserRole
from schemas.client import ClientCreate, ClientUpdate
from schemas.master_data import ClientReadDetailed
from service.errors import AppServiceError
from service.clients import client_create, client_delete, client_detail, client_list, client_update

from routers.common import raise_service_error

router = APIRouter()


@router.post(
    "/clients",
    response_model=ClientReadDetailed,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def create_client_endpoint(payload: ClientCreate, session: AsyncSession = Depends(get_db_session)):
    try:
        return await client_create(session, payload)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.get(
    "/clients",
    response_model=list[ClientReadDetailed],
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def list_clients_endpoint(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    session: AsyncSession = Depends(get_db_session),
):
    return await client_list(session, limit=limit, offset=offset)


@router.get(
    "/clients/{client_id}",
    response_model=ClientReadDetailed,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def get_client_endpoint(client_id: int, session: AsyncSession = Depends(get_db_session)):
    try:
        return await client_detail(session, client_id)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.patch(
    "/clients/{client_id}",
    response_model=ClientReadDetailed,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def update_client_endpoint(client_id: int, payload: ClientUpdate, session: AsyncSession = Depends(get_db_session)):
    try:
        return await client_update(session, client_id, payload)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.delete(
    "/clients/{client_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def delete_client_endpoint(client_id: int, session: AsyncSession = Depends(get_db_session)):
    try:
        await client_delete(session, client_id)
    except AppServiceError as exc:
        raise_service_error(exc)




