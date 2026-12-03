import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login, register, resetPassword } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
      const from = (location.state as { from?: string })?.from;
      navigate(from?.startsWith('/') && !from.startsWith('//') ? from : '/kanmani-rover', {
        replace: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await resetPassword(email);
      setNotice('If an account exists for that email, a Firebase password reset link has been sent.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-[var(--specimen-bg)] p-16 text-[var(--specimen-text)] lg:flex">
        <Link to="/" className="font-display text-xl font-bold tracking-tight">
          kanmani / <span className="font-kannada text-[var(--specimen-accent)]">ಕಣ್ಮಣಿ</span>
        </Link>
        <div>
          <svg viewBox="0 0 400 260" className="w-full" aria-hidden="true">
            <path
              d="M40 230C70 90 310 240 360 40M40 200C70 60 310 210 360 10M40 260C70 120 310 270 360 70"
              stroke="var(--specimen-accent)"
              strokeOpacity="0.65"
              fill="none"
              strokeWidth="2"
            />
            <circle cx="216" cy="160" r="46" fill="var(--status-error)" fillOpacity="0.85" />
            <path
              d="M205 120L213 98L223 123L244 112"
              stroke="var(--specimen-highlight)"
              fill="none"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <h1 className="font-display text-5xl font-bold leading-tight">
            Every field has
            <br />a story to tell.
          </h1>
          <p className="mt-6 max-w-sm text-[var(--specimen-muted)]">
            Inspect the rover simulation, compare leaf models, and keep your research inquiries
            private.
          </p>
        </div>
        <span className="font-mono text-xs text-[var(--specimen-muted)]">
          Agricultural robotics research platform
        </span>
      </section>

      <section className="flex items-center justify-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-md rounded-[2rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 shadow-sm">
          <Link
            to="/"
            className="mb-8 inline-flex min-h-11 items-center gap-2 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--accent-primary)]"
          >
            <ArrowLeft size={16} aria-hidden="true" /> Back to Kanmani
          </Link>

          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {mode === 'login' ? 'Welcome to the lab.' : 'Start your field notebook.'}
          </h1>
          <p className="mt-2.5 text-sm text-[var(--text-secondary)]">
            {mode === 'login'
              ? 'Sign in to your research workspace.'
              : 'Create a private Kanmani research account.'}
          </p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            {mode === 'register' && (
              <label className="block text-sm font-medium text-[var(--text-primary)]">
                Your name
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)]"
                />
              </label>
            )}

            <label className="block text-sm font-medium text-[var(--text-primary)]">
              Email address
              <input
                required
                type="email"
                maxLength={180}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)]"
              />
            </label>

            <label className="block text-sm font-medium text-[var(--text-primary)]">
              Password
              <input
                required
                type="password"
                minLength={mode === 'register' ? 8 : 1}
                maxLength={128}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)]"
              />
            </label>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-[var(--status-error)]/30 bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-error)]"
              >
                {error}
              </p>
            )}

            {notice && (
              <p
                role="status"
                className="rounded-xl border border-[var(--status-success)]/30 bg-[var(--accent-tint)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-success)]"
              >
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-between rounded-full bg-[var(--accent-primary)] px-6 py-3 font-display text-sm font-semibold text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              <span>{busy ? 'Connecting…' : mode === 'login' ? 'Sign in' : 'Create account'}</span>
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm">
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError('');
                setNotice('');
              }}
              className="font-medium text-[var(--accent-primary)] underline underline-offset-2 hover:text-[var(--accent-hover)]"
            >
              {mode === 'login' ? 'New here? Create an account' : 'Already registered? Sign in'}
            </button>

            {mode === 'login' && (
              <button
                type="button"
                disabled={busy}
                onClick={handleReset}
                className="text-xs font-medium text-[var(--text-secondary)] underline underline-offset-2 hover:text-[var(--accent-primary)]"
              >
                Forgot password?
              </button>
            )}
          </div>

          <p className="mt-7 text-xs leading-relaxed text-[var(--text-secondary)]">
            Protected by Firebase Authentication. Simulation output is research evidence, not a
            treatment prescription.
          </p>
        </div>
      </section>
    </div>
  );
}
