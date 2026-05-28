import { apiClient } from "./client";

export async function getEmployees(params = {}) {
  const { data } = await apiClient.get("/api/v1/employees", { params });
  return data;
}

export async function getEmployee(employeeId) {
  const { data } = await apiClient.get(`/api/v1/employees/${employeeId}`);
  return data;
}

export async function createEmployee(payload) {
  const { data } = await apiClient.post("/api/v1/employees", payload);
  return data;
}

export async function updateEmployee(employeeId, payload) {
  const { data } = await apiClient.patch(`/api/v1/employees/${employeeId}`, payload);
  return data;
}

export async function deleteEmployee(employeeId) {
  await apiClient.delete(`/api/v1/employees/${employeeId}`);
}
