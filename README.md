# Brave studio Lab — Frontend

Modern React + TypeScript web portal for the **Brave studio Lab** backend REST API (`http://localhost:8080/api/v1`).

---

## Tech Stack

| Layer | Package |
| :--- | :--- |
| **Framework** | React `18.3.1` + TypeScript `~5.6.2` |
| **Build Tool** | Vite `6.0.5` |
| **Styling** | Tailwind CSS `3.4.17` |
| **Routing** | React Router DOM `6.28.0` |
| **Server State** | TanStack React Query `5.62.0` |
| **HTTP Client** | Axios `1.7.9` (with `withCredentials: true` cookie auth & refresh interceptor) |
| **Forms & Validation** | React Hook Form `7.54.2` + Zod `3.24.1` |
| **Icons** | Lucide React `0.468.0` |

---

## Setup & Running Locally

### 1. Prerequisites
- **Node.js 18+** and **npm**
- Running **ERP Backend** instance (default: `http://localhost:8080/api/v1`)

### 2. Environment Configuration
Copy `.env.example` to `.env` if you need a custom backend base URL:

```env
VITE_API_BASE_URL=http://localhost:8080/api/v1
```

### 3. Commands

```powershell
# Install dependencies
npm install

# Start Vite dev server (default: http://localhost:5173)
npm run dev

# Type-check only
npm run typecheck

# Production build (runs tsc -b && vite build -> dist/)
npm run build

# Preview built bundle locally
npm run preview
```

## Deploying to Vercel

1. Push this `FrontEnd` directory to a Git repository.
2. In Vercel, choose **Add New Project** and import the repository.
3. Set the project **Root Directory** to `FrontEnd` if the repository also contains the backend.
4. Keep Vite as the framework preset. The included `vercel.json` uses `npm run build` and publishes `dist`.
5. Configure the backend API URL in **one** of two ways:
   - **Option A (Recommended — Same-Origin Proxy via `vercel.json`):** Keep `VITE_API_BASE_URL=/api/v1` (or leave unset) and add a rewrite in `FrontEnd/vercel.json` *before* the `/(.*)` SPA fallback so HttpOnly auth cookies work as first-party cookies in all browsers (including Safari and Incognito):
     ```json
     { "source": "/api/v1/:path*", "destination": "https://your-backend.onrender.com/api/v1/:path*" }
     ```
   - **Option B (Direct Cross-Origin):** Set `VITE_API_BASE_URL=https://your-backend.onrender.com/api/v1` in Vercel Environment Variables and ensure the backend runs with `CORS_ALLOWED_ORIGINS=https://your-frontend.vercel.app`, `COOKIE_SECURE=true`, and `COOKIE_SAME_SITE=None`.

Redeploy after adding or changing an environment variable or `vercel.json`. `VITE_*` values are compiled into the frontend bundle at build time.

---

## Folder Structure

```text
FrontEnd/src/
├── api/                    # Axios client & modular endpoint wrappers (auth, admin, crm, projects, tasks, leaves, timesheets, invoices, hr, dashboard)
├── components/
│   ├── layout/             # AppLayout (fixed left sidebar + scrollable main content) & ProtectedRoute (RBAC checks)
│   └── ui/                 # Reusable UI primitives (Badge, Button, FilterMenu, Modal, Pagination, Spinner, Toast)
├── context/                # AuthContext (session state, login/logout, hasPermission, hasRole)
├── pages/
│   ├── auth/               # Login, Forgot Password, Reset Password, User Profile
│   ├── admin/              # Employees (HR extended profile + salary), Roles & Permissions, Departments, Audit Logs
│   ├── hr/                 # Attendance (live timer + regularization), Holiday Calendar, Payroll & Payslips, HR Desk & Docs
│   └── ...                 # Dashboard, Clients, Projects, Tasks, Timesheets, Leaves, Invoices
├── types/                  # Strict TypeScript interfaces matching backend DTOs
└── utils/                  # Currency/date/API error formatting utilities
```

---

## Key Features & UX

- **Fixed Sidebar Layout**: Dedicated `AppLayout` keeps navigation pinned while only the main workspace scrolls.
- **Role- & User-Scoped Views**:
  - **Dashboard**: Every user sees **My Workspace** (*My Assigned Projects*, *My Open Tasks*, *My Blocked Tasks*, *My Logged Hours*, *Available Leave Balance*); **Organization Overview** and **Financial Summary** cards appear strictly based on RBAC permissions (`USER_READ`, `CLIENT_READ`, `PROJECT_MANAGE`, `LEAVE_APPROVE`, `BILLING_READ`).
  - **Projects & Tasks**: Regular users see only their assigned projects (with contract budgets/payments hidden) and their own assigned tasks (`"By Project"` tab restricted to `PROJECT_MANAGE`).
- **Unified `FilterMenu` Component**: Compact search toolbar (`w-full sm:w-72`) paired with a single multi-field **Filters** popover and active filter pills across all 14+ list views.
- **Billing & Budget Controls**: Live project budget vs invoiced/paid tracking on Projects, real-time remaining budget validation on Draft/Issue/Payment forms, and `0 INR` invoice prevention.
- **HR & Payroll Suite**:
  - **Attendance**: One-click daily Check-In/Out (`OFFICE`, `WFH`, `HYBRID`), live `Xh Ym` elapsed counter, team today-default view, mandatory 20th–25th regularization banner, regularization requests & HR/Manager approvals, and marked-by audit details.
  - **Leaves**: Start date `min=today` guard, bidirectional Start/End/Total Days auto-calculation, and restricted **Policy & Adjustments** visibility.
  - **Payroll & Payslips**: Attendance & paid-leave driven salary breakdown, HR monthly run trigger, unpaid (`GENERATED`) slip recalculation, payment reference tracking, and PDF payslip download.
  - **HR Desk & Docs**: Pinned policy notices/announcements and employee document verification vault.
