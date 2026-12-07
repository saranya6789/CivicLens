import { ArrowLeft, LogOut, ShieldAlert } from 'lucide-react';
import type { CivicUser } from '../types/civic.ts';

interface AccessDeniedViewProps {
  user: CivicUser | null;
  reason?: string | null;
  onReturnToLoginSelection: () => void;
  onGoToCommunity: () => void;
  onSignOut: () => Promise<void>;
}

export function AccessDeniedView({
  user,
  reason,
  onReturnToLoginSelection,
  onGoToCommunity,
  onSignOut,
}: AccessDeniedViewProps) {
  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-900 flex flex-col">
      <header className="bg-blue-950 text-white border-b border-blue-900">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-teal-500 text-white flex items-center justify-center shrink-0">
              <svg
                viewBox="0 0 24 24"
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <circle cx="12" cy="11" r="4" />
                <path d="M12 2C7.58 2 4 5.58 4 10c0 5.25 8 12 8 12s8-6.75 8-12c0-4.42-3.58-8-8-8Z" />
              </svg>
            </span>
            <span className="font-display text-lg font-bold tracking-tight">
              CivicLens
            </span>
          </div>

          <button
            type="button"
            onClick={onReturnToLoginSelection}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 border border-blue-800 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Login Selection</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div
          role="alert"
          className="w-full max-w-lg bg-white border border-red-200 rounded-xl overflow-hidden shadow-xs"
        >
          <div className="px-6 py-5 bg-red-50 border-b border-red-200 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-100 text-red-700 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-red-700">
                HTTP 403 · Authorization Required
              </p>
              <h1 className="font-display text-lg font-bold text-red-950">
                Admin Access Denied
              </h1>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <p className="text-sm text-slate-700 leading-relaxed">
              {reason ||
                'Access to the Admin Dashboard is restricted to accounts whose administrator role has been verified by the CivicLens backend. Community user accounts cannot access administrative tools or assign admin privileges.'}
            </p>

            {user && (
              <div className="bg-blue-50/70 border border-blue-200 rounded-lg px-4 py-3 text-xs text-slate-700">
                <p className="font-semibold text-blue-950">
                  Signed in as {user.displayName} ({user.email})
                </p>
                <p className="mt-0.5 text-slate-600">
                  Assigned Backend Role:{' '}
                  <span className="font-semibold text-teal-800">
                    Community User
                  </span>
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={onReturnToLoginSelection}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Login Selection</span>
              </button>

              {user && (
                <button
                  type="button"
                  onClick={onGoToCommunity}
                  className="flex-1 px-4 py-2.5 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors"
                >
                  Go to Community Dashboard
                </button>
              )}
            </div>

            {user && (
              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-red-700"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
