from typing import AsyncGenerator

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from auth.security import StaffAuthContext
from models.enum import UserRole
from settings import db_settings


# Схема Bearer-аутентификации для Swagger UI.
# Нужна, чтобы в документации появилась кнопка Authorize.
swagger_bearer_scheme = HTTPBearer(auto_error=False)


async def get_db_session() -> AsyncGenerator[AsyncSession, None]:
    # FastAPI supports async-generator dependencies for proper cleanup.
    async for session in db_settings.session_getter():
        yield session


async def get_auth_db_session() -> AsyncGenerator[AsyncSession, None]:
    """
    Dedicated DB session for auth-related dependencies.

    FastAPI caches dependencies per-request. If auth and endpoint logic share the same
    AsyncSession instance, any DB access during auth can auto-begin a transaction,
    which then makes endpoint-level `session.begin()` scopes fail with:
    "A transaction is already begun on this Session."
    """
    async for session in db_settings.session_getter():
        yield session


def get_current_staff(request: Request) -> StaffAuthContext:
    staff = getattr(request.state, "staff", None)
    if staff is None:
        raise HTTPException(status_code=401, detail="Пользователь не авторизован")
    return staff


def require_staff_roles(*roles: UserRole):
    def _checker(staff: StaffAuthContext = Depends(get_current_staff)):
        if staff.role not in roles:
            raise HTTPException(status_code=403, detail="Недостаточно прав")
        return staff

    return _checker


def swagger_bearer_auth(
    credentials: HTTPAuthorizationCredentials | None = Depends(
        swagger_bearer_scheme
    ),
) -> HTTPAuthorizationCredentials | None:
    # Фактическую проверку выполняет middleware, здесь только интеграция со Swagger.
    return credentials



