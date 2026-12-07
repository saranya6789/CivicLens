import { useEffect, useState } from 'react';
import {
  Check,
  Loader2,
  MapPin,
  ThumbsUp,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  ISSUE_STATUSES,
  type CivicReportDetail,
  type CivicUser,
} from '../types/civic.ts';
import {
  deleteReport,
  fetchReportDetail,
  toggleConfirmation,
} from '../lib/api.ts';
import { ReportImage } from './ReportImage.tsx';
import {
  formatShortDate,
  PriorityLabel,
  StatusLabel,
} from './StatusLabel.tsx';

interface ReportDetailModalProps {
  reportId: number | null;
  mineOnly?: boolean;
  user: CivicUser | null;
  onClose: () => void;
  onSignIn: () => Promise<CivicUser | null>;
  onUpdated: () => void;
  onDeleted: () => void;
}

export function ReportDetailModal({
  reportId,
  mineOnly = false,
  user,
  onClose,
  onSignIn,
  onUpdated,
  onDeleted,
}: ReportDetailModalProps) {
  const [detail, setDetail] = useState<CivicReportDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [togglingConfirm, setTogglingConfirm] = useState(false);

  useEffect(() => {
    if (reportId === null) {
      setDetail(null);
      setConfirmingDelete(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setConfirmingDelete(false);

    fetchReportDetail(reportId, { mine: mineOnly })
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Unable to load report.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reportId, mineOnly]);

  if (reportId === null) return null;

  const isCreator = Boolean(
    detail && user && (detail.isOwner || detail.userId === user.id)
  );
  const canDelete = Boolean(
    detail &&
      user &&
      (user.role === 'admin' || (isCreator && detail.status === 'Reported'))
  );

  const currentStageIndex = detail
    ? ISSUE_STATUSES.indexOf(detail.status)
    : 0;

  const handleConfirmToggle = async () => {
    if (!detail) return;
    if (!user) {
      await onSignIn();
      return;
    }
    setTogglingConfirm(true);
    try {
      const res = await toggleConfirmation(detail.id);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              viewerConfirmed: res.confirmed,
              confirmationsCount: res.confirmationsCount,
            }
          : prev
      );
      onUpdated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to confirm issue.'
      );
    } finally {
      setTogglingConfirm(false);
    }
  };

  const handleDelete = async () => {
    if (!detail) return;
    setDeleting(true);
    try {
      await deleteReport(detail.id);
      onDeleted();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to delete report.'
      );
      setConfirmingDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-detail-title"
    >
      <div className="bg-white border border-blue-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-lg">
        <div className="sticky top-0 z-10 bg-blue-50/90 backdrop-blur-xs border-b border-blue-200 px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
              {detail?.code ?? `#${reportId}`}
            </span>
            {detail && <StatusLabel status={detail.status} />}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-blue-800 hover:text-blue-950 hover:bg-blue-100 transition-colors"
            aria-label="Close details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading && (
          <div className="p-12 flex items-center justify-center text-slate-500 gap-2 text-sm">
            <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
            <span>Loading report details...</span>
          </div>
        )}

        {error && !loading && (
          <div className="p-6">
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-800">
              {error}
            </div>
          </div>
        )}

        {detail && !loading && (
          <div>
            <ReportImage
              src={detail.photoUrl}
              alt={detail.title}
              category={detail.category}
            />

            <div className="p-5 sm:p-6 space-y-6">
              <div>
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-teal-700">
                      {detail.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <PriorityLabel priority={detail.priority} />
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatShortDate(detail.createdAt)}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={togglingConfirm}
                    onClick={handleConfirmToggle}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      detail.viewerConfirmed
                        ? 'bg-teal-600 text-white border border-teal-600'
                        : 'bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100'
                    }`}
                  >
                    {detail.viewerConfirmed ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <ThumbsUp className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {detail.viewerConfirmed ? 'Confirmed' : 'Confirm Issue'}
                    </span>
                    <span className="font-mono tabular-nums ml-0.5">
                      ({detail.confirmationsCount})
                    </span>
                  </button>
                </div>

                <h2
                  id="report-detail-title"
                  className="mt-3 text-xl font-bold text-slate-900 leading-snug"
                >
                  {detail.title}
                </h2>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-teal-600" />
                    <span>{detail.location}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-blue-600" />
                    <span>Reported by {detail.reporterName}</span>
                  </span>
                </div>

                <p className="mt-4 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {detail.description}
                </p>
              </div>

              {/* Status Progression Bar */}
              <div className="pt-5 border-t border-blue-100">
                <h3 className="text-xs font-semibold text-blue-950 mb-3">
                  Resolution Progress
                </h3>
                <div className="grid grid-cols-4 gap-2">
                  {ISSUE_STATUSES.map((stage, idx) => {
                    const reached = idx <= currentStageIndex;
                    const current = idx === currentStageIndex;
                    return (
                      <div key={stage} className="space-y-1.5">
                        <div
                          className={`h-1.5 rounded-full transition-colors ${
                            reached
                              ? stage === 'Resolved'
                                ? 'bg-teal-600'
                                : 'bg-blue-700'
                              : 'bg-blue-100'
                          }`}
                        />
                        <p
                          className={`text-[11px] leading-tight ${
                            current
                              ? 'font-bold text-blue-950'
                              : reached
                              ? 'font-medium text-blue-800'
                              : 'text-slate-400'
                          }`}
                        >
                          {stage}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Admin Notes Callout */}
              {detail.adminNotes && (
                <div className="bg-blue-50/80 border border-blue-200 rounded-lg p-4">
                  <p className="text-xs font-semibold text-blue-900">
                    Administrator Note
                  </p>
                  <p className="mt-1 text-sm text-slate-800 leading-relaxed">
                    {detail.adminNotes}
                  </p>
                </div>
              )}

              {/* Chronological Audit Timeline */}
              <div className="pt-5 border-t border-blue-100">
                <h3 className="text-xs font-semibold text-blue-950 mb-3">
                  Activity &amp; Status History
                </h3>
                {detail.history.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No status updates recorded yet.
                  </p>
                ) : (
                  <ol className="space-y-3">
                    {detail.history.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-start justify-between gap-4 pb-3 border-b border-blue-100/70 last:border-b-0 last:pb-0"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <StatusLabel status={entry.status} />
                            <span className="text-xs text-slate-500">
                              by {entry.changedByName}
                            </span>
                          </div>
                          {entry.note && (
                            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                              {entry.note}
                            </p>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                          {formatShortDate(entry.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              {/* Owner / Admin Delete Control */}
              {canDelete && (
                <div className="pt-4 border-t border-blue-100 flex items-center justify-between gap-3">
                  {!confirmingDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-800"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove Report</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs text-red-700 font-medium">
                        Permanently remove this report?
                      </span>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={handleDelete}
                        className="px-3 py-1.5 text-xs font-semibold bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-60"
                      >
                        {deleting ? 'Removing...' : 'Confirm Remove'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingDelete(false)}
                        className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-md hover:bg-slate-200"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
