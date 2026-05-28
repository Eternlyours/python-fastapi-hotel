import { apiClient } from "./client";

export async function getMyProfile() {
  const { data } = await apiClient.get("/api/v1/auth/profile");
  return data;
}

export async function updateMyProfile(payload) {
  const { data } = await apiClient.patch("/api/v1/auth/profile", payload);
  return data;
}
