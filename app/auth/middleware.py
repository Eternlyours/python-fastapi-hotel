from __future__ import annotations

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from auth.security import STAFF_ROLES, StaffAuthContext, verify_access_token
from auth.service import get_user_with_person_employee_by_id
from settings import db_settings


class AuthTokenMiddleware(BaseHTTPMiddleware):
    """
    Middleware для защищенного раздела API.

    Правила:
    - Для /api/v1/users/**, /api/v1/persons/**, /api/v1/rooms/**, /api/v1/bookings/**, /api/v1/stays/**, /api/v1/invoices/**, /api/v1/reports/** и /api/v1/auth/me обязателен Bearer-токен.
    - Исключения без токена: /api/v1/auth/login, /api/v1/auth/refresh и /api/v1/auth/bootstrap.
    - Доступ разрешен только активным сотрудникам с ролями staff.
    """

    protected_prefixes = (
        "/api/v1/users",
        "/api/v1/persons",
        "/api/v1/rooms",
        "/api/v1/room-services",
        "/api/v1/cities",
        "/api/v1/floors",
        "/api/v1/room-types",
        "/api/v1/additional-services",
        "/api/v1/clients",
        "/api/v1/employees",
        "/api/v1/cleaning-schedules",
        "/api/v1/bookings",
        "/api/v1/stays",
        "/api/v1/invoices",
        "/api/v1/reports",
    )
    protected_exact_paths = {
        "/api/v1/auth/me",
        "/api/v1/auth/profile",
    }
    excluded_paths = {
        "/api/v1/auth/login",
        "/api/v1/auth/refresh",
        "/api/v1/auth/bootstrap",
    }

    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        if request.method == "OPTIONS":
            return await call_next(request)

        is_protected = path.startswith(self.protected_prefixes) or path in self.protected_exact_paths
        if not is_protected or path in self.excluded_paths:
            return await call_next(request)

        auth_header = request.headers.get("Authorization", "")
        token = self._extract_bearer_token(auth_header)
        if token is None:
            return JSONResponse(
                status_code=401,
                content={"detail": "Не передан Bearer-токен авторизации"},
            )

        user_id = verify_access_token(token)
        if user_id is None:
            return JSONResponse(
                status_code=401,
                content={"detail": "Токен недействителен или истек"},
            )

        async with db_settings.session_factory() as session:
            user = await get_user_with_person_employee_by_id(session, user_id)

        if user is None or not user.is_active:
            return JSONResponse(
                status_code=401,
                content={"detail": "Пользователь не найден или неактивен"},
            )

        if user.person is None or user.person.employee is None:
            return JSONResponse(
                status_code=403,
                content={"detail": "Доступ разрешен только сотрудникам"},
            )

        if user.role not in STAFF_ROLES:
            return JSONResponse(
                status_code=403,
                content={"detail": "Недостаточно прав для защищенного раздела"},
            )

        employee = user.person.employee
        if not employee.is_active:
            return JSONResponse(
                status_code=403,
                content={"detail": "Сотрудник неактивен"},
            )

        request.state.staff = StaffAuthContext(
            user_id=user.id,
            person_id=user.person_id,
            employee_id=employee.id,
            role=user.role,
            username=user.username,
        )
        return await call_next(request)

    @staticmethod
    def _extract_bearer_token(header_value: str) -> str | None:
        if not header_value:
            return None
        token_type, _, token = header_value.partition(" ")
        if token_type.lower() != "bearer" or not token:
            return None
        return token.strip()



