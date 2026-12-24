import type {
  AnnouncementCategory,
  AttendanceStatus,
  BillingType,
  ClientStatus,
  EmploymentType,
  HolidayType,
  HrDocumentType,
  InvoiceStatus,
  LeaveAccrualMode,
  LeaveStatus,
  LeaveType,
  MeetingType,
  OnboardingStatus,
  PayrollStatus,
  ProjectStatus,
  QaTestCaseStatus,
  RegularizationStatus,
  TaskPriority,
  TaskStatus,
  TaskType,
  WebsiteLeadStatus,
  WorkMode,
} from '../types/erp';

export const CLIENT_STATUSES: ClientStatus[] = ['PROSPECT', 'ACTIVE', 'ON_HOLD', 'INACTIVE'];

export const PROJECT_STATUSES: ProjectStatus[] = [
  'PROPOSED',
  'IN_PROGRESS',
  'ON_HOLD',
  'COMPLETED',
  'CANCELLED',
];

export const BILLING_TYPES: BillingType[] = ['FIXED_PRICE', 'TIME_AND_MATERIAL', 'RETAINER'];

export const TASK_TYPES: TaskType[] = ['FEATURE', 'BUG', 'SUPPORT_TICKET', 'INFRA_DEVOPS'];
export const TASK_PRIORITIES: TaskPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
export const TASK_STATUSES: TaskStatus[] = [
  'TODO',
  'IN_PROGRESS',
  'IN_REVIEW',
  'QA_TESTING',
  'DONE',
  'BLOCKED',
];

export const LEAVE_TYPES: LeaveType[] = ['CASUAL', 'SICK', 'EARNED', 'UNPAID'];
export const LEAVE_STATUSES: LeaveStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'];
export const LEAVE_ACCRUAL_MODES: LeaveAccrualMode[] = ['MONTHLY', 'ANNUAL_UPFRONT'];

export const INVOICE_STATUSES: InvoiceStatus[] = [
  'DRAFT',
  'ISSUED',
  'PARTIALLY_PAID',
  'PAID',
  'OVERDUE',
  'CANCELLED',
];

export const EMPLOYMENT_TYPES: EmploymentType[] = ['FULL_TIME', 'PART_TIME', 'INTERN', 'CONTRACT'];
export const HOLIDAY_TYPES: HolidayType[] = ['PUBLIC', 'COMPANY', 'OPTIONAL'];
export const WORK_MODES: WorkMode[] = ['OFFICE', 'WFH', 'HYBRID'];
export const ATTENDANCE_STATUSES: AttendanceStatus[] = ['PRESENT', 'HALF_DAY', 'ON_LEAVE', 'ABSENT'];
export const REGULARIZATION_STATUSES: RegularizationStatus[] = ['PENDING', 'APPROVED', 'REJECTED'];
export const PAYROLL_STATUSES: PayrollStatus[] = ['GENERATED', 'PAID'];
export const ANNOUNCEMENT_CATEGORIES: AnnouncementCategory[] = [
  'GENERAL',
  'POLICY',
  'EVENT',
  'URGENT',
];

export const HR_DOCUMENT_TYPES: HrDocumentType[] = [
  'OFFER_LETTER',
  'ID_PROOF',
  'PAN_CARD',
  'EXPERIENCE_LETTER',
  'ONBOARDING_DOC',
  'OTHER',
];

export const QA_TEST_CASE_STATUSES: QaTestCaseStatus[] = ['PENDING', 'PASSED', 'FAILED'];
export const ONBOARDING_STATUSES: OnboardingStatus[] = [
  'PENDING',
  'IN_PROGRESS',
  'COMPLETED',
  'SKIPPED',
];
export const MEETING_TYPES: MeetingType[] = [
  'STANDUP',
  'SPRINT_REVIEW',
  'CLIENT_SYNC',
  'COMPANY_EVENT',
  'ONE_ON_ONE',
  'OTHER',
];
export const WEBSITE_LEAD_STATUSES: WebsiteLeadStatus[] = [
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'CONVERTED',
  'SPAM',
  'ARCHIVED',
];

export const AUDIT_ENTITY_TYPES = [
  'USER',
  'ROLE',
  'DEPARTMENT',
  'CLIENT',
  'PROJECT',
  'INVOICE',
  'LEAVE_REQUEST',
  'LEAVE_POLICY',
  'EMPLOYEE_LEAVE_BALANCE',
  'HOLIDAY',
  'ATTENDANCE',
  'ATTENDANCE_REGULARIZATION',
  'PAYROLL',
  'HR_ANNOUNCEMENT',
  'HR_DOCUMENT',
] as const;

export const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function formatEnumLabel(value: string): string {
  return value.replace(/_/g, ' ');
}

