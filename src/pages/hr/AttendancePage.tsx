import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, History, LogIn, LogOut, Plus, Search, X } from 'lucide-react';
import {
  hrApi,
  type AttendanceMarkPayload,
  type AttendanceRegularizationPayload,
} from '../../api/hr.api';
import { adminApi } from '../../api/admin.api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { FilterMenu } from '../../components/ui/FilterMenu';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';
import { Spinner } from '../../components/ui/Spinner';
import type {
  AttendanceRegularizationResponse,
  AttendanceStatus,
  RegularizationStatus,
  WorkMode,
} from '../../types/erp';
import { formatDate, formatDateTime, parseApiError } from '../../utils/format';

const WORK_MODES: WorkMode[] = ['OFFICE', 'WFH', 'HYBRID'];
const ATTENDANCE_STATUSES: AttendanceStatus[] = ['PRESENT', 'HALF_DAY', 'ON_LEAVE', 'ABSENT'];
const REG_STATUSES: RegularizationStatus[] = ['PENDING', 'APPROVED', 'REJECTED'];

function formatHoursHm(decimalHours: number): string {
  const totalMinutes = Math.max(0, Math.round(decimalHours * 60));
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hrs}h ${mins}m`;
}

function formatElapsedSince(isoTimestamp: string | null, nowMs: number): string {
  if (!isoTimestamp) return '0h 0m';
  const startMs = new Date(isoTimestamp).getTime();
  if (Number.isNaN(startMs)) return '0h 0m';
  const totalMinutes = Math.max(0, Math.floor((nowMs - startMs) / 60000));
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hrs}h ${mins}m`;
}

