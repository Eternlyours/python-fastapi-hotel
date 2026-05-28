from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from auth.security import hash_password
from crud.users import (
    get_person_with_user_employee_by_id,
    get_user_by_username,
    users_count as users_count_crud,
)
from models import User
from models.enum import UserRole
from service.errors import AppServiceError


ROLE_MAP = {
    "admin": UserRole.admin,
    "manager": UserRole.manager,
    "employee": UserRole.employee,
}


def resolve_staff_role(role_code: str) -> UserRole:
    role = ROLE_MAP.get(role_code)
    if role is None:
        raise AppServiceError("Неизвестная роль сотрудника", status_code=422)
    return role


async def create_staff_user(
    session: AsyncSession,
    *,
    person_id: int | None,
    username: str,
    password: str,
    role: UserRole,
) -> User:
    existing_by_username = await get_user_by_username(session, username)
    if existing_by_username is not None:
        raise AppServiceError(
            "Пользователь с таким username уже существует",
            status_code=400,
        )

    if person_id is not None:
        person = await get_person_with_user_employee_by_id(session, person_id)
        if person is None:
            raise AppServiceError("Указанный person не найден", status_code=400)

        if person.user is not None:
            raise AppServiceError(
                "Для этого person уже существует учетная запись User",
                status_code=400,
            )

        if person.employee is None:
            raise AppServiceError(
                "Для person не найден сотрудник Employee",
                status_code=400,
            )

        if not person.employee.is_active:
            raise AppServiceError(
                "Нельзя создать учетную запись для неактивного сотрудника",
                status_code=400,
            )

    user = User(
        person_id=person_id,
        username=username,
        password_hash=hash_password(password),
        role=role,
        is_active=True,
    )
    session.add(user)

    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError(
            "Не удалось создать пользователя (проверьте уникальность username и person_id)",
            status_code=400,
        ) from exc

    await session.refresh(user)
    return user


async def users_count(session: AsyncSession) -> int:
    return await users_count_crud(session)



