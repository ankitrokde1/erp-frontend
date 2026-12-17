import { Suspense, lazy, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  IndianRupee,
  Play,
  RefreshCw,
  TrendingDown,
  Users,
  Wallet,
} from 'lucide-react';
import { dashboardApi } from '../../api/dashboard.api';
import { hrApi } from '../../api/hr.api';
import type { PayrollTrendPoint } from '../../components/charts/PayrollCharts';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { CycleStepper, type CycleStep } from '../../components/ui/CycleStepper';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { FilterMenu } from '../../components/ui/FilterMenu';
import { FormField } from '../../components/ui/FormField';
import { KpiTile } from '../../components/ui/KpiTile';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { SkeletonChart, SkeletonTable } from '../../components/ui/Skeleton';
import { SlipViewModal } from '../../components/ui/SlipViewModal';
import { TabBar } from '../../components/ui/TabBar';
import { useToast } from '../../context/toastContextValue';
import { Toolbar } from '../../components/ui/Toolbar';
import { MONTH_NAMES, PAYROLL_STATUSES } from '../../constants/enums';
import { useAuth } from '../../context/authContextValue';
import { useAllPages } from '../../hooks/useAllPages';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import type { PayrollResponse } from '../../types/erp';
import { formatCurrency, parseApiError } from '../../utils/format';
import { fetchAllPages, paginateItems } from '../../utils/pagination';

const PayrollCharts = lazy(() => import('../../components/charts/PayrollCharts'));

function buildRecentMonths(endYear: number, endMonth: number, count: number) {
  const result: { year: number; month: number; label: string }[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const dt = new Date(endYear, endMonth - 1 - i, 1);
    const y = dt.getFullYear();
    const m = dt.getMonth() + 1;
    result.push({ year: y, month: m, label: `${MONTH_NAMES[m - 1]} ${String(y).slice(-2)}` });
  }
  return result;
}

