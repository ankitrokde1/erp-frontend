export const SYSTEM_ROLES = [
  'ROLE_SUPER_ADMIN',
  'ROLE_HR',
  'ROLE_PROJECT_MANAGER',
  'ROLE_DEVELOPER',
  'ROLE_QA_ENGINEER',
  'ROLE_SUPPORT_EXECUTIVE',
] as const;

export type SystemRole = (typeof SYSTEM_ROLES)[number];

export const CUSTOM_WORKSPACE_ROLE = 'CUSTOM_WORKSPACE' as const;
export type WorkspaceRole = SystemRole | typeof CUSTOM_WORKSPACE_ROLE;

export interface RoleMeta {
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
}

export const ROLE_METADATA: Record<WorkspaceRole, RoleMeta> = {
  ROLE_SUPER_ADMIN: {
    label: 'Super Admin',
    shortLabel: 'Super Admin',
    description: 'Executive overview, finance, RBAC, and full platform administration',
    badgeClass: 'bg-brand-50 text-brand-700 border-brand-200',
  },
  ROLE_HR: {
    label: 'HR People Ops',
    shortLabel: 'HR',
    description: 'People operations, attendance, leaves, payroll, and compliance docs',
    badgeClass: 'bg-brand-50 text-brand-700 border-brand-200',
  },
  ROLE_PROJECT_MANAGER: {
    label: 'Project Manager',
    shortLabel: 'PM',
    description: 'Client delivery, project budgets, sprint tasks, and team approvals',
    badgeClass: 'bg-brand-50 text-brand-700 border-brand-200',
  },
  ROLE_DEVELOPER: {
    label: 'Developer',
    shortLabel: 'Developer',
    description: 'Assigned feature tasks, bug fixes, and daily work logs',
    badgeClass: 'bg-brand-50 text-brand-700 border-brand-200',
  },
  ROLE_QA_ENGINEER: {
    label: 'QA Engineer',
    shortLabel: 'QA',
    description: 'Build verification, defect logging, and test execution hours',
    badgeClass: 'bg-brand-50 text-brand-700 border-brand-200',
  },
  ROLE_SUPPORT_EXECUTIVE: {
    label: 'Support Executive',
    shortLabel: 'Support',
    description: 'Client directory, production tickets, and SLA tracking',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  CUSTOM_WORKSPACE: {
    label: 'Custom Workspace',
    shortLabel: 'Workspace',
    description: 'Permission-tailored workspace for custom RBAC roles',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export function getAvailableSystemRoles(userRoles: string[] = []): SystemRole[] {
  return SYSTEM_ROLES.filter((role) => userRoles.includes(role));
}

export function resolveDefaultWorkspaceRole(userRoles: string[] = []): WorkspaceRole {
  const matched = getAvailableSystemRoles(userRoles);
  return matched[0] ?? CUSTOM_WORKSPACE_ROLE;
}

export const SYSTEM_ROLE_PERMISSIONS: Record<SystemRole, readonly string[]> = {
  ROLE_SUPER_ADMIN: [
    'USER_READ',
    'USER_MANAGE',
    'ROLE_MANAGE',
    'CLIENT_READ',
    'CLIENT_MANAGE',
    'PROJECT_READ',
    'PROJECT_MANAGE',
    'TASK_UPDATE',
    'BILLING_READ',
    'BILLING_MANAGE',
    'LEAVE_APPROVE',
    'HR_MANAGE',
    'PAYROLL_READ',
    'PAYROLL_MANAGE',
  ],
  ROLE_HR: [
    'USER_READ',
    'USER_MANAGE',
    'LEAVE_APPROVE',
    'HR_MANAGE',
    'PAYROLL_READ',
    'PAYROLL_MANAGE',
  ],
  ROLE_PROJECT_MANAGER: [
    'USER_READ',
    'CLIENT_READ',
    'CLIENT_MANAGE',
    'PROJECT_READ',
    'PROJECT_MANAGE',
    'TASK_UPDATE',
    'BILLING_READ',
    'LEAVE_APPROVE',
  ],
  ROLE_DEVELOPER: ['PROJECT_READ', 'TASK_UPDATE'],
  ROLE_QA_ENGINEER: ['PROJECT_READ', 'TASK_UPDATE'],
  ROLE_SUPPORT_EXECUTIVE: ['CLIENT_READ', 'PROJECT_READ', 'TASK_UPDATE'],
};