export function AttendancePage() {
  const { hasAnyPermission, hasPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canViewTeam = hasAnyPermission(['HR_MANAGE', 'USER_READ']);
  const canManageHr = hasPermission('HR_MANAGE');
  const canApproveReg = hasAnyPermission(['HR_MANAGE', 'LEAVE_APPROVE']);
  const canReadUsers = hasPermission('USER_READ');

  const todayIso = new Date().toISOString().slice(0, 10);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [tab, setTab] = useState<'my' | 'team' | 'my-reg' | 'team-reg'>('my');
  const [page, setPage] = useState(0);
  const [workMode, setWorkMode] = useState<WorkMode>('OFFICE');
  const [notes, setNotes] = useState('');
  const [teamDateFilter, setTeamDateFilter] = useState(todayIso);
  const [regStatusFilter, setRegStatusFilter] = useState<RegularizationStatus | ''>('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modeFilter, setModeFilter] = useState('');

  const [markOpen, setMarkOpen] = useState(false);
  const [markForm, setMarkForm] = useState<AttendanceMarkPayload>({
    userId: 0,
    workDate: todayIso,
    status: 'PRESENT',
    workMode: 'OFFICE',
    workHours: 8,
    notes: '',
  });

  const [regOpen, setRegOpen] = useState(false);
  const [regForm, setRegForm] = useState<AttendanceRegularizationPayload>({
    workDate: todayIso,
    requestedStatus: 'PRESENT',
    requestedWorkMode: 'OFFICE',
    requestedHours: 8,
    reason: '',
  });

  const [reviewTarget, setReviewTarget] = useState<AttendanceRegularizationResponse | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [reviewRemark, setReviewRemark] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const myQuery = useQuery({
    queryKey: ['hr', 'attendance', 'my', page],
    queryFn: () => hrApi.listMyAttendance({ page, size: 20 }),
  });

  const teamQuery = useQuery({
    queryKey: ['hr', 'attendance', 'team', teamDateFilter, page],
    queryFn: () =>
      hrApi.listTeamAttendance({
        workDate: teamDateFilter || undefined,
        page,
        size: 25,
      }),
    enabled: tab === 'team' && canViewTeam,
  });

  const myRegQuery = useQuery({
    queryKey: ['hr', 'attendance', 'reg', 'my', page],
    queryFn: () => hrApi.listMyRegularizations({ page, size: 20 }),
    enabled: tab === 'my-reg',
  });

  const teamRegQuery = useQuery({
    queryKey: ['hr', 'attendance', 'reg', 'team', regStatusFilter, page],
    queryFn: () =>
      hrApi.listAllRegularizations({
        status: regStatusFilter || undefined,
        page,
        size: 20,
      }),
    enabled: tab === 'team-reg' && canApproveReg,
  });

  const usersQuery = useQuery({
    queryKey: ['users', 'for-attendance'],
    queryFn: () => adminApi.listUsers({ page: 0, size: 100 }),
    enabled: markOpen && canReadUsers,
  });

  const checkInMutation = useMutation({
    mutationFn: () => hrApi.checkIn({ workMode, notes: notes.trim() || undefined }),
    onSuccess: () => {
      showToast('Checked in for today', 'success');
      setNotes('');
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const checkOutMutation = useMutation({
    mutationFn: () => hrApi.checkOut({ notes: notes.trim() || undefined }),
    onSuccess: () => {
      showToast('Checked out successfully', 'success');
      setNotes('');
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const markMutation = useMutation({
    mutationFn: hrApi.markAttendance,
    onSuccess: () => {
      showToast('Attendance updated', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
      setMarkOpen(false);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const regMutation = useMutation({
    mutationFn: hrApi.requestRegularization,
    onSuccess: () => {
      showToast('Regularization request submitted', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'attendance', 'reg'] });
      setRegOpen(false);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, decision, remark }: { id: number; decision: 'APPROVED' | 'REJECTED'; remark?: string }) =>
      hrApi.reviewRegularization(id, { status: decision, remark }),
    onSuccess: () => {
      showToast(`Regularization ${reviewDecision.toLowerCase()}`, 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
      setReviewTarget(null);
      setReviewRemark('');
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const todayRecord = myQuery.data?.content.find((a) => a.workDate === todayIso);
  const isAttendanceTab = tab === 'my' || tab === 'team';
  const activeAttendanceQuery = tab === 'my' ? myQuery : teamQuery;
  const activeRegQuery = tab === 'my-reg' ? myRegQuery : teamRegQuery;

  const filteredAttendance = (activeAttendanceQuery.data?.content || []).filter((row) => {
    if (statusFilter && row.status !== statusFilter) return false;
    if (modeFilter && row.workMode !== modeFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${row.employeeCode} ${row.employeeName} ${row.notes || ''} ${row.markedBy || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filteredRegs = (activeRegQuery.data?.content || []).filter((r) => {
    if (regStatusFilter && r.status !== regStatusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${r.employeeCode} ${r.employeeName} ${r.reason}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Daily Attendance</h1>
          <p className="text-sm text-slate-500">
            Check in/out daily, track elapsed hours & minutes, and manage attendance regularizations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setRegForm({
                workDate: todayIso,
                requestedStatus: 'PRESENT',
                requestedWorkMode: 'OFFICE',
                requestedHours: 8,
                reason: '',
              });
              setRegOpen(true);
            }}
          >
            <History className="h-4 w-4" />
            Regularize Attendance
          </Button>
          {canManageHr && (
            <Button
              onClick={() => {
                setMarkForm({
                  userId: usersQuery.data?.content[0]?.id || 0,
                  workDate: todayIso,
                  status: 'PRESENT',
                  workMode: 'OFFICE',
                  workHours: 8,
                  notes: '',
                });
                setMarkOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Mark Employee Attendance
            </Button>
          )}
        </div>
      </div>

      {/* Mandatory Attendance Regularization Window Banner (20th - 25th) */}
      {(() => {
        const dayOfMonth = new Date().getDate();
        const inWindow = dayOfMonth >= 20 && dayOfMonth <= 25;
        return (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
              inWindow
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            {inWindow ? (
              <span>
                <strong>Mandatory Regularization Window Active (20th – 25th):</strong> Please submit and get approval for any missed attendance regularizations before cutoff. Auto-payroll runs on the 5th of every month.
              </span>
            ) : (
              <span>
                <strong>HR Notice:</strong> Attendance regularization is mandatory between the <strong>20th and 25th</strong> of every month. Payslips auto-generate on the <strong>5th</strong> of the following month based on verified attendance &amp; approved paid leaves.
              </span>
            )}
          </div>
        );
      })()}

      {/* Today's Check-In / Out Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Today ({formatDate(todayIso)})
          </div>
          {todayRecord ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-slate-700">
              <Badge value={todayRecord.status} />
              <span className="font-semibold">{todayRecord.workMode}</span>
              <span>• In: {formatDateTime(todayRecord.checkInAt)}</span>
              {todayRecord.checkInAt && !todayRecord.checkOutAt && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                  <Clock className="h-3.5 w-3.5" />
                  Elapsed: {formatElapsedSince(todayRecord.checkInAt, nowMs)}
                </span>
              )}
              {todayRecord.checkOutAt && (
                <span>
                  • Out: {formatDateTime(todayRecord.checkOutAt)}{' '}
                  <strong className="text-slate-900">({formatHoursHm(todayRecord.workHours)})</strong>
                </span>
              )}
              {todayRecord.notes && (
                <span className="text-xs text-slate-500">• Note: {todayRecord.notes}</span>
              )}
            </div>
          ) : (
            <div className="mt-1 text-sm text-slate-600">You have not checked in yet today.</div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!todayRecord && (
            <>
              <select
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value as WorkMode)}
                className="input-field w-32"
              >
                {WORK_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Optional note..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="input-field w-44"
              />
              <Button onClick={() => checkInMutation.mutate()} disabled={checkInMutation.isPending}>
                <LogIn className="h-4 w-4" />
                {checkInMutation.isPending ? 'Checking In...' : 'Check In'}
              </Button>
            </>
          )}
          {todayRecord && !todayRecord.checkOutAt && (
            <Button
              variant="secondary"
              onClick={() => checkOutMutation.mutate()}
              disabled={checkOutMutation.isPending}
            >
              <LogOut className="h-4 w-4" />
              {checkOutMutation.isPending ? 'Checking Out...' : 'Check Out'}
            </Button>
          )}
        </div>
      </div>

      {/* Tabs + Date Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap gap-2">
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
            My Attendance
          </button>
          {canViewTeam && (
            <button
              type="button"
              onClick={() => {
                setTab('team');
                setPage(0);
              }}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === 'team' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Team Attendance
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setTab('my-reg');
              setPage(0);
            }}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'my-reg' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            My Regularizations
          </button>
          {canApproveReg && (
            <button
              type="button"
              onClick={() => {
                setTab('team-reg');
                setPage(0);
              }}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === 'team-reg' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Regularization Approvals
            </button>
          )}
        </div>

        {tab === 'team' && canViewTeam && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={teamDateFilter}
              onChange={(e) => {
                setTeamDateFilter(e.target.value);
                setPage(0);
              }}
              className="input-field w-40"
            />
            {teamDateFilter ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setTeamDateFilter('');
                  setPage(0);
                }}
              >
                All Dates
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setTeamDateFilter(todayIso);
                  setPage(0);
                }}
              >
                Today
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Compact Search & FilterMenu Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search employee, note, marked by..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-9"
          />
        </div>
        {isAttendanceTab ? (
          <FilterMenu
            fields={[
              {
                key: 'status',
                label: 'Status',
                options: ATTENDANCE_STATUSES.map((s) => ({ value: s, label: s.replace('_', ' ') })),
              },
              {
                key: 'workMode',
                label: 'Work Mode',
                options: WORK_MODES.map((m) => ({ value: m, label: m })),
              },
            ]}
            values={{
              ...(statusFilter ? { status: statusFilter } : {}),
              ...(modeFilter ? { workMode: modeFilter } : {}),
            }}
            onApply={(next) => {
              setStatusFilter(next.status || '');
              setModeFilter(next.workMode || '');
            }}
          />
        ) : (
          <FilterMenu
            fields={[
              {
                key: 'status',
                label: 'Status',
                options: REG_STATUSES.map((s) => ({ value: s, label: s })),
              },
            ]}
            values={{ ...(regStatusFilter ? { status: regStatusFilter } : {}) }}
            onApply={(next) => {
              setRegStatusFilter((next.status as RegularizationStatus) || '');
              setPage(0);
            }}
          />
        )}
      </div>

      {/* Attendance Table */}
      {isAttendanceTab && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {activeAttendanceQuery.isLoading ? (
            <Spinner />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      {tab === 'team' && <th className="px-4 py-3">Employee</th>}
                      <th className="px-4 py-3">Mode</th>
                      <th className="px-4 py-3">Check In / Out</th>
                      <th className="px-4 py-3">Duration</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Notes / Marked Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAttendance.map((row) => {
                      const isLiveToday =
                        row.workDate === todayIso && !!row.checkInAt && !row.checkOutAt;
                      return (
                        <tr key={row.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {formatDate(row.workDate)}
                          </td>
                          {tab === 'team' && (
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-900">{row.employeeName}</div>
                              <div className="text-xs text-slate-500">{row.employeeCode}</div>
                            </td>
                          )}
                          <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                            {row.workMode}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            <div>In: {formatDateTime(row.checkInAt)}</div>
                            <div>Out: {formatDateTime(row.checkOutAt)}</div>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                            {isLiveToday ? (
                              <span className="text-emerald-700">
                                {formatElapsedSince(row.checkInAt, nowMs)} (live)
                              </span>
                            ) : (
                              formatHoursHm(row.workHours)
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <Badge value={row.status} />
                          </td>
                          <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                            {row.notes && <div className="font-medium text-slate-800">{row.notes}</div>}
                            {row.markedBy && (
                              <div className="text-[11px] text-slate-400">
                                By: {row.markedBy}
                                {row.updatedAt ? ` • ${formatDateTime(row.updatedAt)}` : ''}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredAttendance.length === 0 && (
                      <tr>
                        <td colSpan={tab === 'team' ? 7 : 6} className="px-4 py-10 text-center text-slate-500">
                          No attendance records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination page={activeAttendanceQuery.data?.page} onPageChange={setPage} />
            </>
          )}
        </div>
      )}

      {/* Regularization Tables */}
      {!isAttendanceTab && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {activeRegQuery.isLoading ? (
            <Spinner />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      {tab === 'team-reg' && <th className="px-4 py-3">Employee</th>}
                      <th className="px-4 py-3">Requested</th>
                      <th className="px-4 py-3">Reason</th>
                      <th className="px-4 py-3">Status / Review</th>
                      {tab === 'team-reg' && <th className="px-4 py-3 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRegs.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-medium text-slate-900">{formatDate(r.workDate)}</td>
                        {tab === 'team-reg' && (
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">{r.employeeName}</div>
                            <div className="text-xs text-slate-500">{r.employeeCode}</div>
                          </td>
                        )}
                        <td className="px-4 py-3 text-xs">
                          <Badge value={r.requestedStatus} />
                          <div className="mt-1 text-slate-600">
                            {r.requestedWorkMode} • {formatHoursHm(r.requestedHours)}
                          </div>
                        </td>
                        <td className="max-w-xs px-4 py-3 text-slate-700">{r.reason}</td>
                        <td className="px-4 py-3">
                          <Badge value={r.status} />
                          {r.reviewedByName && (
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              By {r.reviewedByName}
                              {r.reviewerRemark ? `: ${r.reviewerRemark}` : ''}
                            </div>
                          )}
                        </td>
                        {tab === 'team-reg' && (
                          <td className="px-4 py-3 text-right">
                            {r.status === 'PENDING' && (
                              <div className="inline-flex gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-emerald-700 hover:bg-emerald-50"
                                  onClick={() => {
                                    setReviewTarget(r);
                                    setReviewDecision('APPROVED');
                                  }}
                                >
                                  <Check className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-rose-600 hover:bg-rose-50"
                                  onClick={() => {
                                    setReviewTarget(r);
                                    setReviewDecision('REJECTED');
                                  }}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                    {filteredRegs.length === 0 && (
                      <tr>
                        <td colSpan={tab === 'team-reg' ? 6 : 4} className="px-4 py-10 text-center text-slate-500">
                          No regularization requests found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination page={activeRegQuery.data?.page} onPageChange={setPage} />
            </>
          )}
        </div>
      )}

      {/* Mark Attendance Modal (HR) */}
      <Modal open={markOpen} onClose={() => setMarkOpen(false)} title="Mark Employee Attendance">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            markMutation.mutate(markForm);
          }}
          className="space-y-4"
        >
          <div>
            <label className="label-text">Employee *</label>
            {canReadUsers ? (
              <select
                required
                value={markForm.userId || ''}
                onChange={(e) => setMarkForm({ ...markForm, userId: Number(e.target.value) })}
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
            ) : (
              <input
                type="number"
                required
                value={markForm.userId || ''}
                onChange={(e) => setMarkForm({ ...markForm, userId: Number(e.target.value) })}
                className="input-field"
              />
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Work Date *</label>
              <input
                type="date"
                required
                value={markForm.workDate}
                onChange={(e) => setMarkForm({ ...markForm, workDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Status *</label>
              <select
                value={markForm.status}
                onChange={(e) => setMarkForm({ ...markForm, status: e.target.value as AttendanceStatus })}
                className="input-field"
              >
                {ATTENDANCE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Work Mode</label>
              <select
                value={markForm.workMode || 'OFFICE'}
                onChange={(e) => setMarkForm({ ...markForm, workMode: e.target.value as WorkMode })}
                className="input-field"
              >
                {WORK_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Hours</label>
              <input
                type="number"
                min="0"
                max="24"
                step="0.25"
                value={markForm.workHours ?? 8}
                onChange={(e) => setMarkForm({ ...markForm, workHours: Number(e.target.value) })}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="label-text">Mark Reason / Details *</label>
            <input
              required
              maxLength={300}
              value={markForm.notes || ''}
              onChange={(e) => setMarkForm({ ...markForm, notes: e.target.value })}
              placeholder="e.g. Manual mark by HR - forgot punch / field visit"
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setMarkOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={markMutation.isPending}>
              {markMutation.isPending ? 'Saving...' : 'Save Attendance'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Request Regularization Modal */}
      <Modal open={regOpen} onClose={() => setRegOpen(false)} title="Request Attendance Regularization">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            regMutation.mutate(regForm);
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Date *</label>
              <input
                type="date"
                required
                max={todayIso}
                value={regForm.workDate}
                onChange={(e) => setRegForm({ ...regForm, workDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Status *</label>
              <select
                value={regForm.requestedStatus || 'PRESENT'}
                onChange={(e) =>
                  setRegForm({ ...regForm, requestedStatus: e.target.value as AttendanceStatus })
                }
                className="input-field"
              >
                <option value="PRESENT">PRESENT</option>
                <option value="HALF_DAY">HALF DAY</option>
              </select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Work Mode</label>
              <select
                value={regForm.requestedWorkMode || 'OFFICE'}
                onChange={(e) =>
                  setRegForm({ ...regForm, requestedWorkMode: e.target.value as WorkMode })
                }
                className="input-field"
              >
                {WORK_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Hours Worked *</label>
              <input
                type="number"
                required
                min="0.5"
                max="16"
                step="0.25"
                value={regForm.requestedHours}
                onChange={(e) => setRegForm({ ...regForm, requestedHours: Number(e.target.value) })}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="label-text">Reason *</label>
            <textarea
              rows={3}
              required
              maxLength={500}
              value={regForm.reason}
              onChange={(e) => setRegForm({ ...regForm, reason: e.target.value })}
              placeholder="Explain missed check-in / check-out or WFH adjustment..."
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRegOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={regMutation.isPending}>
              {regMutation.isPending ? 'Submitting...' : 'Submit Regularization'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Review Regularization Modal */}
      <Modal
        open={!!reviewTarget}
        onClose={() => setReviewTarget(null)}
        title={`${reviewDecision === 'APPROVED' ? 'Approve' : 'Reject'} Regularization`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!reviewTarget) return;
            reviewMutation.mutate({
              id: reviewTarget.id,
              decision: reviewDecision,
              remark: reviewRemark.trim() || undefined,
            });
          }}
          className="space-y-4"
        >
          <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
            <div>
              <strong>{reviewTarget?.employeeName}</strong> •{' '}
              {reviewTarget ? formatDate(reviewTarget.workDate) : ''}
            </div>
            <div className="mt-1 text-xs">
              Requested: {reviewTarget?.requestedStatus} ({reviewTarget?.requestedWorkMode},{' '}
              {reviewTarget ? formatHoursHm(reviewTarget.requestedHours) : ''})
            </div>
            <div className="mt-1 text-xs text-slate-600">{reviewTarget?.reason}</div>
          </div>
          <div>
            <label className="label-text">Reviewer Remark</label>
            <textarea
              rows={2}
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
              {reviewMutation.isPending ? 'Submitting...' : `Confirm ${reviewDecision}`}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
