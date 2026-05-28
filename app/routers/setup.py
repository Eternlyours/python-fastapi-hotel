from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from auth.security import hash_password
from auth.service import users_count
from dependencies import get_auth_db_session
from models import Employee, Person, User
from models.enum import EmployeePosition, UserRole
from schemas.setup import InitialAdminSetupRequest, InitialAdminSetupResponse
from schemas.user import UserRead


router = APIRouter(prefix="/setup", tags=["setup"])


@router.post("/initial-admin", response_model=InitialAdminSetupResponse)
async def setup_initial_admin(
    payload: InitialAdminSetupRequest,
    session: AsyncSession = Depends(get_auth_db_session),
):
    current_users = await users_count(session)
    if current_users > 0:
        raise HTTPException(
            status_code=403,
            detail="Инициализация запрещена: пользователи уже существуют",
        )

    person = Person(
        last_name=payload.last_name,
        first_name=payload.first_name,
        middle_name=payload.middle_name,
        passport_number=payload.passport_number,
        phone=payload.phone,
    )
    session.add(person)

    try:
        await session.flush()

        employee = Employee(
            person_id=person.id,
            position=EmployeePosition.administrator,
            is_active=True,
            hired_at=date.today(),
            fired_at=None,
        )
        session.add(employee)
        await session.flush()

        user = User(
            person_id=person.id,
            username=payload.username,
            password_hash=hash_password(payload.password),
            role=UserRole.admin,
            is_active=True,
        )
        session.add(user)
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise HTTPException(
            status_code=400,
            detail="Не удалось выполнить инициализацию (проверь username и паспорт)",
        ) from exc

    await session.refresh(user)
    return InitialAdminSetupResponse(user=UserRead.model_validate(user))
