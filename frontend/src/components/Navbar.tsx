import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Atom,
  Cpu,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Radio,
  Sprout,
  Sun,
  X,
} from 'lucide-react';
import { useAgro } from '../context/AgroContext';
import { useAuth } from '../context/AuthContext';

const EDITORIAL_PATHS = new Set(['/', '/work', '/solutions', '/about', '/contact']);

const EDITORIAL_LINKS = [
  { path: '/', label: 'Home' },
  { path: '/work', label: 'Work & Modules' },
  { path: '/about', label: 'About & Research' },
  { path: '/contact', label: 'Contact' },
];

export const AppNavbar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme, apiOnline, openDrawer } = useAgro();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isLogin = location.pathname === '/login';
  if (isLogin) return null;

  const isEditorial = EDITORIAL_PATHS.has(location.pathname);

  if (isEditorial) {
    return (
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[#F2F4EE]/88 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-8">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 text-[var(--text-primary)]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white shadow-sm">
              <Sprout className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight">
              Kanmani <span className="font-kannada text-[var(--accent-primary)]">ಕಣ್ಮಣಿ</span>
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            {EDITORIAL_LINKS.map((item) => {
              const active =
                location.pathname === item.path ||
                (item.path === '/work' && location.pathname === '/solutions');
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`rounded-full px-4 py-1.5 font-display text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[var(--text-primary)] text-white'
                      : 'text-[var(--text-muted)] hover:bg-black/[0.04] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <Link
              to={user ? '/predict' : '/login'}
              className="rounded-full border border-[var(--border-subtle)] bg-white px-4 py-2 font-display text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
            >
              Quantum Lab
            </Link>
            <Link
              to={user ? '/kanmani-rover' : '/login'}
              className="group inline-flex items-center gap-2 rounded-full bg-[var(--accent-primary)] pl-4 pr-2 py-1.5 font-display text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              <span>{user ? 'Open 3D Gazebo Twin' : 'Launch Console'}</span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>
          </div>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-white text-[var(--text-primary)] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-[var(--border-subtle)] bg-[#F2F4EE] px-4 py-4 md:hidden">
            <nav className="flex flex-col gap-1.5">
              {EDITORIAL_LINKS.map((item) => {
                const active = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileOpen(false)}
                    className={`rounded-xl px-4 py-2.5 font-display text-sm font-semibold ${
                      active
                        ? 'bg-[var(--text-primary)] text-white'
                        : 'text-[var(--text-primary)] hover:bg-black/5'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <Link
                to={user ? '/kanmani-rover' : '/login'}
                onClick={() => setMobileOpen(false)}
                className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 font-display text-sm font-semibold text-white"
              >
                Open 3D Gazebo Twin <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </nav>
          </div>
        )}
      </header>
    );
  }

  // Live Robotics / Quantum Telemetry Console Navbar
  const isLight = theme === 'light';
  const navItems = [
    { path: '/kanmani-rover', label: 'Gazebo 3D Twin', icon: Radio },
    { path: '/predict', label: 'Quantum Disease Lab', icon: Cpu },
    { path: '/quantum-defense', label: 'Quantum Defense', icon: Atom },
  ];

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-xl transition-colors ${
        isLight
          ? 'border-[#D5DDD0] bg-[#F2F4EE]/92 text-[#0F2419]'
          : 'border-white/10 bg-[#0A100C]/88 text-white'
      }`}
    >
      <div className="mx-auto flex max-w-[1620px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-5">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#136F3A] text-white shadow">
              <Sprout className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <div className="font-display text-base font-bold tracking-tight">
                Kanmani <span className={`font-kannada ${isLight ? 'text-[#136F3A]' : 'text-lime-400'}`}>ಕಣ್ಮಣಿ</span>
              </div>
              <div className={`text-[10px] ${isLight ? 'text-[#43584B]' : 'text-white/55'}`}>
                Quantum Robotics Console
              </div>
            </div>
          </Link>

          <nav className="hidden xl:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? isLight
                        ? 'bg-[#0F2419] text-white'
                        : 'bg-lime-400/15 text-lime-300 border border-lime-400/30'
                      : isLight
                        ? 'text-[#43584B] hover:bg-black/5'
                        : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
            <span className="mx-1 h-4 w-px bg-current opacity-15" aria-hidden="true" />
            <Link to="/work" className="rounded-full px-2.5 py-1.5 text-xs font-medium opacity-75 hover:opacity-100">
              Modules
            </Link>
            <Link to="/about" className="rounded-full px-2.5 py-1.5 text-xs font-medium opacity-75 hover:opacity-100">
              Research
            </Link>
            <Link to="/contact" className="rounded-full px-2.5 py-1.5 text-xs font-medium opacity-75 hover:opacity-100">
              Contact
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] font-medium border ${
              apiOnline
                ? isLight
                  ? 'border-emerald-700/30 bg-emerald-50 text-emerald-900'
                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : isLight
                  ? 'border-amber-700/30 bg-amber-50 text-amber-900'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${apiOnline ? 'bg-emerald-500' : 'bg-amber-500'}`}
              aria-hidden="true"
            />
            {apiOnline ? 'Live QML API' : 'Offline Mode'}
          </span>

          <button
            type="button"
            onClick={() => openDrawer('disease')}
            className={`hidden md:inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              isLight
                ? 'bg-[#136F3A] text-white hover:bg-[#0E582D]'
                : 'bg-lime-400 text-[#0A100C] hover:bg-lime-300'
            }`}
          >
            <Atom className="h-3.5 w-3.5" aria-hidden="true" />
            Quantum Scan
          </button>

          <button
            type="button"
            aria-label="Toggle light and dark theme"
            onClick={toggleTheme}
            className={`inline-flex items-center justify-center rounded-full border p-2 text-xs font-medium transition-colors ${
              isLight
                ? 'border-[#D5DDD0] bg-white text-[#0F2419] hover:bg-[#E7ECE2]'
                : 'border-white/15 bg-white/5 text-white/85 hover:bg-white/10'
            }`}
          >
            {isLight ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5 text-amber-300" />}
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              title={`Signed in as ${user.email} — sign out`}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                isLight
                  ? 'border-[#D5DDD0] bg-white text-[#0F2419]'
                  : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              <span className="hidden sm:inline max-w-[110px] truncate">{user.name}</span>
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-1 rounded-full bg-[#136F3A] px-3 py-1.5 text-xs font-bold text-white"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" /> Sign In
            </Link>
          )}
        </div>
      </div>

      {/* Compact mobile console nav */}
      <div className="flex xl:hidden items-center justify-around overflow-x-auto border-t border-white/10 px-2 py-1.5 text-[11px]">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 font-medium ${
                active
                  ? isLight
                    ? 'bg-[#0F2419] text-white'
                    : 'bg-lime-400/20 text-lime-300'
                  : 'opacity-75'
              }`}
            >
              <Icon className="h-3 w-3" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
};
