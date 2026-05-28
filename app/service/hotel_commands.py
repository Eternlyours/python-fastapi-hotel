from datetime import date, timedelta
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from crud.hotel_commands import (
    get_active_stay_for_room,
    get_booking,
    get_client,
    get_invoice,
    get_room,
    get_stay,
    get_stay_guest,
    has_booking_overlap,
    has_stay_overlap,
)
from models import AdditionalService, Booking, Invoice, RoomService, Stay, StayGuest
from models.enum import BookingStatus, GuestType, InvoiceStatus, StayStatus
from schemas.actions import CheckInCreate, CheckoutCreate
from schemas.booking import BookingCreate, BookingUpdate
from schemas.hotel_read import BookingDetailedRead, InvoiceDetailedRead, StayDetailedRead
from schemas.invoice import InvoiceUpdate
from schemas.stay import StayUpdate
from schemas.stay_guest import StayGuestCreate, StayGuestUpdate
from service.errors import AppServiceError
from service.hotel_reads import get_booking_detail, get_invoice_detail, get_stay_detail


def _calc_days_count(check_in_date: date, check_out_date: date) -> int:
    days = (check_out_date - check_in_date).days
    return days if days > 0 else 1


async def _calc_room_services_total(session: AsyncSession, room_id: int) -> Decimal:
    # Суммируем стоимость оснащения номера (цена * количество) для итогового счета.
    services_total = await session.scalar(
        select(
            func.coalesce(
                func.sum(RoomService.quantity * AdditionalService.price),
                0,
            )
        )
        .select_from(RoomService)
        .join(AdditionalService, AdditionalService.id == RoomService.service_id)
        .where(
            RoomService.room_id == room_id,
            AdditionalService.is_active.is_(True),
        )
    )
    return Decimal(services_total or 0)


async def create_booking(
    session: AsyncSession,
    payload: BookingCreate,
) -> BookingDetailedRead:
    room = await get_room(session, payload.room_id)
    if room is None:
        raise AppServiceError("Room не найден", status_code=404)
    if not room.is_active:
        raise AppServiceError("Нельзя бронировать неактивный номер", status_code=400)

    client = await get_client(session, payload.main_client_id)
    if client is None:
        raise AppServiceError("Client не найден", status_code=404)

    if payload.guest_count > room.capacity:
        raise AppServiceError("Количество гостей превышает вместимость номера", status_code=400)

    if payload.status in {BookingStatus.checked_in, BookingStatus.completed}:
        raise AppServiceError("Недопустимый начальный статус booking", status_code=400)

    if await has_booking_overlap(
        session,
        room_id=payload.room_id,
        date_from=payload.date_from,
        date_to=payload.date_to,
    ):
        raise AppServiceError("Номер уже забронирован на указанный период", status_code=400)

    if await has_stay_overlap(
        session,
        room_id=payload.room_id,
        date_from=payload.date_from,
        date_to=payload.date_to,
    ):
        raise AppServiceError("Номер занят проживающими на указанный период", status_code=400)

    booking = Booking(
        room_id=payload.room_id,
        main_client_id=payload.main_client_id,
        date_from=payload.date_from,
        date_to=payload.date_to,
        guest_count=payload.guest_count,
        status=payload.status,
    )
    session.add(booking)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError("Не удалось создать booking", status_code=400) from exc

    return await get_booking_detail(session, booking.id)


async def update_booking(
    session: AsyncSession,
    booking_id: int,
    payload: BookingUpdate,
) -> BookingDetailedRead:
    booking = await get_booking(session, booking_id)
    if booking is None:
        raise AppServiceError("Booking не найден", status_code=404)

    if booking.status in {BookingStatus.cancelled, BookingStatus.completed, BookingStatus.checked_in}:
        raise AppServiceError("Нельзя изменить booking в текущем статусе", status_code=400)

    data = payload.model_dump(exclude_unset=True)
    new_room_id = data.get("room_id", booking.room_id)
    new_main_client_id = data.get("main_client_id", booking.main_client_id)
    new_date_from = data.get("date_from", booking.date_from)
    new_date_to = data.get("date_to", booking.date_to)
    new_guest_count = data.get("guest_count", booking.guest_count)
    new_status = data.get("status", booking.status)

    if new_date_to <= new_date_from:
        raise AppServiceError("Дата окончания booking должна быть позже даты начала", status_code=400)

    room = await get_room(session, new_room_id)
    if room is None:
        raise AppServiceError("Room не найден", status_code=404)
    if not room.is_active:
        raise AppServiceError("Нельзя бронировать неактивный номер", status_code=400)

    client = await get_client(session, new_main_client_id)
    if client is None:
        raise AppServiceError("Client не найден", status_code=404)

    if new_guest_count > room.capacity:
        raise AppServiceError("Количество гостей превышает вместимость номера", status_code=400)

    if new_status in {BookingStatus.checked_in, BookingStatus.completed}:
        raise AppServiceError("Недопустимый статус при ручном обновлении booking", status_code=400)

    if await has_booking_overlap(
        session,
        room_id=new_room_id,
        date_from=new_date_from,
        date_to=new_date_to,
        exclude_booking_id=booking.id,
    ):
        raise AppServiceError("Номер уже забронирован на указанный период", status_code=400)

    if await has_stay_overlap(
        session,
        room_id=new_room_id,
        date_from=new_date_from,
        date_to=new_date_to,
    ):
        raise AppServiceError("Номер занят проживающими на указанный период", status_code=400)

    for field_name, value in data.items():
        setattr(booking, field_name, value)

    await session.commit()
    return await get_booking_detail(session, booking.id)


