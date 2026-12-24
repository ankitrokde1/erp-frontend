import type React from 'react';
import {
  Briefcase,
  Building2,
  Bug,
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  Clock,
  FileText,
  FolderKanban,
  Globe,
  Headphones,
  LayoutDashboard,
  Megaphone,
  ScrollText,
  Shield,
  Users,
  Wallet,
} from 'lucide-react';
import type { WorkspaceRole } from './roles';

export interface NavItemConfig {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  visible: boolean;
}

export interface NavSectionConfig {
  title?: string;
  items: NavItemConfig[];
}

interface AuthCheckers {
  hasPermission: (perm: string) => boolean;
  hasRole: (role: string) => boolean;
}

export function getDashboardRouteForRole(role: WorkspaceRole): string {
  switch (role) {
    case 'ROLE_SUPER_ADMIN':
      return '/admin/dashboard';
    case 'ROLE_HR':
      return '/hr/dashboard';
    case 'ROLE_PROJECT_MANAGER':
      return '/pm/dashboard';
    case 'ROLE_DEVELOPER':
      return '/developer/dashboard';
    case 'ROLE_QA_ENGINEER':
      return '/qa/dashboard';
    case 'ROLE_SUPPORT_EXECUTIVE':
      return '/support/dashboard';
    default:
      return '/dashboard';
  }
}

