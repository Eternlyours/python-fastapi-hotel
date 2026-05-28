from models import Room, RoomService
from schemas.additional_service import AdditionalServiceRead
from schemas.floor import FloorRead
from schemas.hotel_read import RoomReadWithPhotos
from schemas.room_service import RoomServiceReadFull
from schemas.room_type import RoomTypeRead
from serializers.photos import serialize_photo


def _serialize_room_service(room_service: RoomService) -> RoomServiceReadFull:
    return RoomServiceReadFull(
        id=room_service.id,
        room_id=room_service.room_id,
        service_id=room_service.service_id,
        quantity=room_service.quantity,
        comment=room_service.comment,
        service=AdditionalServiceRead.model_validate(room_service.service),
    )


def serialize_room_with_photos(room: Room) -> RoomReadWithPhotos:
    return RoomReadWithPhotos(
        id=room.id,
        number=room.number,
        floor_id=room.floor_id,
        room_type_id=room.room_type_id,
        capacity=room.capacity,
        daily_price=room.daily_price,
        phone=room.phone,
        is_active=room.is_active,
        floor=FloorRead.model_validate(room.floor),
        room_type=RoomTypeRead.model_validate(room.room_type),
        room_services=[_serialize_room_service(item) for item in room.room_services],
        photos=[serialize_photo(photo) for photo in room.photos],
    )


