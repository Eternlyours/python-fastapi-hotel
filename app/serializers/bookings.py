from models import Booking
from schemas.hotel_read import BookingDetailedRead
from serializers.clients import serialize_client_with_photos
from serializers.rooms import serialize_room_with_photos


def serialize_booking(booking: Booking) -> BookingDetailedRead:
    return BookingDetailedRead(
        id=booking.id,
        room_id=booking.room_id,
        main_client_id=booking.main_client_id,
        date_from=booking.date_from,
        date_to=booking.date_to,
        guest_count=booking.guest_count,
        status=booking.status,
        created_at=booking.created_at,
        updated_at=booking.updated_at,
        room=serialize_room_with_photos(booking.room),
        main_client=serialize_client_with_photos(booking.main_client),
    )


