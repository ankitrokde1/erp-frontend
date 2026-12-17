import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/authContextValue';
import { getDashboardRouteForRole } from '../../constants/navigation';
import { Spinner } from '../ui/Spinner';

interface ProtectedRouteProps {
  children: React.ReactNode;
  anyPermission?: string[];
  requiredRole?: string;
}

export function ProtectedRoute({ children, anyPermission, requiredRole }: ProtectedRouteProps) {
  const { isAuthenticated, loading, hasAnyPermission, hasRole, activeRole } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Spinner label="Checking session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const homeRoute = getDashboardRouteForRole(activeRole);

  if (requiredRole && !hasRole(requiredRole)) {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center shadow-sm dark:border-rose-900/70 dark:bg-rose-950/40">
        <ShieldAlert className="mx-auto mb-2 h-8 w-8 text-rose-600 dark:text-rose-400" />
        <h2 className="text-lg font-bold text-rose-900 dark:text-rose-100">Access Denied</h2>
        <p className="mt-1 text-sm text-rose-700 dark:text-rose-300">
          This section requires the <code>{requiredRole}</code> role.
        </p>
        <Link
          to={homeRoute}
          className="mt-4 inline-flex items-center rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
        >
          Back to My Dashboard
        </Link>
      </div>
    );
  }

  if (anyPermission && anyPermission.length > 0 && !hasAnyPermission(anyPermission)) {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center shadow-sm dark:border-rose-900/70 dark:bg-rose-950/40">
        <ShieldAlert className="mx-auto mb-2 h-8 w-8 text-rose-600 dark:text-rose-400" />
        <h2 className="text-lg font-bold text-rose-900 dark:text-rose-100">Access Denied</h2>
        <p className="mt-1 text-sm text-rose-700 dark:text-rose-300">
          You do not have permission to view this page.
        </p>
        <Link
          to={homeRoute}
          className="mt-4 inline-flex items-center rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
        >
          Back to My Dashboard
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
