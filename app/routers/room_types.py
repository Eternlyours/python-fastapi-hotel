from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from dependencies import get_db_session, require_staff_roles
from models.enum import UserRole
from schemas.master_data import RoomTypeReadWithRooms
from schemas.room_type import RoomTypeCreate, RoomTypeRead, RoomTypeUpdate
from service.errors import AppServiceError
from service.room_types import (
    room_type_create,
    room_type_delete,
    room_type_detail,
    room_type_list,
    room_type_update,
)

from routers.common import raise_service_error

router = APIRouter()


@router.post(
    "/room-types",
    response_model=RoomTypeRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def create_room_type_endpoint(payload: RoomTypeCreate, session: AsyncSession = Depends(get_db_session)):
    try:
        return await room_type_create(session, payload)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.get(
    "/room-types",
    response_model=list[RoomTypeReadWithRooms],
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def list_room_types_endpoint(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    session: AsyncSession = Depends(get_db_session),
):
    return await room_type_list(session, limit=limit, offset=offset)


@router.get(
    "/room-types/{room_type_id}",
    response_model=RoomTypeReadWithRooms,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def get_room_type_endpoint(room_type_id: int, session: AsyncSession = Depends(get_db_session)):
    try:
        return await room_type_detail(session, room_type_id)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.patch(
    "/room-types/{room_type_id}",
    response_model=RoomTypeRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def update_room_type_endpoint(
    room_type_id: int,
    payload: RoomTypeUpdate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await room_type_update(session, room_type_id, payload)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.delete(
    "/room-types/{room_type_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def delete_room_type_endpoint(room_type_id: int, session: AsyncSession = Depends(get_db_session)):
    try:
        await room_type_delete(session, room_type_id)
    except AppServiceError as exc:
        raise_service_error(exc)




