from models import Client
from schemas.city import CityRead
from schemas.hotel_read import ClientReadWithPhotos
from serializers.persons import serialize_person_with_photos


def serialize_client_with_photos(client: Client) -> ClientReadWithPhotos:
    return ClientReadWithPhotos(
        id=client.id,
        person_id=client.person_id,
        city_id=client.city_id,
        created_at=client.created_at,
        updated_at=client.updated_at,
        person=serialize_person_with_photos(client.person),
        city=CityRead.model_validate(client.city),
    )


