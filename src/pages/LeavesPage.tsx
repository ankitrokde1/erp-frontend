import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, Settings, SlidersHorizontal, X } from 'lucide-react';
import {
  leavesApi,
  type ApplyLeavePayload,
  type LeaveBalanceAdjustPayload,
  type LeavePolicyPayload,
} from '../api/leaves.api';
import { adminApi } from '../api/admin.api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { FilterMenu } from '../components/ui/FilterMenu';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { Spinner } from '../components/ui/Spinner';
import type { LeaveAccrualMode, LeaveResponse, LeaveStatus, LeaveType } from '../types/erp';
import { formatDate, parseApiError } from '../utils/format';

const LEAVE_TYPES: LeaveType[] = ['CASUAL', 'SICK', 'EARNED', 'UNPAID'];
const LEAVE_STATUSES: LeaveStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'];

function addDaysIso(isoDate: string, daysToAdd: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + daysToAdd));
  return dt.toISOString().slice(0, 10);
}

function diffDaysInclusive(startIso: string, endIso: string): number {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.floor((endMs - startMs) / 86400000) + 1;
}

export function LeavesPage() {
  const { hasPermission, hasRole, user } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canApprove = hasPermission('LEAVE_APPROVE');
  const isSuperAdmin = hasRole('ROLE_SUPER_ADMIN');
  const canViewPolicy = isSuperAdmin || canApprove || hasPermission('HR_MANAGE') || hasRole('ROLE_HR');
  const canReadUsers = hasPermission('USER_READ');
  const todayIso = new Date().toISOString().slice(0, 10);

  const [tab, setTab] = useState<'my' | 'team' | 'policy'>('my');
  const [year, setYear] = useState(new Date().getFullYear());
  const [myPage, setMyPage] = useState(0);
  const [myStatusFilter, setMyStatusFilter] = useState<LeaveStatus | ''>('');
  const [leaveTypeFilter, setLeaveTypeFilter] = useState<LeaveType | ''>('');
  const [teamPage, setTeamPage] = useState(0);
  const [teamStatus, setTeamStatus] = useState<LeaveStatus | ''>('');

  const [applyOpen, setApplyOpen] = useState(false);
  const [applyForm, setApplyForm] = useState<ApplyLeavePayload>({
    leaveType: 'CASUAL',
    startDate: todayIso,
    endDate: todayIso,
    totalDays: 1,
    reason: '',
  });

  const [reviewTarget, setReviewTarget] = useState<LeaveResponse | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [reviewRemark, setReviewRemark] = useState('');

  const [policyForm, setPolicyForm] = useState<LeavePolicyPayload>({
    policyName: '',
    accrualMode: 'MONTHLY',
    monthlyAccrualDays: 2,
    annualQuota: 24,
    maxCarryForward: 10,
  });

  const [adjustForm, setAdjustForm] = useState<LeaveBalanceAdjustPayload>({
    userId: 0,
    year: new Date().getFullYear(),
    daysDelta: 1,
    reason: '',
  });

  const balanceQuery = useQuery({
    queryKey: ['leaves', 'balance', year],
    queryFn: () => leavesApi.getMyBalance(year),
  });

  const myLeavesQuery = useQuery({
    queryKey: ['leaves', 'my', myPage],
    queryFn: () => leavesApi.listMy({ page: myPage, size: 20 }),
    enabled: tab === 'my',
  });

  const teamLeavesQuery = useQuery({
    queryKey: ['leaves', 'team', teamPage, teamStatus],
    queryFn: () =>
      leavesApi.listAll({ page: teamPage, size: 20, status: teamStatus || undefined }),
    enabled: tab === 'team' && canApprove,
  });

  const policyQuery = useQuery({
    queryKey: ['leaves', 'policy'],
    queryFn: leavesApi.getPolicy,
    enabled: tab === 'policy' && canViewPolicy,
  });

  useEffect(() => {
    if (policyQuery.data) {
      setPolicyForm({
        policyName: policyQuery.data.policyName,
        accrualMode: policyQuery.data.accrualMode,
        monthlyAccrualDays: policyQuery.data.monthlyAccrualDays,
        annualQuota: policyQuery.data.annualQuota,
        maxCarryForward: policyQuery.data.maxCarryForward,
      });
    }
  }, [policyQuery.data]);

  const usersQuery = useQuery({
    queryKey: ['users', 'for-leave-adjust'],
    queryFn: () => adminApi.listUsers({ page: 0, size: 100 }),
    enabled: tab === 'policy' && isSuperAdmin && canReadUsers,
  });

  const applyMutation = useMutation({
    mutationFn: leavesApi.apply,
    onSuccess: () => {
      showToast('Leave request submitted', 'success');
      qc.invalidateQueries({ queryKey: ['leaves'] });
      setApplyOpen(false);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const cancelMutation = useMutation({
    mutationFn: leavesApi.cancel,
    onSuccess: () => {
      showToast('Leave request cancelled', 'success');
      qc.invalidateQueries({ queryKey: ['leaves'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, status, remark }: { id: number; status: 'APPROVED' | 'REJECTED'; remark?: string }) =>
      leavesApi.review(id, { status, remark }),
    onSuccess: () => {
      showToast('Leave request reviewed', 'success');
      qc.invalidateQueries({ queryKey: ['leaves'] });
      setReviewTarget(null);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const policyMutation = useMutation({
    mutationFn: leavesApi.updatePolicy,
    onSuccess: () => {
      showToast('Leave policy updated', 'success');
      qc.invalidateQueries({ queryKey: ['leaves'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const adjustMutation = useMutation({
    mutationFn: leavesApi.adjustBalance,
    onSuccess: () => {
      showToast('Employee leave balance adjusted', 'success');
      qc.invalidateQueries({ queryKey: ['leaves'] });
      setAdjustForm((prev) => ({ ...prev, reason: '' }));
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const b = balanceQuery.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Leave Management</h1>
          <p className="text-sm text-slate-500">Unified paid leave pool, team approvals, and accrual policy.</p>
        </div>
        <Button onClick={() => setApplyOpen(true)}>
          <Plus className="h-4 w-4" />
          Apply Leave
        </Button>
      </div>

      {/* Balance Strip */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              My Leave Balance ({b?.policyName || 'Paid Leave Pool'})
            </h2>
            {b && (
              <p className="text-xs text-slate-500">
                Mode: {b.accrualMode} • Annual Quota: {b.annualQuota}d • Monthly Accrual: {b.monthlyAccrualDays}d
              </p>
            )}
          </div>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="input-field w-28"
          >
            {[year - 1, year, year + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        {balanceQuery.isLoading ? (
          <Spinner label="Loading balance..." />
        ) : b ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {[
              { label: 'Opening', val: b.openingBalance, cls: 'bg-slate-50 text-slate-900' },
              { label: 'Accrued', val: b.accruedDays, cls: 'bg-blue-50 text-blue-900' },
              { label: 'Adjusted', val: b.adjustedDays, cls: 'bg-indigo-50 text-indigo-900' },
              { label: 'Used', val: b.usedDays, cls: 'bg-rose-50 text-rose-900' },
              { label: 'Pending', val: b.pendingDays, cls: 'bg-amber-50 text-amber-900' },
              { label: 'Available', val: b.availableDays, cls: 'bg-emerald-50 text-emerald-900 font-bold' },
              { label: 'Unpaid', val: b.unpaidDays, cls: 'bg-slate-100 text-slate-700' },
            ].map((item) => (
              <div key={item.label} className={`rounded-xl p-3 text-center ${item.cls}`}>
                <div className="text-[11px] font-semibold uppercase opacity-75">{item.label}</div>
                <div className="mt-1 text-lg font-bold">{item.val}d</div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('my')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'my' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            My Requests
          </button>
          {canApprove && (
            <button
              type="button"
              onClick={() => setTab('team')}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === 'team' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Team Approvals
            </button>
          )}
          {canViewPolicy && (
            <button
              type="button"
              onClick={() => setTab('policy')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === 'policy' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Settings className="h-4 w-4" />
              Policy {isSuperAdmin ? '& Adjustments' : ''}
            </button>
          )}
        </div>

        {tab === 'my' && (
          <FilterMenu
            fields={[
              {
                key: 'status',
                label: 'Status',
                options: LEAVE_STATUSES.map((s) => ({ value: s, label: s })),
              },
              {
                key: 'leaveType',
                label: 'Leave Type',
                options: LEAVE_TYPES.map((t) => ({ value: t, label: t })),
              },
            ]}
            values={{
              ...(myStatusFilter ? { status: myStatusFilter } : {}),
              ...(leaveTypeFilter ? { leaveType: leaveTypeFilter } : {}),
            }}
            onApply={(next) => {
              setMyStatusFilter((next.status as LeaveStatus) || '');
              setLeaveTypeFilter((next.leaveType as LeaveType) || '');
            }}
          />
        )}

        {tab === 'team' && canApprove && (
          <FilterMenu
            fields={[
              {
                key: 'status',
                label: 'Status',
                options: LEAVE_STATUSES.map((s) => ({ value: s, label: s })),
              },
              {
                key: 'leaveType',
                label: 'Leave Type',
                options: LEAVE_TYPES.map((t) => ({ value: t, label: t })),
              },
            ]}
            values={{
              ...(teamStatus ? { status: teamStatus } : {}),
              ...(leaveTypeFilter ? { leaveType: leaveTypeFilter } : {}),
            }}
            onApply={(next) => {
              setTeamStatus((next.status as LeaveStatus) || '');
              setLeaveTypeFilter((next.leaveType as LeaveType) || '');
              setTeamPage(0);
            }}
          />
        )}
      </div>

      {/* My Leaves */}
      {tab === 'my' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {myLeavesQuery.isLoading ? (
            <Spinner />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Dates</th>
                      <th className="px-4 py-3">Days</th>
                      <th className="px-4 py-3">Reason</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Reviewer Remark</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(() => {
                      const filtered = (myLeavesQuery.data?.content || []).filter((lr) => {
                        if (myStatusFilter && lr.status !== myStatusFilter) return false;
                        if (leaveTypeFilter && lr.leaveType !== leaveTypeFilter) return false;
                        return true;
                      });
                      if (filtered.length === 0) {
                        return (
                          <tr>
                            <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                              No leave requests found.
                            </td>
                          </tr>
                        );
                      }
                      return filtered.map((lr) => (
                      <tr key={lr.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-semibold text-slate-900">{lr.leaveType}</td>
                        <td className="px-4 py-3 text-slate-700">
                          {formatDate(lr.startDate)} → {formatDate(lr.endDate)}
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold">{lr.totalDays}d</td>
                        <td className="max-w-xs truncate px-4 py-3 text-slate-700">{lr.reason}</td>
                        <td className="px-4 py-3">
                          <Badge value={lr.status} />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {lr.reviewerRemark ? `${lr.reviewedByName}: ${lr.reviewerRemark}` : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {lr.status === 'PENDING' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-rose-600 hover:bg-rose-50"
                              onClick={() => cancelMutation.mutate(lr.id)}
                            >
                              Cancel
                            </Button>
                          )}
                        </td>
                      </tr>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>
              <Pagination page={myLeavesQuery.data?.page} onPageChange={setMyPage} />
            </>
          )}
        </div>
      )}

      {/* Team Leaves */}
      {tab === 'team' && canApprove && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {teamLeavesQuery.isLoading ? (
            <Spinner />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Employee</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Dates</th>
                      <th className="px-4 py-3">Days</th>
                      <th className="px-4 py-3">Reason</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Review</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(() => {
                      const filtered = (teamLeavesQuery.data?.content || []).filter(
                        (lr) => !leaveTypeFilter || lr.leaveType === leaveTypeFilter,
                      );
                      if (filtered.length === 0) {
                        return (
                          <tr>
                            <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                              No team leave requests found.
                            </td>
                          </tr>
                        );
                      }
                      return filtered.map((lr) => {
                      const canReviewThis = lr.status === 'PENDING' && lr.employeeId !== user?.id;
                      return (
                        <tr key={lr.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">{lr.employeeName}</div>
                            <div className="font-mono text-xs text-slate-500">{lr.employeeCode}</div>
                          </td>
                          <td className="px-4 py-3 font-semibold">{lr.leaveType}</td>
                          <td className="px-4 py-3 text-slate-700">
                            {formatDate(lr.startDate)} → {formatDate(lr.endDate)}
                          </td>
                          <td className="px-4 py-3 font-mono font-semibold">{lr.totalDays}d</td>
                          <td className="max-w-xs truncate px-4 py-3 text-slate-700">{lr.reason}</td>
                          <td className="px-4 py-3">
                            <Badge value={lr.status} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            {canReviewThis && (
                              <div className="inline-flex gap-1">
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    setReviewTarget(lr);
                                    setReviewDecision('APPROVED');
                                    setReviewRemark('');
                                  }}
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="danger"
                                  onClick={() => {
                                    setReviewTarget(lr);
                                    setReviewDecision('REJECTED');
                                    setReviewRemark('');
                                  }}
                                >
                                  <X className="h-3.5 w-3.5" />
                                  Reject
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
              <Pagination page={teamLeavesQuery.data?.page} onPageChange={setTeamPage} />
            </>
          )}
        </div>
      )}

      {/* Policy & Adjustments */}
      {tab === 'policy' && canViewPolicy && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-base font-bold text-slate-900">Company Leave Policy</h2>
            {policyQuery.isLoading ? (
              <Spinner />
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  policyMutation.mutate(policyForm);
                }}
                className="space-y-4"
              >
                <div>
                  <label className="label-text">Policy Name</label>
                  <input
                    required
                    disabled={!isSuperAdmin}
                    value={policyForm.policyName}
                    onChange={(e) => setPolicyForm({ ...policyForm, policyName: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Accrual Mode</label>
                  <select
                    disabled={!isSuperAdmin}
                    value={policyForm.accrualMode}
                    onChange={(e) =>
                      setPolicyForm({ ...policyForm, accrualMode: e.target.value as LeaveAccrualMode })
                    }
                    className="input-field"
                  >
                    <option value="MONTHLY">MONTHLY</option>
                    <option value="ANNUAL_UPFRONT">ANNUAL_UPFRONT</option>
                  </select>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="label-text">Monthly Days</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="10"
                      disabled={!isSuperAdmin}
                      value={policyForm.monthlyAccrualDays}
                      onChange={(e) =>
                        setPolicyForm({ ...policyForm, monthlyAccrualDays: Number(e.target.value) })
                      }
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-text">Annual Quota</label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      max="60"
                      disabled={!isSuperAdmin}
                      value={policyForm.annualQuota}
                      onChange={(e) =>
                        setPolicyForm({ ...policyForm, annualQuota: Number(e.target.value) })
                      }
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-text">Max Carry Fwd</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="60"
                      disabled={!isSuperAdmin}
                      value={policyForm.maxCarryForward}
                      onChange={(e) =>
                        setPolicyForm({ ...policyForm, maxCarryForward: Number(e.target.value) })
                      }
                      className="input-field"
                    />
                  </div>
                </div>
                {isSuperAdmin && (
                  <Button type="submit" disabled={policyMutation.isPending}>
                    {policyMutation.isPending ? 'Saving...' : 'Update Policy'}
                  </Button>
                )}
              </form>
            )}
          </div>

          {isSuperAdmin && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <SlidersHorizontal className="h-5 w-5 text-brand-600" />
                <h2 className="text-base font-bold text-slate-900">Manual Leave Balance Adjustment</h2>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  adjustMutation.mutate(adjustForm);
                }}
                className="space-y-4"
              >
                <div>
                  <label className="label-text">Employee *</label>
                  <select
                    required
                    value={adjustForm.userId || ''}
                    onChange={(e) => setAdjustForm({ ...adjustForm, userId: Number(e.target.value) })}
                    className="input-field"
                  >
                    <option value="">Select employee...</option>
                    {usersQuery.data?.content
                      .filter((u) => u.active)
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.employeeCode} — {u.fullName}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label-text">Year</label>
                    <input
                      type="number"
                      value={adjustForm.year || new Date().getFullYear()}
                      onChange={(e) => setAdjustForm({ ...adjustForm, year: Number(e.target.value) })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-text">Days Delta (+ credit / - deduct) *</label>
                    <input
                      type="number"
                      step="0.5"
                      required
                      value={adjustForm.daysDelta}
                      onChange={(e) => setAdjustForm({ ...adjustForm, daysDelta: Number(e.target.value) })}
                      className="input-field"
                    />
                  </div>
                </div>
                <div>
                  <label className="label-text">Reason *</label>
                  <input
                    required
                    maxLength={300}
                    value={adjustForm.reason}
                    onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                    placeholder="e.g. Compensatory off credit"
                    className="input-field"
                  />
                </div>
                <Button type="submit" disabled={adjustMutation.isPending}>
                  {adjustMutation.isPending ? 'Adjusting...' : 'Apply Adjustment'}
                </Button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Apply Leave Modal */}
      <Modal open={applyOpen} onClose={() => setApplyOpen(false)} title="Apply for Leave">
        {(() => {
          const isPastStart = !!applyForm.startDate && applyForm.startDate < todayIso;
          const isInvalidRange =
            !!applyForm.startDate && !!applyForm.endDate && applyForm.endDate < applyForm.startDate;
          const maxSpan =
            applyForm.startDate && applyForm.endDate && !isInvalidRange
              ? diffDaysInclusive(applyForm.startDate, applyForm.endDate)
              : 0;
          const exceedsSpan = maxSpan > 0 && applyForm.totalDays > maxSpan;
          const leaveValidationError = isPastStart
            ? 'Start date cannot be in the past.'
            : isInvalidRange
              ? 'End date cannot be earlier than start date.'
              : exceedsSpan
                ? `Total days (${applyForm.totalDays}) cannot exceed selected date range (${maxSpan} days).`
                : '';

          return (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (leaveValidationError) {
                  showToast(leaveValidationError, 'error');
                  return;
                }
                applyMutation.mutate(applyForm);
              }}
              className="space-y-4"
            >
              <div>
                <label className="label-text">Leave Type *</label>
                <select
                  value={applyForm.leaveType}
                  onChange={(e) => setApplyForm({ ...applyForm, leaveType: e.target.value as LeaveType })}
                  className="input-field"
                >
                  {LEAVE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="label-text">Start Date *</label>
                  <input
                    type="date"
                    required
                    min={todayIso}
                    value={applyForm.startDate}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      if (!nextStart) {
                        setApplyForm({ ...applyForm, startDate: '' });
                        return;
                      }
                      const nextEnd =
                        !applyForm.endDate || applyForm.endDate < nextStart
                          ? addDaysIso(nextStart, Math.max(0, Math.ceil(applyForm.totalDays || 1) - 1))
                          : applyForm.endDate;
                      const calcDays = diffDaysInclusive(nextStart, nextEnd);
                      setApplyForm({
                        ...applyForm,
                        startDate: nextStart,
                        endDate: nextEnd,
                        totalDays: calcDays,
                      });
                    }}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">End Date *</label>
                  <input
                    type="date"
                    required
                    min={applyForm.startDate || todayIso}
                    value={applyForm.endDate}
                    onChange={(e) => {
                      const nextEnd = e.target.value;
                      if (!nextEnd || !applyForm.startDate) {
                        setApplyForm({ ...applyForm, endDate: nextEnd });
                        return;
                      }
                      const calcDays = Math.max(0.5, diffDaysInclusive(applyForm.startDate, nextEnd));
                      setApplyForm({
                        ...applyForm,
                        endDate: nextEnd,
                        totalDays: calcDays,
                      });
                    }}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Total Days *</label>
                  <input
                    type="number"
                    required
                    min="0.5"
                    step="0.5"
                    value={applyForm.totalDays}
                    onChange={(e) => {
                      const days = Number(e.target.value);
                      if (!days || days <= 0) {
                        setApplyForm({ ...applyForm, totalDays: days });
                        return;
                      }
                      const baseStart =
                        applyForm.startDate && applyForm.startDate >= todayIso
                          ? applyForm.startDate
                          : todayIso;
                      const nextEnd = addDaysIso(baseStart, Math.max(0, Math.ceil(days) - 1));
                      setApplyForm({
                        ...applyForm,
                        startDate: baseStart,
                        endDate: nextEnd,
                        totalDays: days,
                      });
                    }}
                    className="input-field"
                  />
                </div>
              </div>
              {leaveValidationError && (
                <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {leaveValidationError}
                </div>
              )}
              <div>
                <label className="label-text">Reason *</label>
                <textarea
                  rows={3}
                  required
                  maxLength={500}
                  value={applyForm.reason}
                  onChange={(e) => setApplyForm({ ...applyForm, reason: e.target.value })}
                  className="input-field"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setApplyOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={applyMutation.isPending || !!leaveValidationError}>
                  {applyMutation.isPending ? 'Submitting...' : 'Submit Request'}
                </Button>
              </div>
            </form>
          );
        })()}
      </Modal>

      {/* Review Leave Modal */}
      <Modal
        open={!!reviewTarget}
        onClose={() => setReviewTarget(null)}
        title={`${reviewDecision === 'APPROVED' ? 'Approve' : 'Reject'} Leave Request`}
      >
        {reviewTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reviewMutation.mutate({
                id: reviewTarget.id,
                status: reviewDecision,
                remark: reviewRemark || undefined,
              });
            }}
            className="space-y-4"
          >
            <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
              <div>
                <strong>{reviewTarget.employeeName}</strong> ({reviewTarget.leaveType})
              </div>
              <div className="text-xs text-slate-500">
                {formatDate(reviewTarget.startDate)} → {formatDate(reviewTarget.endDate)} ({reviewTarget.totalDays}d)
              </div>
            </div>
            <div>
              <label className="label-text">Reviewer Remark (optional)</label>
              <textarea
                rows={3}
                maxLength={300}
                value={reviewRemark}
                onChange={(e) => setReviewRemark(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setReviewTarget(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant={reviewDecision === 'REJECTED' ? 'danger' : 'primary'}
                disabled={reviewMutation.isPending}
              >
                Confirm {reviewDecision}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