export function PayrollPage() {
  const { hasAnyPermission, hasPermission, activeRole } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const canReadAll = hasAnyPermission(['PAYROLL_READ', 'PAYROLL_MANAGE']);
  const canManage = hasPermission('PAYROLL_MANAGE');

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const [tab, setTab] = useState<'my' | 'all'>(() =>
    canReadAll && (searchParams.get('action') === 'run' || activeRole === 'ROLE_HR')
      ? 'all'
      : 'my',
  );
  const [page, setPage] = useState(0);

  // Selected period for Payroll Dashboard KPIs, Charts, Breakdown, and Stepper
  const [dashYear, setDashYear] = useState<number>(currentYear);
  const [dashMonth, setDashMonth] = useState<number>(currentMonth);

  // Optional table-level filter (defaults to All periods or synced)
  const [filterYear, setFilterYear] = useState<string>('');
  const [filterMonth, setFilterMonth] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);

  const [genOpen, setGenOpen] = useState(() => canManage && searchParams.get('action') === 'run');
  const [genYear, setGenYear] = useState(currentYear);
  const [genMonth, setGenMonth] = useState(currentMonth);

  const [viewSlip, setViewSlip] = useState<PayrollResponse | null>(null);
  const [payTarget, setPayTarget] = useState<PayrollResponse | null>(null);
  const [payRef, setPayRef] = useState('');
  const [recalcTarget, setRecalcTarget] = useState<PayrollResponse | null>(null);

  const closeGenModal = () => {
    setGenOpen(false);
    if (searchParams.has('action')) setSearchParams({}, { replace: true });
  };

  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: dashboardApi.getSummary,
    enabled: tab === 'all' && canReadAll,
    staleTime: 60_000,
  });

  const myQuery = useAllPages(
    ['hr', 'payroll', 'my', 'all'],
    (p, s) => hrApi.listMyPayrolls({ page: p, size: s }),
    { enabled: tab === 'my', staleTime: 60_000 },
  );

  // Complete dataset for selected Payroll Dashboard month (Workforce Overview + Summary + Breakdown + Stepper)
  const dashMonthQuery = useAllPages(
    ['hr', 'payroll', 'month-full', dashYear, dashMonth],
    (p, s) => hrApi.listAllPayrolls({ year: dashYear, month: dashMonth, page: p, size: s }),
    { enabled: tab === 'all' && canReadAll, staleTime: 60_000 },
  );

  // Last 6 months Payroll Cost Trend (cached per month)
  const trendPeriods = useMemo(() => buildRecentMonths(dashYear, dashMonth, 6), [dashYear, dashMonth]);
  const trendQueries = useQueries({
    queries: trendPeriods.map((tp) => ({
      queryKey: ['hr', 'payroll', 'month-full', tp.year, tp.month],
      queryFn: () =>
        fetchAllPages((p, s) =>
          hrApi.listAllPayrolls({ year: tp.year, month: tp.month, page: p, size: s }),
        ),
      enabled: tab === 'all' && canReadAll,
      staleTime: 300_000,
    })),
  });

  // Server-paginated slips table query (supports backend year + month when both provided)
  const hasBothPeriodFilters = Boolean(filterYear && filterMonth);
  const allQuery = useQuery({
    queryKey: ['hr', 'payroll', 'all', page, filterYear, filterMonth],
    queryFn: () =>
      hrApi.listAllPayrolls({
        year: hasBothPeriodFilters ? Number(filterYear) : undefined,
        month: hasBothPeriodFilters ? Number(filterMonth) : undefined,
        page,
        size: 20,
      }),
    enabled: tab === 'all' && canReadAll,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const generateMutation = useMutation({
    mutationFn: () => hrApi.generatePayroll({ year: genYear, month: genMonth }),
    onSuccess: (slips) => {
      showToast(`Generated ${slips.length} salary slip(s)`, 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'payroll'] });
      setDashYear(genYear);
      setDashMonth(genMonth);
      closeGenModal();
      setTab('all');
      setPage(0);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const markPaidMutation = useMutation({
    mutationFn: ({ id, ref }: { id: number; ref?: string }) => hrApi.markPayrollPaid(id, ref),
    onSuccess: (updated) => {
      showToast('Salary slip marked as PAID', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'payroll'] });
      setPayTarget(null);
      setPayRef('');
      if (viewSlip?.id === updated.id) setViewSlip(updated);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const recalculateMutation = useMutation({
    mutationFn: hrApi.recalculatePayroll,
    onSuccess: (updated) => {
      showToast('Salary slip recalculated from latest attendance & leaves', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'payroll'] });
      setRecalcTarget(null);
      if (viewSlip?.id === updated.id) setViewSlip(updated);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  // Derived Payroll Dashboard metrics (complete selected month)
  const dashSummary = useMemo(() => {
    const slips = dashMonthQuery.data || [];
    let generatedCount = 0;
    let paidCount = 0;
    let totalBasic = 0;
    let totalHra = 0;
    let totalSpecial = 0;
    let totalGross = 0;
    let totalPf = 0;
    let totalPt = 0;
    let totalLop = 0;
    let totalNet = 0;

    for (const s of slips) {
      if (s.status === 'PAID') paidCount += 1;
      else generatedCount += 1;

      totalBasic += s.basicSalary;
      totalHra += s.hraAmount;
      totalSpecial += s.specialAllowance;
      totalGross += s.grossSalary;
      totalPf += s.pfDeduction;
      totalPt += s.professionalTax;
      totalLop += s.unpaidLeaveDeduction;
      totalNet += s.netSalary;
    }

    const totalDeductions = totalPf + totalPt + totalLop;

    return {
      totalSlips: slips.length,
      generatedCount,
      paidCount,
      totalBasic,
      totalHra,
      totalSpecial,
      totalGross,
      totalPf,
      totalPt,
      totalLop,
      totalDeductions,
      totalNet,
    };
  }, [dashMonthQuery.data]);

  const trendData: PayrollTrendPoint[] = useMemo(
    () =>
      trendPeriods.map((tp, idx) => {
        const list = trendQueries[idx]?.data || [];
        let gross = 0;
        let deductions = 0;
        let net = 0;
        for (const s of list) {
          gross += s.grossSalary;
          deductions += s.pfDeduction + s.professionalTax + s.unpaidLeaveDeduction;
          net += s.netSalary;
        }
        return {
          period: tp.label,
          gross,
          deductions,
          net,
          slips: list.length,
        };
      }),
    [trendPeriods, trendQueries],
  );
  const trendLoading = trendQueries.some((q) => q.isLoading);

  const cycleSteps: CycleStep[] =
    dashSummary.totalSlips === 0
      ? [
          {
            key: 'generate',
            label: 'Generate',
            detail: `No slips generated for ${MONTH_NAMES[dashMonth - 1]} ${dashYear} yet.`,
            state: 'active',
          },
          {
            key: 'review',
            label: 'Review',
            detail: 'Verify attendance & recalculate slips before payout.',
            state: 'pending',
          },
          {
            key: 'paid',
            label: 'Paid',
            detail: 'Mark bank settlements completed.',
            state: 'pending',
          },
        ]
      : dashSummary.generatedCount > 0
        ? [
            {
              key: 'generate',
              label: 'Generate',
              detail: `${dashSummary.totalSlips} slip(s) generated.`,
              state: 'done',
            },
            {
              key: 'review',
              label: 'Review',
              detail: `${dashSummary.generatedCount} slip(s) pending review / settlement.`,
              state: 'active',
            },
            {
              key: 'paid',
              label: 'Paid',
              detail: `${dashSummary.paidCount} of ${dashSummary.totalSlips} paid.`,
              state: 'pending',
            },
          ]
        : [
            {
              key: 'generate',
              label: 'Generate',
              detail: `${dashSummary.totalSlips} slip(s) generated.`,
              state: 'done',
            },
            {
              key: 'review',
              label: 'Review',
              detail: 'All generated slips finalized.',
              state: 'done',
            },
            {
              key: 'paid',
              label: 'Paid',
              detail: `All ${dashSummary.paidCount} slip(s) marked PAID.`,
              state: 'done',
            },
          ];

  const filterSlips = (items: PayrollResponse[]) =>
    items.filter((s) => {
      if (statusFilter && s.status !== statusFilter) return false;
      if (filterYear && s.payYear !== Number(filterYear)) return false;
      if (filterMonth && s.payMonth !== Number(filterMonth)) return false;
      if (debouncedSearch.trim()) {
        const q = debouncedSearch.trim().toLowerCase();
        const hay = `${s.slipNumber} ${s.employeeCode} ${s.employeeName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

  const myPaged = paginateItems(filterSlips(myQuery.data || []), page, 20);
  const allRows = filterSlips(allQuery.data?.content || []);

  const rows = tab === 'my' ? myPaged.content : allRows;
  const pageMeta = tab === 'my' ? myPaged.page : allQuery.data?.page;
  const activeQuery = tab === 'my' ? myQuery : allQuery;

  const dashMonthLabel = `${MONTH_NAMES[dashMonth - 1]} ${dashYear}`;

  const renderProgressRow = (label: string, amount: number, total: number, barClass: string) => {
    const pct = total > 0 ? Math.min(100, Math.round((amount / total) * 100)) : 0;
    return (
      <div key={label} className="space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-700 dark:text-slate-300">{label}</span>
          <span className="font-mono font-semibold text-slate-900 dark:text-white">
            {formatCurrency(amount)}{' '}
            <span className="font-normal text-slate-400">({pct}%)</span>
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div className={`h-full rounded-full transition-all ${barClass}`} style={{ width: `${pct}%` }} />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payroll & Payslips"
        subtitle="Auto-generates on the 5th of every month for the previous month (attendance & approved paid leaves)."
        actions={
          canManage && (
            <Button onClick={() => setGenOpen(true)}>
              <Play className="h-4 w-4" />
              Run Monthly Payroll
            </Button>
          )
        }
      />

      {canReadAll && (
        <TabBar
          tabs={[
            { key: 'my', label: 'My Payslips' },
            { key: 'all', label: 'All Employee Slips & Dashboard' },
          ]}
          activeTab={tab}
          onChange={(nextTab) => {
            setTab(nextTab);
            setPage(0);
          }}
          rightSlot={
            tab === 'all' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Dashboard Period:
                </span>
                <select
                  aria-label="Payroll dashboard month"
                  value={dashMonth}
                  onChange={(e) => setDashMonth(Number(e.target.value))}
                  className="input-field w-28 py-1.5 text-xs"
                >
                  {MONTH_NAMES.map((m, idx) => (
                    <option key={m} value={idx + 1}>
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Payroll dashboard year"
                  value={dashYear}
                  onChange={(e) => setDashYear(Number(e.target.value))}
                  className="input-field w-24 py-1.5 text-xs"
                >
                  {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            )
          }
        />
      )}

      {/* Payroll Dashboard Section (All Slips Tab) */}
      {tab === 'all' && canReadAll && (
        <div className="space-y-5">
          {/* Workforce Overview */}
          <section className="space-y-2.5">
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Workforce Overview ({dashMonthLabel})
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiTile
                label="Active Employees"
                value={summaryQuery.data?.activeEmployees ?? 0}
                sub="Organization headcount"
                icon={Users}
                tone="brand"
                loading={summaryQuery.isLoading}
              />
              <KpiTile
                label="Slips Generated"
                value={dashSummary.totalSlips}
                sub={dashMonthLabel}
                icon={FileCheck2}
                tone="emerald"
                loading={dashMonthQuery.isLoading}
              />
              <KpiTile
                label="Slips Paid"
                value={dashSummary.paidCount}
                sub="Bank settled"
                icon={CheckCircle2}
                tone="brand"
                loading={dashMonthQuery.isLoading}
              />
              <KpiTile
                label="Slips Pending"
                value={dashSummary.generatedCount}
                sub="Awaiting payout"
                icon={Clock}
                tone="accent"
                loading={dashMonthQuery.isLoading}
              />
            </div>
          </section>

          {/* Selected Month Financial Summary */}
          <section className="space-y-2.5">
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Payroll Summary ({dashMonthLabel})
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              <KpiTile
                label="Total Gross"
                value={formatCurrency(dashSummary.totalGross)}
                sub="Earned salary before deductions"
                icon={IndianRupee}
                tone="brand"
                loading={dashMonthQuery.isLoading}
              />
              <KpiTile
                label="Total Deductions"
                value={formatCurrency(dashSummary.totalDeductions)}
                sub="PF + Professional Tax + LOP"
                icon={TrendingDown}
                tone="accent"
                loading={dashMonthQuery.isLoading}
              />
              <KpiTile
                label="Total Net Payable"
                value={formatCurrency(dashSummary.totalNet)}
                sub="Final payout amount"
                icon={Wallet}
                tone="emerald"
                loading={dashMonthQuery.isLoading}
              />
            </div>
          </section>

          {/* Breakdown & Cycle Stepper */}
          <div className="grid gap-5 lg:grid-cols-12">
            <section className="surface-card space-y-4 p-5 lg:col-span-4">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Salary Component Distribution
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Earnings components for {dashMonthLabel}
                </p>
              </div>
              {dashSummary.totalSlips === 0 ? (
                <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                  No slips generated for {dashMonthLabel}.
                </p>
              ) : (
                <div className="space-y-3">
                  {renderProgressRow(
                    'Basic Salary',
                    dashSummary.totalBasic,
                    dashSummary.totalGross,
                    'bg-brand-600',
                  )}
                  {renderProgressRow(
                    'HRA Allowance',
                    dashSummary.totalHra,
                    dashSummary.totalGross,
                    'bg-emerald-500',
                  )}
                  {renderProgressRow(
                    'Special Allowance',
                    dashSummary.totalSpecial,
                    dashSummary.totalGross,
                    'bg-sky-500',
                  )}
                </div>
              )}
            </section>

            <section className="surface-card space-y-4 p-5 lg:col-span-4">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Deduction Breakdown
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Statutory &amp; LOP deductions for {dashMonthLabel}
                </p>
              </div>
              {dashSummary.totalSlips === 0 ? (
                <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                  No deductions recorded for {dashMonthLabel}.
                </p>
              ) : (
                <div className="space-y-3">
                  {renderProgressRow(
                    'Provident Fund (PF)',
                    dashSummary.totalPf,
                    dashSummary.totalDeductions,
                    'bg-accent-600',
                  )}
                  {renderProgressRow(
                    'Professional Tax',
                    dashSummary.totalPt,
                    dashSummary.totalDeductions,
                    'bg-amber-500',
                  )}
                  {renderProgressRow(
                    'Unpaid Leave (LOP)',
                    dashSummary.totalLop,
                    dashSummary.totalDeductions,
                    'bg-rose-500',
                  )}
                </div>
              )}
            </section>

            <section className="surface-card p-5 lg:col-span-4">
              <div className="mb-3">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Payroll Cycle Stepper
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{dashMonthLabel}</p>
              </div>
              <CycleStepper steps={cycleSteps} />
            </section>
          </div>

          {/* Lazy-loaded 6-Month Cost Trend & Status Overview */}
          <Suspense
            fallback={
              <div className="grid gap-5 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  <SkeletonChart />
                </div>
                <div className="lg:col-span-4">
                  <SkeletonChart />
                </div>
              </div>
            }
          >
            <PayrollCharts
              trendData={trendData}
              trendLoading={trendLoading}
              generatedCount={dashSummary.generatedCount}
              paidCount={dashSummary.paidCount}
              monthLabel={dashMonthLabel}
            />
          </Suspense>
        </div>
      )}

      {/* Slips Table Toolbar */}
      <Toolbar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          if (tab === 'my') setPage(0);
        }}
        searchPlaceholder="Search slip number or employee..."
        searchPageOnlyNote={tab === 'all'}
        rightSlot={
          <FilterMenu
            fields={[
              {
                key: 'status',
                label: 'Status',
                pageOnly: tab === 'all',
                options: PAYROLL_STATUSES.map((s) => ({ value: s, label: s })),
              },
              {
                key: 'year',
                label: 'Year',
                pageOnly: tab === 'all' && !hasBothPeriodFilters,
                options: [currentYear - 1, currentYear, currentYear + 1].map((y) => ({
                  value: String(y),
                  label: String(y),
                })),
              },
              {
                key: 'month',
                label: 'Month',
                pageOnly: tab === 'all' && !hasBothPeriodFilters,
                options: MONTH_NAMES.map((m, idx) => ({ value: String(idx + 1), label: m })),
              },
            ]}
            values={{
              ...(statusFilter ? { status: statusFilter } : {}),
              ...(filterYear ? { year: filterYear } : {}),
              ...(filterMonth ? { month: filterMonth } : {}),
            }}
            onApply={(next) => {
              setStatusFilter(next.status || '');
              setFilterYear(next.year || '');
              setFilterMonth(next.month || '');
              setPage(0);
            }}
          />
        }
      />

      {activeQuery.isError ? (
        <ErrorAlert
          error={activeQuery.error}
          title="Failed to load payroll slips"
          onRetry={() => activeQuery.refetch()}
        />
      ) : (
        <div className="surface-card overflow-hidden">
          {activeQuery.isLoading ? (
            <SkeletonTable rows={6} columns={8} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-4 py-3">Slip #</th>
                      <th className="px-4 py-3">Employee</th>
                      <th className="px-4 py-3">Month</th>
                      <th className="px-4 py-3">Attendance</th>
                      <th className="px-4 py-3">Gross</th>
                      <th className="px-4 py-3">Deductions</th>
                      <th className="px-4 py-3">Net Salary</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="table-divide">
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={9}>
                          <EmptyState message="No payslips found." />
                        </td>
                      </tr>
                    ) : (
                      rows.map((s) => {
                        const deductions =
                          s.pfDeduction + s.professionalTax + s.unpaidLeaveDeduction;
                        return (
                          <tr key={s.id} className="table-row-hover">
                            <td className="px-4 py-3 font-mono font-semibold text-brand-700 dark:text-brand-400">
                              <button
                                type="button"
                                onClick={() => setViewSlip(s)}
                                className="hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                              >
                                {s.slipNumber}
                              </button>
                            </td>
                            <td className="px-4 py-3">
                              {canReadAll ? (
                                <Link
                                  to={`/hr/employees/${s.employeeId}`}
                                  className="font-semibold text-slate-900 hover:text-brand-700 hover:underline dark:text-slate-100 dark:hover:text-brand-300"
                                >
                                  {s.employeeName}
                                </Link>
                              ) : (
                                <div className="font-semibold text-slate-900 dark:text-slate-100">
                                  {s.employeeName}
                                </div>
                              )}
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {s.employeeCode} {s.designation ? `• ${s.designation}` : ''}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-300">
                              {MONTH_NAMES[s.payMonth - 1]} {s.payYear}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                              <div>
                                {s.presentDays} / {s.workingDays} payable
                              </div>
                              {s.unpaidLeaveDays > 0 && (
                                <div className="text-rose-600 dark:text-rose-400">
                                  LOP: {s.unpaidLeaveDays}d
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                              {formatCurrency(s.grossSalary, s.currency)}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-rose-600 dark:text-rose-400">
                              -{formatCurrency(deductions, s.currency)}
                            </td>
                            <td className="px-4 py-3 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                              {formatCurrency(s.netSalary, s.currency)}
                            </td>
                            <td className="px-4 py-3">
                              <Badge value={s.status} />
                              {s.paymentReference && (
                                <div className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                  {s.paymentReference}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="View Pay Slip"
                                  aria-label={`View pay slip ${s.slipNumber}`}
                                  onClick={() => setViewSlip(s)}
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                                {canManage && s.status === 'GENERATED' && (
                                  <>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-950/60"
                                      title="Recalculate Slip"
                                      aria-label={`Recalculate slip ${s.slipNumber}`}
                                      disabled={
                                        recalculateMutation.isPending || markPaidMutation.isPending
                                      }
                                      onClick={() => setRecalcTarget(s)}
                                    >
                                      <RefreshCw className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60"
                                      title="Mark Paid"
                                      aria-label={`Mark slip ${s.slipNumber} paid`}
                                      disabled={
                                        recalculateMutation.isPending || markPaidMutation.isPending
                                      }
                                      onClick={() => {
                                        setPayTarget(s);
                                        setPayRef('');
                                      }}
                                    >
                                      <CheckCircle2 className="h-4 w-4" />
                                    </Button>
                                  </>
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Download Payslip PDF"
                                  aria-label={`Download payslip PDF ${s.slipNumber}`}
                                  onClick={() =>
                                    hrApi
                                      .downloadPayslipPdf(s.id, s.slipNumber)
                                      .catch((err) => showToast(parseApiError(err).message, 'error'))
                                  }
                                >
                                  <Download className="h-4 w-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination page={pageMeta} onPageChange={setPage} />
            </>
          )}
        </div>
      )}

      {/* Shared Pay Slip View Modal */}
      <SlipViewModal
        slip={viewSlip}
        onClose={() => setViewSlip(null)}
        canManage={canManage}
        mutating={recalculateMutation.isPending || markPaidMutation.isPending}
        onDownloadPdf={(s) =>
          hrApi
            .downloadPayslipPdf(s.id, s.slipNumber)
            .catch((err) => showToast(parseApiError(err).message, 'error'))
        }
        onRecalculate={(s) => setRecalcTarget(s)}
        onMarkPaid={(s) => {
          setPayTarget(s);
          setPayRef('');
        }}
      />

      <Modal open={genOpen} onClose={closeGenModal} title="Run Monthly Payroll">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            generateMutation.mutate();
          }}
          className="space-y-4"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Calculates earned salary strictly from Attendance Logs (Check-In/Out &amp;
            Regularizations) + Approved Paid Leaves across working days. Missing days without paid
            leave are deducted automatically.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Year" required>
              <input
                type="number"
                required
                min="2020"
                max="2100"
                value={genYear}
                onChange={(e) => setGenYear(Number(e.target.value))}
                className="input-field"
              />
            </FormField>
            <FormField label="Month" required>
              <select
                value={genMonth}
                onChange={(e) => setGenMonth(Number(e.target.value))}
                className="input-field"
              >
                {MONTH_NAMES.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={closeGenModal}>
              Cancel
            </Button>
            <Button type="submit" disabled={generateMutation.isPending}>
              <IndianRupee className="h-4 w-4" />
              {generateMutation.isPending ? 'Generating...' : 'Generate Slips'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!payTarget}
        onClose={() => setPayTarget(null)}
        title={`Mark Salary Paid (${payTarget?.slipNumber || ''})`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!payTarget) return;
            markPaidMutation.mutate({ id: payTarget.id, ref: payRef.trim() || undefined });
          }}
          className="space-y-4"
        >
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
            <div>
              Employee: <strong className="text-slate-900 dark:text-slate-100">{payTarget?.employeeName}</strong>
            </div>
            <div className="mt-1">
              Net Payable:{' '}
              <strong className="text-emerald-700 dark:text-emerald-400">
                {payTarget ? formatCurrency(payTarget.netSalary, payTarget.currency) : ''}
              </strong>
            </div>
          </div>
          <FormField label="Bank Transfer / UTR Reference">
            <input
              maxLength={100}
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              placeholder="NEFT-2026-..."
              className="input-field"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPayTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={markPaidMutation.isPending}>
              {markPaidMutation.isPending ? 'Updating...' : 'Confirm Paid'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!recalcTarget}
        onClose={() => setRecalcTarget(null)}
        onConfirm={() => recalcTarget && recalculateMutation.mutate(recalcTarget.id)}
        title="Recalculate Payslip"
        message={`Recalculate salary slip ${recalcTarget?.slipNumber || ''} for ${recalcTarget?.employeeName || ''} from the latest attendance logs and approved leaves?`}
        confirmLabel="Recalculate"
        variant="primary"
        loading={recalculateMutation.isPending}
      />
    </div>
  );
}
