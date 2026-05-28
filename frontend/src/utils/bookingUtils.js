const ACTIVE_BOOKING_STATUSES = new Set(["Создано", "Подтверждено"]);

function normalizeDate(value) {
  if (!value) return null;
  return String(value).slice(0, 10);
}

export function getTodayIso() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isBookingActiveForDate(booking, targetDateIso) {
  if (!booking || !ACTIVE_BOOKING_STATUSES.has(booking.status)) return false;

  const dateFrom = normalizeDate(booking.date_from);
  const dateTo = normalizeDate(booking.date_to);
  const targetDate = normalizeDate(targetDateIso);

  if (!dateFrom || !dateTo || !targetDate) return false;

  // Полуинтервал [date_from, date_to): дата выезда не считается занятым днем.
  return dateFrom <= targetDate && targetDate < dateTo;
}

export function getBookedRoomIdsForDate(bookings, targetDateIso) {
  const roomIds = new Set();

  for (const booking of bookings ?? []) {
    if (!isBookingActiveForDate(booking, targetDateIso)) continue;
    const roomId = booking.room_id ?? booking.room?.id ?? null;
    if (roomId != null) {
      roomIds.add(roomId);
    }
  }

  return roomIds;
}
