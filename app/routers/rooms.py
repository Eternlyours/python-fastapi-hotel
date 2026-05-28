from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from dependencies import get_db_session, require_staff_roles, swagger_bearer_auth
from models.enum import UserRole
from schemas.photo import PhotoRead, PhotoUpdate
from schemas.room import RoomCreate, RoomRead, RoomReadFull, RoomUpdate
from service.errors import AppServiceError
from service.rooms import room_create, room_delete, room_detail, room_list, room_update
from service.photos import (
    build_photo_url,
    delete_room_photo,
    get_room_photos,
    update_room_photo,
    upload_room_photo,
)


router = APIRouter(
    prefix="/rooms",
    tags=["rooms"],
    dependencies=[Depends(swagger_bearer_auth)],
)


def _to_photo_read(photo) -> PhotoRead:
    return PhotoRead(
        id=photo.id,
        person_id=photo.person_id,
        room_id=photo.room_id,
        file_name=photo.file_name,
        file_path=photo.file_path,
        url=build_photo_url(photo.file_path),
        is_main=photo.is_main,
        description=photo.description,
        uploaded_at=photo.uploaded_at,
    )


@router.post(
    "",
    response_model=RoomRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def create_room_endpoint(payload: RoomCreate, session: AsyncSession = Depends(get_db_session)):
    try:
        return await room_create(session, payload)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.get(
    "",
    response_model=list[RoomReadFull],
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def list_rooms_endpoint(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    session: AsyncSession = Depends(get_db_session),
):
    return await room_list(session, limit=limit, offset=offset)


@router.get(
    "/{room_id}",
    response_model=RoomReadFull,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def get_room_endpoint(room_id: int, session: AsyncSession = Depends(get_db_session)):
    try:
        return await room_detail(session, room_id)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.patch(
    "/{room_id}",
    response_model=RoomRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def update_room_endpoint(room_id: int, payload: RoomUpdate, session: AsyncSession = Depends(get_db_session)):
    try:
        return await room_update(session, room_id, payload)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.delete(
    "/{room_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def delete_room_endpoint(room_id: int, session: AsyncSession = Depends(get_db_session)):
    try:
        await room_delete(session, room_id)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.post(
    "/{room_id}/photos",
    response_model=PhotoRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def upload_room_photo_endpoint(
    room_id: int,
    file: UploadFile = File(...),
    is_main: bool = Form(default=False),
    description: str | None = Form(default=None),
    session: AsyncSession = Depends(get_db_session),
):
    try:
        photo = await upload_room_photo(
            session,
            room_id=room_id,
            upload=file,
            is_main=is_main,
            description=description,
        )
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    return _to_photo_read(photo)


@router.get(
    "/{room_id}/photos",
    response_model=list[PhotoRead],
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def list_room_photos_endpoint(
    room_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        photos = await get_room_photos(session, room_id)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    return [_to_photo_read(photo) for photo in photos]


@router.patch(
    "/{room_id}/photos/{photo_id}",
    response_model=PhotoRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def update_room_photo_endpoint(
    room_id: int,
    photo_id: int,
    payload: PhotoUpdate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        photo = await update_room_photo(
            session,
            room_id=room_id,
            photo_id=photo_id,
            is_main=payload.is_main,
            description=payload.description,
        )
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    return _to_photo_read(photo)


@router.delete(
    "/{room_id}/photos/{photo_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def delete_room_photo_endpoint(
    room_id: int,
    photo_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        await delete_room_photo(
            session,
            room_id=room_id,
            photo_id=photo_id,
        )
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


