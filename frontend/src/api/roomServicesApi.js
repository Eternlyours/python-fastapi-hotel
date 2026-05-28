import { apiClient } from "./client";

export async function createRoomService(payload) {
  const { data } = await apiClient.post("/api/v1/room-services", payload);
  return data;
}

export async function updateRoomService(roomServiceId, payload) {
  const { data } = await apiClient.patch(`/api/v1/room-services/${roomServiceId}`, payload);
  return data;
}

export async function deleteRoomService(roomServiceId) {
  await apiClient.delete(`/api/v1/room-services/${roomServiceId}`);
}
