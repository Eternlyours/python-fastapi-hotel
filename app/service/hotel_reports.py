from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models import City, Client, Invoice, Person, Room, Stay, StayGuest
from models.enum import StayStatus
from schemas.quarter_report import QuarterReportRead, RoomQuarterReportItem
from schemas.reports import (
    ClientsByCityRead,
    ClientsByRoomRead,
    HotelAvailabilityRead,
    RoomAvailabilityRead,
)
from serializers.clients import serialize_client_with_photos
from service.errors import AppServiceError


def _quarter_bounds(year: int, quarter: int) -> tuple[date, date]:
    month_start = (quarter - 1) * 3 + 1
    period_start = date(year, month_start, 1)
    if quarter == 4:
        period_end = date(year, 12, 31)
    else:
        next_quarter_start = date(year, month_start + 3, 1)
        period_end = next_quarter_start - timedelta(days=1)
    return period_start, period_end


def _overlap_days(
    left_start: date,
    left_end_exclusive: date,
    right_start: date,
    right_end_exclusive: date,
) -> int:
    start = max(left_start, right_start)
    end = min(left_end_exclusive, right_end_exclusive)
    if end <= start:
        return 0
    return (end - start).days


def _merge_intervals(intervals: list[tuple[date, date]]) -> list[tuple[date, date]]:
    if not intervals:
        return []
    # Сливаем пересекающиеся интервалы, чтобы дни не считались дважды.
    sorted_intervals = sorted(intervals, key=lambda x: x[0])
    merged: list[tuple[date, date]] = [sorted_intervals[0]]
    for start, end in sorted_intervals[1:]:
        last_start, last_end = merged[-1]
        if start <= last_end:
            merged[-1] = (last_start, max(last_end, end))
        else:
            merged.append((start, end))
    return merged


def _stay_active_on_date(stay: Stay, target_date: date) -> bool:
    # Для занятости номера учитываем только активные проживания.
    # Выселенные/отмененные игнорируются независимо от дат.
    if stay.status != StayStatus.active:
        return False

    if stay.check_in_date > target_date:
        return False

    # Если фактический выезд не указан, считаем, что гость все еще проживает.
    if stay.actual_check_out_date is None:
        return True

    # Дата выезда не включается в проживание (как в расчете дней счета).
    return stay.actual_check_out_date > target_date


async def build_quarter_report(
    session: AsyncSession,
    *,
    year: int,
    quarter: int,
) -> QuarterReportRead:
    period_start, period_end = _quarter_bounds(year, quarter)
    period_end_exclusive = period_end + timedelta(days=1)
    period_days = (period_end_exclusive - period_start).days

    rooms = (await session.scalars(select(Room).order_by(Room.number))).all()

    stays = (
        await session.scalars(
            select(Stay)
            .where(
                Stay.status != StayStatus.cancelled,
                Stay.check_in_date < period_end_exclusive,
            )
            .options(selectinload(Stay.guests).selectinload(StayGuest.client))
        )
    ).all()

    room_intervals: dict[int, list[tuple[date, date]]] = {}
    client_ids: set[int] = set()

    for stay in stays:
        checkout = stay.actual_check_out_date or stay.planned_check_out_date
        if checkout is None:
            # Для активного проживания без даты выезда ограничиваем периодом отчета.
            checkout = period_end_exclusive
        if checkout <= stay.check_in_date:
            continue

        overlap = _overlap_days(
            stay.check_in_date,
            checkout,
            period_start,
            period_end_exclusive,
        )
        if overlap == 0:
            continue

        interval_start = max(stay.check_in_date, period_start)
        interval_end = min(checkout, period_end_exclusive)
        room_intervals.setdefault(stay.room_id, []).append((interval_start, interval_end))

        for guest in stay.guests:
            client_ids.add(guest.client_id)

    room_items: list[RoomQuarterReportItem] = []
    for room in rooms:
        merged = _merge_intervals(room_intervals.get(room.id, []))
        occupied_days = sum((end - start).days for start, end in merged)
        free_days = max(period_days - occupied_days, 0)
        room_items.append(
            RoomQuarterReportItem(
                room_id=room.id,
                room_number=room.number,
                occupied_days=occupied_days,
                free_days=free_days,
            )
        )

    total_income = await session.scalar(
        select(func.coalesce(func.sum(Invoice.total_amount), Decimal("0.00"))).where(
            Invoice.issued_at >= period_start,
            Invoice.issued_at < period_end_exclusive,
        )
    )

    return QuarterReportRead(
        quarter=quarter,
        year=year,
        period_start=period_start,
        period_end=period_end,
        period_days=period_days,
        clients_count=len(client_ids),
        total_income=Decimal(total_income or 0),
        rooms=room_items,
    )


