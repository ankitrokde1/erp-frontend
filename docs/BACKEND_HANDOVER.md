# Backend Handover Integration Status (Completed)

> All `P0`, `P1`, and `P2` endpoints from `erp-backend` (`V13`–`V16`) are now **live-wired** in `erp-frontend`, and all frontend demo seed fallbacks (`src/seed/`, `useWithSeedFallback`, `DemoBadge`) have been removed.

---

## Completed P0 Integrations
- [x] **`QA_TEAM_QUEUE` (`GET /api/v1/tasks/qa-queue`)** — Wired into `QaDashboardPage` & `SupportDashboardPage` (`tasksApi.listQaQueue`). Soft deletes (`DELETE /projects/{id}`, `DELETE /tasks/{id}`) active.
- [x] **`NOTIFICATIONS_FEED` (`GET /api/v1/notifications`, `/unread-count`)** — Wired into `NotificationsMenu` (`notificationsApi`).
- [x] **`NOTIFICATIONS_MARK_READ` (`PATCH /api/v1/notifications/{id}/read`, `/read-all`)** — Server-persisted read state replacing `localStorage`.

## Completed P1 Integrations
- [x] **`TASK_COMMENTS_LIST` & `TASK_COMMENTS_CREATE` (`GET` / `POST /api/v1/tasks/{taskId}/comments`)** — Live discussion thread in `TaskFormModal` + sprint metadata display.
- [x] **`TASK_ACTIVITY_DAILY` (`GET /api/v1/tasks/activity`)** — Live 7-day engineering activity bar chart in `DeveloperCharts`.
- [x] **`QA_TEST_CASES` (`GET` / `POST /api/v1/qa/test-cases`, `PATCH /{id}/status`)** — Live QA Test Run Checklist + Create Test Case modal in `QaDashboardPage`.
- [x] **`SUPPORT_SLA_POLICIES` (`GET /api/v1/support/sla-policies`)** — Live SLA compliance & breach metrics in `SupportDashboardPage`.
- [x] **`HR_LEAVE_BALANCES_ALL` (`GET /api/v1/leaves/balances/{userId}`)** — Live leave balance summary in `EmployeeDetailPage` Leaves tab.
- [x] **`HR_ATTENDANCE_EXTENDED` (`GET /api/v1/hr/attendance/team?includeShiftMetrics=true`)** — Live **Late Arrivals** KPI tile, **Late** badge, and **Overtime** column + CSV export in `AttendancePage`.
- [x] **`PROFILE_SELF_UPDATE` (`PUT /api/v1/auth/me`)** — Inline phone editor + `branch` display in `ProfilePage`; optional `branch` field in `UserFormModal`.
- [x] **Multipart HR Documents & Binary Download (`POST /api/v1/hr/documents/upload`, `GET /{id}/download`)** — File upload + external link toggle and blob file download in `HrDeskPage` & `EmployeeDetailPage`.
- [x] **Server-Side List Filters** — Passed directly to `GET /clients`, `/projects`, `/invoices`, `/leaves`, `/hr/documents`.

## Completed P2 Integrations
- [x] **`SPRINT_VELOCITY` (`GET` / `POST /api/v1/sprints/velocity`)** — Wired into `DeveloperCharts`.
- [x] **`MEETINGS_UPCOMING` (`GET /api/v1/meetings/upcoming`)** — Wired across `DeveloperDashboardPage`, `SupportDashboardPage`, `HrDashboardPage`, and `PmDashboardPage`.
- [x] **`DASHBOARD_PREVIOUS_MONTH` (`GET /api/v1/dashboard/summary?comparePreviousMonth=true`)** — Wired `% vs last month` comparison deltas in `SuperAdminDashboardPage` and `PmDashboardPage`.
- [x] **`HR_PAYROLL_BRANCH_COST` (`GET /api/v1/hr/payroll/summary`)** — Replaced 6-month loop in `PayrollPage` and added Branch-wise & Department-wise cost breakdown charts in `PayrollCharts`.
- [x] **`HR_ONBOARDING_TASKS` (`GET` / `POST` / `PATCH /api/v1/hr/onboarding`)** — Added live Onboarding Checklist & Assign Task modal in `HrDashboardPage`.

## Completed Security & V14–V16 Modules
- [x] **Super Admin 2FA Email OTP Login (`POST /api/v1/auth/verify-otp`)** — Updated `AuthContext.login()`, `authApi.verifyOtp()`, Axios `client.ts` (`/auth/verify-otp` excluded from auto-refresh), and `LoginPage` 2-step OTP challenge flow with countdown & Resend.
- [x] **Portfolio Showcase Fields** — Added `showOnPortfolio`, `logoUrl`, `websiteUrl`, `displayOrder` in `ClientFormModal` and `showOnPortfolio`, `publicSummary`, `techStack`, `thumbnailUrl`, `caseStudyUrl`, `displayOrder` in `ProjectFormModal`.
- [x] **Website Leads CRM (`/website-leads`)** — Added `WebsiteLeadsPage.tsx` (`websiteLeadsApi`) with search/status filters, notes update, Convert to Client modal, soft delete, and `PUBLIC_LEAD` notification navigation.
