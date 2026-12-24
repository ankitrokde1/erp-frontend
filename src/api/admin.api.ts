import { api, unwrap } from './client';
import type {
  AuditLog,
  Department,
  EmploymentType,
  PageResponse,
  Permission,
  RoleResponse,
  UserResponse,
} from '../types/erp';

export interface CreateUserPayload {
  employeeCode: string;
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  designation?: string;
  departmentCode?: string;
  branch?: string;
  joiningDate?: string;
  employmentType?: EmploymentType;
  reportingManagerId?: number | null;
  monthlySalary?: number;
  roles: string[];
}

export interface UpdateUserPayload {
  fullName: string;
  phone?: string;
  designation?: string;
  departmentCode?: string;
  branch?: string;
  joiningDate?: string;
  exitDate?: string;
  employmentType?: EmploymentType;
  reportingManagerId?: number | null;
  monthlySalary?: number;
  active?: boolean;
  locked?: boolean;
  roles: string[];
}

export interface RolePayload {
  name: string;
  description?: string;
  permissions: string[];
}

export interface DepartmentPayload {
  code: string;
  name: string;
  description?: string;
  active?: boolean;
}

export const adminApi = {
  // Users
  listUsers: (params?: { search?: string; page?: number; size?: number; sort?: string }) =>
    unwrap(api.get('/admin/users', { params })) as Promise<PageResponse<UserResponse>>,
  getUser: (id: number) => unwrap(api.get(`/admin/users/${id}`)) as Promise<UserResponse>,
  createUser: (payload: CreateUserPayload) =>
    unwrap(api.post('/admin/users', payload)) as Promise<UserResponse>,
  updateUser: (id: number, payload: UpdateUserPayload) =>
    unwrap(api.put(`/admin/users/${id}`, payload)) as Promise<UserResponse>,
  deleteUser: (id: number) => api.delete(`/admin/users/${id}`),

  // Roles & Permissions
  listRoles: () => unwrap(api.get('/admin/roles')) as Promise<RoleResponse[]>,
  createRole: (payload: RolePayload) =>
    unwrap(api.post('/admin/roles', payload)) as Promise<RoleResponse>,
  updateRole: (id: number, payload: RolePayload) =>
    unwrap(api.put(`/admin/roles/${id}`, payload)) as Promise<RoleResponse>,
  listPermissions: () => unwrap(api.get('/admin/permissions')) as Promise<Permission[]>,

  // Departments
  listDepartments: () => unwrap(api.get('/admin/departments')) as Promise<Department[]>,
  createDepartment: (payload: DepartmentPayload) =>
    unwrap(api.post('/admin/departments', payload)) as Promise<Department>,
  updateDepartment: (id: number, payload: DepartmentPayload) =>
    unwrap(api.put(`/admin/departments/${id}`, payload)) as Promise<Department>,

  // Audit Logs
  listAuditLogs: (params?: { entityType?: string; page?: number; size?: number }) =>
    unwrap(api.get('/admin/audit-logs', { params })) as Promise<PageResponse<AuditLog>>,
};
