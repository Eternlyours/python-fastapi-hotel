from __future__ import annotations

from crud.users import (
    get_user_with_person_employee_by_id,
    get_user_with_person_employee_by_username,
)
from service.auth import authenticate_staff, get_active_staff_user_by_id
from service.users import create_staff_user, users_count


# Совместимость со старыми импортами из auth.service.
__all__ = (
    "get_user_with_person_employee_by_id",
    "get_user_with_person_employee_by_username",
    "create_staff_user",
    "authenticate_staff",
    "get_active_staff_user_by_id",
    "users_count",
)



