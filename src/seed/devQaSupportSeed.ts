import { MONTH_NAMES } from '../constants/enums';
import { getRecentWeekdays, getRelativeDateIso, getRelativeTimestampIso } from './seedConfig';
import type {
  DerivedNotificationItem,
  QaQueueTaskPreview,
  QaTestCaseItem,
  SprintVelocityPoint,
  SupportSlaPolicyItem,
  TaskActivityDay,
  TaskCommentItem,
  UpcomingMeetingItem,
} from './types';

const TASK_COMMENTS_STORAGE_KEY = 'veridoxa_demo_task_comments';
const QA_TEST_CASES_STORAGE_KEY = 'veridoxa_demo_qa_test_cases';

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

export function getTaskCommentsSeed(taskId: number): TaskCommentItem[] {
  const store = readJsonStorage<Record<string, TaskCommentItem[]>>(TASK_COMMENTS_STORAGE_KEY, {});
  const key = String(taskId);
  if (store[key]) return store[key];

  return [
    {
      id: taskId * 100 + 1,
      taskId,
      authorName: 'Aarav Mehta',
      authorCode: 'EMP-002',
      authorRole: 'Project Manager',
      body: 'Please confirm acceptance criteria and link test verification notes once moved to Review.',
      createdAt: getRelativeTimestampIso(-185),
    },
    {
      id: taskId * 100 + 2,
      taskId,
      authorName: 'Neha Kulkarni',
      authorCode: 'EMP-005',
      authorRole: 'QA Engineer',
      body: 'Smoke environment is ready for build verification as soon as status switches to QA Testing.',
      createdAt: getRelativeTimestampIso(-48),
    },
  ];
}

export function addDemoTaskComment(
  taskId: number,
  payload: { body: string; authorName: string; authorCode: string; authorRole: string },
): TaskCommentItem {
  const store = readJsonStorage<Record<string, TaskCommentItem[]>>(TASK_COMMENTS_STORAGE_KEY, {});
  const existing = getTaskCommentsSeed(taskId);
  const next: TaskCommentItem = {
    id: Date.now(),
    taskId,
    authorName: payload.authorName,
    authorCode: payload.authorCode,
    authorRole: payload.authorRole,
    body: payload.body.trim(),
    createdAt: getRelativeTimestampIso(0),
  };
  store[String(taskId)] = [...existing, next];
  writeJsonStorage(TASK_COMMENTS_STORAGE_KEY, store);
  return next;
}

export function getTaskActivitySeed(): TaskActivityDay[] {
  const days = getRecentWeekdays(7);
  const pattern = [
    { completed: 2, inProgress: 3, created: 2 },
    { completed: 3, inProgress: 4, created: 1 },
    { completed: 1, inProgress: 5, created: 3 },
    { completed: 4, inProgress: 3, created: 2 },
    { completed: 3, inProgress: 4, created: 1 },
    { completed: 2, inProgress: 4, created: 2 },
    { completed: 3, inProgress: 3, created: 1 },
  ];
  return days.map((iso, i) => {
    const [, m, d] = iso.split('-').map(Number);
    const sample = pattern[i % pattern.length];
    return {
      date: iso,
      label: `${d} ${MONTH_NAMES[m - 1]}`,
      ...sample,
    };
  });
}

export function getSprintVelocitySeed(): SprintVelocityPoint[] {
  return [
    { sprint: 'Sprint 18', plannedPoints: 28, completedPoints: 24 },
    { sprint: 'Sprint 19', plannedPoints: 30, completedPoints: 29 },
    { sprint: 'Sprint 20', plannedPoints: 32, completedPoints: 31 },
    { sprint: 'Sprint 21', plannedPoints: 34, completedPoints: 28 },
  ];
}

export function getQaTeamQueueSeed(): QaQueueTaskPreview[] {
  return [
    {
      id: 9101,
      taskKey: 'ERP-142',
      title: 'Verify GST invoice PDF export edge cases for zero-rate line items',
      projectCode: 'FIN-CORE',
      developerName: 'Rohan Deshmukh',
      taskType: 'FEATURE',
      priority: 'HIGH',
      status: 'QA_TESTING',
      buildTag: 'v2.14.0-rc3',
      readySince: getRelativeDateIso(-1),
    },
    {
      id: 9102,
      taskKey: 'ERP-148',
      title: 'Regression check on attendance regularization window validation (20th–25th)',
      projectCode: 'HR-OPS',
      developerName: 'Priya Nair',
      taskType: 'BUG',
      priority: 'CRITICAL',
      status: 'IN_REVIEW',
      buildTag: 'v2.14.0-rc3',
      readySince: getRelativeDateIso(0),
    },
    {
      id: 9103,
      taskKey: 'PORT-87',
      title: 'Cross-browser verification on mobile Kanban horizontal scroll',
      projectCode: 'PM-SUITE',
      developerName: 'Siddharth Rao',
      taskType: 'FEATURE',
      priority: 'MEDIUM',
      status: 'QA_TESTING',
      buildTag: 'v2.14.0-rc2',
      readySince: getRelativeDateIso(-2),
    },
  ];
}

