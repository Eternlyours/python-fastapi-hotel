import { apiClient } from "./client";

export async function getCleaningSchedules(params = {}) {
  const { data } = await apiClient.get("/api/v1/cleaning-schedules", { params });
  return data;
}

export async function createCleaningSchedule(payload) {
  const { data } = await apiClient.post("/api/v1/cleaning-schedules", payload);
  return data;
}

export async function updateCleaningSchedule(scheduleId, payload) {
  const { data } = await apiClient.patch(`/api/v1/cleaning-schedules/${scheduleId}`, payload);
  return data;
}

export async function deleteCleaningSchedule(scheduleId) {
  await apiClient.delete(`/api/v1/cleaning-schedules/${scheduleId}`);
}

export async function applyTemporaryCleaningChange(payload) {
  const { data } = await apiClient.post("/api/v1/cleaning-schedules/temporary-change", payload);
  return data;
}

export async function getClientRoomCleaners(params) {
  const { data } = await apiClient.get("/api/v1/cleaning-schedules/client-room-cleaners", {
    params,
  });
  return data;
}
