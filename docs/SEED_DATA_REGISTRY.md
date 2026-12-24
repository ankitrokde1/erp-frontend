# Seed Data Registry (Archived — Live APIs Active)

All seed fallback files (`src/seed/`, `src/hooks/useWithSeedFallback.ts`, `src/components/ui/DemoBadge.tsx`, and `VITE_ENABLE_SEED_DATA`) have been **removed** following full backend integration (`V13`–`V16`).

- All dashboards, task comments, QA test cases, Support SLA benchmarks, notifications, payroll summaries, HR onboarding checklists, and upcoming meetings now query live `erp-backend` REST endpoints.
- Only intentional browser storage remaining in `erp-frontend`:
  - `veridoxa_remembered_email` (`localStorage`) — Optional "Remember Me" email prefill on `LoginPage`.
  - `veridoxa_sidebar_collapsed` (`localStorage`) — Desktop sidebar collapse preference.
  - `veridoxa_tasks_view_<userId>` (`localStorage`) — Remembered Tasks board/table preference per user.
  - `veridoxa_active_workspace_role` (`sessionStorage`) — Selected role workspace tab during multi-role / dev role preview session.
