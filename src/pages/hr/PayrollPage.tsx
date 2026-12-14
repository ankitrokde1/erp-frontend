import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, IndianRupee, Play, RefreshCw, Search } from 'lucide-react';
import { hrApi } from '../../api/hr.api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { FilterMenu } from '../../components/ui/FilterMenu';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';
import { Spinner } from '../../components/ui/Spinner';
import type { PayrollResponse } from '../../types/erp';
import { formatCurrency, parseApiError } from '../../utils/format';

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function PayrollPage() {
  const { hasAnyPermission, hasPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canReadAll = hasAnyPermission(['PAYROLL_READ', 'PAYROLL_MANAGE']);
  const canManage = hasPermission('PAYROLL_MANAGE');

  const now = new Date();
  const [tab, setTab] = useState<'my' | 'all'>('my');
  const [page, setPage] = useState(0);
  const [filterYear, setFilterYear] = useState<string>('');
  const [filterMonth, setFilterMonth] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [search, setSearch] = useState('');

  const [genOpen, setGenOpen] = useState(false);
  const [genYear, setGenYear] = useState(now.getFullYear());
  const [genMonth, setGenMonth] = useState(now.getMonth() + 1);

  const [payTarget, setPayTarget] = useState<PayrollResponse | null>(null);
  const [payRef, setPayRef] = useState('');

  const myQuery = useQuery({
    queryKey: ['hr', 'payroll', 'my', page],
    queryFn: () => hrApi.listMyPayrolls({ page, size: 24 }),
    enabled: tab === 'my',
  });

  const allQuery = useQuery({
    queryKey: ['hr', 'payroll', 'all', page, filterYear, filterMonth],
    queryFn: () =>
      hrApi.listAllPayrolls({
        year: filterYear && filterMonth ? Number(filterYear) : undefined,
        month: filterYear && filterMonth ? Number(filterMonth) : undefined,
        page,
        size: 30,
      }),
    enabled: tab === 'all' && canReadAll,
  });

  const generateMutation = useMutation({
    mutationFn: () => hrApi.generatePayroll({ year: genYear, month: genMonth }),
    onSuccess: (slips) => {
      showToast(`Generated ${slips.length} salary slip(s)`, 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'payroll'] });
      setGenOpen(false);
      setTab('all');
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const markPaidMutation = useMutation({
    mutationFn: ({ id, ref }: { id: number; ref?: string }) => hrApi.markPayrollPaid(id, ref),
    onSuccess: () => {
      showToast('Salary slip marked as PAID', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'payroll'] });
      setPayTarget(null);
      setPayRef('');
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const recalculateMutation = useMutation({
    mutationFn: hrApi.recalculatePayroll,
    onSuccess: () => {
      showToast('Salary slip recalculated from latest attendance & leaves', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'payroll'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const activeQuery = tab === 'my' ? myQuery : allQuery;
  const filtered = (activeQuery.data?.content || []).filter((s) => {
    if (statusFilter && s.status !== statusFilter) return false;
    if (filterYear && s.payYear !== Number(filterYear)) return false;
    if (filterMonth && s.payMonth !== Number(filterMonth)) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${s.slipNumber} ${s.employeeCode} ${s.employeeName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Payroll & Payslips</h1>
          <p className="text-sm text-slate-500">
            Auto-generates on the 5th of every month for the previous month (attendance &amp; approved paid leaves).
          </p>
        </div>
        {canManage && (
          <Button onClick={() => setGenOpen(true)}>
            <Play className="h-4 w-4" />
            Run Monthly Payroll
          </Button>
        )}
      </div>

      {canReadAll && (
        <div className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <button
            type="button"
            onClick={() => {
              setTab('my');
              setPage(0);
            }}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'my' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            My Payslips
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('all');
              setPage(0);
            }}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'all' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            All Employee Slips
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search slip number or employee..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-9"
          />
        </div>
        <FilterMenu
          fields={[
            {
              key: 'status',
              label: 'Status',
              options: [
                { value: 'GENERATED', label: 'GENERATED' },
                { value: 'PAID', label: 'PAID' },
              ],
            },
            {
              key: 'year',
              label: 'Year',
              options: [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => ({
                value: String(y),
                label: String(y),
              })),
            },
            {
              key: 'month',
              label: 'Month',
              options: MONTHS.map((m, idx) => ({ value: String(idx + 1), label: m })),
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
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {activeQuery.isLoading ? (
          <Spinner />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Slip #</th>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Period</th>
                    <th className="px-4 py-3">Attendance</th>
                    <th className="px-4 py-3">Gross / Deductions</th>
                    <th className="px-4 py-3">Net Salary</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((s) => {
                    const deductions = s.pfDeduction + s.professionalTax + s.unpaidLeaveDeduction;
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono font-semibold text-brand-700">{s.slipNumber}</td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{s.employeeName}</div>
                          <div className="text-xs text-slate-500">
                            {s.employeeCode} {s.designation ? `• ${s.designation}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-700">
                          {MONTHS[s.payMonth - 1]} {s.payYear}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <div>{s.presentDays} / {s.workingDays} payable days</div>
                          {s.unpaidLeaveDays > 0 && (
                            <div className="text-rose-600">LOP / Absent: {s.unpaidLeaveDays}d</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div className="font-semibold text-slate-800">
                            Gross: {formatCurrency(s.grossSalary, s.currency)}
                          </div>
                          <div className="text-rose-600">
                            Ded: -{formatCurrency(deductions, s.currency)}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-bold text-emerald-700">
                          {formatCurrency(s.netSalary, s.currency)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge value={s.status} />
                          {s.paymentReference && (
                            <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                              {s.paymentReference}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {canManage && s.status === 'GENERATED' && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-brand-600 hover:bg-brand-50"
                                  title="Recalculate Slip"
                                  disabled={recalculateMutation.isPending}
                                  onClick={() => recalculateMutation.mutate(s.id)}
                                >
                                  <RefreshCw className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-emerald-700 hover:bg-emerald-50"
                                  title="Mark Paid"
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
                  })}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                        No payslips found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pagination page={activeQuery.data?.page} onPageChange={setPage} />
          </>
        )}
      </div>

      <Modal open={genOpen} onClose={() => setGenOpen(false)} title="Run Monthly Payroll">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            generateMutation.mutate();
          }}
          className="space-y-4"
        >
          <p className="text-xs text-slate-500">
            Calculates earned salary strictly from Attendance Logs (Check-In/Out &amp; Regularizations) + Approved Paid Leaves across working days. Missing days without paid leave are deducted automatically.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Year *</label>
              <input
                type="number"
                required
                min="2020"
                max="2100"
                value={genYear}
                onChange={(e) => setGenYear(Number(e.target.value))}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Month *</label>
              <select
                value={genMonth}
                onChange={(e) => setGenMonth(Number(e.target.value))}
                className="input-field"
              >
                {MONTHS.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setGenOpen(false)}>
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
          <div className="rounded-xl bg-slate-50 p-3 text-sm">
            <div>
              Employee: <strong>{payTarget?.employeeName}</strong>
            </div>
            <div className="mt-1">
              Net Payable:{' '}
              <strong className="text-emerald-700">
                {payTarget ? formatCurrency(payTarget.netSalary, payTarget.currency) : ''}
              </strong>
            </div>
          </div>
          <div>
            <label className="label-text">Bank Transfer / UTR Reference</label>
            <input
              maxLength={100}
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              placeholder="NEFT-2026-..."
              className="input-field"
            />
          </div>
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
    </div>
  );
}
