from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from dependencies import get_db_session, require_staff_roles, swagger_bearer_auth
from models.enum import UserRole
from models.enum import BookingStatus, InvoiceStatus, StayStatus
from schemas.actions import CheckInCreate, CheckoutCreate
from schemas.booking import BookingCreate, BookingUpdate
from schemas.hotel_read import BookingDetailedRead, InvoiceDetailedRead, StayDetailedRead
from schemas.invoice import InvoiceUpdate
from schemas.quarter_report import QuarterReportRead
from schemas.reports import ClientsByCityRead, ClientsByRoomRead, HotelAvailabilityRead
from schemas.stay import StayUpdate
from schemas.stay_guest import StayGuestCreate, StayGuestUpdate
from service.hotel_commands import (
    add_stay_guest,
    cancel_booking,
    check_in,
    checkout_stay,
    create_booking,
    delete_stay_guest,
    update_booking,
    update_invoice_status,
    update_stay,
    update_stay_guest,
)
from service.hotel_reports import build_quarter_report
from service.hotel_reports import (
    get_clients_by_city,
    get_clients_by_room,
    get_hotel_availability,
)
from service.errors import AppServiceError
from service.hotel_reads import (
    get_booking_detail,
    get_booking_list,
    get_invoice_detail,
    get_invoice_list,
    get_stay_detail,
    get_stay_list,
)


router = APIRouter(
    tags=["hotel"],
    dependencies=[Depends(swagger_bearer_auth)],
)


@router.get(
    "/reports/quarter",
    response_model=QuarterReportRead,
    dependencies=[
        Depends(
            require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)
        )
    ],
)
async def get_quarter_report_endpoint(
    year: int = Query(ge=2000, le=2100),
    quarter: int = Query(ge=1, le=4),
    session: AsyncSession = Depends(get_db_session),
):
    return await build_quarter_report(session, year=year, quarter=quarter)


@router.get(
    "/reports/clients-by-room",
    response_model=list[ClientsByRoomRead],
    dependencies=[
        Depends(
            require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)
        )
    ],
)
async def get_clients_by_room_endpoint(
    target_date: date = Query(),
    room_number: str | None = Query(default=None),
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await get_clients_by_room(
            session,
            target_date=target_date,
            room_number=room_number,
        )
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.get(
    "/reports/clients-by-city",
    response_model=list[ClientsByCityRead],
    dependencies=[
        Depends(
            require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)
        )
    ],
)
async def get_clients_by_city_endpoint(
    city_id: int | None = Query(default=None, ge=1),
    city_name: str | None = Query(default=None),
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await get_clients_by_city(
            session,
            city_id=city_id,
            city_name=city_name,
        )
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.get(
    "/reports/availability",
    response_model=HotelAvailabilityRead,
    dependencies=[
        Depends(
            require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)
        )
    ],
)
async def get_hotel_availability_endpoint(
    target_date: date = Query(),
    session: AsyncSession = Depends(get_db_session),
):
    return await get_hotel_availability(session, target_date=target_date)


@router.get(
    "/bookings",
    response_model=list[BookingDetailedRead],
    dependencies=[
        Depends(
            require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)
        )
    ],
)
async def list_bookings_endpoint(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    status: list[BookingStatus] | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    session: AsyncSession = Depends(get_db_session),
):
    return await get_booking_list(
        session,
        limit=limit,
        offset=offset,
        statuses=status,
        date_from=date_from,
        date_to=date_to,
    )


@router.get(
    "/bookings/{booking_id}",
    response_model=BookingDetailedRead,
    dependencies=[
        Depends(
            require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)
        )
    ],
)
async def get_booking_endpoint(
    booking_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await get_booking_detail(session, booking_id)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.post(
    "/bookings",
    response_model=BookingDetailedRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def create_booking_endpoint(
    payload: BookingCreate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await create_booking(session, payload)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.patch(
    "/bookings/{booking_id}",
    response_model=BookingDetailedRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def update_booking_endpoint(
    booking_id: int,
    payload: BookingUpdate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await update_booking(session, booking_id, payload)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.post(
    "/bookings/{booking_id}/cancel",
    response_model=BookingDetailedRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def cancel_booking_endpoint(
    booking_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await cancel_booking(session, booking_id)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.get(
    "/stays",
    response_model=list[StayDetailedRead],
    dependencies=[
        Depends(
            require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)
        )
    ],
)
async def list_stays_endpoint(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    status: list[StayStatus] | None = Query(default=None),
    check_in_date: date | None = Query(default=None),
    actual_check_out_date: date | None = Query(default=None),
    session: AsyncSession = Depends(get_db_session),
):
    return await get_stay_list(
        session,
        limit=limit,
        offset=offset,
        statuses=status,
        check_in_date=check_in_date,
        actual_check_out_date=actual_check_out_date,
    )


@router.get(
    "/stays/{stay_id}",
    response_model=StayDetailedRead,
    dependencies=[
        Depends(
            require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)
        )
    ],
)
async def get_stay_endpoint(
    stay_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await get_stay_detail(session, stay_id)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.patch(
    "/stays/{stay_id}",
    response_model=StayDetailedRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def update_stay_endpoint(
    stay_id: int,
    payload: StayUpdate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await update_stay(session, stay_id, payload)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.post(
    "/stays/check-in",
    response_model=StayDetailedRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def check_in_endpoint(
    payload: CheckInCreate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await check_in(session, payload)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.post(
    "/stays/{stay_id}/guests",
    response_model=StayDetailedRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def add_stay_guest_endpoint(
    stay_id: int,
    payload: StayGuestCreate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await add_stay_guest(session, stay_id, payload)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.patch(
    "/stays/{stay_id}/guests/{stay_guest_id}",
    response_model=StayDetailedRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def update_stay_guest_endpoint(
    stay_id: int,
    stay_guest_id: int,
    payload: StayGuestUpdate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await update_stay_guest(session, stay_id, stay_guest_id, payload)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.delete(
    "/stays/{stay_id}/guests/{stay_guest_id}",
    response_model=StayDetailedRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def delete_stay_guest_endpoint(
    stay_id: int,
    stay_guest_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await delete_stay_guest(session, stay_id, stay_guest_id)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.post(
    "/stays/{stay_id}/checkout",
    response_model=InvoiceDetailedRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee))],
)
async def checkout_stay_endpoint(
    stay_id: int,
    payload: CheckoutCreate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await checkout_stay(session, stay_id, payload)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.get(
    "/invoices",
    response_model=list[InvoiceDetailedRead],
    dependencies=[
        Depends(
            require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)
        )
    ],
)
async def list_invoices_endpoint(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    status: list[InvoiceStatus] | None = Query(default=None),
    session: AsyncSession = Depends(get_db_session),
):
    return await get_invoice_list(
        session,
        limit=limit,
        offset=offset,
        statuses=status,
    )


@router.get(
    "/invoices/{invoice_id}",
    response_model=InvoiceDetailedRead,
    dependencies=[
        Depends(
            require_staff_roles(UserRole.admin, UserRole.manager, UserRole.employee)
        )
    ],
)
async def get_invoice_endpoint(
    invoice_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await get_invoice_detail(session, invoice_id)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.patch(
    "/invoices/{invoice_id}",
    response_model=InvoiceDetailedRead,
    dependencies=[Depends(require_staff_roles(UserRole.admin, UserRole.manager))],
)
async def update_invoice_status_endpoint(
    invoice_id: int,
    payload: InvoiceUpdate,
    session: AsyncSession = Depends(get_db_session),
):
    try:
        return await update_invoice_status(session, invoice_id, payload)
    except AppServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc




