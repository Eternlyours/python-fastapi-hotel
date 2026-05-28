from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models import AdditionalService, Room, RoomService
from schemas.additional_service import AdditionalServiceRead
from schemas.room_service import RoomServiceCreate, RoomServiceReadFull, RoomServiceUpdate
from service.errors import AppServiceError


def _serialize_room_service(room_service: RoomService) -> RoomServiceReadFull:
    return RoomServiceReadFull(
        id=room_service.id,
        room_id=room_service.room_id,
        service_id=room_service.service_id,
        quantity=room_service.quantity,
        comment=room_service.comment,
        service=AdditionalServiceRead.model_validate(room_service.service),
    )


async def _get_room_service_with_relations(
    session: AsyncSession,
    room_service_id: int,
) -> RoomService | None:
    query = (
        select(RoomService)
        .where(RoomService.id == room_service_id)
        .options(selectinload(RoomService.service))
    )
    return await session.scalar(query)


async def create_room_service(
    session: AsyncSession,
    payload: RoomServiceCreate,
) -> RoomServiceReadFull:
    room = await session.get(Room, payload.room_id)
    if room is None:
        raise AppServiceError("Номер не найден", status_code=404)

    service = await session.get(AdditionalService, payload.service_id)
    if service is None:
        raise AppServiceError("Доп. услуга не найдена", status_code=404)

    entity = RoomService(
        room_id=payload.room_id,
        service_id=payload.service_id,
        quantity=payload.quantity,
        comment=payload.comment,
    )
    session.add(entity)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError(
            "Такая услуга уже добавлена в оснащение номера",
            status_code=400,
        ) from exc

    entity = await _get_room_service_with_relations(session, entity.id)
    if entity is None:
        raise AppServiceError("Не удалось прочитать созданную запись оснащения", status_code=500)
    return _serialize_room_service(entity)


async def update_room_service(
    session: AsyncSession,
    room_service_id: int,
    payload: RoomServiceUpdate,
) -> RoomServiceReadFull:
    entity = await _get_room_service_with_relations(session, room_service_id)
    if entity is None:
        raise AppServiceError("Оснащение номера не найдено", status_code=404)

    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(entity, key, value)
    await session.commit()

    entity = await _get_room_service_with_relations(session, room_service_id)
    if entity is None:
        raise AppServiceError("Не удалось прочитать обновленную запись оснащения", status_code=500)
    return _serialize_room_service(entity)


async def delete_room_service(
    session: AsyncSession,
    room_service_id: int,
) -> None:
    entity = await session.get(RoomService, room_service_id)
    if entity is None:
        raise AppServiceError("Оснащение номера не найдено", status_code=404)
    await session.delete(entity)
    await session.commit()

