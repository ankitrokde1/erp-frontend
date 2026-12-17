# Seed Data Registry

All seed/demo fallback utilities live strictly in `src/seed/` and use the exact TypeScript contracts expected from future backend endpoints.

---

## Global Control Flag

- **Environment Variable:** `VITE_ENABLE_SEED_DATA`
  - `.env.development`: `VITE_ENABLE_SEED_DATA=true`
  - `.env.production`: `VITE_ENABLE_SEED_DATA=false`
  - Helper: `isSeedDataEnabled()` in `src/seed/seedConfig.ts`
- **Access Guard (`src/hooks/useWithSeedFallback.ts`):**
  1. Only endpoints registered in `MISSING_ENDPOINTS` (`src/seed/missingEndpoints.ts`) are eligible.
  2. When `queryFn` is supplied (real endpoint), **real errors (`401` / `403` / `404` / `500` / network errors) never fall back to seed data** — they show standard `<ErrorAlert />`.
  3. When `VITE_ENABLE_SEED_DATA=false`, seed-dependent widgets show a clean `"Not available yet"` empty state (`unavailable: true`).
  4. Every widget or card rendering seed data displays `<DemoBadge />` (`src/components/ui/DemoBadge.tsx`).

---

## Seed Files & Widget Mapping

| File | Symbol / Store | Registered Key(s) | Widgets Using It |
| --- | --- | --- | --- |
| `src/seed/missingEndpoints.ts` | `MISSING_ENDPOINTS` | All 16 keys (`P0`–`P2`) | Central metadata & endpoint checklist |
| `src/seed/seedConfig.ts` | `isSeedDataEnabled`, `getRelativeDateIso`, `getRelativeTimestampIso`, `getRecentWeekdays` | — | Dynamic today-relative timestamps/dates so seeds never go stale |
| `src/seed/types.ts` | `TaskCommentItem`, `TaskActivityDay`, `SprintVelocityPoint`, `QaQueueTaskPreview`, `QaTestCaseItem`, `SupportSlaPolicyItem`, `UpcomingMeetingItem`, `DerivedNotificationItem` | — | Typed API response parity |
| `src/seed/devQaSupportSeed.ts` | `getTaskCommentsSeed`, `addDemoTaskComment` | `TASK_COMMENTS_LIST`, `TASK_COMMENTS_CREATE` | `TaskFormModal` (Comments section) |
| `src/seed/devQaSupportSeed.ts` | `getTaskActivitySeed` | `TASK_ACTIVITY_DAILY` | `DeveloperDashboardPage` (`DeveloperCharts`) |
| `src/seed/devQaSupportSeed.ts` | `getSprintVelocitySeed` | `SPRINT_VELOCITY` | `DeveloperDashboardPage` (`DeveloperCharts`) |
| `src/seed/devQaSupportSeed.ts` | `getUpcomingMeetingsSeed` | `MEETINGS_UPCOMING` | `DeveloperDashboardPage`, `SupportDashboardPage` |
| `src/seed/devQaSupportSeed.ts` | `getQaTeamQueueSeed` | `QA_TEAM_QUEUE` | `QaDashboardPage` ("Developers' Tasks Awaiting QA") |
| `src/seed/devQaSupportSeed.ts` | `getQaTestCasesSeed`, `toggleDemoQaTestCaseStatus` | `QA_TEST_CASES` | `QaDashboardPage` ("Test Suite Checklist") |
| `src/seed/devQaSupportSeed.ts` | `getSupportSlaSeed` | `SUPPORT_SLA_POLICIES` | `SupportDashboardPage` ("SLA Policy Targets") |
| `src/seed/devQaSupportSeed.ts` | `getSeedNotifications` | `NOTIFICATIONS_FEED` | `NotificationsMenu` (optional demo row appended alongside real alerts) |

---

## Client-Side Demo Persistence Keys (`localStorage`)

- `veridoxa_demo_task_comments_v1` — Stores user-posted demo task comments inside `TaskFormModal` (shows `"Demo mode"` toast; never calls backend).
- `veridoxa_demo_qa_test_cases_v1` — Stores QA test checklist status toggles in `QaDashboardPage` (`PENDING` → `PASSED` → `FAILED`).
- `veridoxa_notif_read_<userId>` — Stores per-user read notification IDs for `NotificationsMenu` until `PATCH /api/v1/notifications/{id}/read` exists.

---

## Step-by-Step Removal Guide When Real Endpoints Ship

1. Add the real API method in `src/api/*.api.ts` returning the matching TypeScript type (move any needed interface from `src/seed/types.ts` into `src/types/erp.ts`).
2. Pass `queryFn: () => yourApi.method(...)` into `useWithSeedFallback(...)` *(or replace the hook call directly with React Query `useQuery` + mutation invalidation)*.
3. Remove `<DemoBadge />` from that widget.
4. Delete the replaced entry from `MISSING_ENDPOINTS` (`src/seed/missingEndpoints.ts`), `src/seed/devQaSupportSeed.ts`, and `docs/BACKEND_HANDOVER.md`.
5. Once `MISSING_ENDPOINTS` is empty, delete `src/seed/` and `src/hooks/useWithSeedFallback.ts`.
