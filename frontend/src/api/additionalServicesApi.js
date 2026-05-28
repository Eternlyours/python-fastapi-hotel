import { apiClient } from "./client";

export async function getAdditionalServices(params = {}) {
  const { data } = await apiClient.get("/api/v1/additional-services", { params });
  return data;
}

export async function getAdditionalService(serviceId) {
  const { data } = await apiClient.get(`/api/v1/additional-services/${serviceId}`);
  return data;
}

export async function createAdditionalService(payload) {
  const { data } = await apiClient.post("/api/v1/additional-services", payload);
  return data;
}

export async function updateAdditionalService(serviceId, payload) {
  const { data } = await apiClient.patch(
    `/api/v1/additional-services/${serviceId}`,
    payload
  );
  return data;
}

export async function deleteAdditionalService(serviceId) {
  await apiClient.delete(`/api/v1/additional-services/${serviceId}`);
}
