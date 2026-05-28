from datetime import date

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models import Booking, Client, Invoice, Person, Room, RoomService, Stay, StayGuest
from models.enum import BookingStatus, InvoiceStatus, StayStatus


def _room_full_options():
    return (
        selectinload(Room.floor),
        selectinload(Room.room_type),
        selectinload(Room.room_services).selectinload(RoomService.service),
        selectinload(Room.photos),
    )


def _client_full_options():
    return (
        selectinload(Client.city),
        selectinload(Client.person).selectinload(Person.photos),
    )


async def list_bookings(
    session: AsyncSession,
    *,
    limit: int = 100,
    offset: int = 0,
    statuses: list[BookingStatus] | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> list[Booking]:
    stmt = (
        select(Booking)
        .options(
            selectinload(Booking.room).options(*_room_full_options()),
            selectinload(Booking.main_client).options(*_client_full_options()),
        )
    )

    if statuses:
        stmt = stmt.where(Booking.status.in_(statuses))
    if date_from is not None:
        stmt = stmt.where(Booking.date_from == date_from)
    if date_to is not None:
        stmt = stmt.where(Booking.date_to == date_to)

    stmt = stmt.order_by(Booking.id.desc()).limit(limit).offset(offset)
    return (await session.scalars(stmt)).all()


async def get_booking_by_id(
    session: AsyncSession,
    booking_id: int,
) -> Booking | None:
    stmt = (
        select(Booking)
        .where(Booking.id == booking_id)
        .options(
            selectinload(Booking.room).options(*_room_full_options()),
            selectinload(Booking.main_client).options(*_client_full_options()),
        )
    )
    return (await session.scalars(stmt)).one_or_none()


async def list_stays(
    session: AsyncSession,
    *,
    limit: int = 100,
    offset: int = 0,
    statuses: list[StayStatus] | None = None,
    check_in_date: date | None = None,
    actual_check_out_date: date | None = None,
) -> list[Stay]:
    stmt = (
        select(Stay)
        .options(
            selectinload(Stay.room).options(*_room_full_options()),
            selectinload(Stay.booking),
            selectinload(Stay.guests)
            .selectinload(StayGuest.client)
            .options(*_client_full_options()),
        )
    )

    if statuses:
        stmt = stmt.where(Stay.status.in_(statuses))
    if check_in_date is not None:
        stmt = stmt.where(Stay.check_in_date == check_in_date)
    if actual_check_out_date is not None:
        stmt = stmt.where(Stay.actual_check_out_date == actual_check_out_date)

    stmt = stmt.order_by(Stay.id.desc()).limit(limit).offset(offset)
    return (await session.scalars(stmt)).all()


async def get_stay_by_id(
    session: AsyncSession,
    stay_id: int,
) -> Stay | None:
    stmt = (
        select(Stay)
        .where(Stay.id == stay_id)
        .options(
            selectinload(Stay.room).options(*_room_full_options()),
            selectinload(Stay.booking),
            selectinload(Stay.guests)
            .selectinload(StayGuest.client)
            .options(*_client_full_options()),
        )
    )
    return (await session.scalars(stmt)).one_or_none()


async def list_invoices(
    session: AsyncSession,
    *,
    limit: int = 100,
    offset: int = 0,
    statuses: list[InvoiceStatus] | None = None,
) -> list[Invoice]:
    stmt = (
        select(Invoice)
        .options(
            selectinload(Invoice.stay).options(
                selectinload(Stay.room).options(*_room_full_options()),
                selectinload(Stay.booking),
                selectinload(Stay.guests)
                .selectinload(StayGuest.client)
                .options(*_client_full_options()),
            )
        )
    )

    if statuses:
        stmt = stmt.where(Invoice.status.in_(statuses))

    stmt = stmt.order_by(Invoice.id.desc()).limit(limit).offset(offset)
    return (await session.scalars(stmt)).all()


async def get_invoice_by_id(
    session: AsyncSession,
    invoice_id: int,
) -> Invoice | None:
    stmt = (
        select(Invoice)
        .where(Invoice.id == invoice_id)
        .options(
            selectinload(Invoice.stay).options(
                selectinload(Stay.room).options(*_room_full_options()),
                selectinload(Stay.booking),
                selectinload(Stay.guests)
                .selectinload(StayGuest.client)
                .options(*_client_full_options()),
            )
        )
    )
    return (await session.scalars(stmt)).one_or_none()