export function getNavigationSections(
  activeRole: WorkspaceRole,
  { hasPermission, hasRole }: AuthCheckers,
): NavSectionConfig[] {
  const canClients = hasPermission('CLIENT_READ');
  const canProjects = hasPermission('PROJECT_READ');
  const canTimesheets = hasPermission('TASK_UPDATE');
  const canBilling = hasPermission('BILLING_READ');
  const canUsers = hasPermission('USER_READ');
  const canRoles = hasPermission('ROLE_MANAGE');
  const isSuperAdmin = hasRole('ROLE_SUPER_ADMIN');

  let sections: NavSectionConfig[];

  switch (activeRole) {
    case 'ROLE_SUPER_ADMIN':
      sections = [
        {
          title: 'Executive & Delivery',
          items: [
            { to: '/admin/dashboard', label: 'Executive Dashboard', icon: LayoutDashboard, visible: true },
            { to: '/clients', label: 'Clients', icon: Briefcase, visible: canClients },
            { to: '/website-leads', label: 'Website Leads', icon: Globe, visible: canClients || isSuperAdmin },
            { to: '/projects', label: 'Projects', icon: FolderKanban, visible: canProjects },
            { to: '/tasks', label: 'Tasks', icon: CheckSquare, visible: canProjects },
            { to: '/timesheets', label: 'Timesheets', icon: Clock, visible: canTimesheets },
            { to: '/invoices', label: 'Invoices & Billing', icon: FileText, visible: canBilling },
          ],
        },
        {
          title: 'HR & People',
          items: [
            { to: '/attendance', label: 'Attendance', icon: CalendarCheck2, visible: true },
            { to: '/leaves', label: 'Leaves & Policy', icon: CalendarDays, visible: true },
            { to: '/holidays', label: 'Holidays', icon: CalendarRange, visible: true },
            { to: '/payroll', label: 'Payroll & Payslips', icon: Wallet, visible: true },
            { to: '/hr-desk', label: 'HR Desk & Docs', icon: Megaphone, visible: true },
          ],
        },
        {
          title: 'Administration',
          items: [
            { to: '/admin/users', label: 'Employees', icon: Users, visible: canUsers },
            { to: '/admin/roles', label: 'Roles & Permissions', icon: Shield, visible: canRoles },
            { to: '/admin/departments', label: 'Departments', icon: Building2, visible: canUsers },
            { to: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText, visible: isSuperAdmin },
          ],
        },
      ];
      break;

    case 'ROLE_HR':
      sections = [
        {
          title: 'People Operations',
          items: [
            { to: '/hr/dashboard', label: 'HR Dashboard', icon: LayoutDashboard, visible: true },
            { to: '/admin/users', label: 'Employees', icon: Users, visible: canUsers },
            { to: '/admin/departments', label: 'Departments', icon: Building2, visible: canUsers },
          ],
        },
        {
          title: 'Attendance & Payroll',
          items: [
            { to: '/attendance', label: 'Attendance', icon: CalendarCheck2, visible: true },
            { to: '/leaves', label: 'Leaves', icon: CalendarDays, visible: true },
            { to: '/payroll', label: 'Payroll & Payslips', icon: Wallet, visible: true },
            { to: '/holidays', label: 'Holiday Calendar', icon: CalendarRange, visible: true },
            { to: '/hr-desk', label: 'HR Desk & Docs', icon: Megaphone, visible: true },
          ],
        },
      ];
      break;

    case 'ROLE_PROJECT_MANAGER':
      sections = [
        {
          title: 'Delivery & Finance',
          items: [
            { to: '/pm/dashboard', label: 'Dashboard', icon: LayoutDashboard, visible: true },
            { to: '/clients', label: 'Clients', icon: Briefcase, visible: canClients },
            { to: '/website-leads', label: 'Website Leads', icon: Globe, visible: canClients || isSuperAdmin },
            { to: '/projects', label: 'Projects', icon: FolderKanban, visible: canProjects },
            { to: '/tasks', label: 'Tasks', icon: CheckSquare, visible: canProjects },
            { to: '/timesheets', label: 'Timesheets', icon: Clock, visible: canTimesheets },
            { to: '/invoices', label: 'Invoices (Read)', icon: FileText, visible: canBilling },
          ],
        },
        {
          title: 'Team & Self Service',
          items: [
            { to: '/admin/users', label: 'Team Directory', icon: Users, visible: canUsers },
            { to: '/leaves', label: 'Leaves', icon: CalendarDays, visible: true },
            { to: '/attendance', label: 'Attendance', icon: CalendarCheck2, visible: true },
            { to: '/holidays', label: 'Holidays', icon: CalendarRange, visible: true },
            { to: '/payroll', label: 'My Payslips', icon: Wallet, visible: true },
            { to: '/hr-desk', label: 'HR Desk', icon: Megaphone, visible: true },
          ],
        },
      ];
      break;

    case 'ROLE_DEVELOPER':
      sections = [
        {
          title: 'Engineering',
          items: [
            { to: '/developer/dashboard', label: 'Developer Dashboard', icon: LayoutDashboard, visible: true },
            { to: '/projects', label: 'Assigned Projects', icon: FolderKanban, visible: canProjects },
            { to: '/tasks', label: 'My Tasks', icon: CheckSquare, visible: canProjects },
            { to: '/timesheets', label: 'My Timesheets', icon: Clock, visible: canTimesheets },
          ],
        },
        {
          title: 'Self Service',
          items: [
            { to: '/attendance', label: 'My Attendance', icon: CalendarCheck2, visible: true },
            { to: '/leaves', label: 'My Leaves', icon: CalendarDays, visible: true },
            { to: '/holidays', label: 'Holidays', icon: CalendarRange, visible: true },
            { to: '/payroll', label: 'My Payslips', icon: Wallet, visible: true },
            { to: '/hr-desk', label: 'HR Desk & Docs', icon: Megaphone, visible: true },
          ],
        },
      ];
      break;

    case 'ROLE_QA_ENGINEER':
      sections = [
        {
          title: 'Quality Assurance',
          items: [
            { to: '/qa/dashboard', label: 'QA Dashboard', icon: LayoutDashboard, visible: true },
            { to: '/projects', label: 'Assigned Projects', icon: FolderKanban, visible: canProjects },
            { to: '/tasks', label: 'QA Queue & Bugs', icon: Bug, visible: canProjects },
            { to: '/timesheets', label: 'My Timesheets', icon: Clock, visible: canTimesheets },
          ],
        },
        {
          title: 'Self Service',
          items: [
            { to: '/attendance', label: 'My Attendance', icon: CalendarCheck2, visible: true },
            { to: '/leaves', label: 'My Leaves', icon: CalendarDays, visible: true },
            { to: '/holidays', label: 'Holidays', icon: CalendarRange, visible: true },
            { to: '/payroll', label: 'My Payslips', icon: Wallet, visible: true },
            { to: '/hr-desk', label: 'HR Desk & Docs', icon: Megaphone, visible: true },
          ],
        },
      ];
      break;

    case 'ROLE_SUPPORT_EXECUTIVE':
      sections = [
        {
          title: 'Support Desk',
          items: [
            { to: '/support/dashboard', label: 'Support Dashboard', icon: LayoutDashboard, visible: true },
            { to: '/clients', label: 'Client Directory', icon: Briefcase, visible: canClients },
            { to: '/website-leads', label: 'Website Leads', icon: Globe, visible: canClients || isSuperAdmin },
            { to: '/projects', label: 'Assigned Projects', icon: FolderKanban, visible: canProjects },
            { to: '/tasks', label: 'Support Tickets', icon: Headphones, visible: canProjects },
            { to: '/timesheets', label: 'My Timesheets', icon: Clock, visible: canTimesheets },
          ],
        },
        {
          title: 'Self Service',
          items: [
            { to: '/attendance', label: 'My Attendance', icon: CalendarCheck2, visible: true },
            { to: '/leaves', label: 'My Leaves', icon: CalendarDays, visible: true },
            { to: '/holidays', label: 'Holidays', icon: CalendarRange, visible: true },
            { to: '/payroll', label: 'My Payslips', icon: Wallet, visible: true },
            { to: '/hr-desk', label: 'HR Desk & Docs', icon: Megaphone, visible: true },
          ],
        },
      ];
      break;

    case 'CUSTOM_WORKSPACE':
    default:
      sections = [
        {
          title: 'Workspace',
          items: [
            { to: '/dashboard', label: 'My Dashboard', icon: LayoutDashboard, visible: true },
            { to: '/clients', label: 'Clients', icon: Briefcase, visible: canClients },
            { to: '/website-leads', label: 'Website Leads', icon: Globe, visible: canClients || isSuperAdmin },
            { to: '/projects', label: 'Projects', icon: FolderKanban, visible: canProjects },
            { to: '/tasks', label: 'Tasks', icon: CheckSquare, visible: canProjects },
            { to: '/timesheets', label: 'Timesheets', icon: Clock, visible: canTimesheets },
            { to: '/invoices', label: 'Invoices', icon: FileText, visible: canBilling },
          ],
        },
        {
          title: 'HR & People',
          items: [
            { to: '/attendance', label: 'Attendance', icon: CalendarCheck2, visible: true },
            { to: '/leaves', label: 'Leaves', icon: CalendarDays, visible: true },
            { to: '/holidays', label: 'Holidays', icon: CalendarRange, visible: true },
            { to: '/payroll', label: 'Payroll & Payslips', icon: Wallet, visible: true },
            { to: '/hr-desk', label: 'HR Desk & Docs', icon: Megaphone, visible: true },
          ],
        },
        {
          title: 'Administration',
          items: [
            { to: '/admin/users', label: 'Employees', icon: Users, visible: canUsers },
            { to: '/admin/roles', label: 'Roles & Permissions', icon: Shield, visible: canRoles },
            { to: '/admin/departments', label: 'Departments', icon: Building2, visible: canUsers },
            { to: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText, visible: isSuperAdmin },
          ],
        },
      ];
      break;
  }

  return sections
    .map((sec) => ({
      ...sec,
      items: sec.items.filter((item) => item.visible),
    }))
    .filter((sec) => sec.items.length > 0);
}

