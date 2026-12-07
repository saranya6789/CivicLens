import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  MapPin,
  Plus,
  Wrench,
} from 'lucide-react';
import type { CivicReport, CivicStats } from '../types/civic.ts';
import { ReportImage } from './ReportImage.tsx';
import { formatShortDate, StatusLabel } from './StatusLabel.tsx';

interface DashboardHomeProps {
  reports: CivicReport[];
  stats: CivicStats | null;
  loading: boolean;
  error: string | null;
  onSelectReport: (reportId: number) => void;
  onOpenReportForm: () => void;
  onOpenBoard: () => void;
  onRetry: () => void;
}

export function DashboardHome({
  reports,
  stats,
  loading,
  error,
  onSelectReport,
  onOpenReportForm,
  onOpenBoard,
  onRetry,
}: DashboardHomeProps) {
  const hasReports = Boolean(stats && stats.total > 0);
  const openCount = stats ? stats.reported + stats.underReview : 0;
  const recentReports = reports.slice(0, 3);
  const categoryEntries = stats
    ? Object.entries(stats.byCategory).sort((a, b) => b[1] - a[1])
    : [];

  return (
    <div className="space-y-6">
      {/* Community Overview Banner */}
      <section className="rounded-xl bg-gradient-to-r from-blue-800 via-blue-700 to-teal-700 text-white p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white">
            My Dashboard
          </h2>
          <p className="mt-1 text-sm text-blue-100 leading-relaxed">
            Overview of issues you have reported and their current review status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenBoard}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-blue-900/50 hover:bg-blue-900/75 border border-blue-400/30 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <span>Community Board</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenReportForm}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-blue-950 bg-white hover:bg-teal-50 rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            <Plus className="w-4 h-4 text-teal-700" />
            <span>Report an Issue</span>
          </button>
        </div>
      </section>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-4">
          <p className="text-sm text-red-800">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-red-200 text-red-700 rounded-lg hover:bg-red-100 transition-colors whitespace-nowrap shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {loading && (
        <div className="bg-white border border-blue-200 rounded-xl p-8 animate-pulse space-y-4">
          <div className="h-5 w-48 bg-blue-100 rounded" />
          <div className="h-24 w-full bg-blue-50 rounded-lg" />
        </div>
      )}

      {/* Empty State when no records exist in PostgreSQL */}
      {!loading && !error && !hasReports && (
        <section className="bg-white border border-blue-200 rounded-xl p-10 text-center max-w-xl mx-auto">
          <p className="text-base font-semibold text-slate-900">
            No reports yet. Be the first to report an issue.
          </p>
          <div className="mt-5">
            <button
              type="button"
              onClick={onOpenReportForm}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Report an Issue</span>
            </button>
          </div>
        </section>
      )}

      {/* Real Database Statistics — rendered ONLY when records exist */}
      {!loading && !error && hasReports && stats && (
        <>
          <section
            aria-label="Community issue summary"
            className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"
          >
            <div className="bg-blue-50/90 border border-blue-200 rounded-xl p-4 sm:p-5 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-blue-800">
                  Total Reports
                </p>
                <p className="mt-1.5 text-2xl font-bold tracking-tight text-blue-950 tabular-nums">
                  {stats.total}
                </p>
                <p className="mt-1 text-xs text-blue-700/80">
                  Submitted by you
                </p>
              </div>
              <span className="w-9 h-9 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
                <ClipboardList className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>

            <div className="bg-teal-50/90 border border-teal-200 rounded-xl p-4 sm:p-5 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-teal-800">
                  Open &amp; Under Review
                </p>
                <p className="mt-1.5 text-2xl font-bold tracking-tight text-teal-950 tabular-nums">
                  {openCount}
                </p>
                <p className="mt-1 text-xs text-teal-700/80">Awaiting review</p>
              </div>
              <span className="w-9 h-9 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>

            <div className="bg-blue-50/90 border border-blue-200 rounded-xl p-4 sm:p-5 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-blue-800">In Progress</p>
                <p className="mt-1.5 text-2xl font-bold tracking-tight text-blue-950 tabular-nums">
                  {stats.inProgress}
                </p>
                <p className="mt-1 text-xs text-blue-700/80">
                  Remediation active
                </p>
              </div>
              <span className="w-9 h-9 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
                <Wrench className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>

            <div className="bg-teal-50/90 border border-teal-200 rounded-xl p-4 sm:p-5 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-teal-800">Resolved</p>
                <p className="mt-1.5 text-2xl font-bold tracking-tight text-teal-950 tabular-nums">
                  {stats.resolved}
                </p>
                <p className="mt-1 text-xs text-teal-700/80">Completed issues</p>
              </div>
              <span className="w-9 h-9 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Recent Reports */}
            <section className="lg:col-span-8 space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-bold text-blue-950">
                  Recent Reports
                </h3>
                <button
                  type="button"
                  onClick={onOpenBoard}
                  className="text-xs font-semibold text-blue-700 hover:text-blue-900 inline-flex items-center gap-1"
                >
                  <span>View all</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {recentReports.map((report) => (
                  <article
                    key={report.id}
                    onClick={() => onSelectReport(report.id)}
                    className="group bg-white border border-blue-200/80 hover:border-teal-400 rounded-xl overflow-hidden cursor-pointer transition-colors flex flex-col"
                  >
                    <ReportImage
                      src={report.photoUrl}
                      alt={report.title}
                      category={report.category}
                    />
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold text-blue-700 tabular-nums">
                            {report.code}
                          </span>
                          <StatusLabel status={report.status} />
                        </div>
                        <h4 className="mt-1.5 text-sm font-semibold text-slate-900 group-hover:text-blue-700 line-clamp-2">
                          {report.title}
                        </h4>
                        <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-slate-500 max-w-full">
                          <MapPin className="w-3 h-3 text-teal-600 shrink-0" />
                          <span className="truncate">{report.location}</span>
                        </p>
                      </div>
                      <div className="pt-2 border-t border-blue-100 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-medium text-teal-700 truncate">
                          {report.category}
                        </span>
                        <span className="tabular-nums shrink-0">
                          {formatShortDate(report.createdAt)}
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            {/* Category Breakdown */}
            <aside className="lg:col-span-4 bg-white border border-blue-200 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-blue-950">
                Reports by Category
              </h3>
              <ul className="space-y-3">
                {categoryEntries.map(([catName, count]) => {
                  const pct = Math.round((count / stats.total) * 100);
                  return (
                    <li key={catName} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">
                          {catName}
                        </span>
                        <span className="font-mono font-semibold text-blue-800 tabular-nums">
                          {count}
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-blue-50 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-teal-600 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
