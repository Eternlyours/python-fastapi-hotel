from datetime import date

from pydantic import Field

from .base import Schema
from .city import CityRead
from .cleaning_schedule import CleaningScheduleRead, CleaningScheduleReadFull
from .client import ClientRead
from .employee import EmployeeRead
from .enums import StayStatus
from .floor import FloorRead
from .hotel_read import ClientReadWithPhotos, PersonReadWithPhotos
from .room import RoomRead, RoomReadFull
from .room_type import RoomTypeRead


class FloorReadWithRooms(FloorRead):
    rooms: list[RoomRead] = Field(default_factory=list)


class RoomTypeReadWithRooms(RoomTypeRead):
    rooms: list[RoomRead] = Field(default_factory=list)


class ClientStayRoomBrief(Schema):
    id: int
    number: str
    floor_id: int
    room_type_id: int
    capacity: int
    daily_price: float
    phone: str | None = None
    is_active: bool


class ClientStayBrief(Schema):
    id: int
    room_id: int
    check_in_date: date
    planned_check_out_date: date | None = None
    actual_check_out_date: date | None = None
    status: StayStatus
    room: ClientStayRoomBrief


class ClientReadDetailed(ClientRead):
    person: PersonReadWithPhotos
    city: CityRead
    stay_status: StayStatus | None = None
    stays: list[ClientStayBrief] = Field(default_factory=list)


class EmployeeReadDetailed(EmployeeRead):
    person: PersonReadWithPhotos


class CleaningScheduleBasicRead(CleaningScheduleRead):
    pass


class CleaningScheduleDetailedRead(CleaningScheduleReadFull):
    pass



