import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Bell,
  Briefcase,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  MessageSquare,
} from 'lucide-react';
import { notificationsApi } from '../../api/notifications.api';
import { useAuth } from '../../context/authContextValue';
import { useToast } from '../../context/toastContextValue';
import type { NotificationResponse } from '../../types/erp';
import { formatDateTime, parseApiError } from '../../utils/format';

function getNotificationIcon(type: string) {
  const upper = type.toUpperCase();
  if (upper.includes('COMMENT')) return MessageSquare;
  if (upper.includes('LEAVE')) return CalendarDays;
  if (upper.includes('REG')) return CheckCircle2;
  if (upper.includes('LEAD')) return Briefcase;
  return ClipboardList;
}

export function NotificationsMenu() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const prefersReduced = useReducedMotion();

  const [open, setOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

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

  const unreadCountQuery = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: notificationsApi.getUnreadCount,
    enabled: isAuthenticated,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const listQuery = useQuery({
    queryKey: ['notifications', 'list', { unreadOnly }],
    queryFn: () => notificationsApi.list({ unreadOnly: unreadOnly || undefined, page: 0, size: 25 }),
    enabled: isAuthenticated && open,
    staleTime: 15_000,
  });

  const markReadMutation = useMutation({
    mutationFn: (id: number) => notificationsApi.markRead(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const markAllReadMutation = useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => {
      showToast('All notifications marked as read.', 'success');
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const unreadCount = unreadCountQuery.data?.unreadCount ?? 0;
  const items: NotificationResponse[] = listQuery.data?.content ?? [];

  const handleItemClick = (item: NotificationResponse) => {
    if (!item.read && !markReadMutation.isPending) {
      markReadMutation.mutate(item.id);
    }
    setOpen(false);
    navigate(item.linkPath || '/dashboard');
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
                    ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`
                    : 'All caught up'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setUnreadOnly((prev) => !prev)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    unreadOnly
                      ? 'bg-brand-100 text-brand-800'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Unread only
                </button>
                {unreadCount > 0 ? (
                  <button
                    type="button"
                    disabled={markAllReadMutation.isPending}
                    onClick={() => markAllReadMutation.mutate()}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-50"
                  >
                    <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Mark all read
                  </button>
                ) : null}
              </div>
            </div>

            <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {listQuery.isLoading ? (
                <div className="space-y-2 p-4">
                  <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
                  <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
                </div>
              ) : listQuery.isError ? (
                <div className="p-4 text-center text-xs text-rose-700">
                  Unable to load notifications.{' '}
                  <button
                    type="button"
                    onClick={() => void listQuery.refetch()}
                    className="font-semibold underline"
                  >
                    Retry
                  </button>
                </div>
              ) : items.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-slate-500">
                  {unreadOnly ? 'No unread notifications.' : 'No notifications yet.'}
                </div>
              ) : (
                items.map((item) => {
                  const Icon = getNotificationIcon(item.type);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleItemClick(item)}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${
                        item.read ? 'opacity-65' : 'bg-brand-50/25'
                      }`}
                    >
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-slate-900">{item.title}</span>
                          {!item.read ? (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-brand-600"
                              aria-label="Unread"
                            />
                          ) : null}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                          {item.message}
                        </p>
                        <p className="mt-1 text-[10px] text-slate-400">
                          {formatDateTime(item.createdAt)}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
