import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { fetchCurrentUser } from '../lib/api.ts';
import type { CivicUser } from '../types/civic.ts';

interface AuthContextValue {
  user: CivicUser | null;
  loading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<CivicUser | null>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CivicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadBackendProfile = useCallback(async (expectedUid?: string) => {
    try {
      if (expectedUid && auth.currentUser?.uid !== expectedUid) {
        return null;
      }
      const profile = await fetchCurrentUser();
      if (expectedUid && profile.uid !== expectedUid) {
        return null;
      }
      setUser(profile);
      setAuthError(null);
      return profile;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load account profile';
      setAuthError(message);
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        await loadBackendProfile(firebaseUser.uid);
      } else {
        setUser(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [loadBackendProfile]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      await cred.user.getIdToken(true);
      return await loadBackendProfile(cred.user.uid);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked by your browser.';
      setAuthError(message);
      return null;
    }
  }, [loadBackendProfile]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setUser(null);
    setAuthError(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await loadBackendProfile();
    }
  }, [loadBackendProfile]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        signInWithGoogle,
        signOutUser,
        refreshProfile,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
