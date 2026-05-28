from datetime import datetime

from pydantic import BaseModel, Field

from .base import Schema


class PhotoRead(Schema):
    id: int
    person_id: int | None = None
    room_id: int | None = None
    file_name: str
    file_path: str
    url: str
    is_main: bool
    description: str | None = None
    uploaded_at: datetime


class PhotoUpdate(BaseModel):
    is_main: bool | None = None
    description: str | None = Field(default=None, max_length=255)



