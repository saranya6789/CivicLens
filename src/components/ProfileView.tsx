import React, { useEffect, useState } from 'react';
import { Loader2, LogOut, Shield, User } from 'lucide-react';
import type { CivicUser } from '../types/civic.ts';
import { updateProfile } from '../lib/api.ts';

interface ProfileViewProps {
  user: CivicUser | null;
  authError: string | null;
  onSignIn: () => Promise<CivicUser | null>;
  onSignOut: () => Promise<void>;
  onProfileSaved: () => Promise<void>;
  onOpenAdmin?: () => void;
  onReturnToLoginSelection?: () => void;
}

export function ProfileView({
  user,
  authError,
  onSignIn,
  onSignOut,
  onProfileSaved,
  onOpenAdmin,
  onReturnToLoginSelection,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
      setNeighborhood(user.neighborhood || '');
      setSavedNotice(false);
      setError(null);
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setSavedNotice(false);

    if (displayName.trim().length < 2) {
      setError('Display name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        displayName: displayName.trim(),
        neighborhood: neighborhood.trim(),
      });
      await onProfileSaved();
      setSavedNotice(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save profile changes.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl">
      <div className="bg-white border border-blue-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 bg-blue-50/80 border-b border-blue-200">
          <h2 className="text-base font-bold text-blue-950">
            {user ? 'Account & Profile' : 'Sign In to CivicLens'}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {user
              ? 'Manage your display name and neighborhood information.'
              : 'Authenticate with your Google account to submit and track reports.'}
          </p>
        </div>

        <div className="p-6 space-y-5">
          {(error || authError) && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 text-xs text-red-800">
              {error || authError}
            </div>
          )}

          {!user ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed">
                Sign in with your Google account to publish neighborhood reports
                with photos, confirm community issues, and track status updates in
                My Reports.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                >
                  Continue with Google
                </button>
                {onReturnToLoginSelection && (
                  <button
                    type="button"
                    onClick={onReturnToLoginSelection}
                    className="px-4 py-2.5 text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
                  >
                    Return to Login Selection
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="bg-teal-50/80 border border-teal-200 rounded-lg p-4 flex items-center justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <p className="text-xs text-teal-800 truncate">{user.email}</p>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-950">
                    {user.role === 'admin' ? (
                      <>
                        <Shield className="w-3.5 h-3.5 text-blue-700" />
                        <span>Administrator Account</span>
                      </>
                    ) : (
                      <>
                        <User className="w-3.5 h-3.5 text-teal-700" />
                        <span>Community Member</span>
                      </>
                    )}
                  </p>
                </div>

                {user.role === 'admin' && onOpenAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    Open Admin Dashboard
                  </button>
                )}
              </div>

              <div>
                <label
                  htmlFor="profile-display-name"
                  className="block text-xs font-semibold text-blue-950 mb-1.5"
                >
                  Display Name
                </label>
                <input
                  id="profile-display-name"
                  type="text"
                  required
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-blue-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-neighborhood"
                  className="block text-xs font-semibold text-blue-950 mb-1.5"
                >
                  Neighborhood / District (Optional)
                </label>
                <input
                  id="profile-neighborhood"
                  type="text"
                  maxLength={100}
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder="e.g. Northside, Elmwood District"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-blue-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>

              {savedNotice && (
                <p className="text-xs font-medium text-teal-700">
                  Profile updated.
                </p>
              )}

              <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-blue-100">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-red-700"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                  {onReturnToLoginSelection && (
                    <button
                      type="button"
                      onClick={onReturnToLoginSelection}
                      className="text-xs font-semibold text-blue-700 hover:text-blue-900"
                    >
                      Return to Login Selection
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
