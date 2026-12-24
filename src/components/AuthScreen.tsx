import { useEffect, useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Lock, ShieldCheck } from 'lucide-react';
import {
  isValidEmail,
  isValidPassword,
  isValidUsername,
  type AuthStatusResponse,
  type PublicUser,
} from '../lib/authTypes';

type AuthMode = 'login' | 'register' | 'claim-admin';

interface AuthScreenProps {
  onAuthenticated: (token: string, user: PublicUser) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [mode, setMode] = useState<AuthMode>('login');

  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/status')
      .then((res) => res.json() as Promise<AuthStatusResponse>)
      .then((data) => {
        if (!active) return;
        setStatus(data);
        if (data.adminEmailHint) {
          setEmail((prev) => prev || '');
        }
      })
      .catch(() => {
        if (!active) return;
        setStatus({
          adminClaimed: true,
          adminEnvConfigured: false,
          adminEmailHint: '',
          allowSignups: true,
        });
      });
    return () => {
      active = false;
    };
  }, []);

  const canClaimAdmin = Boolean(status && !status.adminClaimed && !status.adminEnvConfigured);
  const allowSignups = status ? status.allowSignups : true;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setPassword('');
    if (next === 'claim-admin' && status?.adminEmailHint) {
      setEmail(status.adminEmailHint);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'login') {
      if (!identifier.trim() || !password) {
        setError('Please enter your email or username and password.');
        return;
      }
    } else {
      const targetEmail = mode === 'claim-admin' && status?.adminEmailHint ? status.adminEmailHint : email;
      if (!isValidUsername(username)) {
        setError('Username must be 3–32 characters (letters, numbers, dots, underscores, or hyphens).');
        return;
      }
      if (!isValidEmail(targetEmail)) {
        setError('Please enter a valid email address.');
        return;
      }
      if (!isValidPassword(password)) {
        setError('Password must be at least 8 characters long.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const endpoint =
        mode === 'login'
          ? '/api/auth/login'
          : mode === 'claim-admin'
            ? '/api/auth/claim-admin'
            : '/api/auth/register';

      const body =
        mode === 'login'
          ? { identifier: identifier.trim(), password }
          : {
              username: username.trim(),
              email:
                mode === 'claim-admin' && status?.adminEmailHint
                  ? status.adminEmailHint
                  : email.trim(),
              password,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const contentType = res.headers.get('content-type') || '';
      const rawText = await res.text();
      let payload: { token?: string; user?: PublicUser; error?: string } = {};
      if (contentType.includes('application/json') || rawText.trim().startsWith('{')) {
        try {
          payload = JSON.parse(rawText) as {
            token?: string;
            user?: PublicUser;
            error?: string;
          };
        } catch {
          payload = {};
        }
      }
      if (!res.ok) {
        throw new Error(
          payload.error ||
            `Server returned an error (HTTP ${res.status}). Please refresh and try again.`
        );
      }
      if (!payload.token || !payload.user) {
        throw new Error(
          'Unexpected response from the server. Please refresh the page and try again.'
        );
      }

      onAuthenticated(payload.token, payload.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen w-screen flex flex-col items-center justify-center bg-[#F4F5F7] text-[#14181F] p-4 sm:p-6"
      style={{
        backgroundImage:
          'linear-gradient(to right, rgba(20, 24, 31, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(20, 24, 31, 0.04) 1px, transparent 1px)',
        backgroundSize: '32px 32px',
      }}
    >
      <div className="w-full max-w-[420px] bg-white border border-[#DCE1E8] rounded-2xl shadow-sm overflow-hidden">
        {/* Brand Header */}
        <div className="px-7 pt-7 pb-5 border-b border-[#EBEEF2]">
          <div className="flex items-center justify-between">
            <span className="font-display text-xl font-bold tracking-tight text-[#14181F]">
              Ruvielle
            </span>
            <Lock className="w-4 h-4 text-[#5A6475]" aria-hidden="true" />
          </div>
          <p className="text-xs text-[#5A6475] mt-1.5 leading-relaxed">
            Sign in to convert 2D drawings into interactive 3D layouts and manage your saved plans.
          </p>

          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="Account access mode"
            className="mt-5 flex items-center gap-1 p-1 bg-[#F4F5F7] rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#14181F] shadow-xs'
                  : 'text-[#5A6475] hover:text-[#14181F]'
              }`}
            >
              Sign in
            </button>
            {allowSignups && (
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-[#14181F] shadow-xs'
                    : 'text-[#5A6475] hover:text-[#14181F]'
                }`}
              >
                Create account
              </button>
            )}
            {canClaimAdmin && (
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'claim-admin'}
                onClick={() => switchMode('claim-admin')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  mode === 'claim-admin'
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#5A6475] hover:text-[#14181F]'
                }`}
              >
                Admin setup
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-7 space-y-4">
          {mode === 'claim-admin' && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E3A8A]">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#1D4ED8]" aria-hidden="true" />
              <span>
                Set up the owner administrator password once. After claiming, this setup screen locks automatically.
              </span>
            </div>
          )}

          {mode === 'login' ? (
            <div>
              <label
                htmlFor="auth-identifier"
                className="block text-xs font-medium text-[#14181F] mb-1.5"
              >
                Email or username
              </label>
              <input
                id="auth-identifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  setError(null);
                }}
                placeholder="you@example.com or username"
                className="w-full h-10 px-3 text-sm bg-white border border-[#DCE1E8] rounded-lg text-[#14181F] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25 focus:border-[#1D4ED8]"
              />
            </div>
          ) : (
            <>
              <div>
                <label
                  htmlFor="auth-username"
                  className="block text-xs font-medium text-[#14181F] mb-1.5"
                >
                  Username
                </label>
                <input
                  id="auth-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setError(null);
                  }}
                  placeholder="alex_architect"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#DCE1E8] rounded-lg text-[#14181F] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25 focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-[#14181F] mb-1.5"
                >
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  readOnly={mode === 'claim-admin' && Boolean(status?.adminEmailHint)}
                  value={
                    mode === 'claim-admin' && status?.adminEmailHint
                      ? status.adminEmailHint
                      : email
                  }
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                  placeholder="you@example.com"
                  className={`w-full h-10 px-3 text-sm border border-[#DCE1E8] rounded-lg text-[#14181F] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25 focus:border-[#1D4ED8] ${
                    mode === 'claim-admin' ? 'bg-[#F4F5F7] text-[#5A6475]' : 'bg-white'
                  }`}
                />
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-medium text-[#14181F] mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                placeholder={mode === 'login' ? 'Enter your password' : 'At least 8 characters'}
                className="w-full h-10 pl-3 pr-10 text-sm bg-white border border-[#DCE1E8] rounded-lg text-[#14181F] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25 focus:border-[#1D4ED8]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#5A6475] hover:text-[#14181F] cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {!allowSignups && mode === 'login' && (
            <p className="text-[11px] text-[#5A6475]">
              New account registrations are currently paused by the administrator.
            </p>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-10 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            {mode === 'login'
              ? 'Sign in'
              : mode === 'claim-admin'
                ? 'Claim Admin Account'
                : 'Create Account'}
          </button>
        </form>
      </div>

      <p className="text-[11px] text-[#5A6475] mt-5">
        Passwords are stored securely using salted cryptographic hashing.
      </p>
    </div>
  );
}
