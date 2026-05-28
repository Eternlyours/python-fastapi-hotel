from pydantic import BaseModel, Field

from .user import UserRead


class InitialAdminSetupRequest(BaseModel):
    username: str = Field(default="admin", min_length=1, max_length=50)
    password: str = Field(default="admin")
    last_name: str = Field(default="Администратор", max_length=100)
    first_name: str = Field(default="Системный", max_length=100)
    middle_name: str | None = Field(default=None, max_length=100)
    passport_number: str = Field(max_length=30)
    phone: str = Field(max_length=30)


class InitialAdminSetupResponse(BaseModel):
    user: UserRead



