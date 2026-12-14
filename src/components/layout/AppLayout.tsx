import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Building2,
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  Clock,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  ScrollText,
  Shield,
  UserCircle,
  Users,
  Wallet,
  X,
  Briefcase,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  visible: boolean;
}

export function AppLayout() {
  const { user, logout, hasPermission, hasRole } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const mainNav: NavItem[] = [
    {
      to: '/dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      visible: true,
    },
    {
      to: '/clients',
      label: 'Clients',
      icon: Briefcase,
      visible: hasPermission('CLIENT_READ'),
    },
    {
      to: '/projects',
      label: 'Projects',
      icon: FolderKanban,
      visible: hasPermission('PROJECT_READ'),
    },
    {
      to: '/tasks',
      label: 'Tasks',
      icon: CheckSquare,
      visible: hasPermission('PROJECT_READ'),
    },
    {
      to: '/timesheets',
      label: 'Timesheets',
      icon: Clock,
      visible: true,
    },
    {
      to: '/invoices',
      label: 'Invoices',
      icon: FileText,
      visible: hasPermission('BILLING_READ'),
    },
  ];

  const hrNav: NavItem[] = [
    {
      to: '/attendance',
      label: 'Attendance',
      icon: CalendarCheck2,
      visible: true,
    },
    {
      to: '/leaves',
      label: 'Leaves',
      icon: CalendarDays,
      visible: true,
    },
    {
      to: '/holidays',
      label: 'Holidays',
      icon: CalendarRange,
      visible: true,
    },
    {
      to: '/payroll',
      label: 'Payroll & Payslips',
      icon: Wallet,
      visible: true,
    },
    {
      to: '/hr-desk',
      label: 'HR Desk & Docs',
      icon: Megaphone,
      visible: true,
    },
  ];

  const adminNav: NavItem[] = [
    {
      to: '/admin/users',
      label: 'Employees',
      icon: Users,
      visible: hasPermission('USER_READ'),
    },
    {
      to: '/admin/roles',
      label: 'Roles & Permissions',
      icon: Shield,
      visible: hasPermission('ROLE_MANAGE'),
    },
    {
      to: '/admin/departments',
      label: 'Departments',
      icon: Building2,
      visible: hasPermission('USER_READ'),
    },
    {
      to: '/admin/audit-logs',
      label: 'Audit Logs',
      icon: ScrollText,
      visible: hasRole('ROLE_SUPER_ADMIN'),
    },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderLinks = (items: NavItem[]) =>
    items
      .filter((i) => i.visible)
      .map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        );
      });

  const hasAdminItems = adminNav.some((i) => i.visible);

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-full w-64 shrink-0 flex-col bg-slate-900 text-white transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <div>
            <div className="text-base font-bold tracking-tight text-white">Veridoxa ERP</div>
            <div className="text-[11px] text-slate-400">Enterprise Core Portal</div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          <div className="space-y-1">{renderLinks(mainNav)}</div>

          <div>
            <div className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              HR & People
            </div>
            <div className="space-y-1">{renderLinks(hrNav)}</div>
          </div>

          {hasAdminItems && (
            <div>
              <div className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Administration
              </div>
              <div className="space-y-1">{renderLinks(adminNav)}</div>
            </div>
          )}
        </nav>

        <div className="border-t border-slate-800 p-3">
          <NavLink
            to="/profile"
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${
                isActive ? 'bg-slate-800 text-white' : 'text-slate-300 hover:bg-slate-800'
              }`
            }
          >
            <UserCircle className="h-5 w-5 shrink-0 text-slate-400" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold text-white">{user?.fullName}</div>
              <div className="truncate text-xs text-slate-400">{user?.employeeCode}</div>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-rose-300 transition hover:bg-slate-800 hover:text-rose-200"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-20 flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden text-sm text-slate-500 lg:block">
            Logged in as <strong className="text-slate-900">{user?.email}</strong>
          </div>
          <div className="flex items-center gap-2">
            {user?.roles.map((r) => (
              <span
                key={r}
                className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700"
              >
                {r.replace('ROLE_', '')}
              </span>
            ))}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
