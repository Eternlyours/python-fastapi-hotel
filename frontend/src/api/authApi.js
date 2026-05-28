import { apiClient } from "./client";

export async function loginStaff(payload) {
  const { data } = await apiClient.post("/api/v1/auth/login", payload);
  return data;
}

export async function refreshStaffToken(refreshToken) {
  const { data } = await apiClient.post("/api/v1/auth/refresh", {
    refresh_token: refreshToken,
  });
  return data;
}

export async function getCurrentStaff() {
  const { data } = await apiClient.get("/api/v1/auth/me");
  return data;
}

export async function setupInitialAdmin(payload) {
  const { data } = await apiClient.post("/api/v1/setup/initial-admin", payload);
  return data;
}
