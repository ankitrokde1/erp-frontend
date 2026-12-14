import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './components/ui/Toast';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { LoginPage } from './pages/auth/LoginPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { ProfilePage } from './pages/auth/ProfilePage';
import { DashboardPage } from './pages/DashboardPage';
import { ClientsPage } from './pages/ClientsPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { TasksPage } from './pages/TasksPage';
import { TimesheetsPage } from './pages/TimesheetsPage';
import { LeavesPage } from './pages/LeavesPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { AttendancePage } from './pages/hr/AttendancePage';
import { HolidaysPage } from './pages/hr/HolidaysPage';
import { PayrollPage } from './pages/hr/PayrollPage';
import { HrDeskPage } from './pages/hr/HrDeskPage';
import { UsersPage } from './pages/admin/UsersPage';
import { RolesPage } from './pages/admin/RolesPage';
import { DepartmentsPage } from './pages/admin/DepartmentsPage';
import { AuditLogsPage } from './pages/admin/AuditLogsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public auth routes matching SmtpEmailService links */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              {/* Authenticated portal */}
              <Route
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/timesheets" element={<TimesheetsPage />} />
                <Route path="/leaves" element={<LeavesPage />} />
                <Route path="/attendance" element={<AttendancePage />} />
                <Route path="/holidays" element={<HolidaysPage />} />
                <Route path="/payroll" element={<PayrollPage />} />
                <Route path="/hr-desk" element={<HrDeskPage />} />

                <Route path="/dashboard" element={<DashboardPage />} />
                <Route
                  path="/clients"
                  element={
                    <ProtectedRoute anyPermission={['CLIENT_READ']}>
                      <ClientsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/projects"
                  element={
                    <ProtectedRoute anyPermission={['PROJECT_READ']}>
                      <ProjectsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/tasks"
                  element={
                    <ProtectedRoute anyPermission={['PROJECT_READ']}>
                      <TasksPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/invoices"
                  element={
                    <ProtectedRoute anyPermission={['BILLING_READ']}>
                      <InvoicesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/users"
                  element={
                    <ProtectedRoute anyPermission={['USER_READ']}>
                      <UsersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/roles"
                  element={
                    <ProtectedRoute anyPermission={['ROLE_MANAGE']}>
                      <RolesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/departments"
                  element={
                    <ProtectedRoute anyPermission={['USER_READ']}>
                      <DepartmentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/audit-logs"
                  element={
                    <ProtectedRoute requiredRole="ROLE_SUPER_ADMIN">
                      <AuditLogsPage />
                    </ProtectedRoute>
                  }
                />
              </Route>

              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;
