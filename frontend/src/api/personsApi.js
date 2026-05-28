import { apiClient } from "./client";

export async function getPersons(params = {}) {
  const { data } = await apiClient.get("/api/v1/persons", { params });
  return data;
}

export async function getPerson(personId) {
  const { data } = await apiClient.get(`/api/v1/persons/${personId}`);
  return data;
}

export async function createPerson(payload) {
  const { data } = await apiClient.post("/api/v1/persons", payload);
  return data;
}

export async function updatePerson(personId, payload) {
  const { data } = await apiClient.patch(`/api/v1/persons/${personId}`, payload);
  return data;
}

export async function uploadPersonPhoto(personId, file, options = {}) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("is_main", String(options.is_main ?? true));
  if (options.description) {
    formData.append("description", options.description);
  }
  const { data } = await apiClient.post(`/api/v1/persons/${personId}/photos`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function getPersonPhotos(personId) {
  const { data } = await apiClient.get(`/api/v1/persons/${personId}/photos`);
  return data;
}

export async function updatePersonPhoto(personId, photoId, payload) {
  const { data } = await apiClient.patch(`/api/v1/persons/${personId}/photos/${photoId}`, payload);
  return data;
}

export async function deletePersonPhoto(personId, photoId) {
  await apiClient.delete(`/api/v1/persons/${personId}/photos/${photoId}`);
}
