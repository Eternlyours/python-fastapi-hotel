from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from dependencies import get_db_session, require_staff_roles
from models.enum import UserRole
from schemas.floor import FloorCreate, FloorRead, FloorUpdate
from schemas.master_data import FloorReadWithRooms
from service.errors import AppServiceError
from service.floors import floor_create, floor_delete, floor_detail, floor_list, floor_update

from routers.common import raise_service_error

router = APIRouter()


@router.post(
    "/floors",
    response_model=FloorRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def create_floor_endpoint(payload: FloorCreate, session: AsyncSession = Depends(get_db_session)):
    try:
        return await floor_create(session, payload)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.get(
    "/floors",
    response_model=list[FloorReadWithRooms],
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def list_floors_endpoint(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    session: AsyncSession = Depends(get_db_session),
):
    return await floor_list(session, limit=limit, offset=offset)


@router.get(
    "/floors/{floor_id}",
    response_model=FloorReadWithRooms,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def get_floor_endpoint(floor_id: int, session: AsyncSession = Depends(get_db_session)):
    try:
        return await floor_detail(session, floor_id)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.patch(
    "/floors/{floor_id}",
    response_model=FloorRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def update_floor_endpoint(floor_id: int, payload: FloorUpdate, session: AsyncSession = Depends(get_db_session)):
    try:
        return await floor_update(session, floor_id, payload)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.delete(
    "/floors/{floor_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def delete_floor_endpoint(floor_id: int, session: AsyncSession = Depends(get_db_session)):
    try:
        await floor_delete(session, floor_id)
    except AppServiceError as exc:
        raise_service_error(exc)




