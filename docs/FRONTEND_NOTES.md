# Frontend Architecture & Developer Notes

## Stack & Key Libraries

- **Core:** React 19, TypeScript (`tsc -b`), Vite 6
- **Routing:** `react-router-dom` v7 with route-level `React.lazy` code splitting (`src/App.tsx`)
- **Data Fetching:** `@tanstack/react-query` v5 + `axios` (`src/api/client.ts` with JWT refresh interceptor)
- **Forms & Validation:** `react-hook-form` + `@hookform/resolvers` + `zod`
- **Charts & Animation:** `recharts` (lazy-loaded per chart module) + `framer-motion` (wrapped in `<MotionConfig reducedMotion="user">`)
- **Typography & Icons:** Self-hosted `@fontsource/inter`, `@fontsource/plus-jakarta-sans`, `lucide-react`

---

## Folder Structure (`src/`)

- `src/api/` — Typed Axios service modules (`auth`, `admin`, `clients`, `projects`, `tasks`, `timesheets`, `invoices`, `leaves`, `hr`, `dashboard`, `notifications`, `qa`, `support`, `sprints`, `meetings`, `websiteLeads`)
- `src/components/ui/` — Shared UI primitives (`Badge`, `Button`, `KpiTile`, `DonutChart`, `ProgressBar`, `ApprovalList`, `AttendanceRing`, `DataTable`, `Modal`, `Pagination`, `PlannedAbsencesTimeline`, `MonthCalendar`, `SlipViewModal`, `Skeleton`, `EmptyState`, `ErrorAlert`, `Motion`)
- `src/components/layout/` — `AppLayout`, `ProtectedRoute`, `NotificationsMenu` (live `/notifications` + unread count)
- `src/components/tasks/` — Shared `TaskCard`, `KanbanBoard`, `TaskFormModal` (with live task comments), `QuickLogHoursModal`
- `src/components/charts/` — Lazy-loaded Recharts modules (`SuperAdminCharts`, `PayrollCharts`, `PmCharts`, `DeveloperCharts`, `QaCharts`, `SupportCharts`)
- `src/constants/` — `roles.ts`, `navigation.ts`, `enums.ts`
- `src/context/` — Split React contexts & `.ts` context-value helpers (`AuthContext`/`authContextValue.ts`, `ThemeContext`/`themeContextValue.ts`, `ToastProvider`/`toastContextValue.ts`) for strict React Fast Refresh lint compliance
- `src/hooks/` — `useAllPages`, `useTasksByProjects`, `useDebouncedValue`
- `src/pages/` — Shared feature pages (`ClientsPage`, `WebsiteLeadsPage`, `ProjectsPage`, `ProjectDetailPage`, `TasksPage`, `TimesheetsPage`, `InvoicesPage`, `LeavesPage`, `AttendancePage`, `HolidaysPage`, `PayrollPage`, `HrDeskPage`, `UsersPage`, `EmployeeDetailPage`, `RolesPage`, `DepartmentsPage`, `AuditLogsPage`, `DashboardPage`) + role dashboards (`admin/SuperAdminDashboardPage`, `hr/HrDashboardPage`, `pm/PmDashboardPage`, `developer/DeveloperDashboardPage`, `qa/QaDashboardPage`, `support/SupportDashboardPage`)
- `src/themes/` — `roleThemes.ts` & `applyTheme.ts`
- `src/types/` — `erp.ts` API contracts matching `erp-backend` `V13`–`V16` DTOs
- `src/utils/` — `date.ts` (local calendar helpers), `format.ts`, `csv.ts`, `download.ts`

---

## Theme System & UI Conventions

- All role styles derive from `ROLE_THEMES` (`src/themes/roleThemes.ts`) and CSS variables applied by `applyThemeToDocument()` (`src/themes/applyTheme.ts`):
  - `ROLE_SUPER_ADMIN`: **Executive Violet** (`#925FE2` primary & sidebar, `#23153D` active tab, `#EFF1FF` page bg, `#FFFEFF` cards)
  - `ROLE_HR`: **HR People Ops** (`#00504C` primary teal, `#FAFAFA` page bg, `#FFFEFF` cards, light sidebar)
  - `ROLE_PROJECT_MANAGER`: **Project Command** (`#BF2B2B` crimson/amber command, `#F0F0F0` page bg, `#FFFFFF` cards, collapsible `icon-rail` sidebar)
  - `ROLE_DEVELOPER`: **Dev Studio** (`#FCC031` gold primary & sidebar with dark `#261D0D` active tab, `#FFF8F2` page bg, `#FFFFFE` cards)
  - `ROLE_QA_ENGINEER`: **QA Verification** (`#FCC031` gold primary, crisp `#FFFFFE` light sidebar with `#FCC031` active highlight, `#FFF8F2` page bg, `#FFFFFE` cards)
  - `ROLE_SUPPORT_EXECUTIVE`: **Support Desk** (`#0369A1` steel blue primary, `#0C2D48` deep ocean sidebar, `#F0F7FF` page bg, `#FFFFFF` cards)
  - `CUSTOM_WORKSPACE`: **Custom Slate** (neutral executive slate with permission-modular dashboard)
- **Light-mode only:** Per user instruction, dark mode and the theme mode toggle were removed; `applyTheme.ts` ensures `document.documentElement.classList.remove('dark')`.

---

## How to Add a New System Role

1. Add the role key to `SYSTEM_ROLES`, `ROLE_METADATA`, and `SYSTEM_ROLE_PERMISSIONS` in `src/constants/roles.ts`.
2. Add its `RoleThemeConfig` object in `src/themes/roleThemes.ts`.
3. Add its `getDashboardRouteForRole` mapping and `getNavigationSections` case in `src/constants/navigation.ts`.
4. Create `src/pages/<role>/<Role>DashboardPage.tsx` reusing shared components (`KpiTile`, `ApprovalList`, `DonutChart`, `KanbanBoard`, etc.) and register a lazy `<Route>` wrapped in `<ProtectedRoute requiredRole="...">` in `src/App.tsx`.

---

## Environment Flags

- `VITE_API_BASE_URL` — Optional override (defaults to `/api/v1`, proxied by Vite in dev to `http://localhost:8080`).
- `VITE_ENABLE_ROLE_PREVIEW` — Enables multi-role UI workspace preview dropdown for Super Admin testing (`false` by default in `.env.example`; set `true` in `.env.local` for dev).

---

## Bundle Splitting (`vite.config.ts`)

`build.rollupOptions.output.manualChunks` splits heavy vendor modules cleanly into `react-vendor`, `motion`, `query-forms`, `recharts`, and `icons`, keeping the main `index` entry chunk well below 100 kB and avoiding >500 kB bundle warnings.

---

## Security & V16 Notes

- `POST /api/v1/auth/login` supports two-step Email 2FA OTP (`otpRequired: true` -> `POST /api/v1/auth/verify-otp`) for `ROLE_SUPER_ADMIN`. `/auth/verify-otp` is excluded from Axios's automatic 401 refresh interceptor in `src/api/client.ts` so invalid OTP errors render inline directly on `LoginPage`.
