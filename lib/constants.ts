export const ROLES = ["HR", "LEAD", "INTERN", "CEO"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  HR: "HR",
  LEAD: "Project Lead",
  INTERN: "Intern",
  CEO: "CEO",
};

export const INTERN_STATUSES = ["ACTIVE", "COMPLETED", "TERMINATED"] as const;
export type InternStatus = (typeof INTERN_STATUSES)[number];
export const INTERN_STATUS_LABEL: Record<InternStatus, string> = {
  ACTIVE: "Active",
  COMPLETED: "Completed",
  TERMINATED: "Terminated / Left",
};
const INTERN_STATUS_TONE: Record<InternStatus, string> = {
  ACTIVE: "success",
  COMPLETED: "info",
  TERMINATED: "neutral",
};
export function internStatusTone(status: string) {
  return INTERN_STATUS_TONE[status as InternStatus] ?? "neutral";
}

export const PROJECT_STATUSES = ["NOT_STARTED", "IN_PROGRESS", "ON_HOLD", "COMPLETED"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  NOT_STARTED: "Not Started",
  IN_PROGRESS: "In Progress",
  ON_HOLD: "On Hold",
  COMPLETED: "Completed",
};
const PROJECT_STATUS_TONE: Record<ProjectStatus, string> = {
  NOT_STARTED: "neutral",
  IN_PROGRESS: "info",
  ON_HOLD: "warning",
  COMPLETED: "success",
};
export function projectStatusTone(status: string) {
  return PROJECT_STATUS_TONE[status as ProjectStatus] ?? "neutral";
}

export const PROJECT_NATURES = ["RESEARCH", "DEVELOPMENT"] as const;
export type ProjectNature = (typeof PROJECT_NATURES)[number];
export const PROJECT_NATURE_LABEL: Record<ProjectNature, string> = {
  RESEARCH: "Research-based",
  DEVELOPMENT: "Development-based",
};

export const PROJECT_TYPES = ["INDEPENDENT", "SHARED"] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];
export const PROJECT_TYPE_LABEL: Record<ProjectType, string> = {
  INDEPENDENT: "Independent",
  SHARED: "Shared",
};

export const TASK_STATUSES = ["TODO", "IN_PROGRESS", "BLOCKED", "DONE"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  BLOCKED: "Blocked",
  DONE: "Done",
};
const TASK_STATUS_TONE: Record<TaskStatus, string> = {
  TODO: "neutral",
  IN_PROGRESS: "info",
  BLOCKED: "danger",
  DONE: "success",
};
export function taskStatusTone(status: string) {
  return TASK_STATUS_TONE[status as TaskStatus] ?? "neutral";
}

export const ATTENDANCE_STATUSES = ["PRESENT", "ABSENT", "LEAVE"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];
export const ATTENDANCE_STATUS_LABEL: Record<AttendanceStatus, string> = {
  PRESENT: "Present",
  ABSENT: "Absent",
  LEAVE: "Leave",
};

export const LEAVE_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];
export const LEAVE_STATUS_LABEL: Record<LeaveStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};
const LEAVE_STATUS_TONE: Record<LeaveStatus, string> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
};
export function leaveStatusTone(status: string) {
  return LEAVE_STATUS_TONE[status as LeaveStatus] ?? "neutral";
}

export const ENGAGEMENTS = ["FULL_TIME", "PART_TIME"] as const;
export type Engagement = (typeof ENGAGEMENTS)[number];
export const ENGAGEMENT_LABEL: Record<Engagement, string> = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
};

export const REVIEW_PERIODS = ["MONTHLY", "COMPLETION"] as const;
export type ReviewPeriod = (typeof REVIEW_PERIODS)[number];
export const REVIEW_PERIOD_LABEL: Record<ReviewPeriod, string> = {
  MONTHLY: "Monthly",
  COMPLETION: "Completion",
};

export const SCORE_CRITERIA = [
  { key: "quality", label: "Task quality" },
  { key: "timeliness", label: "Timeliness" },
  { key: "communication", label: "Communication" },
  { key: "initiative", label: "Initiative" },
  { key: "attendance", label: "Attendance" },
] as const;
export type ScoreCriterion = (typeof SCORE_CRITERIA)[number]["key"];

export const NOTIFICATION_TYPES = [
  "TASK_DUE_SOON",
  "TASK_OVERDUE",
  "PROJECT_OVERDUE",
  "INTERNSHIP_ENDING",
  "ATTENDANCE_MISSING",
  "LEAVE_SUBMITTED",
  "LEAVE_DECIDED",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_LABEL: Record<NotificationType, string> = {
  TASK_DUE_SOON: "Task due soon",
  TASK_OVERDUE: "Task overdue",
  PROJECT_OVERDUE: "Project overdue",
  INTERNSHIP_ENDING: "Internship ending soon",
  ATTENDANCE_MISSING: "Attendance missing",
  LEAVE_SUBMITTED: "Leave submitted",
  LEAVE_DECIDED: "Leave decided",
};
