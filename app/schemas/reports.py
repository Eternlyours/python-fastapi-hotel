from datetime import date

from pydantic import BaseModel, Field

from .city import CityRead
from .employee import EmployeeReadFull
from .floor import FloorRead
from .hotel_read import ClientReadWithPhotos
from .room import RoomRead


class ClientsByRoomRead(BaseModel):
    room: RoomRead
    room_capacity: int
    clients_count: int
    target_date: date
    clients: list[ClientReadWithPhotos] = Field(default_factory=list)


class ClientsByCityRead(BaseModel):
    city: CityRead
    clients_count: int
    clients: list[ClientReadWithPhotos] = Field(default_factory=list)


class CleanerByClientRead(BaseModel):
    client: ClientReadWithPhotos
    room: RoomRead
    floor: FloorRead
    cleaning_date: date
    employee: EmployeeReadFull


class RoomAvailabilityRead(BaseModel):
    room: RoomRead
    capacity: int
    occupied_places: int
    free_places: int
    is_free_room: bool


class HotelAvailabilityRead(BaseModel):
    target_date: date
    total_free_places: int
    free_rooms_count: int
    rooms: list[RoomAvailabilityRead] = Field(default_factory=list)
