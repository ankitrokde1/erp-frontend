export type MissingEndpointPriority = 'P0' | 'P1' | 'P2';

export interface MissingEndpointMeta {
  key: MissingEndpointKey;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  purpose: string;
  priority: MissingEndpointPriority;
  roles: string[];
  usedBy: string;
  requestShape: string;
  responseTypeName: string;
  responseTypeFile: string;
  currentBehavior: 'seed_fallback' | 'hidden_or_client_fallback';
}

export type MissingEndpointKey =
  | 'TASK_COMMENTS_LIST'
  | 'TASK_COMMENTS_CREATE'
  | 'TASK_ACTIVITY_DAILY'
  | 'SPRINT_VELOCITY'
  | 'QA_TEAM_QUEUE'
  | 'QA_TEST_CASES'
  | 'SUPPORT_SLA_POLICIES'
  | 'NOTIFICATIONS_FEED'
  | 'NOTIFICATIONS_MARK_READ'
  | 'MEETINGS_UPCOMING'
  | 'DASHBOARD_PREVIOUS_MONTH'
  | 'HR_LEAVE_BALANCES_ALL'
  | 'HR_ATTENDANCE_EXTENDED'
  | 'HR_PAYROLL_BRANCH_COST'
  | 'HR_ONBOARDING_TASKS'
  | 'PROFILE_SELF_UPDATE';

