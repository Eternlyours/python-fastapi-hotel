import { apiClient } from "./client";

export async function createUser(payload) {
  const { data } = await apiClient.post("/api/v1/users", payload);
  return data;
}
