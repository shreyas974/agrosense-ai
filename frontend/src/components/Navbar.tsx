import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowUpRight,
  Atom,
  Cpu,
  LayoutDashboard,
  Moon,
  Sprout,
  Sun,
  Tractor,
} from 'lucide-react';
import { useAgro } from '../context/AgroContext';

export const AppNavbar: React.FC = () => {
  const location = useLocation();
  const { theme, toggleTheme, apiOnline, openDrawer } = useAgro();
  const isLanding = location.pathname === '/';

  if (isLanding) {
    return (
      <header className="fixed top-4 left-0 right-0 z-40 px-4 sm:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between rounded-full border border-white/20 bg-[#0D1610]/55 px-5 py-3 backdrop-blur-md shadow-glass">
          <Link to="/" className="flex items-center gap-2.5 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-lime-400 to-emerald-500 text-[#0A100C] shadow-md">
              <Sprout className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight">
              AgroSense <span className="text-lime-400">AI</span>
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
              AI Models
            </a>
            <a href="#insights" className="hover:text-lime-300 transition-colors">
              Insights
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="group inline-flex items-center gap-2.5 rounded-full bg-lime-400 pl-4 pr-1.5 py-1.5 text-sm font-semibold text-[#0A100C] transition-all hover:bg-lime-300"
            >
              <span>Launch Dashboard</span>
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
    { path: '/dashboard', label: 'Field Command', icon: LayoutDashboard },
    { path: '/operations', label: 'Greenhouse Ops', icon: Tractor },
    { path: '/predict', label: 'AI Prediction Suite', icon: Cpu },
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
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-lime-400 to-emerald-600 text-[#0A100C] shadow">
              <Sprout className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <div className="text-base font-bold tracking-tight">
                AgroSense <span className={isLight ? 'text-emerald-600' : 'text-lime-400'}>AI</span>
              </div>
              <div className={`text-[11px] ${isLight ? 'text-emerald-900/60' : 'text-white/50'}`}>
                Precision Agritech OS
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium transition-all ${
                    active
                      ? isLight
                        ? 'bg-[#14532D] text-white shadow-sm'
                        : 'bg-lime-400/15 text-lime-300 border border-lime-400/30'
                      : isLight
                      ? 'text-[#14532D]/75 hover:bg-emerald-950/5'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border ${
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
            {apiOnline ? 'Live ML API' : 'Offline Mock Mode'}
          </span>

          <button
            type="button"
            onClick={() => openDrawer('crop')}
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
              isLight
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-lime-400 text-[#0A100C] hover:bg-lime-300'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            Quick AI Predict
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            title="Switch between Dark Field Command Center and Warm Sand Greenhouse Operations"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
              isLight
                ? 'border-[#D9CEBC] bg-white text-[#14532D] hover:bg-[#EFE8DA]'
                : 'border-white/15 bg-white/5 text-white/85 hover:bg-white/10'
            }`}
          >
            {isLight ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5 text-amber-300" />}
            <span className="hidden lg:inline">{isLight ? 'Dark Command' : 'Sand Greenhouse'}</span>
          </button>
        </div>
      </div>

      {/* Mobile Nav */}
      <div className="flex md:hidden items-center justify-around border-t border-white/10 px-2 py-1.5 text-xs">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${
                active
                  ? isLight
                    ? 'bg-[#14532D] text-white'
                    : 'bg-lime-400/20 text-lime-300'
                  : 'opacity-70'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
};
