# Manual Verification Checklist (All Roles)

Verify at **Desktop (>= 1280px)** and **Mobile (375px)** viewports in **Light Mode** *(note: dark mode and dark theme toggle were removed from the app per explicit user requirement)*.

---

## 0. Authentication, Admin 2FA OTP & Role Switcher
- [ ] Visit `/login` — confirm full-screen split login UI renders cleanly without horizontal overflow.
- [ ] Log in as `ROLE_SUPER_ADMIN` (`ADMIN_LOGIN_OTP_ENABLED=true`) — confirm 6-digit OTP verification step appears with countdown timer, Back to Login, and Resend OTP; verify entering OTP completes sign-in cleanly.
- [ ] Submit invalid OTP or invalid credentials — confirm inline error banner (`401`) without triggering a session-expired loop.
- [ ] When `VITE_ENABLE_ROLE_PREVIEW` is unset / `false`, confirm no Role Preview chip/banner appears for single-role users.
- [ ] When `VITE_ENABLE_ROLE_PREVIEW=true` (local dev), confirm Role switcher updates theme, sidebar items, and routes cleanly.
- [ ] Confirm expired session or unauthorized API responses show `<ErrorAlert />`.

---

## 1. Super Admin (`ROLE_SUPER_ADMIN`)
- [ ] Redirects from `/dashboard` → `/admin/dashboard` with **Executive Violet** (`#925FE2` / `#23153D`) sidebar and `#EFF1FF` page background.
- [ ] KPIs match real org totals (Active Employees, Clients, Projects, Open Tasks, Billed, Collected, Overdue Invoices, Pending Leaves).
- [ ] Recharts load cleanly (`Billing & Collections`, `Logged Hours Split`, `Delivery & Risk`).
- [ ] Access all admin routes: `/admin/users`, `/admin/roles`, `/admin/departments`, `/admin/audit-logs`, `/clients`, `/projects`, `/tasks`, `/timesheets`, `/invoices`, `/attendance`, `/leaves`, `/holidays`, `/payroll`, `/hr-desk`.
- [ ] Verify mobile drawer opens/closes cleanly and KPI grids stack without clipping.

---

## 2. HR (`ROLE_HR`)
- [ ] Redirects from `/dashboard` → `/hr/dashboard` with **HR People Ops** (`#00504C` teal) light sidebar theme.
- [ ] Hero strip, live `AttendanceRing`, Planned Absences monthly timeline (`GET /leaves` with weekend/holiday hatching & today line), Approvals Inbox (Leave Requests + Regularizations + Unverified Docs with confirm/disable on click), Payroll Cycle Stepper.
- [ ] **Employees (`/admin/users`)**: Card/Table toggle, pagination, department filter, click employee → `/hr/employees/:id` tabs (overview, attendance, leaves, payslips, documents with verify). Reporting manager selector loads full user lookup.
- [ ] **Team Attendance (`/attendance`)**: Selected-date KPIs reflect full result, search + department filter + Export CSV exports full filtered day, 20th–25th regularization notice visible.
- [ ] **Payroll (`/payroll`)**: Workforce overview tiles, monthly summary totals, 6-month trend + status donut (`PayrollCharts`), `SlipViewModal` opens with Print & PDF download.
- [ ] Blocked from `/clients`, `/projects`, `/tasks`, `/timesheets`, `/invoices`, `/admin/roles`, `/admin/audit-logs`.

---

## 3. Project Manager (`ROLE_PROJECT_MANAGER`)
- [ ] Redirects from `/dashboard` → `/pm/dashboard` with **Project Command** (`#BF2B2B`) `icon-rail` sidebar (expands on hover/click, shows tooltips when collapsed).
- [ ] Greeting, KPI tiles, Project Progress rows (task completion & budget bar), Tasks Overview donut (`PmCharts`), Budget vs Invoiced vs Paid chart, Team Attendance snapshot, Kanban 4-column snapshot, Right rail (pending leave/reg approvals, overdue invoices, holidays, check-in).
- [ ] **`/tasks` Board**: Toggle `My Tasks`, `By Project`, `Table`; drag/status dropdown updates task optimistically and rolls back on error; overdue due dates highlighted; Create/Edit task modal enforces validation.
- [ ] **`/timesheets`**: PM can select team tasks on assigned projects (loaded in parallel), not only own tasks.
- [ ] **`/clients` & `/projects`**: Add/Edit works, Delete button hidden; `/invoices` is strictly read-only (no Issue/Payment/Cancel).
- [ ] Blocked from `/admin/roles`, `/admin/audit-logs`, payroll generation.

---

