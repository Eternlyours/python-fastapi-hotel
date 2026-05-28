import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  getCurrentStaff,
  loginStaff,
  refreshStaffToken,
} from "../api/authApi.js";
import { clearSessionStorage, readToken } from "../api/client.js";

const AuthContext = createContext(null);

function normalizeUserFromLogin(loginResponse) {
  return loginResponse?.user ?? null;
}

function normalizeUserFromMe(meResponse) {
  if (!meResponse) return null;
  return {
    id: meResponse.user_id,
    username: meResponse.username,
    role: meResponse.role,
    person_id: meResponse.person_id,
    employee_id: meResponse.employee_id,
  };
}

function persistSession({ accessToken, refreshToken, user }) {
  localStorage.setItem("access_token", accessToken);
  localStorage.setItem("refresh_token", refreshToken);
  localStorage.setItem("current_user", JSON.stringify(user ?? null));
}

function persistCurrentUser(user) {
  localStorage.setItem("current_user", JSON.stringify(user ?? null));
}

async function restoreSession() {
  const accessToken = readToken("access_token");
  const refreshToken = readToken("refresh_token");

  if (!accessToken && !refreshToken) {
    return { status: "guest", user: null };
  }

  if (accessToken) {
    try {
      const me = await getCurrentStaff();
      return { status: "authenticated", user: normalizeUserFromMe(me) };
    } catch (error) {
      if (error?.response?.status !== 401) {
        throw error;
      }
    }
  }

  if (!refreshToken) {
    clearSessionStorage();
    return { status: "guest", user: null };
  }

  const refreshed = await refreshStaffToken(refreshToken);
  localStorage.setItem("access_token", refreshed.access_token);
  localStorage.setItem("refresh_token", refreshed.refresh_token);
  const me = await getCurrentStaff();
  return { status: "authenticated", user: normalizeUserFromMe(me) };
}

export function AuthProvider({ children }) {
  const [status, setStatus] = useState("unknown");
  const [user, setUser] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const init = async () => {
      try {
        const result = await restoreSession();
        if (!isMounted) return;
        setStatus(result.status);
        setUser(result.user);
      } catch (error) {
        clearSessionStorage();
        if (!isMounted) return;
        setStatus("guest");
        setUser(null);
      }
    };

    init();

    const onLoggedOut = () => {
      if (!isMounted) return;
      setStatus("guest");
      setUser(null);
    };
    window.addEventListener("auth:logged-out", onLoggedOut);

    return () => {
      isMounted = false;
      window.removeEventListener("auth:logged-out", onLoggedOut);
    };
  }, []);

  const login = async (credentials) => {
    const response = await loginStaff(credentials);
    const nextUser = normalizeUserFromLogin(response);
    persistSession({
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      user: nextUser,
    });
    setUser(nextUser);
    setStatus("authenticated");
    return response;
  };

  const logout = () => {
    clearSessionStorage();
    setUser(null);
    setStatus("guest");
  };

  const refreshCurrentUser = async () => {
    const me = await getCurrentStaff();
    const normalized = normalizeUserFromMe(me);
    setUser(normalized);
    persistCurrentUser(normalized);
    return normalized;
  };

  const value = useMemo(
    () => ({
      status,
      user,
      login,
      logout,
      refreshCurrentUser,
      isAuthenticated: status === "authenticated",
    }),
    [status, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth должен использоваться внутри AuthProvider");
  }
  return context;
}
