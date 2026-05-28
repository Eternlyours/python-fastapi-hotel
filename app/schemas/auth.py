from typing import Literal

from pydantic import BaseModel, Field

from .person import PersonRead
from .photo import PhotoRead
from .user import UserRead


StaffRoleCode = Literal["admin", "manager", "employee"]


class StaffLoginRequest(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    password: str


class StaffLoginResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserRead


class StaffRefreshRequest(BaseModel):
    refresh_token: str


class StaffRefreshResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class StaffCreateUserRequest(BaseModel):
    person_id: int | None = Field(default=None, gt=0)
    username: str = Field(min_length=3, max_length=50)
    password: str
    role: StaffRoleCode


class StaffContextResponse(BaseModel):
    user_id: int
    person_id: int
    employee_id: int
    role: str
    username: str


class StaffProfileResponse(BaseModel):
    user: UserRead
    person: PersonRead
    photos: list[PhotoRead] = Field(default_factory=list)


class StaffProfileUpdateRequest(BaseModel):
    username: str | None = Field(default=None, min_length=3, max_length=50)
    password: str | None = None
    last_name: str | None = Field(default=None, max_length=100)
    first_name: str | None = Field(default=None, max_length=100)
    middle_name: str | None = Field(default=None, max_length=100)
    passport_number: str | None = Field(default=None, max_length=30)
    phone: str | None = Field(default=None, max_length=30)