## 4. Developer (`ROLE_DEVELOPER`)
- [ ] Redirects from `/dashboard` → `/developer/dashboard` with **Dev Studio** (`#FCC031` gold sidebar, `#261D0D` active tab, `#FFF8F2` page bg).
- [ ] Today focus strip: live Check-In/Out with `OFFICE` / `WFH` / `HYBRID` mode & elapsed shift timer, real today logged hours vs daily cap.
- [ ] "My Sprint Board" uses shared `KanbanBoard` & `TaskCard`; inline status update & Quick **"Log Hours"** modal (`QuickLogHoursModal`) work end-to-end.
- [ ] Real **Weekly Logged Hours** chart (`billable` vs `non-billable`), **Weekly Delivery Task Activity** (`GET /tasks/activity`), **Sprint Velocity** (`GET /sprints/velocity`), **Upcoming Syncs** (`GET /meetings/upcoming`), and live Task Comments (`GET`/`POST /tasks/{id}/comments`) all load from backend without `<DemoBadge />`.
- [ ] Priority queue highlights `BLOCKED`, `CRITICAL`/`HIGH`, and overdue/due-soon assigned tasks.
- [ ] Blocked from `/clients`, `/invoices`, `/admin/users`, `/admin/roles`, `/admin/audit-logs`.

---

## 5. QA Engineer (`ROLE_QA_ENGINEER`)
- [ ] Redirects from `/dashboard` → `/qa/dashboard` with **QA Verification** light `#FFFFFE` sidebar (`#FCC031` active highlight, distinct from Developer's solid gold sidebar).
- [ ] Verification Queue shows real `QA_TESTING` & `IN_REVIEW` assigned tasks with one-click **Approve → Done** / **Send Back → In Progress** / **Log Hours**.
- [ ] Quick **"Log Bug"** opens `TaskFormModal` preset to `taskType: 'BUG'`, `priority: 'HIGH'`.
- [ ] Real Bug Tracker filters (`priority` / `status`) + lazy `QaCharts` (`Bugs by Status` donut & `Bugs & QA Tasks by Priority` bar).
- [ ] Live **Developers' Tasks Awaiting QA** (`GET /tasks/qa-queue`) with Pass/Fail actions and live **Test Run Checklist** (`GET`/`POST`/`PATCH /qa/test-cases`) with Add Test Case modal.
- [ ] Blocked from `/clients`, `/invoices`, `/admin/*`.

---

## 6. Support Executive (`ROLE_SUPPORT_EXECUTIVE`)
- [ ] Redirects from `/dashboard` → `/support/dashboard` with **Support Desk** (`#0369A1` primary, `#0C2D48` deep ocean sidebar, `#F0F7FF` page bg).
- [ ] My Support Tickets filters real `SUPPORT_TICKET` tasks with search/priority/status filters and due-date SLA urgency highlighting (`Past due`, `Due today`, `Resolved`).
- [ ] Quick **"New Ticket"** opens `TaskFormModal` preset to `taskType: 'SUPPORT_TICKET'`, `priority: 'HIGH'`.
- [ ] Client Quick Lookup (`CLIENT_READ`) searches real clients cleanly in read-only mode (email `mailto:`, phone, status badge; zero add/edit/delete controls).
- [ ] Live **SLA Policy Targets** (`GET /support/sla-policies`) & **Upcoming Syncs** (`GET /meetings/upcoming`) loaded directly from backend.
- [ ] Blocked from `/invoices`, `/admin/*`.

---

## 6B. Website Leads CRM & Portfolio Showcase (`CLIENT_READ` / `CLIENT_MANAGE`)
- [ ] Visit `/website-leads` — filter by status & debounced search, update internal notes, convert lead to ERP client (`POST /website-leads/{id}/convert`), and soft-delete spam leads.
- [ ] Edit Client / Project modals — toggle `showOnPortfolio` and confirm portfolio URLs, summary, tech stack, and display order persist cleanly.

---

## 7. Custom RBAC Role (`CUSTOM_WORKSPACE`)
- [ ] Log in as any user whose roles are only custom RBAC role(s) (no system roles) — lands on `/dashboard`.
- [ ] Displays active permission chips (`PROJECT_READ`, `BILLING_READ`, etc.) and Check-In/Out strip.
- [ ] Only renders modules whose permissions the role holds (`My Delivery & Tasks`, `Team Approvals Queue`, `Billing & Invoices Overview`, `Client Directory Snapshot`, `Employee Directory Preview`) and fires zero unauthorized 403 API calls for ungranted modules.

---

## 8. Global Notifications Bell (`NotificationsMenu`)
- [ ] Bell badge reflects real server `unreadCount` (`GET /api/v1/notifications/unread-count`).
- [ ] Opening the bell fetches live notifications (`GET /api/v1/notifications`), **"Unread only"** filter works, clicking an item marks it read on backend (`PATCH /notifications/{id}/read`) and navigates to its `linkPath` (including `/website-leads` for `PUBLIC_LEAD`), and **"Mark all read"** clears the badge (`PATCH /notifications/read-all`).
