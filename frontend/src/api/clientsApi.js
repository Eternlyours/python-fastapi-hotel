import { apiClient } from "./client";

export async function getClients(params = {}) {
  const { data } = await apiClient.get("/api/v1/clients", { params });
  return data;
}

export async function getClient(clientId) {
  const { data } = await apiClient.get(`/api/v1/clients/${clientId}`);
  return data;
}

export async function createClient(payload) {
  const { data } = await apiClient.post("/api/v1/clients", payload);
  return data;
}

export async function updateClient(clientId, payload) {
  const { data } = await apiClient.patch(`/api/v1/clients/${clientId}`, payload);
  return data;
}

export async function deleteClient(clientId) {
  await apiClient.delete(`/api/v1/clients/${clientId}`);
}
