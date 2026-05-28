import { apiClient } from "./client";

export async function getStays(params = {}) {
  const { data } = await apiClient.get("/api/v1/stays", { params });
  return data;
}

export async function getStay(stayId) {
  const { data } = await apiClient.get(`/api/v1/stays/${stayId}`);
  return data;
}

export async function updateStay(stayId, payload) {
  const { data } = await apiClient.patch(`/api/v1/stays/${stayId}`, payload);
  return data;
}

export async function checkInStay(payload) {
  const { data } = await apiClient.post("/api/v1/stays/check-in", payload);
  return data;
}

export async function checkoutStay(stayId, payload) {
  const { data } = await apiClient.post(`/api/v1/stays/${stayId}/checkout`, payload);
  return data;
}

export async function addStayGuest(stayId, payload) {
  const { data } = await apiClient.post(`/api/v1/stays/${stayId}/guests`, payload);
  return data;
}

export async function updateStayGuest(stayId, stayGuestId, payload) {
  const { data } = await apiClient.patch(`/api/v1/stays/${stayId}/guests/${stayGuestId}`, payload);
  return data;
}

export async function deleteStayGuest(stayId, stayGuestId) {
  const { data } = await apiClient.delete(`/api/v1/stays/${stayId}/guests/${stayGuestId}`);
  return data;
}
