import { apiClient } from "./client";

export async function getFloors(params = {}) {
  const { data } = await apiClient.get("/api/v1/floors", { params });
  return data;
}

export async function getFloor(floorId) {
  const { data } = await apiClient.get(`/api/v1/floors/${floorId}`);
  return data;
}

export async function createFloor(payload) {
  const { data } = await apiClient.post("/api/v1/floors", payload);
  return data;
}

export async function updateFloor(floorId, payload) {
  const { data } = await apiClient.patch(`/api/v1/floors/${floorId}`, payload);
  return data;
}

export async function deleteFloor(floorId) {
  await apiClient.delete(`/api/v1/floors/${floorId}`);
}