export const MISSING_ENDPOINTS: Record<MissingEndpointKey, MissingEndpointMeta> = {
  QA_TEAM_QUEUE: {
    key: 'QA_TEAM_QUEUE',
    method: 'GET',
    path: '/api/v1/tasks/qa-queue (or update TaskService.getTasksByProject visibility)',
    purpose: 'Allow QA Engineers & Support Executives to view IN_REVIEW, QA_TESTING, and team SUPPORT_TICKET tasks in assigned projects even before direct reassignment.',
    priority: 'P0',
    roles: ['ROLE_QA_ENGINEER', 'ROLE_SUPPORT_EXECUTIVE'],
    usedBy: 'QaDashboardPage (Awaiting QA Triage), SupportDashboardPage, TasksPage',
    requestShape: 'Query params: ?status=QA_TESTING,IN_REVIEW&projectId=&page=0&size=20',
    responseTypeName: 'PageResponse<TaskResponse>',
    responseTypeFile: 'src/types/erp.ts',
    currentBehavior: 'seed_fallback',
  },
  NOTIFICATIONS_FEED: {
    key: 'NOTIFICATIONS_FEED',
    method: 'GET',
    path: '/api/v1/notifications',
    purpose: 'Real-time user notification inbox (task assignments, leave decisions, overdue reminders, invoice alerts) with server unread state.',
    priority: 'P0',
    roles: ['ALL_AUTHENTICATED'],
    usedBy: 'NotificationsMenu (Top bar bell across all roles)',
    requestShape: 'Query params: ?unreadOnly=&page=0&size=20',
    responseTypeName: 'PageResponse<DerivedNotificationItem>',
    responseTypeFile: 'src/seed/types.ts',
    currentBehavior: 'seed_fallback',
  },
  NOTIFICATIONS_MARK_READ: {
    key: 'NOTIFICATIONS_MARK_READ',
    method: 'PATCH',
    path: '/api/v1/notifications/{id}/read',
    purpose: 'Persist notification read state server-side instead of per-browser localStorage.',
    priority: 'P0',
    roles: ['ALL_AUTHENTICATED'],
    usedBy: 'NotificationsMenu',
    requestShape: 'Path param: id (or /read-all)',
    responseTypeName: 'ApiResponse<Void>',
    responseTypeFile: 'src/types/erp.ts',
    currentBehavior: 'hidden_or_client_fallback',
  },
  TASK_COMMENTS_LIST: {
    key: 'TASK_COMMENTS_LIST',
    method: 'GET',
    path: '/api/v1/tasks/{taskId}/comments',
    purpose: 'Fetch threaded comments & review notes on a task or bug.',
    priority: 'P1',
    roles: ['ROLE_PROJECT_MANAGER', 'ROLE_DEVELOPER', 'ROLE_QA_ENGINEER', 'ROLE_SUPPORT_EXECUTIVE', 'ROLE_SUPER_ADMIN'],
    usedBy: 'TaskFormModal (Comments & Activity tab)',
    requestShape: 'Path param: taskId',
    responseTypeName: 'TaskCommentItem[]',
    responseTypeFile: 'src/seed/types.ts',
    currentBehavior: 'seed_fallback',
  },
  TASK_COMMENTS_CREATE: {
    key: 'TASK_COMMENTS_CREATE',
    method: 'POST',
    path: '/api/v1/tasks/{taskId}/comments',
    purpose: 'Post a comment or QA verification note on a task.',
    priority: 'P1',
    roles: ['ROLE_PROJECT_MANAGER', 'ROLE_DEVELOPER', 'ROLE_QA_ENGINEER', 'ROLE_SUPPORT_EXECUTIVE', 'ROLE_SUPER_ADMIN'],
    usedBy: 'TaskFormModal (Demo localStorage comment store)',
    requestShape: 'Body: { body: string }',
    responseTypeName: 'TaskCommentItem',
    responseTypeFile: 'src/seed/types.ts',
    currentBehavior: 'seed_fallback',
  },
  TASK_ACTIVITY_DAILY: {
    key: 'TASK_ACTIVITY_DAILY',
    method: 'GET',
    path: '/api/v1/tasks/activity',
    purpose: 'Daily counts of tasks Created, moved to In Progress, and Completed over the last 7-14 days.',
    priority: 'P1',
    roles: ['ROLE_SUPER_ADMIN', 'ROLE_PROJECT_MANAGER', 'ROLE_DEVELOPER', 'ROLE_QA_ENGINEER'],
    usedBy: 'DeveloperDashboardPage (Weekly Delivery Activity)',
    requestShape: 'Query params: ?days=7&scope=my|org',
    responseTypeName: 'TaskActivityDay[]',
    responseTypeFile: 'src/seed/types.ts',
    currentBehavior: 'seed_fallback',
  },
  SPRINT_VELOCITY: {
    key: 'SPRINT_VELOCITY',
    method: 'GET',
    path: '/api/v1/sprints/velocity',
    purpose: 'Track planned vs completed work across sprints for engineering delivery trends.',
    priority: 'P2',
    roles: ['ROLE_PROJECT_MANAGER', 'ROLE_DEVELOPER', 'ROLE_QA_ENGINEER'],
    usedBy: 'DeveloperDashboardPage (Sprint Throughput widget)',
    requestShape: 'Query params: ?projectId=&limit=5',
    responseTypeName: 'SprintVelocityPoint[]',
    responseTypeFile: 'src/seed/types.ts',
    currentBehavior: 'seed_fallback',
  },
  QA_TEST_CASES: {
    key: 'QA_TEST_CASES',
    method: 'GET',
    path: '/api/v1/qa/test-cases',
    purpose: 'Manage QA test cases and execution outcomes linked to sprint tasks/bugs.',
    priority: 'P1',
    roles: ['ROLE_QA_ENGINEER', 'ROLE_PROJECT_MANAGER', 'ROLE_DEVELOPER'],
    usedBy: 'QaDashboardPage (Test Suite Checklist)',
    requestShape: 'Query params: ?taskId=&status=',
    responseTypeName: 'QaTestCaseItem[]',
    responseTypeFile: 'src/seed/types.ts',
    currentBehavior: 'seed_fallback',
  },
  SUPPORT_SLA_POLICIES: {
    key: 'SUPPORT_SLA_POLICIES',
    method: 'GET',
    path: '/api/v1/support/sla-policies',
    purpose: 'Expose target first-response and resolution SLA thresholds per ticket priority.',
    priority: 'P1',
    roles: ['ROLE_SUPPORT_EXECUTIVE', 'ROLE_PROJECT_MANAGER', 'ROLE_SUPER_ADMIN'],
    usedBy: 'SupportDashboardPage (SLA Benchmark card)',
    requestShape: 'None',
    responseTypeName: 'SupportSlaPolicyItem[]',
    responseTypeFile: 'src/seed/types.ts',
    currentBehavior: 'seed_fallback',
  },
  MEETINGS_UPCOMING: {
    key: 'MEETINGS_UPCOMING',
    method: 'GET',
    path: '/api/v1/meetings/upcoming',
    purpose: 'Return upcoming standups, sprint reviews, client syncs, or HR events.',
    priority: 'P2',
    roles: ['ALL_AUTHENTICATED'],
    usedBy: 'DeveloperDashboardPage / SupportDashboardPage (Upcoming Syncs)',
    requestShape: 'Query params: ?from=&to=',
    responseTypeName: 'UpcomingMeetingItem[]',
    responseTypeFile: 'src/seed/types.ts',
    currentBehavior: 'seed_fallback',
  },
  DASHBOARD_PREVIOUS_MONTH: {
    key: 'DASHBOARD_PREVIOUS_MONTH',
    method: 'GET',
    path: '/api/v1/dashboard/summary?comparePreviousMonth=true',
    purpose: 'Return prior-month KPI comparison values so dashboards can display % vs last month.',
    priority: 'P2',
    roles: ['ROLE_SUPER_ADMIN', 'ROLE_HR', 'ROLE_PROJECT_MANAGER'],
    usedBy: 'SuperAdminDashboardPage, HrDashboardPage, PmDashboardPage',
    requestShape: 'Query param: ?month=YYYY-MM',
    responseTypeName: 'DashboardSummaryResponse',
    responseTypeFile: 'src/types/erp.ts',
    currentBehavior: 'hidden_or_client_fallback',
  },
  HR_LEAVE_BALANCES_ALL: {
    key: 'HR_LEAVE_BALANCES_ALL',
    method: 'GET',
    path: '/api/v1/leaves/balances/{userId}',
    purpose: 'Allow HR and managers to inspect an employee’s leave balance on their profile.',
    priority: 'P1',
    roles: ['ROLE_HR', 'ROLE_SUPER_ADMIN', 'ROLE_PROJECT_MANAGER'],
    usedBy: 'EmployeeDetailPage (Leaves tab)',
    requestShape: 'Path param: userId, Query: ?year=',
    responseTypeName: 'LeaveBalanceResponse',
    responseTypeFile: 'src/types/erp.ts',
    currentBehavior: 'hidden_or_client_fallback',
  },
  HR_ATTENDANCE_EXTENDED: {
    key: 'HR_ATTENDANCE_EXTENDED',
    method: 'GET',
    path: '/api/v1/hr/attendance/team?includeShiftMetrics=true',
    purpose: 'Add shift start time, late arrival boolean, overtime hours, and department filter.',
    priority: 'P1',
    roles: ['ROLE_HR', 'ROLE_SUPER_ADMIN', 'ROLE_PROJECT_MANAGER'],
    usedBy: 'AttendancePage (Team Attendance KPIs & Overtime column)',
    requestShape: 'Query params: ?workDate=&departmentCode=&search=',
    responseTypeName: 'PageResponse<AttendanceResponse>',
    responseTypeFile: 'src/types/erp.ts',
    currentBehavior: 'hidden_or_client_fallback',
  },
  HR_PAYROLL_BRANCH_COST: {
    key: 'HR_PAYROLL_BRANCH_COST',
    method: 'GET',
    path: '/api/v1/hr/payroll/summary',
    purpose: 'Provide 6-month payroll aggregates and branch/department cost distribution.',
    priority: 'P2',
    roles: ['ROLE_HR', 'ROLE_SUPER_ADMIN'],
    usedBy: 'PayrollPage (Payroll Dashboard)',
    requestShape: 'Query params: ?year=&month=&months=6',
    responseTypeName: 'PayrollResponse[]',
    responseTypeFile: 'src/types/erp.ts',
    currentBehavior: 'hidden_or_client_fallback',
  },
  HR_ONBOARDING_TASKS: {
    key: 'HR_ONBOARDING_TASKS',
    method: 'GET',
    path: '/api/v1/hr/onboarding',
    purpose: 'Track new-joiner onboarding checklists for HR Dashboard.',
    priority: 'P2',
    roles: ['ROLE_HR', 'ROLE_SUPER_ADMIN'],
    usedBy: 'HrDashboardPage (Onboarding Checklist - currently omitted)',
    requestShape: 'Query params: ?userId=&status=',
    responseTypeName: 'ApiResponse<unknown[]>',
    responseTypeFile: 'src/types/erp.ts',
    currentBehavior: 'hidden_or_client_fallback',
  },
  PROFILE_SELF_UPDATE: {
    key: 'PROFILE_SELF_UPDATE',
    method: 'PUT',
    path: '/api/v1/auth/me',
    purpose: 'Allow employees to update their own phone number / profile contact fields.',
    priority: 'P1',
    roles: ['ALL_AUTHENTICATED'],
    usedBy: 'ProfilePage',
    requestShape: 'Body: { phone?: string }',
    responseTypeName: 'UserResponse',
    responseTypeFile: 'src/types/erp.ts',
    currentBehavior: 'hidden_or_client_fallback',
  },
};
