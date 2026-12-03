import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Atom,
  Cpu,
  LayoutDashboard,
  LogIn,
  LogOut,
  Moon,
  Radio,
  Sprout,
  Sun,
  Tractor,
} from 'lucide-react';
import { useAgro } from '../context/AgroContext';
import { useAuth } from '../context/AuthContext';

export const AppNavbar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme, apiOnline, openDrawer } = useAgro();
  const { user, logout } = useAuth();
  const isLanding = location.pathname === '/';
  const isLogin = location.pathname === '/login';

  if (isLogin) return null;

  if (isLanding) {
    return (
      <header className="fixed top-4 left-0 right-0 z-40 px-4 sm:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between rounded-full border border-white/20 bg-[#0D1610]/65 px-5 py-3 backdrop-blur-md shadow-glass">
          <Link to="/" className="flex items-center gap-2.5 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-lime-400 to-emerald-500 text-[#0A100C] shadow-md">
              <Sprout className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight">
              Kanmani <span className="font-kannada text-lime-400">ಕಣ್ಮಣಿ</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-white/85">
            <a href="#solutions" className="hover:text-lime-300 transition-colors">
              Solutions
            </a>
            <a href="#field-intelligence" className="hover:text-lime-300 transition-colors">
              Field Intelligence
            </a>
            <a href="#ai-models" className="hover:text-lime-300 transition-colors">
              AI &amp; QML Models
            </a>
            <Link to="/kanmani-rover" className="hover:text-lime-300 transition-colors">
              Live Rover Hub
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to={user ? '/kanmani-rover' : '/login'}
              className="group inline-flex items-center gap-2.5 rounded-full bg-lime-400 pl-4 pr-1.5 py-1.5 text-sm font-semibold text-[#0A100C] transition-all hover:bg-lime-300"
            >
              <span>{user ? 'Open Command Center' : 'Sign In / Launch'}</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0A100C] text-lime-300 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </Link>
          </div>
        </div>
      </header>
    );
  }

  const isLight = theme === 'light';
  const navItems = [
    { path: '/kanmani-rover', label: 'Kanmani Rover & QML', icon: Radio },
    { path: '/dashboard', label: 'Field Command', icon: LayoutDashboard },
    { path: '/operations', label: 'Greenhouse Ops', icon: Tractor },
    { path: '/predict', label: 'AI Prediction', icon: Cpu },
    { path: '/quantum-defense', label: 'Quantum Defense', icon: Atom },
  ];

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-xl transition-colors ${
        isLight
          ? 'border-[#E7E0D3] bg-[#F7F3EB]/90 text-[#14532D]'
          : 'border-white/10 bg-[#0A100C]/85 text-white'
      }`}
    >
      <div className="mx-auto flex max-w-[1620px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-5">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-lime-400 to-emerald-600 text-[#0A100C] shadow">
              <Sprout className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <div className="text-base font-bold tracking-tight">
                Kanmani <span className={`font-kannada ${isLight ? 'text-emerald-600' : 'text-lime-400'}`}>ಕಣ್ಮಣಿ</span>
              </div>
              <div className={`text-[10px] ${isLight ? 'text-emerald-900/60' : 'text-white/50'}`}>
                AgroSense AI · QML Robotics OS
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
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? isLight
                        ? 'bg-[#14532D] text-white shadow-sm'
                        : 'bg-lime-400/15 text-lime-300 border border-lime-400/30'
                      : isLight
                        ? 'text-[#14532D]/75 hover:bg-emerald-950/5'
                        : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] font-medium border ${
              apiOnline
                ? isLight
                  ? 'border-emerald-600/30 bg-emerald-50 text-emerald-800'
                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : isLight
                  ? 'border-amber-600/30 bg-amber-50 text-amber-800'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                apiOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
              }`}
            />
            {apiOnline ? 'Live ML API' : 'Offline Mode'}
          </span>

          <button
            type="button"
            onClick={() => openDrawer('crop')}
            className={`hidden md:inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
              isLight
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-lime-400 text-[#0A100C] hover:bg-lime-300'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            Quick Predict
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-all ${
              isLight
                ? 'border-[#D9CEBC] bg-white text-[#14532D] hover:bg-[#EFE8DA]'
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
              title={`Signed in as ${user.email} — click to sign out`}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                isLight
                  ? 'border-[#D9CEBC] bg-white text-[#14532D]'
                  : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              <span className="hidden sm:inline max-w-[110px] truncate">{user.name}</span>
              <LogOut className="h-3.5 w-3.5" />
            </button>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-1 rounded-full bg-lime-400 px-3 py-1.5 text-xs font-bold text-[#0A100C]"
            >
              <LogIn className="h-3.5 w-3.5" /> Sign In
            </Link>
          )}
        </div>
      </div>

      {/* Compact Nav for tablet/mobile */}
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
                    ? 'bg-[#14532D] text-white'
                    : 'bg-lime-400/20 text-lime-300'
                  : 'opacity-75'
              }`}
            >
              <Icon className="h-3 w-3" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
};
