import { useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Bell, Eye, EyeOff } from 'lucide-react';
import { DineFlowApiError } from '@dineflow/api-client';
import { staffLoginSchema } from '@dineflow/contracts';
import { Button, Panel, StateBanner } from '@dineflow/ui';
import { useAuth } from '../context/AuthContext.tsx';

const PREVIEW_TABLES = [
  { id: 'T01', label: 'Available', meta: 'Available · 4 seats', bg: 'var(--df-success-surface)', fg: 'var(--df-success-text)' },
  { id: 'T02', label: 'Preparing', meta: 'Occupied · 3 guests', bg: 'var(--df-warning-surface)', fg: 'var(--df-warning-text)' },
  { id: 'T03', label: 'Dining', meta: 'Occupied · 3 guests', bg: 'var(--df-info-surface)', fg: 'var(--df-info-text)', alert: true },
  { id: 'T04', label: 'Available', meta: 'Available · 6 seats', bg: 'var(--df-success-surface)', fg: 'var(--df-success-text)' },
];

export function LoginPage() {
  const { user, isLoading, login } = useAuth();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const expiredParam = searchParams.get('reason') === 'expired';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (isLoading) {
    return (
      <main data-experience="operations" className="grid min-h-screen place-items-center p-6" style={{ backgroundColor: 'var(--df-canvas-workspace)' }}>
        <p className="text-sm" style={{ color: 'var(--df-text-secondary)' }}>Checking staff session...</p>
      </main>
    );
  }

  if (user) {
    return <Navigate to={user.homeRoute} replace />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = staffLoginSchema.safeParse({ login: email, password });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? 'Please enter your email and password.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await login(parsed.data);
    } catch (err) {
      if (err instanceof DineFlowApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Unable to reach the DineFlow server. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main
      data-experience="hospitality"
      className="grid min-h-screen place-items-center p-4 sm:p-6"
      style={{
        backgroundColor: 'var(--df-canvas-workspace)',
        color: 'var(--df-text-primary)',
        fontFamily: 'var(--df-font-ui)',
      }}
    >
      <div className="grid w-full max-w-[960px] gap-6 md:grid-cols-2">
        {/* Left on desktop, second on mobile: G00-login brand & illustrative preview */}
        <Panel className="order-2 flex flex-col justify-between md:order-1">
          <div>
            <div className="flex items-center gap-2.5">
              <span
                className="grid h-8 w-8 place-items-center rounded-lg text-sm font-bold text-white"
                style={{ backgroundColor: 'var(--df-brand-primary)' }}
              >
                D
              </span>
              <span className="text-base font-bold">DineFlow</span>
            </div>

            <h1 className="mt-5 text-3xl font-semibold leading-tight" style={{ fontFamily: 'var(--df-font-editorial)' }}>
              One connected restaurant.
            </h1>
            <p className="mt-2 text-sm" style={{ color: 'var(--df-text-secondary)' }}>
              Access your authorized operations workspace.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-2 lg:grid-cols-4">
              {PREVIEW_TABLES.map((t) => (
                <div
                  key={t.id}
                  className="rounded-lg border p-2.5 text-xs"
                  style={{ backgroundColor: t.bg, borderColor: 'var(--df-border-subtle)', color: t.fg }}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>{t.id}</span>
                    {t.alert && <Bell className="h-3.5 w-3.5" aria-hidden="true" />}
                  </div>
                  <p className="mt-4 font-semibold">{t.label}</p>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'var(--df-text-secondary)' }}>{t.meta}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="mt-6 text-xs" style={{ color: 'var(--df-text-secondary)' }}>
            Illustrative product preview
          </p>
        </Panel>

        {/* Right on desktop, first on mobile: G00-login Staff credentials form */}
        <Panel className="order-1 md:order-2">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--df-brand-primary)' }}>
            Staff Access
          </p>
          <h2 className="mt-1 text-2xl font-bold">Sign in to DineFlow</h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--df-text-secondary)' }}>
            Use your restaurant staff credentials.
          </p>

          {expiredParam && !errorMsg && (
            <div className="mt-4">
              <StateBanner tone="warning" message="Your session has expired. Please sign in again." />
            </div>
          )}

          {errorMsg && (
            <div className="mt-4">
              <StateBanner tone="danger" message={errorMsg} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            <div>
              <label htmlFor="staff-email" className="block text-sm font-semibold">
                Email
              </label>
              <input
                id="staff-email"
                name="login"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@ramanam.demo"
                className="mt-1.5 w-full rounded-lg border bg-white px-3 py-2.5 text-sm outline-none focus:ring-2"
                style={{ borderColor: 'var(--df-border-control)', '--tw-ring-color': 'var(--df-focus-ring)' } as React.CSSProperties}
              />
            </div>

            <div>
              <label htmlFor="staff-password" className="block text-sm font-semibold">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="staff-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border bg-white px-3 py-2.5 pr-10 text-sm outline-none focus:ring-2"
                  style={{ borderColor: 'var(--df-border-control)', '--tw-ring-color': 'var(--df-focus-ring)' } as React.CSSProperties}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3"
                  style={{ color: 'var(--df-text-secondary)' }}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          <p className="mt-4 text-xs" style={{ color: 'var(--df-text-secondary)' }}>
            Role home determined by server authorization.
          </p>
        </Panel>
      </div>
    </main>
  );
}
