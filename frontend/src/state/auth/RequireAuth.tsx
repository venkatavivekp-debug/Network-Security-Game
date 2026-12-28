import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role === 'ADMIN' && location.pathname !== '/admin') return <Navigate to='/admin' replace />;
  if (user.role !== 'ADMIN' && location.pathname === '/admin') return <Navigate to='/messaging' replace />;
  return <>{children}</>;
}

