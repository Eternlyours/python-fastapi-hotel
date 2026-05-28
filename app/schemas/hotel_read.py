from pydantic import Field

from .booking import BookingRead
from .city import CityRead
from .client import ClientRead
from .floor import FloorRead
from .invoice import InvoiceRead
from .person import PersonRead
from .photo import PhotoRead
from .room import RoomRead
from .room_service import RoomServiceReadFull
from .room_type import RoomTypeRead
from .stay import StayRead
from .stay_guest import StayGuestRead


class PersonReadWithPhotos(PersonRead):
    photos: list[PhotoRead] = Field(default_factory=list)


class ClientReadWithPhotos(ClientRead):
    person: PersonReadWithPhotos
    city: CityRead


class RoomReadWithPhotos(RoomRead):
    floor: FloorRead
    room_type: RoomTypeRead
    room_services: list[RoomServiceReadFull] = Field(default_factory=list)
    photos: list[PhotoRead] = Field(default_factory=list)


class BookingDetailedRead(BookingRead):
    room: RoomReadWithPhotos
    main_client: ClientReadWithPhotos


class StayGuestDetailedRead(StayGuestRead):
    client: ClientReadWithPhotos


class StayDetailedRead(StayRead):
    room: RoomReadWithPhotos
    booking: BookingRead | None = None
    main_guest: ClientReadWithPhotos | None = None
    additional_guests: list[ClientReadWithPhotos] = Field(default_factory=list)
    guests: list[StayGuestDetailedRead] = Field(default_factory=list)


class InvoiceDetailedRead(InvoiceRead):
    stay: StayDetailedRead
    main_guest: ClientReadWithPhotos | None = None
    residents: list[ClientReadWithPhotos] = Field(default_factory=list)



