import type { TaskPriority, TaskStatus, TaskType } from '../types/erp';

export interface TaskCommentItem {
  id: number;
  taskId: number;
  authorName: string;
  authorCode: string;
  authorRole: string;
  body: string;
  createdAt: string;
}

export interface TaskActivityDay {
  date: string;
  label: string;
  completed: number;
  inProgress: number;
  created: number;
}

export interface SprintVelocityPoint {
  sprint: string;
  plannedPoints: number;
  completedPoints: number;
}

export interface QaQueueTaskPreview {
  id: number;
  taskKey: string;
  title: string;
  projectCode: string;
  developerName: string;
  taskType: TaskType;
  priority: TaskPriority;
  status: TaskStatus;
  buildTag: string;
  readySince: string;
}

export interface QaTestCaseItem {
  id: string;
  suite: string;
  title: string;
  taskKey: string;
  priority: TaskPriority;
  status: 'PASSED' | 'FAILED' | 'PENDING';
  lastRunAt: string;
}

export interface SupportSlaPolicyItem {
  priority: TaskPriority;
  firstResponseMinutes: number;
  resolutionHours: number;
  currentCompliancePct: number;
}

export interface UpcomingMeetingItem {
  id: string;
  title: string;
  date: string;
  timeRange: string;
  organizer: string;
  channel: string;
}

export interface DerivedNotificationItem {
  id: string;
  title: string;
  message: string;
  category: 'TASK' | 'LEAVE' | 'ATTENDANCE' | 'INVOICE' | 'ANNOUNCEMENT' | 'HOLIDAY' | 'SYSTEM';
  to: string;
  createdAt: string;
  isDemo?: boolean;
}
