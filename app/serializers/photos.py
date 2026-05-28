from models import Photo
from schemas.photo import PhotoRead
from service.photos import build_photo_url


def serialize_photo(photo: Photo) -> PhotoRead:
    return PhotoRead(
        id=photo.id,
        person_id=photo.person_id,
        room_id=photo.room_id,
        file_name=photo.file_name,
        file_path=photo.file_path,
        url=build_photo_url(photo.file_path),
        is_main=photo.is_main,
        description=photo.description,
        uploaded_at=photo.uploaded_at,
    )


