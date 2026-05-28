from datetime import date

from sqlalchemy.ext.asyncio import AsyncSession

from crud.hotel_reads import (
    get_booking_by_id,
    get_invoice_by_id,
    get_stay_by_id,
    list_bookings,
    list_invoices,
    list_stays,
)
from models.enum import BookingStatus, InvoiceStatus, StayStatus
from schemas.hotel_read import BookingDetailedRead, InvoiceDetailedRead, StayDetailedRead
from service.errors import AppServiceError
from serializers.bookings import serialize_booking
from serializers.invoices import serialize_invoice
from serializers.stays import serialize_stay


async def get_booking_list(
    session: AsyncSession,
    *,
    limit: int = 100,
    offset: int = 0,
    statuses: list[BookingStatus] | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> list[BookingDetailedRead]:
    bookings = await list_bookings(
        session,
        limit=limit,
        offset=offset,
        statuses=statuses,
        date_from=date_from,
        date_to=date_to,
    )
    return [serialize_booking(item) for item in bookings]


async def get_booking_detail(
    session: AsyncSession,
    booking_id: int,
) -> BookingDetailedRead:
    booking = await get_booking_by_id(session, booking_id)
    if booking is None:
        raise AppServiceError("Booking не найден", status_code=404)
    return serialize_booking(booking)


async def get_stay_list(
    session: AsyncSession,
    *,
    limit: int = 100,
    offset: int = 0,
    statuses: list[StayStatus] | None = None,
    check_in_date: date | None = None,
    actual_check_out_date: date | None = None,
) -> list[StayDetailedRead]:
    stays = await list_stays(
        session,
        limit=limit,
        offset=offset,
        statuses=statuses,
        check_in_date=check_in_date,
        actual_check_out_date=actual_check_out_date,
    )
    return [serialize_stay(item) for item in stays]


async def get_stay_detail(
    session: AsyncSession,
    stay_id: int,
) -> StayDetailedRead:
    stay = await get_stay_by_id(session, stay_id)
    if stay is None:
        raise AppServiceError("Stay не найден", status_code=404)
    return serialize_stay(stay)


async def get_invoice_list(
    session: AsyncSession,
    *,
    limit: int = 100,
    offset: int = 0,
    statuses: list[InvoiceStatus] | None = None,
) -> list[InvoiceDetailedRead]:
    invoices = await list_invoices(
        session,
        limit=limit,
        offset=offset,
        statuses=statuses,
    )
    return [serialize_invoice(item) for item in invoices]


async def get_invoice_detail(
    session: AsyncSession,
    invoice_id: int,
) -> InvoiceDetailedRead:
    invoice = await get_invoice_by_id(session, invoice_id)
    if invoice is None:
        raise AppServiceError("Invoice не найден", status_code=404)
    return serialize_invoice(invoice)
