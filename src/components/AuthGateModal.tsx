import { useState, type FormEvent } from 'react';
import { Cloud, Lock, LogIn, Mail, UserPlus, User } from 'lucide-react';

interface AuthGateModalProps {
  isSigningIn: boolean;
  authError: string | null;
  onSignInGoogle: () => void;
  onSignInEmail: (email: string, pass: string) => Promise<void>;
  onSignUpEmail: (email: string, pass: string, name: string) => Promise<void>;
}

export function AuthGateModal({
  isSigningIn,
  authError,
  onSignInGoogle,
  onSignInEmail,
  onSignUpEmail,
}: AuthGateModalProps) {
  const [tab, setTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!email.trim() || !password.trim()) {
      setLocalError('Please enter both email and password.');
      return;
    }
    if (tab === 'signup' && !fullName.trim()) {
      setLocalError('Please enter your full name.');
      return;
    }
    try {
      if (tab === 'signup') {
        await onSignUpEmail(email.trim(), password, fullName.trim());
      } else {
        await onSignInEmail(email.trim(), password);
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-md">
      <div className="mirror-card-accent w-full max-w-md overflow-hidden rounded-3xl p-6 sm:p-8 shadow-2xl">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-[#15803D]">
            <Cloud className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-bold tracking-tight text-slate-900">
            LeadConvert CRM
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Sign in or create your account to access your digital agency sales workspace in Ghana.
          </p>
        </div>

        <div className="mt-6 flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setTab('signin');
              setLocalError(null);
            }}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
              tab === 'signin'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('signup');
              setLocalError(null);
            }}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
              tab === 'signup'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Create Account
          </button>
        </div>

        {(authError || localError) && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800"
          >
            {authError || localError}
          </div>
        )}

        <div className="mt-6">
          <button
            type="button"
            disabled={isSigningIn}
            onClick={onSignInGoogle}
            className="flex w-full min-h-[46px] cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.13 0-5.78-2.11-6.73-4.96H1.18v3.15C3.18 21.34 7.24 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.61H1.18C.43 8.12 0 9.81 0 12s.43 3.88 1.18 5.39l4.09-3.15z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.24 0 3.18 2.66 1.18 6.61l4.09 3.15c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="relative my-6 text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <span className="relative bg-white/80 px-3 text-xs uppercase tracking-widest text-slate-400">
              or email
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {tab === 'signup' && (
              <div>
                <label
                  htmlFor="auth-fullname"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="auth-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Kwame Mensah"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="kwame@leadconvert.gh"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-pass"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-pass"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSigningIn}
              className="mt-2 flex w-full min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#16A34A] text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#15803D] disabled:opacity-60"
            >
              {tab === 'signup' ? (
                <>
                  <UserPlus className="h-4 w-4" />
                  <span>{isSigningIn ? 'Creating account...' : 'Create Account'}</span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" />
                  <span>{isSigningIn ? 'Signing in...' : 'Sign In'}</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
