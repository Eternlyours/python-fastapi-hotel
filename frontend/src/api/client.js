import axios from "axios";

const baseURL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
const REFRESH_ENDPOINT = "/api/v1/auth/refresh";

export const apiClient = axios.create({
  baseURL,
  timeout: 15000,
});

function readToken(key) {
  const value = localStorage.getItem(key);
  if (!value || value === "undefined" || value === "null") {
    return null;
  }
  return value;
}

function clearSessionStorage() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
  localStorage.removeItem("token");
  localStorage.removeItem("current_user");
}

function emitLoggedOut() {
  window.dispatchEvent(new Event("auth:logged-out"));
}

let refreshPromise = null;

async function refreshAccessToken() {
  const refreshToken = readToken("refresh_token");
  if (!refreshToken) {
    throw new Error("Отсутствует refresh токен");
  }

  const { data } = await axios.post(
    `${baseURL}${REFRESH_ENDPOINT}`,
    { refresh_token: refreshToken },
    { timeout: 15000 }
  );

  localStorage.setItem("access_token", data.access_token);
  localStorage.setItem("refresh_token", data.refresh_token);
  return data.access_token;
}

apiClient.interceptors.request.use((config) => {
  const token = readToken("access_token") || readToken("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status;
    const requestUrl = error?.config?.url || "";
    const originalRequest = error?.config;

    if (status !== 401 || !originalRequest) {
      return Promise.reject(error);
    }

    const isAuthRequest =
      requestUrl.includes("/api/v1/auth/login") ||
      requestUrl.includes("/api/v1/auth/refresh") ||
      requestUrl.includes("/api/v1/setup/initial-admin");

    if (isAuthRequest || originalRequest._retry) {
      return Promise.reject(error);
    }

    try {
      originalRequest._retry = true;

      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }

      const newAccessToken = await refreshPromise;
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return apiClient.request(originalRequest);
    } catch (refreshError) {
      clearSessionStorage();
      emitLoggedOut();
      return Promise.reject(refreshError);
    }
  }
);

export { clearSessionStorage, readToken };
