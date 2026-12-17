# Backend Handover Checklist

> **Strict rule:** The frontend (`erp-frontend`) only consumes real backend APIs where implemented, uses `src/seed/` fallbacks **only** for the unimplemented endpoints below (controlled by `VITE_ENABLE_SEED_DATA`), and never masks real API errors (`401` / `403` / `404` / `500` / network errors). Every entry in `src/seed/missingEndpoints.ts` is documented here.

---

## P0 — Blocks Core Multi-Role Workflows

- [ ] **`QA_TEAM_QUEUE` — Team QA / Support Queue Visibility**
  - **Method & Path:** `GET /api/v1/tasks/qa-queue` *(or update backend `TaskService.getTasksByProject` visibility rules)*
  - **Purpose:** Allow `ROLE_QA_ENGINEER` and `ROLE_SUPPORT_EXECUTIVE` to inspect tasks in `IN_REVIEW`, `QA_TESTING`, and team `SUPPORT_TICKET` states on assigned projects even before the ticket is explicitly reassigned to them.
  - **Request Params:** `?status=QA_TESTING,IN_REVIEW&projectId=&page=0&size=20`
  - **Expected Response:** `PageResponse<TaskResponse>` (`src/types/erp.ts`)
  - **Frontend Usage:** `QaDashboardPage` ("Developers' Tasks Awaiting QA" section), `SupportDashboardPage`, `TasksPage`
  - **Current Frontend Behavior:** `seed_fallback` (`getQaTeamQueueSeed()` in `src/seed/devQaSupportSeed.ts`, rendered with `<DemoBadge />`)
  - **Roles / Permissions:** `ROLE_QA_ENGINEER`, `ROLE_SUPPORT_EXECUTIVE` (`PROJECT_READ` / `TASK_UPDATE`)

- [ ] **`NOTIFICATIONS_FEED` — Server Notification Inbox**
  - **Method & Path:** `GET /api/v1/notifications`
  - **Purpose:** Return user-specific operational alerts (task assignments, leave approvals/rejections, overdue reminders, invoice status updates) with server-backed timestamps and unread counts.
  - **Request Params:** `?unreadOnly=&page=0&size=20`
  - **Expected Response:** `PageResponse<DerivedNotificationItem>` (`src/seed/types.ts`)
  - **Frontend Usage:** `NotificationsMenu` (`src/components/layout/NotificationsMenu.tsx` top bar bell across all roles)
  - **Current Frontend Behavior:** Derives live alerts from accessible APIs (`tasks/my`, `leaves`, `regularizations`, `invoices`, `holidays`, `announcements`) + `seed_fallback` (`getSeedNotifications()` with `<DemoBadge />`)
  - **Roles / Permissions:** All authenticated users (`ALL_AUTHENTICATED`)

- [ ] **`NOTIFICATIONS_MARK_READ` — Persist Notification Read State**
  - **Method & Path:** `PATCH /api/v1/notifications/{id}/read` *(and bulk `PATCH /api/v1/notifications/read-all`)*
  - **Purpose:** Persist read/unread state on the server rather than per-browser `localStorage`.
  - **Request Params / Body:** Path param `id` (or empty body on `/read-all`)
  - **Expected Response:** `ApiResponse<Void>` (`src/types/erp.ts`)
  - **Frontend Usage:** `NotificationsMenu`
  - **Current Frontend Behavior:** `hidden_or_client_fallback` (stored per user in `localStorage` key `veridoxa_notif_read_<userId>`)
  - **Roles / Permissions:** All authenticated users (`ALL_AUTHENTICATED`)

---

## P1 — Important Feature & Filter Gaps

