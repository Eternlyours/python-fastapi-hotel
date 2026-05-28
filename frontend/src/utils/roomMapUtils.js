export function toRoomStatus(room, availabilityItem) {
  if (!room?.is_active) return "inactive";
  if (!availabilityItem) return "free";
  if (Number(availabilityItem.free_places ?? 0) <= 0) return "occupied";
  if (Number(availabilityItem.free_places ?? 0) < Number(availabilityItem.capacity ?? 0)) {
    return "partial";
  }
  return "free";
}

export function toRoomStatusFromAvailabilityRow(row) {
  if (!row?.room?.is_active) return "inactive";
  if (Number(row?.occupied_places ?? 0) <= 0) return "free";
  if (Number(row?.free_places ?? 0) > 0) return "partial";
  return "occupied";
}

export function buildRoomCard({
  room,
  availabilityItem,
  isBookedToday = false,
  fallbackRoomTypeName = "Тип не указан",
  fallbackFloorName = "Этаж не указан",
}) {
  return {
    id: room.id,
    number: room.number,
    status: toRoomStatus(room, availabilityItem),
    roomTypeName: room.room_type?.name ?? fallbackRoomTypeName,
    floorName: room.floor?.number ? `${room.floor.number} этаж` : fallbackFloorName,
    capacity: availabilityItem?.capacity ?? room.capacity,
    freePlaces: availabilityItem?.free_places ?? room.capacity,
    dailyPrice: room.daily_price,
    isBookedToday,
  };
}
