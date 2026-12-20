import type { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  LogIn,
  LogOut,
} from 'lucide-react';
import { FIRESTORE_UPGRADE_URL, type CloudSyncStatus } from '../hooks/useCloudAuth';

export interface CloudSyncCardProps {
  authReady: boolean;
  user: User | null;
  isVerifiedUser: boolean;
  isVerifiedAdmin: boolean;
  isSigningIn: boolean;
  authError: string | null;
  syncStatus: CloudSyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  quotaExceeded: boolean;
  inquiriesError?: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onPushToCloud: () => void;
  onPullFromCloud: () => void;
}

export function CloudSyncCard({
  authReady,
  user,
  isVerifiedUser,
  isSigningIn,
  authError,
  syncStatus,
  syncError,
  lastSyncedAt,
  quotaExceeded,
  inquiriesError,
  onSignIn,
  onSignOut,
  onPushToCloud,
  onPullFromCloud,
}: CloudSyncCardProps) {
  const isBusy = syncStatus === 'syncing';
  const formattedTime = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <section className="mirror-card-accent rounded-2xl p-5 sm:p-6 lg:col-span-12">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-[#15803D]">
            <Cloud className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Automatic Cloud Sync
            </h2>
            {!authReady ? (
              <p className="mt-0.5 text-xs text-slate-500">Checking account status...</p>
            ) : user ? (
              <div className="mt-0.5 space-y-1 text-xs text-slate-600">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="truncate font-semibold text-slate-900">
                    {user.displayName || user.email}
                  </span>
                  {user.email && user.displayName && (
                    <span className="truncate text-slate-500">({user.email})</span>
                  )}
                  {isVerifiedUser ? (
                    <span className="inline-flex items-center gap-1 font-medium text-[#15803D]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Auto-sync on
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-medium text-[#D97706]">
                      <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Email not verified
                    </span>
                  )}
                  {formattedTime && (
                    <span className="text-slate-500">· Last synced {formattedTime}</span>
                  )}
                </div>
                <p className="text-xs text-slate-600">
                  Every change syncs automatically, and every Lead Form submission goes straight into your <span className="font-semibold text-slate-900">New</span> column in Leads.
                </p>
              </div>
            ) : (
              <p className="mt-0.5 text-xs text-slate-600">
                Sign in with Google to turn on automatic cloud sync. Every change and public Lead Form submission will go straight into your Leads pipeline automatically.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!user ? (
            <button
              type="button"
              disabled={!authReady || isSigningIn}
              onClick={onSignIn}
              className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#16A34A] px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#15803D] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={isBusy || !isVerifiedUser}
                onClick={onPushToCloud}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#16A34A] px-4 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#15803D] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isBusy ? 'Syncing...' : 'Sync Now'}</span>
              </button>
              <button
                type="button"
                disabled={isBusy || !isVerifiedUser}
                onClick={onPullFromCloud}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CloudDownload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reload from Cloud</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white/80 px-3.5 text-xs font-semibold text-slate-700 hover:bg-white hover:text-[#DC2626]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </>
          )}
        </div>
      </div>

      {(authError || syncError || inquiriesError) && (
        <div
          role="alert"
          className="mt-4 flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs text-red-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
            <span>{authError || syncError || inquiriesError}</span>
          </span>
          {quotaExceeded && (
            <a
              href={FIRESTORE_UPGRADE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 font-semibold text-[#DC2626] underline"
            >
              Upgrade database plan
            </a>
          )}
        </div>
      )}
    </section>
  );
}
