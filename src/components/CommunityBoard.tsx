import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  LayoutGrid,
  List,
  MapPin,
  Plus,
  Search,
  ThumbsUp,
  Wrench,
} from 'lucide-react';
import {
  ISSUE_CATEGORIES,
  ISSUE_STATUSES,
  type CivicReport,
  type CivicStats,
} from '../types/civic.ts';
import { ReportImage } from './ReportImage.tsx';
import {
  formatShortDate,
  PriorityLabel,
  StatusLabel,
} from './StatusLabel.tsx';

interface CommunityBoardProps {
  reports: CivicReport[];
  stats: CivicStats | null;
  loading: boolean;
  error: string | null;
  search: string;
  onSearchChange: (val: string) => void;
  category: string;
  onCategoryChange: (val: string) => void;
  status: string;
  onStatusChange: (val: string) => void;
  mineOnly?: boolean;
  onSelectReport: (reportId: number) => void;
  onToggleConfirm: (reportId: number) => void;
  onOpenReportForm: () => void;
  onRetry: () => void;
}

export function CommunityBoard({
  reports,
  stats,
  loading,
  error,
  search,
  onSearchChange,
  category,
  onCategoryChange,
  status,
  onStatusChange,
  mineOnly = false,
  onSelectReport,
  onToggleConfirm,
  onOpenReportForm,
  onRetry,
}: CommunityBoardProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const hasDatabaseReports = Boolean(stats && stats.total > 0);
  const hasActiveFilters = Boolean(
    search.trim() || category !== 'All' || status !== 'All'
  );
  const openCount = stats ? stats.reported + stats.underReview : 0;

  return (
    <div className="space-y-6">
      {/* Real Report Statistics — shown ONLY when actual database records exist */}
      {!mineOnly && hasDatabaseReports && stats && (
        <section
          aria-label="Community issue summary"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"
        >
          <div className="bg-blue-50/90 border border-blue-200 rounded-xl p-4 sm:p-5 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-blue-800">Total Reports</p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-blue-950 tabular-nums">
                {stats.total}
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
            </div>
            <span className="w-9 h-9 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
        </section>
      )}

      {/* Search & Filter Toolbar — shown when relevant records exist or filters are active */}
      {((mineOnly ? reports.length > 0 : hasDatabaseReports) ||
        hasActiveFilters) && (
        <section className="bg-white border border-blue-200/80 rounded-xl p-4 space-y-3.5">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-blue-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search by issue title, street location, or ID (e.g. CL-1001)"
                className="w-full pl-9 pr-3 py-2 text-sm bg-blue-50/40 border border-blue-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors"
              />
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <label htmlFor="category-filter" className="sr-only">
                Filter by category
              </label>
              <select
                id="category-filter"
                value={category}
                onChange={(e) => onCategoryChange(e.target.value)}
                className="px-3 py-2 text-sm bg-teal-50/60 border border-teal-200 rounded-lg text-teal-950 font-medium focus:outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              >
                <option value="All">All Categories</option>
                {ISSUE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <div
                className="inline-flex items-center p-0.5 bg-blue-50 rounded-lg border border-blue-200"
                role="group"
                aria-label="View layout"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-md transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-blue-700 text-white shadow-xs'
                      : 'text-blue-700 hover:bg-blue-100'
                  }`}
                  aria-label="Grid view"
                  aria-pressed={viewMode === 'grid'}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`p-1.5 rounded-md transition-colors ${
                    viewMode === 'table'
                      ? 'bg-blue-700 text-white shadow-xs'
                      : 'text-blue-700 hover:bg-blue-100'
                  }`}
                  aria-label="Table view"
                  aria-pressed={viewMode === 'table'}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-blue-100">
            <div className="flex items-center gap-1 flex-wrap bg-blue-50/70 border border-blue-100 p-1 rounded-lg">
              {(['All', ...ISSUE_STATUSES] as const).map((item) => {
                const active = status === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => onStatusChange(item)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-blue-700 text-white shadow-xs'
                        : 'text-blue-900/75 hover:text-blue-950 hover:bg-blue-100/70'
                    }`}
                  >
                    {item === 'All' ? 'All Statuses' : item}
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-slate-600 tabular-nums">
              Showing{' '}
              <span className="font-semibold text-blue-800">
                {reports.length}
              </span>{' '}
              {reports.length === 1 ? 'report' : 'reports'}
            </p>
          </div>
        </section>
      )}

      {/* Error State */}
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

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="bg-white border border-blue-100 rounded-xl overflow-hidden animate-pulse"
            >
              <div className="aspect-[4/3] bg-blue-50" />
              <div className="p-4 space-y-3">
                <div className="h-3 w-2/3 bg-blue-100 rounded" />
                <div className="h-5 w-full bg-slate-200 rounded" />
                <div className="h-3 w-1/2 bg-teal-50 rounded" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && reports.length === 0 && (
        <div className="bg-white border border-blue-200 rounded-xl p-10 text-center max-w-xl mx-auto">
          <p className="text-base font-semibold text-slate-900">
            {hasActiveFilters
              ? 'No matching reports found.'
              : mineOnly && hasDatabaseReports
              ? 'You have not submitted any reports yet.'
              : 'No reports yet. Be the first to report an issue.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  onCategoryChange('All');
                  onStatusChange('All');
                }}
                className="px-4 py-2 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={onOpenReportForm}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Report an Issue</span>
            </button>
          </div>
        </div>
      )}

      {/* Grid View */}
      {!loading && !error && reports.length > 0 && viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {reports.map((report) => (
            <article
              key={report.id}
              className="group bg-white border border-blue-200/80 rounded-xl overflow-hidden flex flex-col hover:border-teal-400 transition-colors"
            >
              <button
                type="button"
                onClick={() => onSelectReport(report.id)}
                className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <ReportImage
                  src={report.photoUrl}
                  alt={report.title}
                  category={report.category}
                />
              </button>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                      {report.code}
                    </span>
                    <StatusLabel status={report.status} />
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectReport(report.id)}
                    className="mt-2 block text-left w-full focus:outline-none"
                  >
                    <h3 className="text-base font-semibold text-slate-900 leading-snug group-hover:text-blue-700 transition-colors line-clamp-2">
                      {report.title}
                    </h3>
                  </button>

                  <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-600">
                    <MapPin
                      className="w-3.5 h-3.5 shrink-0 text-teal-600"
                      aria-hidden="true"
                    />
                    <span className="truncate">{report.location}</span>
                  </div>

                  <p className="mt-2.5 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                    {report.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-blue-100/80 flex items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex items-center gap-1.5 min-w-0 truncate">
                    <span className="font-semibold text-teal-700 truncate">
                      {report.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums shrink-0">
                      {formatShortDate(report.createdAt)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleConfirm(report.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      report.viewerConfirmed
                        ? 'bg-teal-600 text-white border border-teal-600'
                        : 'bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100'
                    }`}
                    title="Confirm this issue is affecting the area"
                  >
                    {report.viewerConfirmed ? (
                      <Check className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <ThumbsUp className="w-3 h-3" aria-hidden="true" />
                    )}
                    <span className="tabular-nums">
                      {report.confirmationsCount}
                    </span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Compact Data Table View */}
      {!loading && !error && reports.length > 0 && viewMode === 'table' && (
        <div className="bg-white border border-blue-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-blue-200 bg-blue-50/90 text-xs font-semibold text-blue-950">
                  <th className="py-2.5 px-4 whitespace-nowrap">ID</th>
                  <th className="py-2.5 px-4">Issue</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Category</th>
                  <th className="py-2.5 px-4">Location</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Priority</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">
                    Confirmed
                  </th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">
                    Reported
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-100/80 text-sm">
                {reports.map((report) => (
                  <tr
                    key={report.id}
                    onClick={() => onSelectReport(report.id)}
                    className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-blue-700 tabular-nums whitespace-nowrap">
                      {report.code}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 max-w-xs truncate">
                      {report.title}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-medium text-teal-700 whitespace-nowrap">
                      {report.category}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 max-w-[200px] truncate">
                      {report.location}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <PriorityLabel priority={report.priority} />
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <StatusLabel status={report.status} />
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold text-teal-700 tabular-nums whitespace-nowrap">
                      {report.confirmationsCount}
                    </td>
                    <td className="py-2.5 px-4 text-right text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatShortDate(report.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
