from typing import Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from dependencies import get_db_session, require_staff_roles, swagger_bearer_auth
from models.enum import UserRole
from schemas.person import PersonCreate, PersonFullRead, PersonRead, PersonUpdate
from schemas.photo import PhotoRead, PhotoUpdate
from service.errors import AppServiceError
from service.photos import (
    build_photo_url,
    delete_person_photo,
    get_person_photos,
    update_person_photo,
    upload_person_photo,
)
from service.persons import (
    create_person,
    get_person_full,
    list_client_persons,
    list_employee_persons,
    list_persons,
    update_person,
)


router = APIRouter(
    prefix="/persons",
    tags=["persons"],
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
    response_model=PersonRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(require_staff_roles(UserRole.admin, UserRole.manager)),
    ],
)
async def create_person_endpoint(
    payload: PersonCreate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        person = await create_person(session, payload)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
    return PersonRead.model_validate(person)


@router.get(
    "",
    response_model=list[PersonFullRead],
    dependencies=[
        Depends(
            require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)
        ),
    ],
)
async def list_persons_endpoint(
    session: AsyncSession = Depends(get_db_session),
    kind: Literal["all", "employee", "client"] = Query(default="all"),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
):
    persons = await list_persons(
        session,
        kind=kind,
        limit=limit,
        offset=offset,
    )
    return [PersonFullRead.model_validate(person) for person in persons]


@router.get(
    "/employees",
    response_model=list[PersonFullRead],
    dependencies=[
        Depends(
            require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)
        ),
    ],
)
async def list_employee_persons_endpoint(
    session: AsyncSession = Depends(get_db_session),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
):
    persons = await list_employee_persons(session, limit=limit, offset=offset)
    return [PersonFullRead.model_validate(person) for person in persons]


@router.get(
    "/clients",
    response_model=list[PersonFullRead],
    dependencies=[
        Depends(
            require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)
        ),
    ],
)
async def list_client_persons_endpoint(
    session: AsyncSession = Depends(get_db_session),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
):
    persons = await list_client_persons(session, limit=limit, offset=offset)
    return [PersonFullRead.model_validate(person) for person in persons]


@router.get(
    "/{person_id}",
    response_model=PersonFullRead,
    dependencies=[
        Depends(
            require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)
        ),
    ],
)
async def get_person_endpoint(
    person_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        person = await get_person_full(session, person_id)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
    return PersonFullRead.model_validate(person)


@router.patch(
    "/{person_id}",
    response_model=PersonRead,
    dependencies=[
        Depends(require_staff_roles(UserRole.admin, UserRole.manager)),
    ],
)
async def update_person_endpoint(
    person_id: int,
    payload: PersonUpdate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        person = await update_person(session, person_id, payload)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
    return PersonRead.model_validate(person)


@router.post(
    "/{person_id}/photos",
    response_model=PhotoRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)),
    ],
)
async def upload_person_photo_endpoint(
    person_id: int,
    file: UploadFile = File(...),
    is_main: bool = Form(default=False),
    description: str | None = Form(default=None),
    session: AsyncSession = Depends(get_db_session),
):
    try:
        photo = await upload_person_photo(
            session,
            person_id=person_id,
            upload=file,
            is_main=is_main,
            description=description,
        )
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    return _to_photo_read(photo)


@router.get(
    "/{person_id}/photos",
    response_model=list[PhotoRead],
    dependencies=[
        Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)),
    ],
)
async def list_person_photos_endpoint(
    person_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        photos = await get_person_photos(session, person_id)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    return [_to_photo_read(photo) for photo in photos]


@router.patch(
    "/{person_id}/photos/{photo_id}",
    response_model=PhotoRead,
    dependencies=[
        Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)),
    ],
)
async def update_person_photo_endpoint(
    person_id: int,
    photo_id: int,
    payload: PhotoUpdate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        photo = await update_person_photo(
            session,
            person_id=person_id,
            photo_id=photo_id,
            is_main=payload.is_main,
            description=payload.description,
        )
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    return _to_photo_read(photo)


@router.delete(
    "/{person_id}/photos/{photo_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[
        Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)),
    ],
)
async def delete_person_photo_endpoint(
    person_id: int,
    photo_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        await delete_person_photo(
            session,
            person_id=person_id,
            photo_id=photo_id,
        )
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc



