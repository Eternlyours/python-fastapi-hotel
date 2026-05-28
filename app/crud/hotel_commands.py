from datetime import date

from sqlalchemy import Select, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from models import Booking, Client, Invoice, Room, Stay, StayGuest
from models.enum import BookingStatus, StayStatus


async def get_room(session: AsyncSession, room_id: int) -> Room | None:
    return await session.get(Room, room_id)


async def get_client(session: AsyncSession, client_id: int) -> Client | None:
    return await session.get(Client, client_id)


async def get_booking(session: AsyncSession, booking_id: int) -> Booking | None:
    return await session.get(Booking, booking_id)


async def get_stay(session: AsyncSession, stay_id: int) -> Stay | None:
    return await session.get(Stay, stay_id)


async def get_stay_guest(
    session: AsyncSession,
    stay_id: int,
    stay_guest_id: int,
) -> StayGuest | None:
    stmt = select(StayGuest).where(
        StayGuest.id == stay_guest_id,
        StayGuest.stay_id == stay_id,
    )
    return await session.scalar(stmt)


async def get_invoice(session: AsyncSession, invoice_id: int) -> Invoice | None:
    return await session.get(Invoice, invoice_id)


async def has_booking_overlap(
    session: AsyncSession,
    *,
    room_id: int,
    date_from: date,
    date_to: date,
    exclude_booking_id: int | None = None,
) -> bool:
    allowed_statuses = (
        BookingStatus.created,
        BookingStatus.confirmed,
    )
    stmt: Select[tuple[Booking]] = select(Booking).where(
        Booking.room_id == room_id,
        Booking.status.in_(allowed_statuses),
        Booking.date_from < date_to,
        Booking.date_to > date_from,
    )
    if exclude_booking_id is not None:
        stmt = stmt.where(Booking.id != exclude_booking_id)
    conflict = await session.scalar(stmt.limit(1))
    return conflict is not None


async def has_stay_overlap(
    session: AsyncSession,
    *,
    room_id: int,
    date_from: date,
    date_to: date,
    exclude_stay_id: int | None = None,
) -> bool:
    stmt: Select[tuple[Stay]] = select(Stay).where(
        Stay.room_id == room_id,
        # Пересечения проверяем только по активным проживаниям.
        # Выселенные/отмененные не должны блокировать номер даже при "грязных" датах.
        Stay.status == StayStatus.active,
        Stay.check_in_date < date_to,
        # Если фактическая дата выезда не заполнена, считаем проживание открытым.
        # Иначе проверяем, что фактический выезд позже начала проверяемого периода.
        or_(
            Stay.actual_check_out_date.is_(None),
            Stay.actual_check_out_date > date_from,
        ),
    )
    if exclude_stay_id is not None:
        stmt = stmt.where(Stay.id != exclude_stay_id)
    conflict = await session.scalar(stmt.limit(1))
    return conflict is not None


async def get_active_stay_for_room(
    session: AsyncSession,
    room_id: int,
) -> Stay | None:
    stmt = select(Stay).where(
        Stay.room_id == room_id,
        Stay.status == StayStatus.active,
    )
    return await session.scalar(stmt.limit(1))


async def get_active_booking_for_room(
    session: AsyncSession,
    room_id: int,
) -> Booking | None:
    stmt = select(Booking).where(
        Booking.room_id == room_id,
        (Booking.status == BookingStatus.created) | 
        (Booking.status == BookingStatus.confirmed)
    )
    return await session.scalar(stmt.limit(1))


async def get_active_booking_for_room_with_date(
    session: AsyncSession,
    room_id: int,
    target_date: date,
) -> Booking | None:
    stmt = select(Booking).where(
        Booking.room_id == room_id,
        (Booking.status == BookingStatus.created) | 
        (Booking.status == BookingStatus.confirmed),
        Booking.date_from <= target_date,
        Booking.date_to > target_date,
    )
    return await session.scalar(stmt.limit(1))
