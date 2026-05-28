from datetime import date

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from dependencies import get_db_session, require_staff_roles
from models.enum import UserRole
from routers.common import raise_service_error
from schemas.cleaning_schedule import (
    CleaningScheduleCreate,
    CleaningScheduleTemporaryChangeCreate,
    CleaningScheduleUpdate,
    ClientCleaningByDateRead,
)
from schemas.master_data import CleaningScheduleDetailedRead
from service.cleaning_schedules import (
    apply_temporary_cleaning_change,
    cleaning_schedule_create,
    cleaning_schedule_delete,
    cleaning_schedule_detail,
    cleaning_schedule_list,
    cleaning_schedule_update,
    get_client_room_cleaners_on_date,
)
from service.errors import AppServiceError

router = APIRouter()


@router.post(
    "/cleaning-schedules",
    response_model=CleaningScheduleDetailedRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def create_cleaning_schedule_endpoint(
    payload: CleaningScheduleCreate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await cleaning_schedule_create(session, payload)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.get(
    "/cleaning-schedules",
    response_model=list[CleaningScheduleDetailedRead],
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def list_cleaning_schedules_endpoint(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    employee_id: int | None = Query(default=None, ge=1),
    floor_id: int | None = Query(default=None, ge=1),
    target_date: date | None = Query(default=None),
    session: AsyncSession = Depends(get_db_session),
):
    return await cleaning_schedule_list(
        session,
        limit=limit,
        offset=offset,
        employee_id=employee_id,
        floor_id=floor_id,
        target_date=target_date,
    )


@router.post(
    "/cleaning-schedules/temporary-change",
    response_model=list[CleaningScheduleDetailedRead],
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def apply_temporary_cleaning_change_endpoint(
    payload: CleaningScheduleTemporaryChangeCreate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await apply_temporary_cleaning_change(session, payload)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.get(
    "/cleaning-schedules/client-room-cleaners",
    response_model=ClientCleaningByDateRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def get_client_room_cleaners_on_date_endpoint(
    client_id: int | None = Query(default=None, ge=1),
    room_id: int | None = Query(default=None, ge=1),
    target_date: date = Query(),
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await get_client_room_cleaners_on_date(
            session,
            client_id=client_id,
            room_id=room_id,
            target_date=target_date,
        )
    except AppServiceError as exc:
        raise_service_error(exc)


@router.get(
    "/cleaning-schedules/{cleaning_schedule_id}",
    response_model=CleaningScheduleDetailedRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def get_cleaning_schedule_endpoint(
    cleaning_schedule_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await cleaning_schedule_detail(session, cleaning_schedule_id)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.patch(
    "/cleaning-schedules/{cleaning_schedule_id}",
    response_model=CleaningScheduleDetailedRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def update_cleaning_schedule_endpoint(
    cleaning_schedule_id: int,
    payload: CleaningScheduleUpdate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await cleaning_schedule_update(session, cleaning_schedule_id, payload)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.delete(
    "/cleaning-schedules/{cleaning_schedule_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def delete_cleaning_schedule_endpoint(
    cleaning_schedule_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        await cleaning_schedule_delete(session, cleaning_schedule_id)
    except AppServiceError as exc:
        raise_service_error(exc)
