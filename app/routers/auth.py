from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from auth.security import create_access_token, create_refresh_token, verify_refresh_token
from dependencies import get_auth_db_session, get_current_staff
from schemas.auth import (
    StaffContextResponse,
    StaffCreateUserRequest,
    StaffLoginRequest,
    StaffLoginResponse,
    StaffProfileResponse,
    StaffProfileUpdateRequest,
    StaffRefreshRequest,
    StaffRefreshResponse,
)
from schemas.person import PersonRead
from schemas.photo import PhotoRead
from schemas.user import UserRead
from service.errors import AppServiceError
from service.auth import (
    authenticate_staff,
    bootstrap_first_admin,
    get_active_staff_user_by_id,
    update_staff_profile,
)
from service.photos import build_photo_url, get_person_photos


router = APIRouter(prefix="/auth", tags=["auth"])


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


@router.post("/login", response_model=StaffLoginResponse)
async def staff_login(
    payload: StaffLoginRequest,
    session: AsyncSession = Depends(get_auth_db_session),
):
    user = await authenticate_staff(
        session,
        username=payload.username,
        password=payload.password,
    )
    if user is None:
        raise HTTPException(status_code=401, detail="Неверный логин или пароль")

    token = create_access_token(user.id)
    refresh_token = create_refresh_token(user.id)
    return StaffLoginResponse(
        access_token=token,
        refresh_token=refresh_token,
        user=UserRead.model_validate(user),
    )


@router.post("/refresh", response_model=StaffRefreshResponse)
async def refresh_staff_access_token(
    payload: StaffRefreshRequest,
    session: AsyncSession = Depends(get_auth_db_session),
):
    user_id = verify_refresh_token(payload.refresh_token)
    if user_id is None:
        raise HTTPException(status_code=401, detail="Refresh-токен недействителен или истек")

    user = await get_active_staff_user_by_id(session, user_id=user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="Пользователь не найден или неактивен")

    return StaffRefreshResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
    )


@router.get("/me", response_model=StaffContextResponse)
async def staff_me(staff=Depends(get_current_staff)):
    return StaffContextResponse(
        user_id=staff.user_id,
        person_id=staff.person_id,
        employee_id=staff.employee_id,
        role=staff.role.name,
        username=staff.username,
    )


@router.get("/profile", response_model=StaffProfileResponse)
async def get_staff_profile(
    staff=Depends(get_current_staff),
    session: AsyncSession = Depends(get_auth_db_session),
):
    user = await get_active_staff_user_by_id(session, user_id=staff.user_id)
    if user is None or user.person is None:
        raise HTTPException(status_code=404, detail="Профиль сотрудника не найден")

    photos = await get_person_photos(session, user.person.id)
    return StaffProfileResponse(
        user=UserRead.model_validate(user),
        person=PersonRead.model_validate(user.person),
        photos=[_to_photo_read(photo) for photo in photos],
    )


@router.patch("/profile", response_model=StaffProfileResponse)
async def update_staff_profile_endpoint(
    payload: StaffProfileUpdateRequest,
    staff=Depends(get_current_staff),
    session: AsyncSession = Depends(get_auth_db_session),
):
    try:
        user = await update_staff_profile(
            session,
            user_id=staff.user_id,
            payload=payload,
        )
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if user.person is None:
        raise HTTPException(status_code=404, detail="Профиль сотрудника не найден")

    photos = await get_person_photos(session, user.person.id)
    return StaffProfileResponse(
        user=UserRead.model_validate(user),
        person=PersonRead.model_validate(user.person),
        photos=[_to_photo_read(photo) for photo in photos],
    )


@router.post("/bootstrap", response_model=UserRead)
async def bootstrap_first_admin_endpoint(
    payload: StaffCreateUserRequest,
    session: AsyncSession = Depends(get_auth_db_session),
):
    try:
        user = await bootstrap_first_admin(
            session,
            person_id=payload.person_id,
            username=payload.username,
            password=payload.password,
            role_code=payload.role,
        )
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    return UserRead.model_validate(user)



