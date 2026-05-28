from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from dependencies import get_db_session, require_staff_roles
from models.enum import UserRole
from schemas.room_service import RoomServiceCreate, RoomServiceReadFull, RoomServiceUpdate
from service.errors import AppServiceError
from service.room_services import create_room_service, delete_room_service, update_room_service


router = APIRouter(tags=["room-services"])


@router.post(
    "/room-services",
    response_model=RoomServiceReadFull,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def create_room_service_endpoint(
    payload: RoomServiceCreate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await create_room_service(session, payload)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.patch(
    "/room-services/{room_service_id}",
    response_model=RoomServiceReadFull,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def update_room_service_endpoint(
    room_service_id: int,
    payload: RoomServiceUpdate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await update_room_service(session, room_service_id, payload)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.delete(
    "/room-services/{room_service_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def delete_room_service_endpoint(
    room_service_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        await delete_room_service(session, room_service_id)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

