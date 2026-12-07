import React, { useCallback, useEffect, useState } from 'react';
import {
  Loader2,
  Search,
  Shield,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  type CivicReport,
  type CivicStats,
  type CivicUser,
  type IssuePriority,
  type IssueStatus,
} from '../types/civic.ts';
import {
  adminUpdateReport,
  adminUpdateUserRole,
  deleteReport,
  fetchAdminUsers,
} from '../lib/api.ts';
import { ReportImage } from './ReportImage.tsx';
import {
  formatShortDate,
  PriorityLabel,
  StatusLabel,
} from './StatusLabel.tsx';

interface AdminConsoleProps {
  currentUser: CivicUser;
  reports: CivicReport[];
  stats: CivicStats | null;
  loadingReports: boolean;
  onRefreshData: () => Promise<void>;
  onBackToCommunity: () => void;
  onReturnToLoginSelection?: () => void;
  onAdminUnauthorized?: (message: string) => void;
}

export function AdminConsole({
  currentUser,
  reports,
  stats,
  loadingReports,
  onRefreshData,
  onBackToCommunity,
  onReturnToLoginSelection,
  onAdminUnauthorized,
}: AdminConsoleProps) {
  const [activeTab, setActiveTab] = useState<'queue' | 'members'>('queue');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const [editingReport, setEditingReport] = useState<CivicReport | null>(null);
  const [editStatus, setEditStatus] = useState<IssueStatus>('Reported');
  const [editPriority, setEditPriority] = useState<IssuePriority>('Normal');
  const [editNotes, setEditNotes] = useState('');
  const [savingReview, setSavingReview] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const [usersList, setUsersList] = useState<CivicUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [updatingRoleId, setUpdatingRoleId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    setError(null);
    try {
      const list = await fetchAdminUsers();
      setUsersList(list);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load community members.';
      if (
        onAdminUnauthorized &&
        message.toLowerCase().includes('administrator')
      ) {
        onAdminUnauthorized(message);
        return;
      }
      setError(message);
    } finally {
      setLoadingUsers(false);
    }
  }, [onAdminUnauthorized]);

  useEffect(() => {
    if (activeTab === 'members') {
      void loadUsers();
    }
  }, [activeTab, loadUsers]);

  const filteredReports = reports.filter((r) => {
    if (statusFilter !== 'All' && r.status !== statusFilter) return false;
    if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        r.title.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.reporterName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const openReviewPanel = (report: CivicReport) => {
    setEditingReport(report);
    setEditStatus(report.status);
    setEditPriority(report.priority);
    setEditNotes(report.adminNotes || '');
    setConfirmDeleteId(null);
    setError(null);
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReport) return;
    setSavingReview(true);
    setError(null);
    try {
      await adminUpdateReport(editingReport.id, {
        status: editStatus,
        priority: editPriority,
        adminNotes: editNotes,
      });
      setEditingReport(null);
      await onRefreshData();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to update report status.';
      if (
        onAdminUnauthorized &&
        message.toLowerCase().includes('administrator')
      ) {
        onAdminUnauthorized(message);
        return;
      }
      setError(message);
    } finally {
      setSavingReview(false);
    }
  };

  const handleDeleteReport = async (reportId: number) => {
    setSavingReview(true);
    setError(null);
    try {
      await deleteReport(reportId);
      setEditingReport(null);
      setConfirmDeleteId(null);
      await onRefreshData();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to delete report.';
      if (
        onAdminUnauthorized &&
        message.toLowerCase().includes('administrator')
      ) {
        onAdminUnauthorized(message);
        return;
      }
      setError(message);
    } finally {
      setSavingReview(false);
    }
  };

  const handleRoleToggle = async (targetUser: CivicUser) => {
    const nextRole = targetUser.role === 'admin' ? 'community' : 'admin';
    setUpdatingRoleId(targetUser.id);
    setError(null);
    try {
      const updated = await adminUpdateUserRole(targetUser.id, nextRole);
      setUsersList((prev) =>
        prev.map((u) => (u.id === updated.id ? updated : u))
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to update member role.';
      if (
        onAdminUnauthorized &&
        message.toLowerCase().includes('administrator')
      ) {
        onAdminUnauthorized(message);
        return;
      }
      setError(message);
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const hasDatabaseReports = Boolean(stats && stats.total > 0);

  return (
    <div className="space-y-6">
      {/* Separate Admin Workspace Header */}
      <div className="bg-blue-950 text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-teal-300">
            Administration Workspace
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-white">
            Report Review &amp; Status Management
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onReturnToLoginSelection && (
            <button
              type="button"
              onClick={onReturnToLoginSelection}
              className="px-4 py-2 text-xs font-semibold text-teal-100 bg-teal-700/80 hover:bg-teal-600 border border-teal-500/40 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Return to Login Selection
            </button>
          )}
          <button
            type="button"
            onClick={onBackToCommunity}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-700 border border-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Community Dashboard
          </button>
        </div>
      </div>

      {/* Admin Summary Strip — rendered only when actual database records exist */}
      {hasDatabaseReports && stats && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-blue-50/90 border border-blue-200 rounded-xl p-4 sm:p-5">
            <p className="text-xs font-semibold text-blue-800">New / Reported</p>
            <p className="mt-1.5 text-2xl font-bold text-blue-950 tabular-nums">
              {stats.reported}
            </p>
          </div>
          <div className="bg-teal-50/90 border border-teal-200 rounded-xl p-4 sm:p-5">
            <p className="text-xs font-semibold text-teal-800">Under Review</p>
            <p className="mt-1.5 text-2xl font-bold text-teal-950 tabular-nums">
              {stats.underReview}
            </p>
          </div>
          <div className="bg-blue-50/90 border border-blue-200 rounded-xl p-4 sm:p-5">
            <p className="text-xs font-semibold text-blue-800">In Progress</p>
            <p className="mt-1.5 text-2xl font-bold text-blue-950 tabular-nums">
              {stats.inProgress}
            </p>
          </div>
          <div className="bg-teal-50/90 border border-teal-200 rounded-xl p-4 sm:p-5">
            <p className="text-xs font-semibold text-teal-800">Resolved</p>
            <p className="mt-1.5 text-2xl font-bold text-teal-950 tabular-nums">
              {stats.resolved}
            </p>
          </div>
        </section>
      )}

      {/* Sub-navigation tabs */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="inline-flex items-center gap-1 p-1 bg-blue-50 border border-blue-200 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'queue'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-blue-900 hover:bg-blue-100'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Issue Triage Queue</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('members')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'members'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-blue-900 hover:bg-blue-100'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Member Roles</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {activeTab === 'queue' && (
        <div className="space-y-4">
          {hasDatabaseReports && (
            <div className="bg-white border border-blue-200 rounded-xl p-4 flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-blue-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter queue by ID, title, location, or reporter..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-blue-50/40 border border-blue-200 rounded-lg text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 text-sm bg-blue-50/60 border border-blue-200 rounded-lg text-blue-950 font-medium"
                  aria-label="Filter queue by status"
                >
                  <option value="All">All Statuses</option>
                  {ISSUE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-2 text-sm bg-teal-50/60 border border-teal-200 rounded-lg text-teal-950 font-medium"
                  aria-label="Filter queue by category"
                >
                  <option value="All">All Categories</option>
                  {ISSUE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Triage Table */}
          <div className="bg-white border border-blue-200 rounded-xl overflow-hidden">
            {loadingReports ? (
              <div className="p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
                <span>Loading triage queue...</span>
              </div>
            ) : filteredReports.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-600 font-medium">
                {hasDatabaseReports
                  ? 'No reports match the current triage filters.'
                  : 'No reports yet. Be the first to report an issue.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-blue-200 bg-blue-50/90 text-xs font-semibold text-blue-950">
                      <th className="py-2.5 px-4 whitespace-nowrap">ID</th>
                      <th className="py-2.5 px-4">Issue &amp; Location</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Category</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Reporter</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Priority</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                      <th className="py-2.5 px-4 text-right whitespace-nowrap">
                        Logged
                      </th>
                      <th className="py-2.5 px-4 text-right whitespace-nowrap">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-blue-100/80 text-sm">
                    {filteredReports.map((report) => (
                      <tr
                        key={report.id}
                        className="hover:bg-blue-50/40 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-blue-700 tabular-nums whitespace-nowrap">
                          {report.code}
                        </td>
                        <td className="py-3 px-4 max-w-xs">
                          <p className="font-medium text-slate-900 truncate">
                            {report.title}
                          </p>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {report.location}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-teal-700 whitespace-nowrap">
                          {report.category}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {report.reporterName}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <PriorityLabel priority={report.priority} />
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <StatusLabel status={report.status} />
                        </td>
                        <td className="py-3 px-4 text-right text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatShortDate(report.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openReviewPanel(report)}
                            className="px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'members' && (
        <div className="bg-white border border-blue-200 rounded-xl overflow-hidden">
          {loadingUsers ? (
            <div className="p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
              <span>Loading member directory...</span>
            </div>
          ) : usersList.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No signed-in members registered yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-blue-200 bg-blue-50/90 text-xs font-semibold text-blue-950">
                    <th className="py-2.5 px-4">Member</th>
                    <th className="py-2.5 px-4">Email</th>
                    <th className="py-2.5 px-4">Neighborhood</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Role</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">
                      Joined
                    </th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">
                      Permissions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-blue-100/80 text-sm">
                  {usersList.map((member) => {
                    const isSelf = member.id === currentUser.id;
                    return (
                      <tr key={member.id} className="hover:bg-blue-50/40">
                        <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {member.displayName}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {member.email}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                          {member.neighborhood || '—'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-semibold ${
                              member.role === 'admin'
                                ? 'text-blue-700'
                                : 'text-teal-700'
                            }`}
                          >
                            {member.role === 'admin' && (
                              <Shield className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {member.role === 'admin'
                                ? 'Administrator'
                                : 'Community User'}
                            </span>
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatShortDate(member.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isSelf ? (
                            <span className="text-xs text-slate-400">
                              Current Session
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={updatingRoleId === member.id}
                              onClick={() => handleRoleToggle(member)}
                              className="px-3 py-1.5 text-xs font-semibold border border-blue-200 rounded-md text-blue-800 bg-blue-50 hover:bg-blue-100 disabled:opacity-50 transition-colors"
                            >
                              {updatingRoleId === member.id
                                ? 'Updating...'
                                : member.role === 'admin'
                                ? 'Set Community'
                                : 'Make Admin'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Admin Review & Status Update Modal */}
      {editingReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-blue-950/45 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-review-title"
        >
          <div className="bg-white border border-blue-200 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-lg">
            <div className="sticky top-0 z-10 bg-blue-50/90 backdrop-blur-xs border-b border-blue-200 px-5 py-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-semibold text-blue-700">
                  {editingReport.code}
                </p>
                <h3
                  id="admin-review-title"
                  className="text-base font-bold text-blue-950"
                >
                  Review &amp; Update Status
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingReport(null)}
                className="p-1.5 rounded-lg text-blue-800 hover:text-blue-950 hover:bg-blue-100"
                aria-label="Close review modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ReportImage
              src={editingReport.photoUrl}
              alt={editingReport.title}
              category={editingReport.category}
            />

            <form onSubmit={handleSaveReview} className="p-5 space-y-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {editingReport.title}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  <span className="font-semibold text-teal-700">
                    {editingReport.category}
                  </span>{' '}
                  · {editingReport.location} · Reported by{' '}
                  {editingReport.reporterName}
                </p>
                <p className="mt-2.5 text-sm text-slate-700 leading-relaxed">
                  {editingReport.description}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-blue-100">
                <div>
                  <label
                    htmlFor="admin-status"
                    className="block text-xs font-semibold text-blue-950 mb-1.5"
                  >
                    Workflow Status
                  </label>
                  <select
                    id="admin-status"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as IssueStatus)}
                    className="w-full px-3 py-2 text-sm bg-white border border-blue-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
                  >
                    {ISSUE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-priority"
                    className="block text-xs font-semibold text-blue-950 mb-1.5"
                  >
                    Priority
                  </label>
                  <select
                    id="admin-priority"
                    value={editPriority}
                    onChange={(e) =>
                      setEditPriority(e.target.value as IssuePriority)
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-blue-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
                  >
                    {ISSUE_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-notes"
                  className="block text-xs font-semibold text-blue-950 mb-1.5"
                >
                  Public Update Note
                </label>
                <textarea
                  id="admin-notes"
                  rows={3}
                  maxLength={1000}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Share inspection findings, scheduled work details, or resolution summary..."
                  className="w-full px-3 py-2 text-sm bg-white border border-blue-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="pt-3 border-t border-blue-100 flex items-center justify-between gap-3 flex-wrap">
                {confirmDeleteId !== editingReport.id ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(editingReport.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-800"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Report</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={savingReview}
                      onClick={() => handleDeleteReport(editingReport.id)}
                      className="px-3 py-1.5 text-xs font-semibold bg-red-600 text-white rounded-md hover:bg-red-700"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => setEditingReport(null)}
                    className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingReview}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg"
                  >
                    {savingReview && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>Save Status Update</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