async def cancel_booking(
    session: AsyncSession,
    booking_id: int,
) -> BookingDetailedRead:
    booking = await get_booking(session, booking_id)
    if booking is None:
        raise AppServiceError("Booking не найден", status_code=404)

    if booking.status in {BookingStatus.checked_in, BookingStatus.completed}:
        raise AppServiceError("Нельзя отменить booking после заселения/выполнения", status_code=400)

    booking.status = BookingStatus.cancelled
    await session.commit()
    return await get_booking_detail(session, booking.id)


async def check_in(
    session: AsyncSession,
    payload: CheckInCreate,
) -> StayDetailedRead:
    room = await get_room(session, payload.room_id)
    if room is None:
        raise AppServiceError("Room не найден", status_code=404)
    if not room.is_active:
        raise AppServiceError("Нельзя заселить в неактивный номер", status_code=400)

    if len(payload.guests) > room.capacity:
        raise AppServiceError("Количество гостей превышает вместимость номера", status_code=400)

    if await get_active_stay_for_room(session, payload.room_id):
        raise AppServiceError("В номере уже есть активное проживание", status_code=400)

    booking: Booking | None = None
    if payload.booking_id is not None:
        booking = await get_booking(session, payload.booking_id)
        if booking is None:
            raise AppServiceError("Booking не найден", status_code=404)
        if booking.room_id != payload.room_id:
            raise AppServiceError("Booking принадлежит другому номеру", status_code=400)
        # Не даём повторно заселить уже использованную бронь.
        if booking.status == BookingStatus.checked_in:
            raise AppServiceError("Booking уже переведён в статус «Заселён»", status_code=400)
        if booking.status in {BookingStatus.cancelled, BookingStatus.completed}:
            raise AppServiceError("Booking нельзя использовать для заселения", status_code=400)
        if not (booking.date_from <= payload.check_in_date < booking.date_to):
            raise AppServiceError("Дата заселения не входит в период booking", status_code=400)
        if booking.guest_count != len(payload.guests):
            raise AppServiceError("Количество гостей не соответствует booking", status_code=400)

    # Проверяем пересечение по дню заезда: [check_in_date, check_in_date + 1 день).
    # Если заселяем по конкретной брони, исключаем ее из проверки.
    check_in_date_to = payload.check_in_date + timedelta(days=1)
    if await has_booking_overlap(
        session,
        room_id=payload.room_id,
        date_from=payload.check_in_date,
        date_to=check_in_date_to,
        exclude_booking_id=booking.id if booking is not None else None,
    ):
        raise AppServiceError("В номере уже есть активная бронь на дату заселения", status_code=400)

    client_ids = {guest.client_id for guest in payload.guests}
    for client_id in client_ids:
        if await get_client(session, client_id) is None:
            raise AppServiceError(f"Client {client_id} не найден", status_code=404)

    stay = Stay(
        room_id=payload.room_id,
        booking_id=payload.booking_id,
        check_in_date=payload.check_in_date,
        planned_check_out_date=payload.planned_check_out_date,
        actual_check_out_date=None,
        comment=payload.comment,
        status=StayStatus.active,
        price_per_day=room.daily_price,
    )
    session.add(stay)
    await session.flush()

    for guest in payload.guests:
        session.add(
            StayGuest(
                stay_id=stay.id,
                client_id=guest.client_id,
                guest_type=guest.guest_type,
            )
        )

    if booking is not None:
        booking.status = BookingStatus.checked_in

    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise AppServiceError("Не удалось выполнить заселение", status_code=400) from exc

    return await get_stay_detail(session, stay.id)


