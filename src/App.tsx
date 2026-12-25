import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/authContextValue';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastProvider';
import { getDashboardRouteForRole } from './constants/navigation';
import { SkeletonBlock, SkeletonChart, SkeletonKpiGrid, SkeletonTable } from './components/ui/Skeleton';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';

const LoginPage = lazy(() =>
  import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
);
const ResetPasswordPage = lazy(() =>
  import('./pages/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
);
const ProfilePage = lazy(() =>
  import('./pages/auth/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const SuperAdminDashboardPage = lazy(() => import('./pages/admin/SuperAdminDashboardPage'));
const HrDashboardPage = lazy(() => import('./pages/hr/HrDashboardPage'));
const PmDashboardPage = lazy(() => import('./pages/pm/PmDashboardPage'));
const DeveloperDashboardPage = lazy(() => import('./pages/developer/DeveloperDashboardPage'));
const QaDashboardPage = lazy(() => import('./pages/qa/QaDashboardPage'));
const SupportDashboardPage = lazy(() => import('./pages/support/SupportDashboardPage'));
const EmployeeDetailPage = lazy(() => import('./pages/hr/EmployeeDetailPage'));

const ClientsPage = lazy(() =>
  import('./pages/ClientsPage').then((m) => ({ default: m.ClientsPage })),
);
const WebsiteLeadsPage = lazy(() =>
  import('./pages/WebsiteLeadsPage').then((m) => ({ default: m.WebsiteLeadsPage })),
);
const ProjectsPage = lazy(() =>
  import('./pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })),
);
const ProjectDetailPage = lazy(() => import('./pages/ProjectDetailPage'));
const TasksPage = lazy(() =>
  import('./pages/TasksPage').then((m) => ({ default: m.TasksPage })),
);
const TimesheetsPage = lazy(() =>
  import('./pages/TimesheetsPage').then((m) => ({ default: m.TimesheetsPage })),
);
const LeavesPage = lazy(() =>
  import('./pages/LeavesPage').then((m) => ({ default: m.LeavesPage })),
);
const InvoicesPage = lazy(() =>
  import('./pages/InvoicesPage').then((m) => ({ default: m.InvoicesPage })),
);

const AttendancePage = lazy(() =>
  import('./pages/hr/AttendancePage').then((m) => ({ default: m.AttendancePage })),
);
const HolidaysPage = lazy(() =>
  import('./pages/hr/HolidaysPage').then((m) => ({ default: m.HolidaysPage })),
);
const PayrollPage = lazy(() =>
  import('./pages/hr/PayrollPage').then((m) => ({ default: m.PayrollPage })),
);
const HrDeskPage = lazy(() =>
  import('./pages/hr/HrDeskPage').then((m) => ({ default: m.HrDeskPage })),
);

const UsersPage = lazy(() =>
  import('./pages/admin/UsersPage').then((m) => ({ default: m.UsersPage })),
);
const RolesPage = lazy(() =>
  import('./pages/admin/RolesPage').then((m) => ({ default: m.RolesPage })),
);
const DepartmentsPage = lazy(() =>
  import('./pages/admin/DepartmentsPage').then((m) => ({ default: m.DepartmentsPage })),
);
const AuditLogsPage = lazy(() =>
  import('./pages/admin/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function DashboardFallback() {
  return (
    <div className="space-y-6">
      <SkeletonKpiGrid count={4} />
      <div className="grid gap-5 lg:grid-cols-3">
        <SkeletonChart />
        <SkeletonChart />
        <SkeletonChart />
      </div>
      <SkeletonTable rows={4} columns={4} />
    </div>
  );
}

function PageFallback() {
  return (
    <div className="space-y-5">
      <SkeletonBlock className="h-12 w-64" />
      <SkeletonTable rows={6} columns={5} />
    </div>
  );
}

function AuthFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#EFF1FF] p-4">
      <SkeletonBlock className="h-96 w-full max-w-md rounded-2xl" />
    </div>
  );
}

function DashboardEntry() {
  const { activeRole } = useAuth();
  const target = getDashboardRouteForRole(activeRole);
  if (target !== '/dashboard') {
    return <Navigate to={target} replace />;
  }
  return (
    <Suspense fallback={<DashboardFallback />}>
      <DashboardPage />
    </Suspense>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AuthProvider>
            <ThemeProvider>
              <BrowserRouter
                future={{
                  v7_startTransition: true,
                  v7_relativeSplatPath: true,
                }}
              >
                <Routes>
                  {/* Public auth routes matching SmtpEmailService links */}
                  <Route
                    path="/login"
                    element={
                      <Suspense fallback={<AuthFallback />}>
                        <LoginPage />
                      </Suspense>
                    }
                  />
                  <Route
                    path="/forgot-password"
                    element={
                      <Suspense fallback={<AuthFallback />}>
                        <ForgotPasswordPage />
                      </Suspense>
                    }
                  />
                  <Route
                    path="/reset-password"
                    element={
                      <Suspense fallback={<AuthFallback />}>
                        <ResetPasswordPage />
                      </Suspense>
                    }
                  />

                  {/* Authenticated portal */}
                  <Route
                    element={
                      <ProtectedRoute>
                        <AppLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route path="/" element={<Navigate to="/dashboard" replace />} />
                    <Route path="/dashboard" element={<DashboardEntry />} />
                    <Route
                      path="/admin/dashboard"
                      element={
                        <ProtectedRoute requiredRole="ROLE_SUPER_ADMIN">
                          <Suspense fallback={<DashboardFallback />}>
                            <SuperAdminDashboardPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/hr/dashboard"
                      element={
                        <ProtectedRoute requiredRole="ROLE_HR">
                          <Suspense fallback={<DashboardFallback />}>
                            <HrDashboardPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/pm/dashboard"
                      element={
                        <ProtectedRoute requiredRole="ROLE_PROJECT_MANAGER">
                          <Suspense fallback={<DashboardFallback />}>
                            <PmDashboardPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/developer/dashboard"
                      element={
                        <ProtectedRoute requiredRole="ROLE_DEVELOPER">
                          <Suspense fallback={<DashboardFallback />}>
                            <DeveloperDashboardPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/qa/dashboard"
                      element={
                        <ProtectedRoute requiredRole="ROLE_QA_ENGINEER">
                          <Suspense fallback={<DashboardFallback />}>
                            <QaDashboardPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/support/dashboard"
                      element={
                        <ProtectedRoute requiredRole="ROLE_SUPPORT_EXECUTIVE">
                          <Suspense fallback={<DashboardFallback />}>
                            <SupportDashboardPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/profile"
                      element={
                        <Suspense fallback={<PageFallback />}>
                          <ProfilePage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="/timesheets"
                      element={
                        <ProtectedRoute anyPermission={['TASK_UPDATE']}>
                          <Suspense fallback={<PageFallback />}>
                            <TimesheetsPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/leaves"
                      element={
                        <Suspense fallback={<PageFallback />}>
                          <LeavesPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="/attendance"
                      element={
                        <Suspense fallback={<PageFallback />}>
                          <AttendancePage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="/holidays"
                      element={
                        <Suspense fallback={<PageFallback />}>
                          <HolidaysPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="/payroll"
                      element={
                        <Suspense fallback={<PageFallback />}>
                          <PayrollPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="/hr-desk"
                      element={
                        <Suspense fallback={<PageFallback />}>
                          <HrDeskPage />
                        </Suspense>
                      }
                    />

                    <Route
                      path="/clients"
                      element={
                        <ProtectedRoute anyPermission={['CLIENT_READ']}>
                          <Suspense fallback={<PageFallback />}>
                            <ClientsPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/website-leads"
                      element={
                        <ProtectedRoute anyPermission={['CLIENT_READ']}>
                          <Suspense fallback={<PageFallback />}>
                            <WebsiteLeadsPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/projects"
                      element={
                        <ProtectedRoute anyPermission={['PROJECT_READ']}>
                          <Suspense fallback={<PageFallback />}>
                            <ProjectsPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/projects/:id"
                      element={
                        <ProtectedRoute anyPermission={['PROJECT_READ']}>
                          <Suspense fallback={<PageFallback />}>
                            <ProjectDetailPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/tasks"
                      element={
                        <ProtectedRoute anyPermission={['PROJECT_READ']}>
                          <Suspense fallback={<PageFallback />}>
                            <TasksPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/invoices"
                      element={
                        <ProtectedRoute anyPermission={['BILLING_READ']}>
                          <Suspense fallback={<PageFallback />}>
                            <InvoicesPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/users"
                      element={
                        <ProtectedRoute anyPermission={['USER_READ']}>
                          <Suspense fallback={<PageFallback />}>
                            <UsersPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/hr/employees/:id"
                      element={
                        <ProtectedRoute anyPermission={['USER_READ']}>
                          <Suspense fallback={<PageFallback />}>
                            <EmployeeDetailPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/roles"
                      element={
                        <ProtectedRoute anyPermission={['ROLE_MANAGE']}>
                          <Suspense fallback={<PageFallback />}>
                            <RolesPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/departments"
                      element={
                        <ProtectedRoute anyPermission={['USER_READ']}>
                          <Suspense fallback={<PageFallback />}>
                            <DepartmentsPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/audit-logs"
                      element={
                        <ProtectedRoute requiredRole="ROLE_SUPER_ADMIN">
                          <Suspense fallback={<PageFallback />}>
                            <AuditLogsPage />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    />
                  </Route>

                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
              </BrowserRouter>
            </ThemeProvider>
          </AuthProvider>
        </ToastProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}

export default App;
