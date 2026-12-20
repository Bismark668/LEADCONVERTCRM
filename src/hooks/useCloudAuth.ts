import { onAuthStateChanged, type User } from 'firebase/auth';
import { useCallback, useEffect, useState } from 'react';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  auth,
  isQuotaExceededError,
  signInWithEmail,
  signInWithGoogle,
  signOutAccount,
  signUpWithEmail,
  testConnection,
} from '../firebase';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'arthurbismark43@gmail.com';

export const FIRESTORE_UPGRADE_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'empty-cloud' | 'error';

export function extractErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed.error) return parsed.error;
  } catch {
    // Plain error string
  }
  return raw;
}

export function useCloudAuth() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setSyncStatus('idle');
        setSyncError(null);
        setLastSyncedAt(null);
        setQuotaExceeded(false);
      }
    });
    return unsubscribe;
  }, []);

  const isVerifiedUser = Boolean(user);
  const isVerifiedAdmin = Boolean(user);

  const signIn = useCallback(async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      const code =
        error && typeof error === 'object' && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-blocked') {
        setAuthError(
          'Sign-in popup was blocked by your browser. Allow popups or open this app in a new tab to sign in.'
        );
        return;
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(
          'Sign-in window closed before finishing. Try again, or open the app in a new tab if your browser blocks embedded popups.'
        );
        return;
      }
      setAuthError(extractErrorMessage(error));
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signInEmail = useCallback(async (email: string, pass: string) => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithEmail(email, pass);
    } catch (error) {
      setAuthError(extractErrorMessage(error));
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signUpEmail = useCallback(async (email: string, pass: string, name: string) => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signUpWithEmail(email, pass, name);
    } catch (error) {
      setAuthError(extractErrorMessage(error));
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    try {
      await signOutAccount();
    } catch (error) {
      setAuthError(extractErrorMessage(error));
    }
  }, []);

  const markSyncing = useCallback(() => {
    setSyncStatus('syncing');
    setSyncError(null);
  }, []);

  const markSynced = useCallback(() => {
    setSyncStatus('synced');
    setSyncError(null);
    setQuotaExceeded(false);
    setLastSyncedAt(new Date().toISOString());
  }, []);

  const markEmptyCloud = useCallback(() => {
    setSyncStatus('empty-cloud');
    setSyncError(null);
    setQuotaExceeded(false);
  }, []);

  const markSyncError = useCallback((error: unknown) => {
    if (isQuotaExceededError(error)) {
      setQuotaExceeded(true);
      setSyncError(
        'Daily free-tier Firestore quota exceeded. Quota resets at midnight Pacific.'
      );
    } else {
      setSyncError(extractErrorMessage(error));
    }
    setSyncStatus('error');
  }, []);

  return {
    authReady,
    user,
    isVerifiedUser,
    isVerifiedAdmin,
    isSigningIn,
    authError,
    syncStatus,
    syncError,
    lastSyncedAt,
    quotaExceeded,
    signIn,
    signInEmail,
    signUpEmail,
    signOut,
    markSyncing,
    markSynced,
    markEmptyCloud,
    markSyncError,
  };
}
