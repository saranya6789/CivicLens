import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Crosshair,
  ImagePlus,
  Loader2,
  Trash2,
} from 'lucide-react';
import {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  type CivicReport,
  type CivicUser,
  type IssueCategory,
  type IssuePriority,
} from '../types/civic.ts';
import { submitReport } from '../lib/api.ts';

interface ReportFormProps {
  user: CivicUser | null;
  onSignIn: () => Promise<CivicUser | null>;
  onCreated: (report: CivicReport) => void;
  onViewReport: (reportId: number) => void;
}

export function ReportForm({
  user,
  onSignIn,
  onCreated,
  onViewReport,
}: ReportFormProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<IssueCategory>('Pothole');
  const [priority, setPriority] = useState<IssuePriority>('Normal');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdReport, setCreatedReport] = useState<CivicReport | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileSelect = (file: File | null) => {
    setError(null);
    if (!file) {
      setPhotoFile(null);
      setPhotoPreview(null);
      return;
    }

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setError('Please choose a JPEG, PNG, or WebP image file.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Photo size must be 5 MB or smaller.');
      return;
    }

    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Location services are not supported by your browser.');
      return;
    }

    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(5);
        const lng = pos.coords.longitude.toFixed(5);
        setLocation((prev) =>
          prev.trim() ? `${prev.trim()} (${lat}, ${lng})` : `GPS ${lat}, ${lng}`
        );
        setLocating(false);
      },
      () => {
        setError(
          'Unable to read your device coordinates. Please enter the street or landmark manually.'
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user) {
      await onSignIn();
      return;
    }

    if (title.trim().length < 4) {
      setError('Please enter a brief title (at least 4 characters).');
      return;
    }
    if (location.trim().length < 3) {
      setError('Please enter the street address, intersection, or landmark.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please include a short description (at least 10 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('category', category);
      formData.append('priority', priority);
      formData.append('location', location.trim());
      formData.append('description', description.trim());
      if (photoFile) {
        formData.append('photo', photoFile);
      }

      const report = await submitReport(formData);
      setCreatedReport(report);
      onCreated(report);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to submit your report.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setCategory('Pothole');
    setPriority('Normal');
    setLocation('');
    setDescription('');
    setPhotoFile(null);
    setPhotoPreview(null);
    setError(null);
    setCreatedReport(null);
  };

  if (createdReport) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-2xl">
        <div className="flex items-start gap-3.5">
          <CheckCircle2
            className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            <p className="font-mono text-xs font-semibold text-emerald-700">
              {createdReport.code}
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">
              Issue logged to CivicLens
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Your report &ldquo;{createdReport.title}&rdquo; has been saved to the
              community board with status <span className="font-semibold">Reported</span>.
              Community moderators and administrators can review it and post status updates.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onViewReport(createdReport.id)}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Track Report Status
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Report Another Issue
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-8 bg-white border border-blue-200 rounded-xl p-5 sm:p-6 space-y-5"
      >
        <div className="pb-3 border-b border-blue-100">
          <h2 className="text-lg font-bold text-blue-950">
            Submit a Community Issue
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Provide clear location details and a photo so residents and reviewers can
            identify the problem quickly.
          </p>
        </div>

        {!user && (
          <div className="bg-blue-50/80 border border-blue-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-blue-950">
                Sign in required to publish a report
              </p>
              <p className="text-xs text-blue-800/80 mt-0.5">
                Your account links submitted issues to your My Reports tracker.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Sign In with Google
            </button>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label
              htmlFor="issue-title"
              className="block text-xs font-semibold text-blue-950 mb-1.5"
            >
              Issue Title
            </label>
            <input
              id="issue-title"
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Deep pothole at Maple Ave & 4th St crosswalk"
              className="w-full px-3.5 py-2 text-sm bg-white border border-blue-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="issue-category"
                className="block text-xs font-semibold text-blue-950 mb-1.5"
              >
                Category
              </label>
              <select
                id="issue-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as IssueCategory)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-blue-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
              >
                {ISSUE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="issue-priority"
                className="block text-xs font-semibold text-blue-950 mb-1.5"
              >
                Urgency Level
              </label>
              <select
                id="issue-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as IssuePriority)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-blue-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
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
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="issue-location"
                className="block text-xs font-semibold text-blue-950"
              >
                Location / Street Address
              </label>
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={locating}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 disabled:opacity-60"
              >
                {locating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Crosshair className="w-3.5 h-3.5" />
                )}
                <span>Use GPS coordinates</span>
              </button>
            </div>
            <input
              id="issue-location"
              type="text"
              required
              maxLength={160}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. 240 Oak Street, outside community library"
              className="w-full px-3.5 py-2 text-sm bg-white border border-blue-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div>
            <label
              htmlFor="issue-description"
              className="block text-xs font-semibold text-blue-950 mb-1.5"
            >
              Description
            </label>
            <textarea
              id="issue-description"
              rows={4}
              required
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the condition, approximate size, and how it affects pedestrians, cyclists, or residents."
              className="w-full px-3.5 py-2 text-sm bg-white border border-blue-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-blue-950 mb-1.5">
              Photo Evidence (Optional, max 5 MB)
            </span>

            {!photoPreview ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const dropped = e.dataTransfer.files?.[0] ?? null;
                  handleFileSelect(dropped);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className="border border-dashed border-teal-300 bg-teal-50/40 hover:bg-teal-50/80 rounded-xl p-6 text-center cursor-pointer transition-colors"
              >
                <ImagePlus
                  className="w-6 h-6 text-teal-600 mx-auto mb-2"
                  aria-hidden="true"
                />
                <p className="text-sm font-medium text-teal-950">
                  Click to upload or drag a photo here
                </p>
                <p className="text-xs text-teal-700/80 mt-1">
                  Supports JPEG, PNG, or WebP images up to 5 MB
                </p>
              </div>
            ) : (
              <div className="relative border border-blue-200 rounded-xl overflow-hidden bg-slate-100">
                <img
                  src={photoPreview}
                  alt="Selected issue preview"
                  className="w-full max-h-64 object-cover"
                />
                <button
                  type="button"
                  onClick={() => handleFileSelect(null)}
                  className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/95 text-red-700 border border-slate-200 rounded-lg hover:bg-white shadow-xs"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Photo</span>
                </button>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
            />
          </div>
        </div>

        <div className="pt-3 flex items-center justify-end gap-3 border-t border-blue-100">
          <button
            type="button"
            onClick={resetForm}
            className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            Reset
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{user ? 'Publish Report' : 'Sign In & Publish'}</span>
          </button>
        </div>
      </form>

      <aside className="lg:col-span-4 bg-gradient-to-b from-blue-50/90 to-teal-50/70 border border-blue-200 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-blue-950">
          Reporting Guidelines
        </h3>
        <ul className="space-y-3 text-xs text-slate-700 leading-relaxed">
          <li className="pb-3 border-b border-blue-200/60">
            <span className="font-semibold text-blue-900 block mb-0.5">
              01. Pinpoint the location
            </span>
            Include the nearest cross street, building number, or park landmark so
            neighbors and reviewers can locate the exact spot.
          </li>
          <li className="pb-3 border-b border-blue-200/60">
            <span className="font-semibold text-teal-800 block mb-0.5">
              02. Capture clear context
            </span>
            A photo showing both the problem and surrounding curb or pole helps
            administrators assess priority accurately.
          </li>
          <li>
            <span className="font-semibold text-blue-900 block mb-0.5">
              03. Transparent tracking
            </span>
            Reports appear on the CivicLens Community Board and progress from
            Reported through Under Review, In Progress, and Resolved as platform
            administrators log updates.
          </li>
        </ul>
      </aside>
    </div>
  );
}
