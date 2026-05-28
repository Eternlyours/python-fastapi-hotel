from models import Person
from schemas.hotel_read import PersonReadWithPhotos
from serializers.photos import serialize_photo


def serialize_person_with_photos(person: Person) -> PersonReadWithPhotos:
    return PersonReadWithPhotos(
        id=person.id,
        last_name=person.last_name,
        first_name=person.first_name,
        middle_name=person.middle_name,
        passport_number=person.passport_number,
        phone=person.phone,
        created_at=person.created_at,
        updated_at=person.updated_at,
        photos=[serialize_photo(photo) for photo in person.photos],
    )


