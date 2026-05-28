from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from dependencies import get_db_session, require_staff_roles
from models.enum import UserRole
from schemas.employee import (
    EmployeeCreate,
    EmployeeFireRequest,
    EmployeeHireRequest,
    EmployeeUpdate,
)
from schemas.master_data import EmployeeReadDetailed
from service.errors import AppServiceError
from service.employees import (
    employee_create,
    employee_delete,
    employee_detail,
    employee_fire,
    employee_hire,
    employee_list,
    employee_update,
)

from routers.common import raise_service_error

router = APIRouter()


@router.post(
    "/employees",
    response_model=EmployeeReadDetailed,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def create_employee_endpoint(payload: EmployeeCreate, session: AsyncSession = Depends(get_db_session)):
    try:
        return await employee_create(session, payload)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.get(
    "/employees",
    response_model=list[EmployeeReadDetailed],
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def list_employees_endpoint(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    session: AsyncSession = Depends(get_db_session),
):
    return await employee_list(session, limit=limit, offset=offset)


@router.get(
    "/employees/{employee_id}",
    response_model=EmployeeReadDetailed,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def get_employee_endpoint(employee_id: int, session: AsyncSession = Depends(get_db_session)):
    try:
        return await employee_detail(session, employee_id)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.patch(
    "/employees/{employee_id}",
    response_model=EmployeeReadDetailed,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def update_employee_endpoint(
    employee_id: int,
    payload: EmployeeUpdate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await employee_update(session, employee_id, payload)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.delete(
    "/employees/{employee_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def delete_employee_endpoint(employee_id: int, session: AsyncSession = Depends(get_db_session)):
    try:
        await employee_delete(session, employee_id)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.post(
    "/employees/{employee_id}/hire",
    response_model=EmployeeReadDetailed,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def hire_employee_endpoint(
    employee_id: int,
    payload: EmployeeHireRequest,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await employee_hire(session, employee_id, payload)
    except AppServiceError as exc:
        raise_service_error(exc)


@router.post(
    "/employees/{employee_id}/fire",
    response_model=EmployeeReadDetailed,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def fire_employee_endpoint(
    employee_id: int,
    payload: EmployeeFireRequest,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await employee_fire(session, employee_id, payload)
    except AppServiceError as exc:
        raise_service_error(exc)




