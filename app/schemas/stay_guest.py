from pydantic import BaseModel, Field

from .base import Schema
from .client import ClientReadFull
from .enums import GuestType


class StayGuestBase(BaseModel):
    client_id: int = Field(gt=0)
    guest_type: GuestType = GuestType.additional


class StayGuestCreate(StayGuestBase):
    pass


class StayGuestUpdate(BaseModel):
    guest_type: GuestType | None = None


class StayGuestRead(StayGuestBase, Schema):
    id: int
    stay_id: int


class StayGuestReadFull(StayGuestRead):
    client: ClientReadFull



