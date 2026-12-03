import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Atom,
  Lock,
  Mail,
  ShieldCheck,
  Sprout,
  User,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/kanmani-rover';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [role, setRole] = useState('Agronomist');
  const [email, setEmail] = useState('farmer@kanmani.ag');
  const [password, setPassword] = useState('kanmani2026');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [liveStats, setLiveStats] = useState<{ cAcc: string; qAcc: string; nTest: number } | null>(null);

  useEffect(() => {
    fetch('/v1/training-metrics')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        const cAcc = ((d.classical?.fullCnnLr?.test?.accuracy ?? 0) * 100).toFixed(1) + '%';
        const qAcc = ((d.quantum?.selectedModel?.test?.accuracy ?? 0) * 100).toFixed(1) + '%';
        const nTest = d.dataset?.totals?.test ?? 0;
        setLiveStats({ cAcc, qAcc, nTest });
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password, role);
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoQuickLogin = async () => {
    setError('');
    setBusy(true);
    try {
      await login('farmer@kanmani.ag', 'kanmani2026');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed. Ensure FastAPI is running on :8000.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#060C09] text-white flex items-center justify-center p-4">
      {/* Animated Botanical + 4-Qubit Quantum Mesh Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div
          animate={{ opacity: [0.22, 0.38, 0.22], scale: [1, 1.07, 1] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-32 -left-32 h-[520px] w-[520px] rounded-full bg-emerald-500/20 blur-[120px]"
        />
        <motion.div
          animate={{ opacity: [0.18, 0.32, 0.18], scale: [1.05, 0.96, 1.05] }}
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-36 -right-36 h-[560px] w-[560px] rounded-full bg-lime-400/15 blur-[130px]"
        />
        <svg
          className="absolute inset-0 h-full w-full opacity-[0.14]"
          viewBox="0 0 1200 800"
          fill="none"
          aria-hidden="true"
        >
          {[160, 320, 480, 640].map((y, idx) => (
            <g key={y}>
              <line x1="0" y1={y} x2="1200" y2={y} stroke="#84CC16" strokeWidth="1" strokeDasharray="6 8" />
              <motion.circle
                cx={220 + idx * 170}
                cy={y}
                r="7"
                fill="#84CC16"
                animate={{ cx: [180 + idx * 140, 960 - idx * 90, 180 + idx * 140] }}
                transition={{ duration: 14 + idx * 2, repeat: Infinity, ease: 'easeInOut' }}
              />
            </g>
          ))}
          {[320, 560, 820].map((x) => (
            <line key={x} x1={x} y1="160" x2={x} y2="640" stroke="#22C55E" strokeWidth="1" strokeOpacity="0.5" />
          ))}
        </svg>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-white/15 bg-[#0B1410]/85 shadow-glass backdrop-blur-2xl lg:grid-cols-12"
      >
        {/* Left Brand & Capabilities Panel */}
        <div className="flex flex-col justify-between bg-gradient-to-br from-emerald-950/80 via-[#0C1913] to-[#08100C] p-8 sm:p-10 lg:col-span-6 border-b lg:border-b-0 lg:border-r border-white/10">
          <div>
            <div className="inline-flex items-center gap-2.5 rounded-full border border-lime-400/30 bg-lime-400/10 px-3.5 py-1.5 text-xs font-semibold text-lime-300">
              <Atom className="h-3.5 w-3.5" />
              Precision Robotics · Classical CNN + 4-Qubit PennyLane VQC
            </div>

            <div className="mt-7 flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-lime-400 to-emerald-500 text-[#0A100C] shadow-lg">
                <Sprout className="h-6 w-6" />
              </span>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Kanmani <span className="font-kannada text-lime-400">ಕಣ್ಮಣಿ</span>
                </h1>
                <p className="text-xs text-slate-400">AgroSense Autonomous Agricultural Intelligence</p>
              </div>
            </div>

            <p className="mt-6 text-sm leading-relaxed text-slate-300">
              Command your Gazebo Harmonic agricultural rover, compare real PlantVillage ResNet18 CNN
              and 4-qubit PennyLane VQC predictions, and converse with Kanmani in locked Kannada or
              English voice modes.
            </p>

            <div className="mt-8 grid grid-cols-2 gap-3 font-mono text-xs">
              <div className="rounded-2xl border border-cyan-400/35 bg-cyan-950/25 p-3.5">
                <div className="text-[10px] uppercase tracking-wider text-cyan-300">Primary: 4q Quantum VQC</div>
                <div className="mt-1 text-lg font-bold text-cyan-300">{liveStats?.qAcc ?? '—'}</div>
                <div className="text-[11px] text-slate-300">
                  84 params · n={liveStats?.nTest ?? '…'} test
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Classical CNN Ref</div>
                <div className="mt-1 text-lg font-bold text-lime-300">{liveStats?.cAcc ?? '—'}</div>
                <div className="text-[11px] text-slate-400">8.4M params ResNet18</div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>
              JWT-authenticated command session · Simulated rover treatments require explicit
              confirmation.
            </span>
          </div>
        </div>

        {/* Right Auth Form */}
        <div className="p-8 sm:p-10 lg:col-span-6 flex flex-col justify-center">
          <div className="flex rounded-full border border-white/10 bg-white/5 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 rounded-full py-2 text-xs font-bold transition-all ${
                mode === 'login' ? 'bg-lime-400 text-[#0A100C]' : 'text-slate-300 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 rounded-full py-2 text-xs font-bold transition-all ${
                mode === 'register' ? 'bg-lime-400 text-[#0A100C]' : 'text-slate-300 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <>
                <label className="block text-xs font-semibold text-slate-300">
                  Full Name
                  <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 focus-within:border-lime-400">
                    <User className="h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Dr. Shreyas Gowda"
                      className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                    />
                  </div>
                </label>

                <label className="block text-xs font-semibold text-slate-300">
                  Role
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#0E1914] px-3.5 py-2.5 text-sm text-white outline-none focus:border-lime-400"
                  >
                    <option value="Rover Operator">Rover Operator</option>
                    <option value="Agronomist">Agronomist</option>
                    <option value="Robotics Researcher">Robotics Researcher</option>
                  </select>
                </label>
              </>
            )}

            <label className="block text-xs font-semibold text-slate-300">
              Email Address
              <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 focus-within:border-lime-400">
                <Mail className="h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="farmer@kanmani.ag"
                  className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                />
              </div>
            </label>

            <label className="block text-xs font-semibold text-slate-300">
              Password
              <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 focus-within:border-lime-400">
                <Lock className="h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                />
              </div>
            </label>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-400/40 bg-red-950/60 px-3.5 py-2.5 text-xs text-red-200"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime-400 py-3 text-sm font-bold text-[#0A100C] transition-all hover:bg-lime-300 disabled:opacity-50"
            >
              {busy ? 'Authenticating…' : mode === 'login' ? 'Enter Command Center' : 'Create & Sign In'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-[11px] text-slate-500">
            <span className="h-px flex-1 bg-white/10" />
            OR DEMO ACCESS
            <span className="h-px flex-1 bg-white/10" />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleDemoQuickLogin}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/10 py-2.5 text-xs font-bold text-emerald-200 transition-colors hover:bg-emerald-500/20"
          >
            <Zap className="h-4 w-4 text-lime-300" />
            Demo Quick-Login (farmer@kanmani.ag)
          </button>
        </div>
      </motion.div>
    </div>
  );
};

