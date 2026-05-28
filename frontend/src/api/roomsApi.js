import { apiClient } from "./client";

export async function getAvailability(targetDate) {
  const { data } = await apiClient.get("/api/v1/reports/availability", {
    params: { target_date: targetDate },
  });
  return data;
}

export async function getRooms(params = {}) {
  const { data } = await apiClient.get("/api/v1/rooms", { params });
  return data;
}

export async function getRoom(roomId) {
  const { data } = await apiClient.get(`/api/v1/rooms/${roomId}`);
  return data;
}

export async function createRoom(payload) {
  const { data } = await apiClient.post("/api/v1/rooms", payload);
  return data;
}

export async function updateRoom(roomId, payload) {
  const { data } = await apiClient.patch(`/api/v1/rooms/${roomId}`, payload);
  return data;
}

export async function deleteRoom(roomId) {
  await apiClient.delete(`/api/v1/rooms/${roomId}`);
}

export async function uploadRoomPhoto(roomId, file, options = {}) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("is_main", String(options.is_main ?? true));
  if (options.description) {
    formData.append("description", options.description);
  }
  const { data } = await apiClient.post(`/api/v1/rooms/${roomId}/photos`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function getRoomPhotos(roomId) {
  const { data } = await apiClient.get(`/api/v1/rooms/${roomId}/photos`);
  return data;
}

export async function updateRoomPhoto(roomId, photoId, payload) {
  const { data } = await apiClient.patch(`/api/v1/rooms/${roomId}/photos/${photoId}`, payload);
  return data;
}

export async function deleteRoomPhoto(roomId, photoId) {
  await apiClient.delete(`/api/v1/rooms/${roomId}/photos/${photoId}`);
}
