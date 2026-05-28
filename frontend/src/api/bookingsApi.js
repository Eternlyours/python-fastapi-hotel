import { apiClient } from "./client";

export async function getBookings(params = {}) {
  const { data } = await apiClient.get("/api/v1/bookings", { params });
  return data;
}

export async function getBooking(bookingId) {
  const { data } = await apiClient.get(`/api/v1/bookings/${bookingId}`);
  return data;
}

export async function createBooking(payload) {
  const { data } = await apiClient.post("/api/v1/bookings", payload);
  return data;
}

export async function updateBooking(bookingId, payload) {
  const { data } = await apiClient.patch(`/api/v1/bookings/${bookingId}`, payload);
  return data;
}

export async function cancelBooking(bookingId) {
  const { data } = await apiClient.post(`/api/v1/bookings/${bookingId}/cancel`);
  return data;
}
