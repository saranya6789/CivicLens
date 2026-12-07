import { auth } from './firebase.ts';
import type {
  CivicReport,
  CivicReportDetail,
  CivicStats,
  CivicUser,
  IssuePriority,
  IssueStatus,
} from '../types/civic.ts';

async function getAuthHeaders(optional = false): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    if (optional) return {};
    throw new Error('Please sign in to continue.');
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
  };
}

async function handleResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchCurrentUser(): Promise<CivicUser> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/me', { headers, cache: 'no-store' });
  const data = await handleResponse<{ user: CivicUser }>(res);
  return data.user;
}

export async function updateProfile(payload: {
  displayName: string;
  neighborhood: string;
}): Promise<CivicUser> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/me', {
    method: 'PATCH',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  const data = await handleResponse<{ user: CivicUser }>(res);
  return data.user;
}

export async function fetchStats(): Promise<CivicStats> {
  const res = await fetch('/api/stats', { cache: 'no-store' });
  return handleResponse<CivicStats>(res);
}

export async function fetchMyStats(): Promise<CivicStats> {
  const headers = await getAuthHeaders(false);
  const res = await fetch('/api/stats/mine', { headers, cache: 'no-store' });
  return handleResponse<CivicStats>(res);
}

export async function fetchReports(params: {
  search?: string;
  category?: string;
  status?: string;
  mine?: boolean;
}): Promise<CivicReport[]> {
  if (params.mine) {
    return fetchMyReports(params);
  }
  const headers = await getAuthHeaders(true);
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.category && params.category !== 'All') {
    query.set('category', params.category);
  }
  if (params.status && params.status !== 'All') {
    query.set('status', params.status);
  }
  const qs = query.toString();
  const res = await fetch(`/api/reports${qs ? `?${qs}` : ''}`, {
    headers,
    cache: 'no-store',
  });
  const data = await handleResponse<{ reports: CivicReport[] }>(res);
  return data.reports;
}

export async function fetchMyReports(params: {
  search?: string;
  category?: string;
  status?: string;
}): Promise<CivicReport[]> {
  const headers = await getAuthHeaders(false);
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.category && params.category !== 'All') {
    query.set('category', params.category);
  }
  if (params.status && params.status !== 'All') {
    query.set('status', params.status);
  }
  const qs = query.toString();
  const res = await fetch(`/api/reports/mine${qs ? `?${qs}` : ''}`, {
    headers,
    cache: 'no-store',
  });
  const data = await handleResponse<{ reports: CivicReport[] }>(res);
  return data.reports;
}

export async function fetchAdminReports(params?: {
  search?: string;
  category?: string;
  status?: string;
}): Promise<CivicReport[]> {
  const headers = await getAuthHeaders(false);
  const query = new URLSearchParams();
  if (params?.search) query.set('search', params.search);
  if (params?.category && params.category !== 'All') {
    query.set('category', params.category);
  }
  if (params?.status && params.status !== 'All') {
    query.set('status', params.status);
  }
  const qs = query.toString();
  const res = await fetch(`/api/admin/reports${qs ? `?${qs}` : ''}`, {
    headers,
    cache: 'no-store',
  });
  const data = await handleResponse<{ reports: CivicReport[] }>(res);
  return data.reports;
}

export async function fetchReportDetail(
  reportId: number,
  options?: { mine?: boolean }
): Promise<CivicReportDetail> {
  const isMine = Boolean(options?.mine);
  const headers = await getAuthHeaders(!isMine);
  const url = isMine
    ? `/api/reports/mine/${reportId}`
    : `/api/reports/${reportId}`;
  const res = await fetch(url, { headers, cache: 'no-store' });
  const data = await handleResponse<{ report: CivicReportDetail }>(res);
  return data.report;
}

export async function submitReport(formData: FormData): Promise<CivicReport> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/reports', {
    method: 'POST',
    headers,
    body: formData,
    cache: 'no-store',
  });
  const data = await handleResponse<{ report: CivicReport }>(res);
  return data.report;
}

export async function toggleConfirmation(
  reportId: number
): Promise<{ confirmed: boolean; confirmationsCount: number }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/reports/${reportId}/confirm`, {
    method: 'POST',
    headers,
    cache: 'no-store',
  });
  return handleResponse<{ confirmed: boolean; confirmationsCount: number }>(res);
}

export async function deleteReport(reportId: number): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/reports/${reportId}`, {
    method: 'DELETE',
    headers,
    cache: 'no-store',
  });
  await handleResponse<{ deleted: boolean }>(res);
}

export async function adminUpdateReport(
  reportId: number,
  payload: {
    status: IssueStatus;
    priority?: IssuePriority;
    adminNotes?: string;
  }
): Promise<CivicReport> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/admin/reports/${reportId}`, {
    method: 'PATCH',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  const data = await handleResponse<{ report: CivicReport }>(res);
  return data.report;
}

export async function verifyAdminAccess(): Promise<{
  verified: boolean;
  user: CivicUser;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/admin/verify', {
    headers,
    cache: 'no-store',
  });
  return handleResponse<{ verified: boolean; user: CivicUser }>(res);
}

export async function fetchAdminUsers(): Promise<CivicUser[]> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/admin/users', {
    headers,
    cache: 'no-store',
  });
  const data = await handleResponse<{ users: CivicUser[] }>(res);
  return data.users;
}

export async function adminUpdateUserRole(
  userId: number,
  role: 'community' | 'admin'
): Promise<CivicUser> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/admin/users/${userId}/role`, {
    method: 'PATCH',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ role }),
    cache: 'no-store',
  });
  const data = await handleResponse<{ user: CivicUser }>(res);
  return data.user;
}
