import dayjs from "dayjs";

function fullName(person) {
  if (!person) return "Не указан";
  return [person.last_name, person.first_name, person.middle_name]
    .filter(Boolean)
    .join(" ");
}

function intersectsWindow(stay, windowStart, windowEnd) {
  const stayStart = dayjs(stay.check_in_date);

  // Для активного проживания без фактического выезда считаем период открытым.
  if (stay.status === "Проживает" && !stay.actual_check_out_date) {
    return stayStart.isBefore(windowEnd) || stayStart.isSame(windowEnd, "day");
  }

  const stayEndRaw = stay.actual_check_out_date ?? stay.planned_check_out_date ?? null;

  if (!stayEndRaw) {
    return stayStart.isBefore(windowEnd) || stayStart.isSame(windowEnd, "day");
  }

  const stayEnd = dayjs(stayEndRaw);
  return stayStart.isBefore(windowEnd) && stayEnd.isAfter(windowStart);
}

export function getRoomStaysNextTwoMonths(stays, roomId, now = dayjs()) {
  if (!roomId) return [];

  const windowStart = now.startOf("day");
  const windowEnd = now.add(2, "month").startOf("day");

  return (stays ?? [])
    .filter((stay) => stay.room_id === roomId)
    .filter((stay) => intersectsWindow(stay, windowStart, windowEnd))
    .sort((a, b) => dayjs(a.check_in_date).valueOf() - dayjs(b.check_in_date).valueOf());
}

export function mapStayRows(stays) {
  return (stays ?? []).map((stay) => ({
    key: stay.id,
    id: stay.id,
    check_in_date: stay.check_in_date,
    planned_check_out_date: stay.planned_check_out_date,
    actual_check_out_date: stay.actual_check_out_date,
    status: stay.status,
    main_guest_name: fullName(stay.main_guest?.person),
  }));
}

function intersectsBookingWindow(booking, windowStart, windowEnd) {
  const bookingStart = dayjs(booking.date_from);
  const bookingEnd = dayjs(booking.date_to);
  return bookingStart.isBefore(windowEnd) && bookingEnd.isAfter(windowStart);
}

export function getRoomBookingsNextTwoMonths(bookings, roomId, now = dayjs()) {
  if (!roomId) return [];

  const windowStart = now.startOf("day");
  const windowEnd = now.add(2, "month").startOf("day");
  const activeBookingStatuses = new Set(["Создано", "Подтверждено", "Заселён"]);

  return (bookings ?? [])
    .filter((booking) => booking.room_id === roomId)
    .filter((booking) => activeBookingStatuses.has(booking.status))
    .filter((booking) => intersectsBookingWindow(booking, windowStart, windowEnd))
    .sort((a, b) => dayjs(a.date_from).valueOf() - dayjs(b.date_from).valueOf());
}

export function mapBookingRows(bookings) {
  return (bookings ?? []).map((booking) => ({
    key: booking.id,
    id: booking.id,
    date_from: booking.date_from,
    date_to: booking.date_to,
    status: booking.status,
    guest_count: booking.guest_count,
    main_client_name: fullName(booking.main_client?.person),
  }));
}