async def update_stay(
    session: AsyncSession,
    stay_id: int,
    payload: StayUpdate,
) -> StayDetailedRead:
    stay = await get_stay(session, stay_id)
    if stay is None:
        raise AppServiceError("Stay не найден", status_code=404)

    data = payload.model_dump(exclude_unset=True)
    if not data:
        return await get_stay_detail(session, stay.id)

    # Если счет уже сформирован, блокируем изменение финансово-критичных полей.
    existing_invoice = await session.scalar(select(Invoice).where(Invoice.stay_id == stay.id))
    if existing_invoice is not None:
        forbidden_fields = {
            "room_id",
            "check_in_date",
            "planned_check_out_date",
            "status",
            "actual_check_out_date",
            "price_per_day",
        }
        if any(field in data for field in forbidden_fields):
            raise AppServiceError(
                "Нельзя изменить даты/статус/стоимость проживания после формирования счета",
                status_code=400,
            )

    new_check_in_date = data.get("check_in_date", stay.check_in_date)
    new_planned_check_out_date = data.get("planned_check_out_date", stay.planned_check_out_date)
    new_status = data.get("status", stay.status)
    new_actual_check_out_date = data.get("actual_check_out_date", stay.actual_check_out_date)

    # Если переводим проживание в статус "Выселен" без даты, ставим текущую дату.
    if new_status == StayStatus.checked_out and new_actual_check_out_date is None:
        new_actual_check_out_date = date.today()
        data["actual_check_out_date"] = new_actual_check_out_date
    if new_status != StayStatus.checked_out:
        new_actual_check_out_date = None
        data["actual_check_out_date"] = None

    if (
        new_planned_check_out_date is not None
        and new_planned_check_out_date < new_check_in_date
    ):
        raise AppServiceError("Плановая дата выезда не может быть раньше даты заселения", status_code=400)

    if (
        new_actual_check_out_date is not None
        and new_actual_check_out_date < new_check_in_date
    ):
        raise AppServiceError("Фактическая дата выезда не может быть раньше даты заселения", status_code=400)

    # Для активного проживания проверяем пересечения с другими проживающими и бронями.
    if new_status == StayStatus.active:
        overlap_end_date = new_planned_check_out_date or (new_check_in_date + timedelta(days=1))
        if await has_stay_overlap(
            session,
            room_id=stay.room_id,
            date_from=new_check_in_date,
            date_to=overlap_end_date,
            exclude_stay_id=stay.id,
        ):
            raise AppServiceError("Номер пересекается с другим активным проживанием", status_code=400)
        if await has_booking_overlap(
            session,
            room_id=stay.room_id,
            date_from=new_check_in_date,
            date_to=overlap_end_date,
            exclude_booking_id=stay.booking_id,
        ):
            raise AppServiceError("Период проживания пересекается с активной бронью", status_code=400)

    for field_name, value in data.items():
        setattr(stay, field_name, value)

    # Если проживание связано с бронью и завершено, переводим бронь в статус "Выполнено".
    if stay.status == StayStatus.checked_out and stay.booking_id is not None:
        booking = await get_booking(session, stay.booking_id)
        if booking is not None:
            booking.status = BookingStatus.completed

    await session.commit()
    return await get_stay_detail(session, stay.id)


async def add_stay_guest(
    session: AsyncSession,
    stay_id: int,
    payload: StayGuestCreate,
) -> StayDetailedRead:
    stay = await get_stay(session, stay_id)
    if stay is None:
        raise AppServiceError("Stay не найден", status_code=404)
    if stay.status != StayStatus.active:
        raise AppServiceError("Добавлять гостей можно только в активное проживание", status_code=400)

    room = await get_room(session, stay.room_id)
    if room is None:
        raise AppServiceError("Room не найден", status_code=404)

    client = await get_client(session, payload.client_id)
    if client is None:
        raise AppServiceError("Client не найден", status_code=404)

    existing_guests = (await get_stay_detail(session, stay_id)).guests
    if any(item.client_id == payload.client_id for item in existing_guests):
        raise AppServiceError("Этот клиент уже добавлен в проживание", status_code=400)

    if len(existing_guests) + 1 > room.capacity:
        raise AppServiceError("Превышена вместимость номера", status_code=400)

    main_count = sum(1 for item in existing_guests if item.guest_type == GuestType.main)
    if payload.guest_type == GuestType.main and main_count >= 1:
        raise AppServiceError("В проживании уже есть основной гость", status_code=400)

    stay_guest = StayGuest(
        stay_id=stay_id,
        client_id=payload.client_id,
        guest_type=payload.guest_type,
    )
    session.add(stay_guest)
    await session.commit()
    return await get_stay_detail(session, stay_id)


