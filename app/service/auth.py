from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from auth.security import STAFF_ROLES, hash_password, verify_password
from crud.users import (
    get_user_by_username,
    get_user_with_person_employee_by_id,
    get_user_with_person_employee_by_username,
)
from models import Employee, User
from schemas.auth import StaffProfileUpdateRequest
from service.errors import AppServiceError
from service.users import create_staff_user, resolve_staff_role, users_count


async def authenticate_staff(
    session: AsyncSession,
    *,
    username: str,
    password: str,
) -> User | None:
    user = await get_user_with_person_employee_by_username(session, username)
    if user is None:
        return None

    if not user.is_active:
        return None

    if user.person is None or user.person.employee is None:
        return None

    employee: Employee = user.person.employee
    if not employee.is_active:
        return None
    if user.role not in STAFF_ROLES:
        return None

    if not verify_password(password, user.password_hash):
        return None

    return user


async def get_active_staff_user_by_id(
    session: AsyncSession,
    *,
    user_id: int,
) -> User | None:
    user = await get_user_with_person_employee_by_id(session, user_id)
    if user is None:
        return None
    if not user.is_active:
        return None
    if user.role not in STAFF_ROLES:
        return None
    if user.person is None or user.person.employee is None:
        return None
    if not user.person.employee.is_active:
        return None
    return user


async def bootstrap_first_admin(
    session: AsyncSession,
    *,
    person_id: int | None,
    username: str,
    password: str,
    role_code: str,
) -> User:
    existing_users = await users_count(session)
    if existing_users > 0:
        raise AppServiceError(
            "Bootstrap доступен только до создания первого пользователя",
            status_code=403,
        )

    if role_code != "admin":
        raise AppServiceError(
            "Первый пользователь должен быть с ролью admin",
            status_code=422,
        )

    if person_id is None:
        raise AppServiceError(
            "Для bootstrap необходимо указать person_id сотрудника",
            status_code=422,
        )

    role = resolve_staff_role(role_code)
    return await create_staff_user(
        session,
        person_id=person_id,
        username=username,
        password=password,
        role=role,
    )


async def update_staff_profile(
    session: AsyncSession,
    *,
    user_id: int,
    payload: StaffProfileUpdateRequest,
) -> User:
    user = await get_user_with_person_employee_by_id(session, user_id)
    if user is None or user.person is None:
        raise AppServiceError("Пользователь не найден", status_code=404)

    if payload.username is not None:
        username = payload.username.strip()
        if not username:
            raise AppServiceError("Логин не может быть пустым", status_code=422)
        existing_user = await get_user_by_username(session, username)
        if existing_user is not None and existing_user.id != user.id:
            raise AppServiceError("Пользователь с таким логином уже существует", status_code=400)
        user.username = username

    if payload.password is not None:
        password = payload.password.strip()
        if not password:
            raise AppServiceError("Пароль не может быть пустым", status_code=422)
        user.password_hash = hash_password(password)

    # Разрешаем сотруднику редактировать только свои персональные данные.
    if payload.last_name is not None:
        user.person.last_name = payload.last_name
    if payload.first_name is not None:
        user.person.first_name = payload.first_name
    if payload.middle_name is not None:
        user.person.middle_name = payload.middle_name
    if payload.passport_number is not None:
        user.person.passport_number = payload.passport_number
    if payload.phone is not None:
        user.person.phone = payload.phone

    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError(
            "Не удалось обновить профиль (проверьте уникальность логина и паспорта)",
            status_code=400,
        ) from exc

    await session.refresh(user)
    return user
