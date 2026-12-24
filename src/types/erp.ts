export type ClientStatus = 'PROSPECT' | 'ACTIVE' | 'ON_HOLD' | 'INACTIVE';
export type ProjectStatus = 'PROPOSED' | 'IN_PROGRESS' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';
export type BillingType = 'FIXED_PRICE' | 'TIME_AND_MATERIAL' | 'RETAINER';
export type TaskType = 'FEATURE' | 'BUG' | 'SUPPORT_TICKET' | 'INFRA_DEVOPS';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'QA_TESTING' | 'DONE' | 'BLOCKED';
export type LeaveType = 'CASUAL' | 'SICK' | 'EARNED' | 'UNPAID';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type LeaveAccrualMode = 'MONTHLY' | 'ANNUAL_UPFRONT';
export type InvoiceStatus = 'DRAFT' | 'ISSUED' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'CANCELLED';
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'INTERN' | 'CONTRACT';
export type HolidayType = 'PUBLIC' | 'COMPANY' | 'OPTIONAL';
export type WorkMode = 'OFFICE' | 'WFH' | 'HYBRID';
export type AttendanceStatus = 'PRESENT' | 'HALF_DAY' | 'ON_LEAVE' | 'ABSENT';
export type RegularizationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type PayrollStatus = 'GENERATED' | 'PAID';
export type AnnouncementCategory = 'GENERAL' | 'POLICY' | 'EVENT' | 'URGENT';
export type HrDocumentType =
  | 'OFFER_LETTER'
  | 'ID_PROOF'
  | 'PAN_CARD'
  | 'EXPERIENCE_LETTER'
  | 'ONBOARDING_DOC'
  | 'OTHER';
export type QaTestCaseStatus = 'PENDING' | 'PASSED' | 'FAILED';
export type OnboardingStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED';
export type MeetingType =
  | 'STANDUP'
  | 'SPRINT_REVIEW'
  | 'CLIENT_SYNC'
  | 'COMPANY_EVENT'
  | 'ONE_ON_ONE'
  | 'OTHER';
export type WebsiteLeadStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'QUALIFIED'
  | 'CONVERTED'
  | 'SPAM'
  | 'ARCHIVED';

export interface ApiResponse<T> {
  success: boolean;
  status: number;
  message: string;
  data: T;
  traceId?: string;
  timestamp?: string;
  error?: string;
  path?: string;
}

export interface PageMeta {
  size: number;
  number: number;
  totalElements: number;
  totalPages: number;
}

export interface PageResponse<T> {
  content: T[];
  page: PageMeta;
}

export interface UserSummary {
  id: number;
  employeeCode: string;
  fullName: string;
  email: string;
  roles: string[];
  permissions: string[];
}

export interface AuthResponse {
  accessToken: string | null;
  refreshToken: string | null;
  tokenType: string | null;
  expiresInMs: number | null;
  otpRequired?: boolean;
  challengeToken?: string | null;
  otpExpiresInSeconds?: number | null;
  maskedEmail?: string | null;
  user: UserSummary | null;
}

export interface UserResponse {
  id: number;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string | null;
  designation: string | null;
  departmentCode: string | null;
  departmentName: string | null;
  branch?: string | null;
  joiningDate: string | null;
  exitDate: string | null;
  employmentType: EmploymentType;
  reportingManagerId: number | null;
  reportingManagerName: string | null;
  monthlySalary: number | null;
  active: boolean;
  locked: boolean;
  lastLoginAt: string | null;
  roles: string[];
  permissions: string[];
  createdAt: string;
}

export interface RoleResponse {
  id: number;
  name: string;
  description: string | null;
  systemRole: boolean;
  permissions: string[];
}

export interface Department {
  id: number;
  code: string;
  name: string;
  description: string | null;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
}

export interface Permission {
  id: number;
  name: string;
  module: string;
  description: string | null;
}

export interface AuditLog {
  id: number;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValue: string | null;
  newValue: string | null;
  ipAddress: string | null;
  traceId: string | null;
  createdAt: string;
}

export interface ClientResponse {
  id: number;
  clientCode: string;
  companyName: string;
  industry: string | null;
  gstTaxId: string | null;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string | null;
  billingAddress: string | null;
  status: ClientStatus;
  showOnPortfolio?: boolean;
  logoUrl?: string | null;
  websiteUrl?: string | null;
  displayOrder?: number;
  createdAt: string;
  createdBy: string;
}