export function getQaTestCasesSeed(): QaTestCaseItem[] {
  const stored = readJsonStorage<QaTestCaseItem[] | null>(QA_TEST_CASES_STORAGE_KEY, null);
  if (stored) return stored;

  return [
    {
      id: 'TC-101',
      suite: 'Auth & RBAC',
      title: 'Verify developer receives 403 on HR Payroll endpoints',
      taskKey: 'SEC-12',
      priority: 'CRITICAL',
      status: 'PASSED',
      lastRunAt: getRelativeTimestampIso(-90),
    },
    {
      id: 'TC-102',
      suite: 'Timesheets',
      title: 'Reject daily total log exceeding 16.00 hours per user',
      taskKey: 'TS-04',
      priority: 'HIGH',
      status: 'PASSED',
      lastRunAt: getRelativeTimestampIso(-60),
    },
    {
      id: 'TC-103',
      suite: 'Invoices PDF',
      title: 'Validate GST total matches subtotal + tax rate across multi-line draft',
      taskKey: 'INV-19',
      priority: 'HIGH',
      status: 'PENDING',
      lastRunAt: getRelativeTimestampIso(-30),
    },
    {
      id: 'TC-104',
      suite: 'Leave Accrual',
      title: 'Ensure cancelled leave restores pending balance cleanly',
      taskKey: 'LV-08',
      priority: 'MEDIUM',
      status: 'FAILED',
      lastRunAt: getRelativeTimestampIso(-15),
    },
  ];
}

export function toggleDemoQaTestCaseStatus(id: string): QaTestCaseItem[] {
  const list = getQaTestCasesSeed();
  const order: QaTestCaseItem['status'][] = ['PENDING', 'PASSED', 'FAILED'];
  const nextList = list.map((tc) => {
    if (tc.id !== id) return tc;
    const nextStatus = order[(order.indexOf(tc.status) + 1) % order.length];
    return {
      ...tc,
      status: nextStatus,
      lastRunAt: getRelativeTimestampIso(0),
    };
  });
  writeJsonStorage(QA_TEST_CASES_STORAGE_KEY, nextList);
  return nextList;
}

export function getSupportSlaSeed(): SupportSlaPolicyItem[] {
  return [
    { priority: 'CRITICAL', firstResponseMinutes: 15, resolutionHours: 4, currentCompliancePct: 96 },
    { priority: 'HIGH', firstResponseMinutes: 30, resolutionHours: 8, currentCompliancePct: 94 },
    { priority: 'MEDIUM', firstResponseMinutes: 120, resolutionHours: 24, currentCompliancePct: 98 },
    { priority: 'LOW', firstResponseMinutes: 240, resolutionHours: 72, currentCompliancePct: 100 },
  ];
}

export function getUpcomingMeetingsSeed(): UpcomingMeetingItem[] {
  return [
    {
      id: 'MTG-1',
      title: 'Daily Engineering Standup',
      date: getRelativeDateIso(0),
      timeRange: '10:30 AM – 10:45 AM',
      organizer: 'Project Management',
      channel: 'Engineering Sync',
    },
    {
      id: 'MTG-2',
      title: 'QA & Release Readiness Review',
      date: getRelativeDateIso(1),
      timeRange: '03:00 PM – 03:45 PM',
      organizer: 'QA Lead',
      channel: 'Release Channel',
    },
    {
      id: 'MTG-3',
      title: 'Client Escalation & SLA Check-in',
      date: getRelativeDateIso(2),
      timeRange: '11:30 AM – 12:15 PM',
      organizer: 'Support Desk',
      channel: 'Client Operations',
    },
  ];
}

export function getSeedNotifications(role: string): DerivedNotificationItem[] {
  return [
    {
      id: `demo-notif-${role}-1`,
      title: 'Release v2.14 Verification Window',
      message: 'Staging regression suite opens this afternoon; ensure all Review tickets are updated.',
      category: 'SYSTEM',
      to: '/tasks',
      createdAt: getRelativeTimestampIso(-42),
      isDemo: true,
    },
  ];
}
