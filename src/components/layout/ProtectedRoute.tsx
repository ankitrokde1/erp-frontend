import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Spinner } from '../ui/Spinner';

interface ProtectedRouteProps {
  children: React.ReactNode;
  anyPermission?: string[];
  requiredRole?: string;
}

export function ProtectedRoute({ children, anyPermission, requiredRole }: ProtectedRouteProps) {
  const { isAuthenticated, loading, hasAnyPermission, hasRole } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label="Checking session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requiredRole && !hasRole(requiredRole)) {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
        <h2 className="text-lg font-bold text-rose-900">Access Denied</h2>
        <p className="mt-1 text-sm text-rose-700">
          This section requires the <code>{requiredRole}</code> role.
        </p>
      </div>
    );
  }

  if (anyPermission && anyPermission.length > 0 && !hasAnyPermission(anyPermission)) {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
        <h2 className="text-lg font-bold text-rose-900">Access Denied</h2>
        <p className="mt-1 text-sm text-rose-700">
          You do not have permission to view this page.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