- [ ] **`TASK_COMMENTS_LIST` — Fetch Task Comments**
  - **Method & Path:** `GET /api/v1/tasks/{taskId}/comments`
  - **Purpose:** Fetch threaded discussion and QA verification notes for a task or bug.
  - **Request Params:** Path param `taskId`
  - **Expected Response:** `TaskCommentItem[]` (`src/seed/types.ts`)
  - **Frontend Usage:** `TaskFormModal` (`src/components/tasks/TaskFormModal.tsx` Comments section)
  - **Current Frontend Behavior:** `seed_fallback` (`getTaskCommentsSeed(taskId)`)
  - **Roles / Permissions:** `ROLE_PROJECT_MANAGER`, `ROLE_DEVELOPER`, `ROLE_QA_ENGINEER`, `ROLE_SUPPORT_EXECUTIVE`, `ROLE_SUPER_ADMIN`

- [ ] **`TASK_COMMENTS_CREATE` — Create Task Comment**
  - **Method & Path:** `POST /api/v1/tasks/{taskId}/comments`
  - **Purpose:** Persist a comment or verification finding on a task.
  - **Request Body:** `{ body: string }`
  - **Expected Response:** `TaskCommentItem` (`src/seed/types.ts`)
  - **Frontend Usage:** `TaskFormModal`
  - **Current Frontend Behavior:** `seed_fallback` (`addDemoTaskComment()` stored in `localStorage` with `"Demo mode"` toast; never sent to backend)
  - **Roles / Permissions:** `ROLE_PROJECT_MANAGER`, `ROLE_DEVELOPER`, `ROLE_QA_ENGINEER`, `ROLE_SUPPORT_EXECUTIVE`, `ROLE_SUPER_ADMIN`

- [ ] **`TASK_ACTIVITY_DAILY` — Daily Task Activity Chart Data**
  - **Method & Path:** `GET /api/v1/tasks/activity`
  - **Purpose:** Daily counts of tasks `created`, moved to `inProgress`, and `completed` over the past 7–14 days.
  - **Request Params:** `?days=7&scope=my|org`
  - **Expected Response:** `TaskActivityDay[]` (`src/seed/types.ts`)
  - **Frontend Usage:** `DeveloperDashboardPage` ("Weekly Delivery Activity" / `DeveloperCharts`), `PmDashboardPage` (omitted widget)
  - **Current Frontend Behavior:** `seed_fallback` (`getTaskActivitySeed()`) on Developer dashboard; omitted on PM dashboard
  - **Roles / Permissions:** `ROLE_SUPER_ADMIN`, `ROLE_PROJECT_MANAGER`, `ROLE_DEVELOPER`, `ROLE_QA_ENGINEER`

- [ ] **`QA_TEST_CASES` — QA Test Cases & Execution Runs**
  - **Method & Path:** `GET /api/v1/qa/test-cases` *(plus `PATCH /api/v1/qa/test-cases/{id}/status`)*
  - **Purpose:** Store verification test checklists (`PASSED` / `FAILED` / `PENDING`) linked to sprint tasks and bugs.
  - **Request Params:** `?taskId=&status=`
  - **Expected Response:** `QaTestCaseItem[]` (`src/seed/types.ts`)
  - **Frontend Usage:** `QaDashboardPage` ("Test Suite Checklist" interactive toggle)
  - **Current Frontend Behavior:** `seed_fallback` (`getQaTestCasesSeed()` + `toggleDemoQaTestCaseStatus()` persisted in `localStorage`)
  - **Roles / Permissions:** `ROLE_QA_ENGINEER`, `ROLE_PROJECT_MANAGER`, `ROLE_DEVELOPER`

- [ ] **`SUPPORT_SLA_POLICIES` — SLA Threshold Targets**
  - **Method & Path:** `GET /api/v1/support/sla-policies`
  - **Purpose:** Expose first-response (minutes), resolution targets (hours), and historical SLA compliance percentage by ticket priority.
  - **Request Params:** None
  - **Expected Response:** `SupportSlaPolicyItem[]` (`src/seed/types.ts`)
  - **Frontend Usage:** `SupportDashboardPage` ("SLA Policy Targets" card)
  - **Current Frontend Behavior:** `seed_fallback` (`getSupportSlaSeed()`, rendered with `<DemoBadge />`)
  - **Roles / Permissions:** `ROLE_SUPPORT_EXECUTIVE`, `ROLE_PROJECT_MANAGER`, `ROLE_SUPER_ADMIN`

