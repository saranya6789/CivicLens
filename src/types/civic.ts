export const ISSUE_CATEGORIES = [
  'Pothole',
  'Broken Streetlight',
  'Garbage Accumulation',
  'Water Leakage',
  'Damaged Public Facility',
  'Other',
] as const;

export const ISSUE_STATUSES = [
  'Reported',
  'Under Review',
  'In Progress',
  'Resolved',
] as const;

export const ISSUE_PRIORITIES = ['Low', 'Normal', 'High'] as const;

export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];
export type IssueStatus = (typeof ISSUE_STATUSES)[number];
export type IssuePriority = (typeof ISSUE_PRIORITIES)[number];

export interface CivicUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  neighborhood: string;
  role: 'community' | 'admin';
  createdAt: string;
}

export interface CivicReport {
  id: number;
  code: string;
  userId: number | null;
  isOwner?: boolean;
  reporterName: string;
  title: string;
  category: IssueCategory | string;
  location: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  photoUrl: string | null;
  adminNotes: string | null;
  confirmationsCount: number;
  viewerConfirmed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StatusHistoryEntry {
  id: number;
  reportId: number;
  status: IssueStatus;
  note: string | null;
  changedByName: string;
  changedByUid: string | null;
  createdAt: string;
}

export interface CivicReportDetail extends CivicReport {
  history: StatusHistoryEntry[];
}

export interface CivicStats {
  total: number;
  reported: number;
  underReview: number;
  inProgress: number;
  resolved: number;
  byCategory: Record<string, number>;
}
