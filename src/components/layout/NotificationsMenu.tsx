import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  CalendarRange,
  CheckCheck,
  CheckCircle2,
  FileWarning,
  Megaphone,
  Sparkles,
} from 'lucide-react';
import { hrApi } from '../../api/hr.api';
import { invoicesApi } from '../../api/invoices.api';
import { leavesApi } from '../../api/leaves.api';
import { tasksApi } from '../../api/tasks.api';
import { useAuth } from '../../context/authContextValue';
import { useWithSeedFallback } from '../../hooks/useWithSeedFallback';
import { getSeedNotifications } from '../../seed/devQaSupportSeed';
import type { DerivedNotificationItem } from '../../seed/types';
import { addDaysIso, getLocalTodayIso } from '../../utils/date';
import { formatDate } from '../../utils/format';
import { DemoBadge } from '../ui/DemoBadge';

const CATEGORY_ICON: Record<
  DerivedNotificationItem['category'],
  React.ComponentType<{ className?: string }>
> = {
  TASK: AlertTriangle,
  LEAVE: CalendarDays,
  ATTENDANCE: CheckCircle2,
  INVOICE: FileWarning,
  ANNOUNCEMENT: Megaphone,
  HOLIDAY: CalendarRange,
  SYSTEM: Sparkles,
};