async def update_stay_guest(
    session: AsyncSession,
    stay_id: int,
    stay_guest_id: int,
    payload: StayGuestUpdate,
) -> StayDetailedRead:
    stay = await get_stay(session, stay_id)
    if stay is None:
        raise AppServiceError("Stay не найден", status_code=404)

    stay_guest = await get_stay_guest(session, stay_id, stay_guest_id)
    if stay_guest is None:
        raise AppServiceError("StayGuest не найден", status_code=404)

    if payload.guest_type is not None:
        detailed = await get_stay_detail(session, stay_id)
        main_count = sum(1 for item in detailed.guests if item.guest_type == GuestType.main)
        if stay_guest.guest_type == GuestType.main and payload.guest_type != GuestType.main and main_count == 1:
            raise AppServiceError("Нельзя убрать единственного основного гостя", status_code=400)
        if stay_guest.guest_type != GuestType.main and payload.guest_type == GuestType.main and main_count >= 1:
            raise AppServiceError("В проживании уже есть основной гость", status_code=400)
        stay_guest.guest_type = payload.guest_type

    await session.commit()
    return await get_stay_detail(session, stay_id)


async def delete_stay_guest(
    session: AsyncSession,
    stay_id: int,
    stay_guest_id: int,
) -> StayDetailedRead:
    stay = await get_stay(session, stay_id)
    if stay is None:
        raise AppServiceError("Stay не найден", status_code=404)

    stay_guest = await get_stay_guest(session, stay_id, stay_guest_id)
    if stay_guest is None:
        raise AppServiceError("StayGuest не найден", status_code=404)

    detailed = await get_stay_detail(session, stay_id)
    if len(detailed.guests) <= 1:
        raise AppServiceError("Нельзя удалить последнего гостя из проживания", status_code=400)

    main_count = sum(1 for item in detailed.guests if item.guest_type == GuestType.main)
    if stay_guest.guest_type == GuestType.main and main_count == 1:
        raise AppServiceError("Нельзя удалить единственного основного гостя", status_code=400)

    await session.delete(stay_guest)
    await session.commit()
    return await get_stay_detail(session, stay_id)


async def checkout_stay(
    session: AsyncSession,
    stay_id: int,
    payload: CheckoutCreate,
) -> InvoiceDetailedRead:
    stay = await get_stay(session, stay_id)
    if stay is None:
        raise AppServiceError("Stay не найден", status_code=404)
    if stay.status != StayStatus.active:
        raise AppServiceError("Выселение возможно только для активного проживания", status_code=400)

    # По бизнес-правилу API выселения поддерживает только статус "Выселен".
    if payload.status != StayStatus.checked_out:
        raise AppServiceError(
            "Для выселения поддерживается только статус «Выселен»",
            status_code=400,
        )

    # Если дата выезда не передана, автоматически используем текущую дату сервера.
    actual_check_out_date = payload.actual_check_out_date or date.today()

    if actual_check_out_date < stay.check_in_date:
        raise AppServiceError("Дата выселения не может быть раньше даты заселения", status_code=400)

    existing_invoice = await session.scalar(select(Invoice).where(Invoice.stay_id == stay.id))
    if existing_invoice is not None:
        raise AppServiceError("Для этого проживания счет уже создан", status_code=400)

    stay.actual_check_out_date = actual_check_out_date
    stay.status = StayStatus.checked_out
    # Если проживание связано с бронью, переводим бронь в финальный статус "Выполнено".
    if stay.booking_id is not None:
        booking = await get_booking(session, stay.booking_id)
        if booking is not None:
            booking.status = BookingStatus.completed

    days_count = _calc_days_count(stay.check_in_date, actual_check_out_date)
    price_per_day = Decimal(stay.price_per_day)
    stay_total_amount = price_per_day * days_count
    room_services_total = await _calc_room_services_total(session, stay.room_id)
    total_amount = stay_total_amount + room_services_total

    invoice = Invoice(
        stay_id=stay.id,
        invoice_number=f"INV-{stay.id}-{uuid4().hex[:8].upper()}",
        days_count=days_count,
        price_per_day=price_per_day,
        total_amount=total_amount,
        status=InvoiceStatus.created,
    )
    session.add(invoice)

    await session.commit()
    return await get_invoice_detail(session, invoice.id)


async def update_invoice_status(
    session: AsyncSession,
    invoice_id: int,
    payload: InvoiceUpdate,
) -> InvoiceDetailedRead:
    invoice = await get_invoice(session, invoice_id)
    if invoice is None:
        raise AppServiceError("Invoice не найден", status_code=404)

    if payload.status is not None:
        invoice.status = payload.status
        await session.commit()

    return await get_invoice_detail(session, invoice_id)




