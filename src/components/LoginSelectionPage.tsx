import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { CivicUser } from '../types/civic.ts';
import { verifyAdminAccess } from '../lib/api.ts';

export type SelectedPortal = 'community' | 'admin' | null;

interface LoginSelectionPageProps {
  user: CivicUser | null;
  authLoading: boolean;
  authError: string | null;
  initialPortal?: SelectedPortal;
  onClearAuthError: () => void;
  onSignIn: () => Promise<CivicUser | null>;
  onSignOut: () => Promise<void>;
  onEnterCommunity: () => void;
  onEnterAdmin: () => void;
}

export function LoginSelectionPage({
  user,
  authLoading,
  authError,
  initialPortal = null,
  onClearAuthError,
  onSignIn,
  onSignOut,
  onEnterCommunity,
  onEnterAdmin,
}: LoginSelectionPageProps) {
  const [activePortal, setActivePortal] =
    useState<SelectedPortal>(initialPortal);
  const [submittingPortal, setSubmittingPortal] = useState<
    'community' | 'admin' | null
  >(null);
  const [portalError, setPortalError] = useState<string | null>(null);
  const [adminDeniedMessage, setAdminDeniedMessage] = useState<string | null>(
    null
  );

  useEffect(() => {
    setActivePortal(initialPortal);
    setPortalError(null);
    setAdminDeniedMessage(null);
  }, [initialPortal]);

  const handleReset = () => {
    onClearAuthError();
    setPortalError(null);
    setAdminDeniedMessage(null);
    setActivePortal(null);
  };

  const handleCommunityLogin = async () => {
    onClearAuthError();
    setPortalError(null);
    setAdminDeniedMessage(null);
    setSubmittingPortal('community');
    try {
      const activeUser = user ?? (await onSignIn());
      if (activeUser) {
        onEnterCommunity();
      }
    } catch (err) {
      setPortalError(
        err instanceof Error ? err.message : 'Unable to sign in.'
      );
    } finally {
      setSubmittingPortal(null);
    }
  };

  const handleAdminLogin = async () => {
    onClearAuthError();
    setPortalError(null);
    setAdminDeniedMessage(null);
    setSubmittingPortal('admin');
    try {
      const signedInUser = user ?? (await onSignIn());
      if (!signedInUser) {
        return;
      }
      const verification = await verifyAdminAccess();
      if (verification.verified && verification.user.role === 'admin') {
        onEnterAdmin();
      } else {
        setAdminDeniedMessage(
          'Access denied: Backend verification requires an Administrator account.'
        );
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Administrator permissions required.';
      if (
        message.toLowerCase().includes('administrator') ||
        message.toLowerCase().includes('403') ||
        message.toLowerCase().includes('permission')
      ) {
        setAdminDeniedMessage(
          'Access denied: This account does not have Administrator permissions.'
        );
      } else {
        setPortalError(message);
      }
    } finally {
      setSubmittingPortal(null);
    }
  };

  const handleSignOutClick = async () => {
    setPortalError(null);
    setAdminDeniedMessage(null);
    onClearAuthError();
    await onSignOut();
  };

  const combinedError = portalError || authError;
  const isBusy = authLoading || submittingPortal !== null;

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-900 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white border border-blue-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-6 pt-8 pb-6 text-center border-b border-blue-100">
          <div className="inline-flex items-center justify-center gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-teal-500 text-white flex items-center justify-center shrink-0">
              <svg
                viewBox="0 0 24 24"
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <circle cx="12" cy="11" r="4" />
                <path d="M12 2C7.58 2 4 5.58 4 10c0 5.25 8 12 8 12s8-6.75 8-12c0-4.42-3.58-8-8-8Z" />
              </svg>
            </span>
            <h1 className="font-display text-2xl font-bold tracking-tight text-blue-950">
              CivicLens
            </h1>
          </div>

          <p className="mt-2.5 text-sm text-slate-600">
            {activePortal === 'admin'
              ? 'Sign in with a verified administrator account.'
              : 'Welcome back. Choose a portal to sign in.'}
          </p>
        </div>

        <div className="p-6 space-y-4">
          {user && (
            <div className="bg-blue-50/70 border border-blue-200 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-blue-950 font-medium truncate">
                {user.email}
              </span>
              <button
                type="button"
                onClick={() => void handleSignOutClick()}
                className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-red-700 shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          )}

          {adminDeniedMessage && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-lg p-3.5 space-y-2.5"
            >
              <div className="flex items-start gap-2 text-xs text-red-900">
                <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span className="font-medium">{adminDeniedMessage}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-2.5 py-1 text-xs font-semibold text-blue-900 bg-white hover:bg-blue-50 border border-blue-200 rounded-md"
                >
                  Return to Login Selection
                </button>
                {user && (
                  <button
                    type="button"
                    onClick={() => void handleSignOutClick()}
                    className="px-2.5 py-1 text-xs font-semibold text-red-800 bg-white hover:bg-red-100 border border-red-200 rounded-md"
                  >
                    Switch Account
                  </button>
                )}
              </div>
            </div>
          )}

          {combinedError && !adminDeniedMessage && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2 text-xs text-red-800"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{combinedError}</span>
            </div>
          )}

          {activePortal === 'admin' ? (
            <div className="space-y-3">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleAdminLogin()}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-lg transition-colors"
              >
                {submittingPortal === 'admin' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                <span>Admin Login</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Login Selection</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleCommunityLogin()}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
              >
                {submittingPortal === 'community' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Users className="w-4 h-4" />
                )}
                <span>Community Login</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleAdminLogin()}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-950 hover:bg-teal-700 disabled:opacity-60 rounded-lg transition-colors"
              >
                {submittingPortal === 'admin' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-teal-400" />
                )}
                <span>Admin Login</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
