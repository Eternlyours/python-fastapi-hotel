import { apiClient } from "./client";

export async function getCities(params = {}) {
  const { data } = await apiClient.get("/api/v1/cities", { params });
  return data;
}

export async function getCity(cityId) {
  const { data } = await apiClient.get(`/api/v1/cities/${cityId}`);
  return data;
}

export async function createCity(payload) {
  const { data } = await apiClient.post("/api/v1/cities", payload);
  return data;
}

export async function updateCity(cityId, payload) {
  const { data } = await apiClient.patch(`/api/v1/cities/${cityId}`, payload);
  return data;
}

export async function deleteCity(cityId) {
  await apiClient.delete(`/api/v1/cities/${cityId}`);
}
