const COLOR_MAP: Record<string, string> = {
  // General / Active
  ACTIVE: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  APPROVED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  PAID: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  DONE: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  COMPLETED: 'bg-emerald-100 text-emerald-800 border-emerald-200',

  // Info / In Progress
  IN_PROGRESS: 'bg-blue-100 text-blue-800 border-blue-200',
  ISSUED: 'bg-blue-100 text-blue-800 border-blue-200',
  PROSPECT: 'bg-sky-100 text-sky-800 border-sky-200',
  PROPOSED: 'bg-sky-100 text-sky-800 border-sky-200',
  IN_REVIEW: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  QA_TESTING: 'bg-violet-100 text-violet-800 border-violet-200',

  // Warning / Pending
  PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  PARTIALLY_PAID: 'bg-amber-100 text-amber-800 border-amber-200',
  ON_HOLD: 'bg-amber-100 text-amber-800 border-amber-200',
  MEDIUM: 'bg-amber-100 text-amber-800 border-amber-200',
  HIGH: 'bg-orange-100 text-orange-800 border-orange-200',

  // Neutral / Draft
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200',
  TODO: 'bg-slate-100 text-slate-700 border-slate-200',
  LOW: 'bg-slate-100 text-slate-700 border-slate-200',
  INACTIVE: 'bg-slate-100 text-slate-600 border-slate-200',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200',

  // Danger / Critical / Overdue
  REJECTED: 'bg-rose-100 text-rose-800 border-rose-200',
  OVERDUE: 'bg-rose-100 text-rose-800 border-rose-200',
  BLOCKED: 'bg-rose-100 text-rose-800 border-rose-200',
  CRITICAL: 'bg-rose-100 text-rose-800 border-rose-200',
  LOCKED: 'bg-rose-100 text-rose-800 border-rose-200',
};

export function Badge({ value, label }: { value: string; label?: string }) {
  const cls = COLOR_MAP[value] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}
    >
      {label || value.replace(/_/g, ' ')}
    </span>
  );
}
