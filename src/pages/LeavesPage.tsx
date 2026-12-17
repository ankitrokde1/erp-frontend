import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, Settings, SlidersHorizontal, X } from 'lucide-react';
import {
  leavesApi,
  type ApplyLeavePayload,
  type LeaveBalanceAdjustPayload,
  type LeavePolicyPayload,
} from '../api/leaves.api';
import { adminApi } from '../api/admin.api';
import { LEAVE_ACCRUAL_MODES, LEAVE_STATUSES, LEAVE_TYPES } from '../constants/enums';
import { useAuth } from '../context/authContextValue';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { FilterMenu } from '../components/ui/FilterMenu';
import { FormField } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SkeletonBlock, SkeletonTable } from '../components/ui/Skeleton';
import { TabBar } from '../components/ui/TabBar';
import { useToast } from '../context/toastContextValue';
import type { LeaveAccrualMode, LeaveResponse, LeaveStatus, LeaveType } from '../types/erp';
import { addDaysIso, diffDaysInclusive, getLocalTodayIso } from '../utils/date';
import { formatDate, parseApiError } from '../utils/format';
import { fetchAllPages, paginateItems } from '../utils/pagination';

export function LeavesPage() {
  const { hasPermission, hasRole, user } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();

  const canApprove = hasPermission('LEAVE_APPROVE');
  const isSuperAdmin = hasRole('ROLE_SUPER_ADMIN');
  const canViewPolicy =
    isSuperAdmin || canApprove || hasPermission('HR_MANAGE') || hasRole('ROLE_HR');
  const canReadUsers = hasPermission('USER_READ');
  const todayIso = getLocalTodayIso();

  const [tab, setTab] = useState<'my' | 'team' | 'policy'>(() => {
    const requested = searchParams.get('tab');
    if (requested === 'team' && canApprove) return 'team';
    if (requested === 'policy' && canViewPolicy) return 'policy';
    return 'my';
  });
  const [year, setYear] = useState(new Date().getFullYear());
  const [myPage, setMyPage] = useState(0);
  const [myStatusFilter, setMyStatusFilter] = useState<LeaveStatus | ''>('');
  const [leaveTypeFilter, setLeaveTypeFilter] = useState<LeaveType | ''>('');
  const [teamPage, setTeamPage] = useState(0);
  const [teamStatus, setTeamStatus] = useState<LeaveStatus | ''>('');

  const [applyOpen, setApplyOpen] = useState(false);
  const [applyFieldErrors, setApplyFieldErrors] = useState<Record<string, string>>({});
  const [applyForm, setApplyForm] = useState<ApplyLeavePayload>({
    leaveType: 'CASUAL',
    startDate: todayIso,
    endDate: todayIso,
    totalDays: 1,
    reason: '',
  });

  const [cancelTarget, setCancelTarget] = useState<LeaveResponse | null>(null);
  const [reviewTarget, setReviewTarget] = useState<LeaveResponse | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [reviewRemark, setReviewRemark] = useState('');

  const [policyDraft, setPolicyDraft] = useState<LeavePolicyPayload | null>(null);
  const [policyFieldErrors, setPolicyFieldErrors] = useState<Record<string, string>>({});

  const [adjustFieldErrors, setAdjustFieldErrors] = useState<Record<string, string>>({});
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
    queryKey: ['leaves', 'my', 'all'],
    queryFn: () => fetchAllPages((p, s) => leavesApi.listMy({ page: p, size: s })),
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

  const policyForm: LeavePolicyPayload = policyDraft ?? {
    policyName: policyQuery.data?.policyName ?? '',
    accrualMode: policyQuery.data?.accrualMode ?? 'MONTHLY',
    monthlyAccrualDays: policyQuery.data?.monthlyAccrualDays ?? 2,
    annualQuota: policyQuery.data?.annualQuota ?? 24,
    maxCarryForward: policyQuery.data?.maxCarryForward ?? 10,
  };

  const usersQuery = useQuery({
    queryKey: ['users', 'all-options'],
    queryFn: () => fetchAllPages((p, s) => adminApi.listUsers({ page: p, size: s })),
    enabled: tab === 'policy' && isSuperAdmin && canReadUsers,
  });

  const applyMutation = useMutation({
    mutationFn: leavesApi.apply,
    onSuccess: () => {
      showToast('Leave request submitted', 'success');
      qc.invalidateQueries({ queryKey: ['leaves'] });
      setApplyFieldErrors({});
      setApplyOpen(false);
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) setApplyFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    },
  });

  const cancelMutation = useMutation({
    mutationFn: leavesApi.cancel,
    onSuccess: () => {
      showToast('Leave request cancelled', 'success');
      qc.invalidateQueries({ queryKey: ['leaves'] });
      setCancelTarget(null);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const reviewMutation = useMutation({
    mutationFn: ({
      id,
      status,
      remark,
    }: {
      id: number;
      status: 'APPROVED' | 'REJECTED';
      remark?: string;
    }) => leavesApi.review(id, { status, remark }),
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
      setPolicyDraft(null);
      setPolicyFieldErrors({});
      qc.invalidateQueries({ queryKey: ['leaves'] });
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) setPolicyFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    },
  });

  const adjustMutation = useMutation({
    mutationFn: leavesApi.adjustBalance,
    onSuccess: () => {
      showToast('Employee leave balance adjusted', 'success');
      qc.invalidateQueries({ queryKey: ['leaves'] });
      setAdjustFieldErrors({});
      setAdjustForm((prev) => ({ ...prev, reason: '' }));
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) setAdjustFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    },
  });

  const b = balanceQuery.data;

  const myFiltered = (myLeavesQuery.data || []).filter((lr) => {
    if (myStatusFilter && lr.status !== myStatusFilter) return false;
    if (leaveTypeFilter && lr.leaveType !== leaveTypeFilter) return false;
    return true;
  });
  const myPaged = paginateItems(myFiltered, myPage, 20);

  const teamFiltered = (teamLeavesQuery.data?.content || []).filter(
    (lr) => !leaveTypeFilter || lr.leaveType === leaveTypeFilter,
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Leave Management"
        subtitle="Unified paid leave pool, team approvals, and accrual policy."
        actions={
          <Button
            onClick={() => {
              const currentToday = getLocalTodayIso();
              setApplyFieldErrors({});
              setApplyForm({
                leaveType: 'CASUAL',
                startDate: currentToday,
                endDate: currentToday,
                totalDays: 1,
                reason: '',
              });
              setApplyOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Apply Leave
          </Button>
        }
      />

      {/* Balance Strip */}
      <div className="surface-card-tinted p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              My Leave Balance ({b?.policyName || 'Paid Leave Pool'})
            </h2>
            {b && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mode: {b.accrualMode} • Annual Quota: {b.annualQuota}d • Monthly Accrual:{' '}
                {b.monthlyAccrualDays}d
              </p>
            )}
          </div>
          <select
            aria-label="Leave balance year"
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
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {Array.from({ length: 7 }).map((_, idx) => (
              <SkeletonBlock key={idx} className="h-16 w-full" />
            ))}
          </div>
        ) : balanceQuery.isError ? (
          <ErrorAlert
            error={balanceQuery.error}
            title="Failed to load leave balance"
            onRetry={() => balanceQuery.refetch()}
          />
        ) : b ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {[
              {
                label: 'Opening',
                val: b.openingBalance,
                cls: 'bg-slate-50 text-slate-900 dark:bg-slate-800/80 dark:text-slate-100',
              },
              {
                label: 'Accrued',
                val: b.accruedDays,
                cls: 'bg-blue-50 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200',
              },
              {
                label: 'Adjusted',
                val: b.adjustedDays,
                cls: 'bg-indigo-50 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200',
              },
              {
                label: 'Used',
                val: b.usedDays,
                cls: 'bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200',
              },
              {
                label: 'Pending',
                val: b.pendingDays,
                cls: 'bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200',
              },
              {
                label: 'Available',
                val: b.availableDays,
                cls: 'bg-emerald-50 text-emerald-900 font-bold dark:bg-emerald-950/60 dark:text-emerald-200',
              },
              {
                label: 'Unpaid',
                val: b.unpaidDays,
                cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
              },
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
      <TabBar
        tabs={[
          { key: 'my', label: 'My Requests' },
          { key: 'team', label: 'Team Approvals', visible: canApprove },
          {
            key: 'policy',
            label: `Policy ${isSuperAdmin ? '& Adjustments' : ''}`,
            icon: Settings,
            visible: canViewPolicy,
          },
        ]}
        activeTab={tab}
        onChange={setTab}
        rightSlot={
          <>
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
                  setMyPage(0);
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
                    pageOnly: true,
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
          </>
        }
      />

      {/* My Leaves */}
      {tab === 'my' &&
        (myLeavesQuery.isError ? (
          <ErrorAlert
            error={myLeavesQuery.error}
            title="Failed to load your leave requests"
            onRetry={() => myLeavesQuery.refetch()}
          />
        ) : (
          <div className="surface-card overflow-hidden">
            {myLeavesQuery.isLoading ? (
              <SkeletonTable rows={6} columns={7} />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="table-head">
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
                    <tbody className="table-divide">
                      {myPaged.content.length === 0 ? (
                        <tr>
                          <td colSpan={7}>
                            <EmptyState message="No leave requests found." />
                          </td>
                        </tr>
                      ) : (
                        myPaged.content.map((lr) => (
                          <tr key={lr.id} className="table-row-hover">
                            <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                              {lr.leaveType}
                            </td>
                            <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                              {formatDate(lr.startDate)} → {formatDate(lr.endDate)}
                            </td>
                            <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                              {lr.totalDays}d
                            </td>
                            <td className="max-w-xs truncate px-4 py-3 text-slate-700 dark:text-slate-300">
                              {lr.reason}
                            </td>
                            <td className="px-4 py-3">
                              <Badge value={lr.status} />
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                              {lr.reviewerRemark
                                ? `${lr.reviewedByName}: ${lr.reviewerRemark}`
                                : '—'}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {lr.status === 'PENDING' && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={cancelMutation.isPending}
                                  className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60"
                                  onClick={() => setCancelTarget(lr)}
                                >
                                  Cancel
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <Pagination page={myPaged.page} onPageChange={setMyPage} />
              </>
            )}
          </div>
        ))}

      {/* Team Leaves */}
      {tab === 'team' &&
        canApprove &&
        (teamLeavesQuery.isError ? (
          <ErrorAlert
            error={teamLeavesQuery.error}
            title="Failed to load team leave requests"
            onRetry={() => teamLeavesQuery.refetch()}
          />
        ) : (
          <div className="surface-card overflow-hidden">
            {teamLeavesQuery.isLoading ? (
              <SkeletonTable rows={6} columns={7} />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="table-head">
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
                    <tbody className="table-divide">
                      {teamFiltered.length === 0 ? (
                        <tr>
                          <td colSpan={7}>
                            <EmptyState message="No team leave requests found." />
                          </td>
                        </tr>
                      ) : (
                        teamFiltered.map((lr) => {
                          const canReviewThis =
                            lr.status === 'PENDING' && lr.employeeId !== user?.id;
                          return (
                            <tr key={lr.id} className="table-row-hover">
                              <td className="px-4 py-3">
                                <div className="font-semibold text-slate-900 dark:text-slate-100">
                                  {lr.employeeName}
                                </div>
                                <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                                  {lr.employeeCode}
                                </div>
                              </td>
                              <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                                {lr.leaveType}
                              </td>
                              <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                                {formatDate(lr.startDate)} → {formatDate(lr.endDate)}
                              </td>
                              <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                                {lr.totalDays}d
                              </td>
                              <td className="max-w-xs truncate px-4 py-3 text-slate-700 dark:text-slate-300">
                                {lr.reason}
                              </td>
                              <td className="px-4 py-3">
                                <Badge value={lr.status} />
                              </td>
                              <td className="px-4 py-3 text-right">
                                {canReviewThis && (
                                  <div className="inline-flex gap-1">
                                    <Button
                                      size="sm"
                                      disabled={reviewMutation.isPending}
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
                                      disabled={reviewMutation.isPending}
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
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                <Pagination page={teamLeavesQuery.data?.page} onPageChange={setTeamPage} />
              </>
            )}
          </div>
        ))}

      {/* Policy & Adjustments */}
      {tab === 'policy' && canViewPolicy && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="surface-card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Company Leave Policy
              </h2>
              {!isSuperAdmin && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  Read-Only (Super Admin manages policy)
                </span>
              )}
            </div>
            {policyQuery.isLoading ? (
              <div className="space-y-3">
                <SkeletonBlock className="h-10 w-full" />
                <SkeletonBlock className="h-10 w-full" />
                <SkeletonBlock className="h-10 w-full" />
              </div>
            ) : policyQuery.isError ? (
              <ErrorAlert
                error={policyQuery.error}
                title="Failed to load leave policy"
                onRetry={() => policyQuery.refetch()}
              />
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setPolicyFieldErrors({});
                  policyMutation.mutate(policyForm);
                }}
                className="space-y-4"
              >
                <FormField label="Policy Name" error={policyFieldErrors.policyName}>
                  <input
                    required
                    disabled={!isSuperAdmin}
                    value={policyForm.policyName}
                    onChange={(e) => setPolicyDraft({ ...policyForm, policyName: e.target.value })}
                    className="input-field"
                  />
                </FormField>
                <FormField label="Accrual Mode" error={policyFieldErrors.accrualMode}>
                  <select
                    disabled={!isSuperAdmin}
                    value={policyForm.accrualMode}
                    onChange={(e) =>
                      setPolicyDraft({
                        ...policyForm,
                        accrualMode: e.target.value as LeaveAccrualMode,
                      })
                    }
                    className="input-field"
                  >
                    {LEAVE_ACCRUAL_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </FormField>
                <div className="grid gap-4 sm:grid-cols-3">
                  <FormField label="Monthly Days" error={policyFieldErrors.monthlyAccrualDays}>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="10"
                      disabled={!isSuperAdmin}
                      value={policyForm.monthlyAccrualDays}
                      onChange={(e) =>
                        setPolicyDraft({
                          ...policyForm,
                          monthlyAccrualDays: Number(e.target.value),
                        })
                      }
                      className="input-field"
                    />
                  </FormField>
                  <FormField label="Annual Quota" error={policyFieldErrors.annualQuota}>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      max="60"
                      disabled={!isSuperAdmin}
                      value={policyForm.annualQuota}
                      onChange={(e) =>
                        setPolicyDraft({ ...policyForm, annualQuota: Number(e.target.value) })
                      }
                      className="input-field"
                    />
                  </FormField>
                  <FormField label="Max Carry Fwd" error={policyFieldErrors.maxCarryForward}>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="60"
                      disabled={!isSuperAdmin}
                      value={policyForm.maxCarryForward}
                      onChange={(e) =>
                        setPolicyDraft({ ...policyForm, maxCarryForward: Number(e.target.value) })
                      }
                      className="input-field"
                    />
                  </FormField>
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
            <div className="surface-card p-6">
              <div className="mb-4 flex items-center gap-2">
                <SlidersHorizontal className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Manual Leave Balance Adjustment
                </h2>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setAdjustFieldErrors({});
                  adjustMutation.mutate(adjustForm);
                }}
                className="space-y-4"
              >
                <FormField label="Employee" required error={adjustFieldErrors.userId}>
                  <select
                    required
                    value={adjustForm.userId || ''}
                    onChange={(e) =>
                      setAdjustForm({ ...adjustForm, userId: Number(e.target.value) })
                    }
                    className="input-field"
                  >
                    <option value="">Select employee...</option>
                    {usersQuery.data
                      ?.filter((u) => u.active)
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.employeeCode} — {u.fullName}
                        </option>
                      ))}
                  </select>
                </FormField>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Year" error={adjustFieldErrors.year}>
                    <input
                      type="number"
                      value={adjustForm.year || new Date().getFullYear()}
                      onChange={(e) =>
                        setAdjustForm({ ...adjustForm, year: Number(e.target.value) })
                      }
                      className="input-field"
                    />
                  </FormField>
                  <FormField
                    label="Days Delta (+ credit / - deduct)"
                    required
                    error={adjustFieldErrors.daysDelta}
                  >
                    <input
                      type="number"
                      step="0.5"
                      required
                      value={adjustForm.daysDelta}
                      onChange={(e) =>
                        setAdjustForm({ ...adjustForm, daysDelta: Number(e.target.value) })
                      }
                      className="input-field"
                    />
                  </FormField>
                </div>
                <FormField label="Reason" required error={adjustFieldErrors.reason}>
                  <input
                    required
                    maxLength={300}
                    value={adjustForm.reason}
                    onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                    placeholder="e.g. Compensatory off credit"
                    className="input-field"
                  />
                </FormField>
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
                setApplyFieldErrors({});
                applyMutation.mutate(applyForm);
              }}
              className="space-y-4"
            >
              <FormField label="Leave Type" required error={applyFieldErrors.leaveType}>
                <select
                  value={applyForm.leaveType}
                  onChange={(e) =>
                    setApplyForm({ ...applyForm, leaveType: e.target.value as LeaveType })
                  }
                  className="input-field"
                >
                  {LEAVE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </FormField>
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField label="Start Date" required error={applyFieldErrors.startDate}>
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
                          ? addDaysIso(
                            nextStart,
                            Math.max(0, Math.ceil(applyForm.totalDays || 1) - 1),
                          )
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
                </FormField>
                <FormField label="End Date" required error={applyFieldErrors.endDate}>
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
                </FormField>
                <FormField label="Total Days" required error={applyFieldErrors.totalDays}>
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
                </FormField>
              </div>
              {leaveValidationError && (
                <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                  {leaveValidationError}
                </div>
              )}
              <FormField label="Reason" required error={applyFieldErrors.reason}>
                <textarea
                  rows={3}
                  required
                  maxLength={500}
                  value={applyForm.reason}
                  onChange={(e) => setApplyForm({ ...applyForm, reason: e.target.value })}
                  className="input-field"
                />
              </FormField>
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
                remark: reviewRemark.trim() || undefined,
              });
            }}
            className="space-y-4"
          >
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
              <div className="text-slate-900 dark:text-slate-100">
                <strong>{reviewTarget.employeeName}</strong> ({reviewTarget.leaveType})
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {formatDate(reviewTarget.startDate)} → {formatDate(reviewTarget.endDate)} (
                {reviewTarget.totalDays}d)
              </div>
            </div>
            <FormField label="Reviewer Remark (optional)">
              <textarea
                rows={3}
                maxLength={300}
                value={reviewRemark}
                onChange={(e) => setReviewRemark(e.target.value)}
                className="input-field"
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setReviewTarget(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant={reviewDecision === 'REJECTED' ? 'danger' : 'primary'}
                disabled={reviewMutation.isPending}
              >
                {reviewMutation.isPending ? 'Submitting...' : `Confirm ${reviewDecision}`}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => cancelTarget && cancelMutation.mutate(cancelTarget.id)}
        title="Cancel Leave Request"
        message={`Cancel your pending ${cancelTarget?.leaveType || ''} leave request (${cancelTarget ? formatDate(cancelTarget.startDate) : ''})?`}
        confirmLabel="Cancel Leave"
        loading={cancelMutation.isPending}
      />
    </div>
  );
}
