from models import Stay, StayGuest
from models.enum import GuestType
from schemas.booking import BookingRead
from schemas.hotel_read import ClientReadWithPhotos, StayDetailedRead, StayGuestDetailedRead
from serializers.clients import serialize_client_with_photos
from serializers.rooms import serialize_room_with_photos


def _serialize_stay_guest(stay_guest: StayGuest) -> StayGuestDetailedRead:
    return StayGuestDetailedRead(
        id=stay_guest.id,
        stay_id=stay_guest.stay_id,
        client_id=stay_guest.client_id,
        guest_type=stay_guest.guest_type,
        client=serialize_client_with_photos(stay_guest.client),
    )


def _split_guests(stay: Stay) -> tuple[ClientReadWithPhotos | None, list[ClientReadWithPhotos]]:
    main_guest: ClientReadWithPhotos | None = None
    additional_guests: list[ClientReadWithPhotos] = []

    for stay_guest in stay.guests:
        serialized_client = serialize_client_with_photos(stay_guest.client)
        if stay_guest.guest_type == GuestType.main:
            main_guest = serialized_client
        else:
            additional_guests.append(serialized_client)

    return main_guest, additional_guests


def serialize_stay(stay: Stay) -> StayDetailedRead:
    main_guest, additional_guests = _split_guests(stay)
    return StayDetailedRead(
        id=stay.id,
        room_id=stay.room_id,
        booking_id=stay.booking_id,
        check_in_date=stay.check_in_date,
        planned_check_out_date=stay.planned_check_out_date,
        actual_check_out_date=stay.actual_check_out_date,
        status=stay.status,
        price_per_day=stay.price_per_day,
        created_at=stay.created_at,
        updated_at=stay.updated_at,
        room=serialize_room_with_photos(stay.room),
        booking=BookingRead.model_validate(stay.booking) if stay.booking is not None else None,
        main_guest=main_guest,
        additional_guests=additional_guests,
        guests=[_serialize_stay_guest(item) for item in stay.guests],
    )