- [ ] **`HR_LEAVE_BALANCES_ALL` — Per-Employee Leave Balance Lookup for HR/PM**
  - **Method & Path:** `GET /api/v1/leaves/balances/{userId}`
  - **Purpose:** Allow HR and managers to view an employee's annual leave quota, used, pending, and available days on the Employee Detail profile.
  - **Request Params:** Path param `userId`, Query `?year=`
  - **Expected Response:** `LeaveBalanceResponse` (`src/types/erp.ts`)
  - **Frontend Usage:** `EmployeeDetailPage` (Leaves tab)
  - **Current Frontend Behavior:** `hidden_or_client_fallback` (omitted on employee profile; only request history is shown)
  - **Roles / Permissions:** `ROLE_HR`, `ROLE_SUPER_ADMIN`, `ROLE_PROJECT_MANAGER` (`USER_READ` / `HR_MANAGE`)

- [ ] **`HR_ATTENDANCE_EXTENDED` — Shift Metrics, Late Arrivals, Overtime & Server Filters**
  - **Method & Path:** `GET /api/v1/hr/attendance/team?includeShiftMetrics=true`
  - **Purpose:** Support shift start threshold, `lateArrival` boolean, `overtimeHours`, plus server-side `?departmentCode=&search=` filters.
  - **Request Params:** `?workDate=&departmentCode=&search=&page=0&size=20`
  - **Expected Response:** `PageResponse<AttendanceResponse>` (`src/types/erp.ts`)
  - **Frontend Usage:** `AttendancePage` ("Team Attendance" tab KPIs and table)
  - **Current Frontend Behavior:** `hidden_or_client_fallback` (Late Arrivals KPI & Overtime column omitted; search/department filter applied client-side over full fetched day)
  - **Roles / Permissions:** `ROLE_HR`, `ROLE_SUPER_ADMIN`, `ROLE_PROJECT_MANAGER`

- [ ] **`PROFILE_SELF_UPDATE` — Self-Service Contact Field Update**
  - **Method & Path:** `PUT /api/v1/auth/me`
  - **Purpose:** Let signed-in employees update their own phone/emergency contact info without needing `USER_MANAGE`.
  - **Request Body:** `{ phone?: string }`
  - **Expected Response:** `UserResponse` (`src/types/erp.ts`)
  - **Frontend Usage:** `ProfilePage` (`src/pages/auth/ProfilePage.tsx`)
  - **Current Frontend Behavior:** `hidden_or_client_fallback` (read-only notice; password change still works)
  - **Roles / Permissions:** All authenticated users (`ALL_AUTHENTICATED`)

### Additional P1 Server-Side Filtering, Pagination & CRUD Gaps (Real Endpoints)

- [ ] **Server-side filters on `/clients`, `/projects`, `/tasks`, `/invoices`, `/leaves`, `/hr/documents`:**
  - Currently `GET /clients`, `GET /projects`, `GET /invoices`, `GET /leaves` lack server-side `search`, `priority`, `type`, `assigneeId`, `dateRange`, and `employeeId` query parameters.
  - Frontend currently either labels page filters clearly or uses `useAllPages` where dataset size permits.
- [ ] **Delete / Archive endpoints missing for Core Entities:**
  - No `DELETE /api/v1/projects/{id}` or `DELETE /api/v1/tasks/{id}` soft-delete endpoints; `Clients` / `Invoices` / `HR Documents` delete/archive flows should stay aligned with RBAC.
- [ ] **Direct Multipart File Upload for HR Documents:**
  - `POST /api/v1/hr/documents` currently accepts a URL string (`documentUrl`) rather than `multipart/form-data` binary file upload.

---