export interface ProjectResponse {
  id: number;
  projectCode: string;
  name: string;
  description: string | null;
  clientId: number;
  clientName: string;
  projectManagerId: number;
  projectManagerName: string;
  billingType: BillingType;
  budgetAmount: number | null;
  invoicedAmount?: number | null;
  paidAmount?: number | null;
  currency: string;
  startDate: string | null;
  targetEndDate: string | null;
  status: ProjectStatus;
  showOnPortfolio?: boolean;
  publicSummary?: string | null;
  techStack?: string | null;
  thumbnailUrl?: string | null;
  caseStudyUrl?: string | null;
  displayOrder?: number;
  createdAt: string;
  createdBy: string;
}

export interface TaskResponse {
  id: number;
  taskKey: string;
  title: string;
  description: string | null;
  projectId: number;
  projectCode: string;
  assigneeId: number | null;
  assigneeName: string | null;
  taskType: TaskType;
  priority: TaskPriority;
  status: TaskStatus;
  estimatedHours: number | null;
  loggedHours: number;
  dueDate: string | null;
  sprintId?: number | null;
  sprintName?: string | null;
  storyPoints?: number | null;
  createdAt: string;
  updatedAt?: string | null;
  updatedBy: string | null;
}

export interface LeaveResponse {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: LeaveStatus;
  reviewedByName: string | null;
  reviewerRemark: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface LeaveBalanceResponse {
  year: number;
  policyName: string;
  accrualMode: LeaveAccrualMode;
  annualQuota: number;
  monthlyAccrualDays: number;
  openingBalance: number;
  accruedDays: number;
  adjustedDays: number;
  usedDays: number;
  pendingDays: number;
  availableDays: number;
  unpaidDays: number;
}

export interface LeavePolicyResponse {
  id: number;
  policyName: string;
  accrualMode: LeaveAccrualMode;
  monthlyAccrualDays: number;
  annualQuota: number;
  maxCarryForward: number;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface TimesheetResponse {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  projectId: number;
  projectCode: string;
  taskId: number;
  taskKey: string;
  taskTitle: string;
  workDate: string;
  hoursLogged: number;
  billable: boolean;
  workSummary: string;
  createdAt: string;
}

export interface InvoiceLineItemResponse {
  id: number;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface InvoiceResponse {
  id: number;
  invoiceNumber: string;
  clientId: number;
  clientName: string;
  clientGstTaxId: string | null;
  projectId: number;
  projectCode: string;
  projectName: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  subtotalAmount: number;
  gstRate: number;
  gstAmount: number;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  status: InvoiceStatus;
  notes: string | null;
  items: InvoiceLineItemResponse[];
  createdAt: string;
  createdBy: string;
}

export interface InvoicePaymentResponse {
  id: number;
  invoiceId: number;
  invoiceNumber: string;
  amountPaid: number;
  paymentReference: string | null;
  recordedBy: string;
  paidAt: string;
}

export interface PreviousMonthSummary {
  month: string;
  activeEmployees: number | null;
  activeClients: number | null;
  activeProjects: number | null;
  tasksCreated: number | null;
  tasksCompleted: number | null;
  totalBilledAmount: number | null;
  totalCollectedAmount: number | null;
  totalLoggedHours: number | null;
  billableLoggedHours: number | null;
  myLoggedHours: number | null;
}

export interface DashboardSummaryResponse {
  activeEmployees: number | null;
  activeClients: number | null;
  totalProjects: number | null;
  activeProjects: number | null;
  openTasks: number | null;
  blockedTasks: number | null;
  pendingLeaveRequests: number | null;
  totalInvoices: number | null;
  overdueInvoices: number | null;
  totalBilledAmount: number | null;
  totalCollectedAmount: number | null;
  totalOutstandingAmount: number | null;
  totalLoggedHours: number | null;
  billableLoggedHours: number | null;
  myAssignedProjects: number | null;
  myOpenTasks: number | null;
  myBlockedTasks: number | null;
  myLoggedHours: number | null;
  myPendingLeaveRequests: number | null;
  myAvailableLeaveDays: number | null;
  selectedMonth?: string | null;
  comparisonMonth?: string | null;
  previousMonth?: PreviousMonthSummary | null;
}

export interface HolidayResponse {
  id: number;
  holidayDate: string;
  name: string;
  holidayType: HolidayType;
  description: string | null;
}

export interface AttendanceResponse {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  departmentCode?: string | null;
  departmentName?: string | null;
  workDate: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  workMode: WorkMode;
  status: AttendanceStatus;
  workHours: number;
  lateArrival?: boolean | null;
  overtimeHours?: number | null;
  notes: string | null;
  markedBy?: string | null;
  updatedAt?: string | null;
}

export interface AttendanceRegularizationResponse {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  workDate: string;
  requestedStatus: AttendanceStatus;
  requestedWorkMode: WorkMode;
  requestedHours: number;
  reason: string;
  status: RegularizationStatus;
  reviewedByName: string | null;
  reviewerRemark: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface PayrollResponse {
  id: number;
  slipNumber: string;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  designation: string | null;
  payYear: number;
  payMonth: number;
  workingDays: number;
  presentDays: number;
  unpaidLeaveDays: number;
  basicSalary: number;
  hraAmount: number;
  specialAllowance: number;
  grossSalary: number;
  pfDeduction: number;
  professionalTax: number;
  unpaidLeaveDeduction: number;
  netSalary: number;
  currency: string;
  status: PayrollStatus;
  paidAt: string | null;
  paymentReference: string | null;
  createdAt: string;
}

export interface AnnouncementResponse {
  id: number;
  title: string;
  category: AnnouncementCategory;
  content: string;
  pinned: boolean;
  createdBy: string;
  createdAt: string;
}

export interface HrDocumentResponse {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  docType: HrDocumentType;
  title: string;
  documentUrl: string | null;
  fileName?: string | null;
  contentType?: string | null;
  fileSize?: number | null;
  hasFile?: boolean;
  referenceCode: string | null;
  verified: boolean;
  verifiedBy: string | null;
  verifiedAt: string | null;
  notes: string | null;
  createdAt: string;
}

export interface NotificationResponse {
  id: number;
  type: string;
  title: string;
  message: string;
  linkPath: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface TaskCommentResponse {
  id: number;
  taskId: number;
  authorId: number;
  authorName: string;
  authorEmployeeCode: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskActivityDayResponse {
  date: string;
  created: number;
  inProgress: number;
  completed: number;
}

export interface QaTestCaseResponse {
  id: number;
  taskId: number;
  taskKey: string;
  taskTitle: string;
  title: string;
  description: string | null;
  status: QaTestCaseStatus;
  executedById: number | null;
  executedByName: string | null;
  executedAt: string | null;
  createdAt: string;
}

export interface SupportSlaPolicyResponse {
  id: number;
  priority: TaskPriority;
  firstResponseMinutes: number;
  resolutionHours: number;
  targetCompliancePercent: number;
  actualCompliancePercent: number;
  totalTickets: number;
  breachedTickets: number;
}

export interface SprintVelocityResponse {
  id: number;
  projectId: number;
  projectCode: string;
  sprintName: string;
  startDate: string;
  endDate: string;
  plannedPoints: number;
  completedPoints: number;
  status: string;
}

export interface MeetingResponse {
  id: number;
  title: string;
  meetingType: MeetingType;
  startTime: string;
  endTime: string;
  projectId: number | null;
  projectName: string | null;
  organizerId: number;
  organizerName: string;
  meetingLink: string | null;
  notes: string | null;
}

export interface MonthlyPayrollTrend {
  year: number;
  month: number;
  periodLabel: string;
  slipCount: number;
  paidCount: number;
  totalGrossSalary: number;
  totalNetSalary: number;
}

export interface PayrollCostBreakdownItem {
  name: string;
  employeeCount: number;
  totalGrossSalary: number;
  totalNetSalary: number;
}

export interface PayrollSummaryResponse {
  year: number;
  month: number;
  months: number;
  totalSlips: number;
  paidSlips: number;
  totalGrossSalary: number;
  totalNetSalary: number;
  totalDeductions: number;
  monthlyTrend: MonthlyPayrollTrend[];
  byBranch: PayrollCostBreakdownItem[];
  byDepartment: PayrollCostBreakdownItem[];
}

export interface OnboardingTaskResponse {
  id: number;
  userId: number;
  employeeCode: string;
  employeeName: string;
  title: string;
  category: string | null;
  status: OnboardingStatus;
  dueDate: string | null;
  completedAt: string | null;
  notes: string | null;
  createdAt: string;
}

export interface WebsiteLeadResponse {
  id: number;
  referenceCode: string;
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string | null;
  industry: string | null;
  projectSummary: string;
  source: string;
  status: WebsiteLeadStatus;
  internalNotes: string | null;
  convertedClientId: number | null;
  convertedClientCode: string | null;
  convertedAt: string | null;
  convertedBy: string | null;
  createdAt: string;
  updatedAt: string;
}
