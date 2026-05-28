from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from dependencies import get_db_session, require_staff_roles, swagger_bearer_auth
from models.enum import UserRole
from schemas.auth import StaffCreateUserRequest
from schemas.user import UserRead
from service.errors import AppServiceError
from service.users import create_staff_user, resolve_staff_role


router = APIRouter(
    prefix="/users",
    tags=["users"],
    dependencies=[Depends(swagger_bearer_auth)],
)


@router.post(
    "",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_staff_roles(UserRole.admin))],
)
async def create_user_for_employee(
    payload: StaffCreateUserRequest,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        user = await create_staff_user(
            session,
            person_id=payload.person_id,
            username=payload.username,
            password=payload.password,
            role=resolve_staff_role(payload.role),
        )
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    return UserRead.model_validate(user)



