import { apiClient } from "./client";

export async function getRoomTypes(params = {}) {
  const { data } = await apiClient.get("/api/v1/room-types", { params });
  return data;
}

export async function getRoomType(roomTypeId) {
  const { data } = await apiClient.get(`/api/v1/room-types/${roomTypeId}`);
  return data;
}

export async function createRoomType(payload) {
  const { data } = await apiClient.post("/api/v1/room-types", payload);
  return data;
}

export async function updateRoomType(roomTypeId, payload) {
  const { data } = await apiClient.patch(`/api/v1/room-types/${roomTypeId}`, payload);
  return data;
}

export async function deleteRoomType(roomTypeId) {
  await apiClient.delete(`/api/v1/room-types/${roomTypeId}`);
}