async def get_clients_by_room(
    session: AsyncSession,
    *,
    target_date: date,
    room_number: str | None = None,
) -> list[ClientsByRoomRead]:
    room_stmt = select(Room).where(Room.is_active.is_(True))
    if room_number:
        room_stmt = room_stmt.where(Room.number == room_number)
    room_stmt = room_stmt.order_by(Room.number)
    rooms = (await session.scalars(room_stmt)).all()

    if room_number and not rooms:
        raise AppServiceError("Номер с указанным номером не найден", 404)

    room_ids = [room.id for room in rooms]
    if not room_ids:
        return []

    stays = (
        await session.scalars(
            select(Stay)
            .where(
                Stay.room_id.in_(room_ids),
                Stay.status != StayStatus.cancelled,
                Stay.check_in_date <= target_date,
            )
            .options(
                selectinload(Stay.guests)
                .selectinload(StayGuest.client)
                .options(
                    selectinload(Client.person).selectinload(Person.photos),
                    selectinload(Client.city),
                )
            )
        )
    ).all()

    clients_by_room: dict[int, dict[int, Client]] = {room_id: {} for room_id in room_ids}
    for stay in stays:
        if not _stay_active_on_date(stay, target_date):
            continue
        for guest in stay.guests:
            clients_by_room[stay.room_id][guest.client_id] = guest.client

    result: list[ClientsByRoomRead] = []
    for room in rooms:
        room_clients = list(clients_by_room[room.id].values())
        if room_number is None and not room_clients:
            continue
        serialized_clients = [serialize_client_with_photos(client) for client in room_clients]
        result.append(
            ClientsByRoomRead(
                room=room,
                room_capacity=room.capacity,
                clients_count=len(serialized_clients),
                target_date=target_date,
                clients=serialized_clients,
            )
        )
    return result


async def get_clients_by_city(
    session: AsyncSession,
    *,
    city_id: int | None = None,
    city_name: str | None = None,
) -> list[ClientsByCityRead]:
    if city_id is None and (city_name is None or not city_name.strip()):
        raise AppServiceError("Нужно передать city_id или city_name", 400)

    city_stmt = select(City)
    if city_id is not None:
        city_stmt = city_stmt.where(City.id == city_id)
    if city_name is not None and city_name.strip():
        city_stmt = city_stmt.where(City.name.ilike(city_name.strip()))
    city_stmt = city_stmt.order_by(City.name)

    cities = (await session.scalars(city_stmt)).all()
    if not cities:
        return []

    city_ids = [city.id for city in cities]
    clients = (
        await session.scalars(
            select(Client)
            .where(Client.city_id.in_(city_ids))
            .options(
                selectinload(Client.city),
                selectinload(Client.person).selectinload(Person.photos),
            )
            .order_by(Client.id)
        )
    ).all()

    clients_by_city: dict[int, list[Client]] = {city.id: [] for city in cities}
    for client in clients:
        clients_by_city[client.city_id].append(client)

    return [
        ClientsByCityRead(
            city=city,
            clients_count=len(clients_by_city[city.id]),
            clients=[serialize_client_with_photos(client) for client in clients_by_city[city.id]],
        )
        for city in cities
    ]


async def get_hotel_availability(
    session: AsyncSession,
    *,
    target_date: date,
) -> HotelAvailabilityRead:
    rooms = (
        await session.scalars(
            select(Room).where(Room.is_active.is_(True)).order_by(Room.number)
        )
    ).all()
    if not rooms:
        return HotelAvailabilityRead(
            target_date=target_date,
            total_free_places=0,
            free_rooms_count=0,
            rooms=[],
        )

    room_ids = [room.id for room in rooms]
    stays = (
        await session.scalars(
            select(Stay)
            .where(
                Stay.room_id.in_(room_ids),
                Stay.status != StayStatus.cancelled,
                Stay.check_in_date <= target_date,
            )
            .options(selectinload(Stay.guests))
        )
    ).all()

    occupied_places_by_room: dict[int, int] = {room.id: 0 for room in rooms}
    for stay in stays:
        if not _stay_active_on_date(stay, target_date):
            continue
        occupied_places_by_room[stay.room_id] += len(stay.guests)

    room_items: list[RoomAvailabilityRead] = []
    total_free_places = 0
    free_rooms_count = 0
    for room in rooms:
        occupied_places = occupied_places_by_room[room.id]
        free_places = max(room.capacity - occupied_places, 0)
        is_free_room = occupied_places == 0
        if is_free_room:
            free_rooms_count += 1
        total_free_places += free_places
        room_items.append(
            RoomAvailabilityRead(
                room=room,
                capacity=room.capacity,
                occupied_places=occupied_places,
                free_places=free_places,
                is_free_room=is_free_room,
            )
        )

    return HotelAvailabilityRead(
        target_date=target_date,
        total_free_places=total_free_places,
        free_rooms_count=free_rooms_count,
        rooms=room_items,
    )


__all__ = [
    "build_quarter_report",
    "get_clients_by_city",
    "get_clients_by_room",
    "get_hotel_availability",
]