function readStoredReadIds(storageKey: string): string[] {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function NotificationsMenu() {
  const { user, activeRole, hasPermission } = useAuth();
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();

  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const storageKey = `veridoxa_notif_read_${user?.id ?? 'anon'}`;
  const [readIds, setReadIds] = useState<string[]>(() => readStoredReadIds(storageKey));

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const todayIso = getLocalTodayIso();
  const horizonIso = addDaysIso(todayIso, 14);
  const currentYear = new Date().getFullYear();

  const canTasks = hasPermission('PROJECT_READ') || hasPermission('TASK_UPDATE');
  const canLeaves = hasPermission('LEAVE_APPROVE');
  const canBilling = hasPermission('BILLING_READ');
  const canHrManage = hasPermission('HR_MANAGE');

  const myTasksQuery = useQuery({
    queryKey: ['notif', 'tasks-my'],
    queryFn: () => tasksApi.listMy({ page: 0, size: 50 }),
    enabled: canTasks,
    staleTime: 60_000,
  });

  const pendingLeavesQuery = useQuery({
    queryKey: ['notif', 'leaves-pending'],
    queryFn: () => leavesApi.listAll({ status: 'PENDING', page: 0, size: 10 }),
    enabled: canLeaves,
    staleTime: 60_000,
  });

  const pendingRegsQuery = useQuery({
    queryKey: ['notif', 'regs-pending'],
    queryFn: () => hrApi.listAllRegularizations({ status: 'PENDING', page: 0, size: 10 }),
    enabled: canLeaves || canHrManage,
    staleTime: 60_000,
  });

  const overdueInvoicesQuery = useQuery({
    queryKey: ['notif', 'invoices-overdue'],
    queryFn: () => invoicesApi.list({ status: 'OVERDUE', page: 0, size: 10 }),
    enabled: canBilling,
    staleTime: 60_000,
  });

  const announcementsQuery = useQuery({
    queryKey: ['hr', 'announcements'],
    queryFn: () => hrApi.listAnnouncements(),
    staleTime: 2 * 60_000,
  });

  const holidaysQuery = useQuery({
    queryKey: ['hr', 'holidays', currentYear],
    queryFn: () => hrApi.listHolidays(currentYear),
    staleTime: 5 * 60_000,
  });

  const seedFeed = useWithSeedFallback<DerivedNotificationItem[]>({
    endpointKey: 'NOTIFICATIONS_FEED',
    queryKey: ['notif', 'seed', activeRole],
    seedFn: () => getSeedNotifications(activeRole),
  });

  const tasksList = myTasksQuery.data?.content;
  const pendingLeaves = pendingLeavesQuery.data?.page.totalElements ?? 0;
  const pendingRegs = pendingRegsQuery.data?.page.totalElements ?? 0;
  const overdueCount = overdueInvoicesQuery.data?.page.totalElements ?? 0;
  const holidaysList = holidaysQuery.data;
  const announcementsList = announcementsQuery.data;
  const seedNotifications = seedFeed.isSeed ? seedFeed.data : undefined;

  const items = useMemo<DerivedNotificationItem[]>(() => {
    const feed: DerivedNotificationItem[] = [];

    // 1. Real overdue or due-today tasks
    for (const t of tasksList ?? []) {
      if (t.status !== 'DONE' && t.dueDate && t.dueDate <= todayIso) {
        feed.push({
          id: `task-due-${t.id}-${t.dueDate}`,
          title:
            t.dueDate < todayIso
              ? `Overdue task ${t.taskKey}`
              : `Due today: ${t.taskKey}`,
          message: t.title,
          category: 'TASK',
          to: '/tasks',
          createdAt: t.dueDate,
        });
      }
    }

    // 2. Real pending leave approvals
    if (pendingLeaves > 0) {
      feed.push({
        id: `pending-leaves-${pendingLeaves}`,
        title: `${pendingLeaves} pending leave request${pendingLeaves === 1 ? '' : 's'}`,
        message: 'Awaiting review in Team Leaves queue.',
        category: 'LEAVE',
        to: '/leaves',
        createdAt: todayIso,
      });
    }

    // 3. Real pending attendance regularizations
    if (pendingRegs > 0) {
      feed.push({
        id: `pending-regs-${pendingRegs}`,
        title: `${pendingRegs} attendance regularization${pendingRegs === 1 ? '' : 's'}`,
        message: 'Pending team attendance corrections awaiting review.',
        category: 'ATTENDANCE',
        to: '/attendance',
        createdAt: todayIso,
      });
    }

    // 4. Real overdue invoices (BILLING_READ)
    if (overdueCount > 0) {
      feed.push({
        id: `overdue-invoices-${overdueCount}`,
        title: `${overdueCount} overdue invoice${overdueCount === 1 ? '' : 's'}`,
        message: 'Review unpaid client balances requiring follow-up.',
        category: 'INVOICE',
        to: '/invoices',
        createdAt: todayIso,
      });
    }

    // 5. Real upcoming holidays within next 14 days
    for (const h of holidaysList ?? []) {
      if (h.holidayDate >= todayIso && h.holidayDate <= horizonIso) {
        feed.push({
          id: `holiday-${h.id}-${h.holidayDate}`,
          title: `Upcoming holiday: ${h.name}`,
          message: `Scheduled on ${formatDate(h.holidayDate)}.`,
          category: 'HOLIDAY',
          to: '/holidays',
          createdAt: h.holidayDate,
        });
      }
    }

    // 6. Real pinned announcements
    for (const a of (announcementsList ?? []).filter((row) => row.pinned).slice(0, 3)) {
      feed.push({
        id: `announcement-${a.id}`,
        title: `Pinned: ${a.title}`,
        message: a.content,
        category: 'ANNOUNCEMENT',
        to: '/hr-desk',
        createdAt: a.createdAt,
      });
    }

    // 7. Optional demo seed alerts (explicitly tagged with DemoBadge)
    for (const s of seedNotifications ?? []) {
      feed.push(s);
    }

    return feed;
  }, [
    tasksList,
    pendingLeaves,
    pendingRegs,
    overdueCount,
    holidaysList,
    announcementsList,
    seedNotifications,
    todayIso,
    horizonIso,
  ]);

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const unreadCount = useMemo(
    () => items.filter((item) => !readSet.has(item.id)).length,
    [items, readSet],
  );

  const persistRead = (nextIds: string[]) => {
    const trimmed = nextIds.slice(-100);
    setReadIds(trimmed);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(trimmed));
    } catch {
      // Ignore storage quota errors gracefully
    }
  };

  const markRead = (id: string) => {
    if (readSet.has(id)) return;
    persistRead([...readIds, id]);
  };

  const markAllRead = () => {
    const merged = Array.from(new Set([...readIds, ...items.map((i) => i.id)]));
    persistRead(merged);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white shadow-sm">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : null}
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 6, scale: 0.98 }}
            animate={prefersReduced ? undefined : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="absolute right-0 top-full z-40 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:w-96"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div>
                <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-800">
                  Notifications
                </h2>
                <p className="text-[11px] text-slate-500">
                  {unreadCount > 0
                    ? `${unreadCount} unread item${unreadCount === 1 ? '' : 's'}`
                    : 'All caught up'}
                </p>
              </div>
              {unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-50"
                >
                  <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Mark all read
                </button>
              ) : null}
            </div>

            <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {items.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-slate-500">
                  No new alerts for your permissions.
                </div>
              ) : (
                items.map((item) => {
                  const Icon = CATEGORY_ICON[item.category];
                  const isRead = readSet.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        markRead(item.id);
                        setOpen(false);
                        navigate(item.to);
                      }}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${
                        isRead ? 'opacity-65' : 'bg-brand-50/25'
                      }`}
                    >
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-slate-900">{item.title}</span>
                          {!isRead ? (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-brand-600"
                              aria-label="Unread"
                            />
                          ) : null}
                          {item.isDemo ? <DemoBadge /> : null}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                          {item.message}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[10px] text-slate-500">
              Read state is saved locally per user until a dedicated notifications endpoint is added.
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
