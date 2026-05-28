from decimal import Decimal

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from crud.cities import get_city
from crud.clients import get_client_full, get_client_simple, list_clients
from models import Client, Person
from models.enum import StayStatus
from schemas.city import CityRead
from schemas.client import ClientCreate, ClientRead, ClientUpdate
from schemas.master_data import ClientReadDetailed, ClientStayBrief, ClientStayRoomBrief
from serializers.persons import serialize_person_with_photos
from service.errors import AppServiceError


def _client_status_and_stays(client: Client) -> tuple[StayStatus | None, list[ClientStayBrief]]:
    stays_by_id: dict[int, ClientStayBrief] = {}
    for stay_guest in client.stay_guests:
        stay = stay_guest.stay
        if stay is None or stay.room is None:
            continue
        stays_by_id[stay.id] = ClientStayBrief(
            id=stay.id,
            room_id=stay.room_id,
            check_in_date=stay.check_in_date,
            planned_check_out_date=stay.planned_check_out_date,
            actual_check_out_date=stay.actual_check_out_date,
            status=stay.status,
            room=ClientStayRoomBrief(
                id=stay.room.id,
                number=stay.room.number,
                floor_id=stay.room.floor_id,
                room_type_id=stay.room.room_type_id,
                capacity=stay.room.capacity,
                daily_price=float(Decimal(stay.room.daily_price)),
                phone=stay.room.phone,
                is_active=stay.room.is_active,
            ),
        )

    stays = sorted(stays_by_id.values(), key=lambda x: x.check_in_date, reverse=True)
    if not stays:
        return None, []

    active_stay = next((item for item in stays if item.status == StayStatus.active), None)
    if active_stay is not None:
        return StayStatus.active, stays
    return stays[0].status, stays


async def client_create(session: AsyncSession, payload: ClientCreate) -> ClientReadDetailed:
    if await get_city(session, payload.city_id) is None:
        raise AppServiceError("City не найден", 404)

    person = await session.get(Person, payload.person_id)
    if person is None:
        raise AppServiceError("Person не найден", 404)

    client = Client(person_id=payload.person_id, city_id=payload.city_id)
    session.add(client)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError("Не удалось создать клиента (возможно, person уже привязан)", 400) from exc
    return await client_detail(session, client.id)


async def client_list(session: AsyncSession, *, limit: int = 100, offset: int = 0) -> list[ClientReadDetailed]:
    clients = await list_clients(session, limit=limit, offset=offset)
    result: list[ClientReadDetailed] = []
    for client in clients:
        status, stays = _client_status_and_stays(client)
        result.append(
            ClientReadDetailed(
                **ClientRead.model_validate(client).model_dump(),
                person=serialize_person_with_photos(client.person),
                city=CityRead.model_validate(client.city),
                stay_status=status,
                stays=stays,
            )
        )
    return result


async def client_detail(session: AsyncSession, client_id: int) -> ClientReadDetailed:
    client = await get_client_full(session, client_id)
    if client is None:
        raise AppServiceError("Client не найден", 404)
    status, stays = _client_status_and_stays(client)
    return ClientReadDetailed(
        **ClientRead.model_validate(client).model_dump(),
        person=serialize_person_with_photos(client.person),
        city=CityRead.model_validate(client.city),
        stay_status=status,
        stays=stays,
    )


async def client_update(session: AsyncSession, client_id: int, payload: ClientUpdate) -> ClientReadDetailed:
    client = await get_client_simple(session, client_id)
    if client is None:
        raise AppServiceError("Client не найден", 404)
    data = payload.model_dump(exclude_unset=True)
    if "city_id" in data and await get_city(session, data["city_id"]) is None:
        raise AppServiceError("City не найден", 404)
    for key, value in data.items():
        setattr(client, key, value)
    await session.commit()
    return await client_detail(session, client_id)


async def client_delete(session: AsyncSession, client_id: int) -> None:
    client = await get_client_simple(session, client_id)
    if client is None:
        raise AppServiceError("Client не найден", 404)
    await session.delete(client)
    await session.commit()


__all__ = ["client_create", "client_delete", "client_detail", "client_list", "client_update"]


