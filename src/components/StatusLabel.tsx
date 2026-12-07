import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  Wrench,
} from 'lucide-react';
import type { IssuePriority, IssueStatus } from '../types/civic.ts';

export function StatusLabel({ status }: { status: IssueStatus | string }) {
  if (status === 'Resolved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
        <span>Resolved</span>
      </span>
    );
  }
  if (status === 'In Progress') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 whitespace-nowrap shrink-0">
        <Wrench className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
        <span>In Progress</span>
      </span>
    );
  }
  if (status === 'Under Review') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap shrink-0">
        <Eye className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
        <span>Under Review</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0">
      <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
      <span>Reported</span>
    </span>
  );
}

export function PriorityLabel({ priority }: { priority: IssuePriority | string }) {
  if (priority === 'High') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 whitespace-nowrap shrink-0">
        <AlertCircle className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
        <span>High Priority</span>
      </span>
    );
  }
  if (priority === 'Low') {
    return (
      <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
        Low Priority
      </span>
    );
  }
  return (
    <span className="text-xs font-medium text-slate-600 whitespace-nowrap shrink-0">
      Normal Priority
    </span>
  );
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recent';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
