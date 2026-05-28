import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Spin } from "antd";
import MainShell from "./MainShell.jsx";
import InitialAdminPage from "../pages/InitialAdminPage.jsx";
import LoginPage from "../pages/LoginPage.jsx";
import { useAuth } from "./AuthProvider.jsx";

function FullscreenLoader() {
  return (
    <div className="auth-page">
      <Spin size="large" />
    </div>
  );
}

function ProtectedRoute({ children }) {
  const { status } = useAuth();
  if (status === "unknown") {
    return <FullscreenLoader />;
  }
  if (status !== "authenticated") {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function GuestRoute({ children }) {
  const { status } = useAuth();
  if (status === "unknown") {
    return <FullscreenLoader />;
  }
  if (status === "authenticated") {
    return <Navigate to="/" replace />;
  }
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            <GuestRoute>
              <LoginPage />
            </GuestRoute>
          }
        />
        <Route
          path="/initial-admin"
          element={
            <GuestRoute>
              <InitialAdminPage />
            </GuestRoute>
          }
        />
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <MainShell />
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
