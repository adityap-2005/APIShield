/**
 * ProtectedRoute.jsx
 *
 * Route guard component that protects private pages.
 * If the user is not authenticated, redirects to /login.
 */

import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import LoadingSpinner from "./LoadingSpinner";

export default function ProtectedRoute() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <LoadingSpinner message="Checking authentication..." fullScreen />
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