## P2 — Nice-to-Have & Trend Enhancements

- [ ] **`SPRINT_VELOCITY` — Sprint Planned vs Completed Points**
  - **Method & Path:** `GET /api/v1/sprints/velocity`
  - **Purpose:** Track planned vs completed story points across sprints.
  - **Request Params:** `?projectId=&limit=5`
  - **Expected Response:** `SprintVelocityPoint[]` (`src/seed/types.ts`)
  - **Frontend Usage:** `DeveloperDashboardPage` ("Sprint Velocity" card)
  - **Current Frontend Behavior:** `seed_fallback` (`getSprintVelocitySeed()`)
  - **Roles / Permissions:** `ROLE_PROJECT_MANAGER`, `ROLE_DEVELOPER`, `ROLE_QA_ENGINEER`

- [ ] **`MEETINGS_UPCOMING` — Meetings & Upcoming Events Calendar**
  - **Method & Path:** `GET /api/v1/meetings/upcoming`
  - **Purpose:** Return standups, sprint reviews, client syncs, and company events.
  - **Request Params:** `?from=&to=`
  - **Expected Response:** `UpcomingMeetingItem[]` (`src/seed/types.ts`)
  - **Frontend Usage:** `DeveloperDashboardPage`, `SupportDashboardPage` ("Upcoming Syncs"), omitted on `HrDashboardPage` & `PmDashboardPage`
  - **Current Frontend Behavior:** `seed_fallback` (`getUpcomingMeetingsSeed()`) on Developer/Support; omitted on HR/PM
  - **Roles / Permissions:** All authenticated users (`ALL_AUTHENTICATED`)

- [ ] **`DASHBOARD_PREVIOUS_MONTH` — Period-over-Period KPI Deltas**
  - **Method & Path:** `GET /api/v1/dashboard/summary?comparePreviousMonth=true`
  - **Purpose:** Return prior-month aggregates so dashboard KPI tiles can show `% vs last month`.
  - **Request Params:** `?month=YYYY-MM`
  - **Expected Response:** `DashboardSummaryResponse` (`src/types/erp.ts`)
  - **Frontend Usage:** `SuperAdminDashboardPage`, `HrDashboardPage`, `PmDashboardPage`
  - **Current Frontend Behavior:** `hidden_or_client_fallback` (trend badges omitted)
  - **Roles / Permissions:** `ROLE_SUPER_ADMIN`, `ROLE_HR`, `ROLE_PROJECT_MANAGER`

- [ ] **`HR_PAYROLL_BRANCH_COST` — Branch & Department Payroll Cost Breakdown**
  - **Method & Path:** `GET /api/v1/hr/payroll/summary`
  - **Purpose:** Server-computed multi-month payroll summary and cost by branch/department.
  - **Request Params:** `?year=&month=&months=6`
  - **Expected Response:** `PayrollResponse[]` *(or branch/department summary DTO)* (`src/types/erp.ts`)
  - **Frontend Usage:** `PayrollPage` (`src/pages/hr/PayrollPage.tsx`)
  - **Current Frontend Behavior:** `hidden_or_client_fallback` (6-month trend fetched via parallel monthly queries; branch-wise cost chart omitted)
  - **Roles / Permissions:** `ROLE_HR`, `ROLE_SUPER_ADMIN`

- [ ] **`HR_ONBOARDING_TASKS` — New-Joiner Onboarding Checklist**
  - **Method & Path:** `GET /api/v1/hr/onboarding`
  - **Purpose:** Track onboarding task completion per new hire.
  - **Request Params:** `?userId=&status=`
  - **Expected Response:** `ApiResponse<unknown[]>` (`src/types/erp.ts`)
  - **Frontend Usage:** `HrDashboardPage` (explicitly omitted)
  - **Current Frontend Behavior:** `hidden_or_client_fallback`
  - **Roles / Permissions:** `ROLE_HR`, `ROLE_SUPER_ADMIN`
