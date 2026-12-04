import React, { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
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
  const menuRef = useRef<HTMLDialogElement>(null);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);
  useEffect(() => {
    const menu = menuRef.current;
    if (!menu || !mobileOpen) return;
    menu.showModal();
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const context = gsap.context(() => {
        gsap.fromTo(menu, {opacity:0}, {opacity:1,duration:.2});
        gsap.fromTo(menu.querySelectorAll('nav a'), {y:18,opacity:0}, {y:0,opacity:1,stagger:.045,duration:.35,ease:'power3.out'});
      }, menu);
      return () => context.revert();
    });
    const desktop=window.matchMedia('(min-width: 1024px)');
    const resize=()=>{if(desktop.matches)setMobileOpen(false);};
    desktop.addEventListener('change',resize);
    return () => {desktop.removeEventListener('change',resize);media.revert();document.body.style.overflow=oldOverflow;menu.close();menuTrigger.current?.focus();};
  }, [mobileOpen]);

  const isLogin = location.pathname === '/login';
  if (isLogin) return null;

  const isEditorial = EDITORIAL_PATHS.has(location.pathname);

  if (isEditorial) {
    return (
      <header
        className="sticky top-0 z-40 border-b border-border-subtle backdrop-blur-md"
        style={{ backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 90%, transparent)' }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-8">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 text-ink"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-contrast shadow-sm">
              <Sprout className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight">
              Kanmani <span className="font-kannada text-accent">ಕಣ್ಮಣಿ</span>
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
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
                      ? 'bg-ink text-accent-contrast'
                      : 'text-ink-secondary hover:bg-elevated hover:text-ink'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden lg:flex items-center gap-2.5">
            <Link
              to={user ? '/predict' : '/login'}
              className="rounded-full border border-border-subtle bg-surface px-4 py-2 font-display text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Quantum Lab
            </Link>
            <Link
              to={user ? '/kanmani-rover' : '/login'}
              className="group inline-flex items-center gap-2 rounded-full bg-accent pl-4 pr-2 py-1.5 font-display text-xs font-semibold text-accent-contrast transition-colors hover:bg-accent-hover"
            >
              <span>{user ? 'Open 3D Gazebo Twin' : 'Launch Console'}</span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>
          </div>

          <button
            type="button"
            ref={menuTrigger}
            aria-controls="mobile-navigation"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border-subtle bg-surface text-ink lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <dialog ref={menuRef} id="mobile-navigation" aria-label="Mobile navigation" onCancel={() => setMobileOpen(false)} className="mobile-navigation lg:hidden">
            <div className="flex items-center justify-between pb-8"><span className="font-display text-xl font-bold">Explore Kanmani</span><button type="button" aria-label="Close navigation menu" onClick={() => setMobileOpen(false)} className="flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle"><X className="h-5 w-5" /></button></div>
            <nav className="flex flex-col gap-1.5">
              {EDITORIAL_LINKS.map((item) => {
                const active = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileOpen(false)}
                    className={`flex min-h-11 items-center rounded-xl px-4 py-2.5 font-display text-sm font-semibold ${
                      active ? 'bg-ink text-accent-contrast' : 'text-ink hover:bg-elevated'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <Link
                to={user ? '/kanmani-rover' : '/login'}
                onClick={() => setMobileOpen(false)}
                className="mt-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 font-display text-sm font-semibold text-accent-contrast"
              >
                Open 3D Gazebo Twin <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </nav>
            <p className="mt-auto pt-8 text-sm text-[var(--text-secondary)]">Agricultural robotics research. Built for a closer look.</p>
          </dialog>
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
          ? 'border-border-subtle bg-canvas text-ink'
          : 'border-specimen-border bg-specimen-bg text-specimen-text'
      }`}
    >
      <div className="mx-auto flex max-w-[1620px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-5">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-contrast shadow">
              <Sprout className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <div className="font-display text-base font-bold tracking-tight">
                Kanmani{' '}
                <span className={`font-kannada ${isLight ? 'text-accent' : 'text-specimen-accent'}`}>
                  ಕಣ್ಮಣಿ
                </span>
              </div>
              <div className={`text-[10px] ${isLight ? 'text-ink-secondary' : 'text-specimen-muted'}`}>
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
                        ? 'bg-ink text-accent-contrast'
                        : 'border border-specimen-accent/40 bg-specimen-elevated text-specimen-accent'
                      : isLight
                        ? 'text-ink-secondary hover:bg-elevated'
                        : 'text-specimen-muted hover:bg-specimen-elevated hover:text-specimen-text'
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
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium ${
              apiOnline
                ? isLight
                  ? 'border-status-success/35 bg-surface text-status-success'
                  : 'border-specimen-accent/35 bg-specimen-elevated text-specimen-accent'
                : isLight
                  ? 'border-status-warning/35 bg-surface text-status-warning'
                  : 'border-specimen-highlight/40 bg-specimen-elevated text-specimen-highlight'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${apiOnline ? 'bg-status-success' : 'bg-status-warning'}`}
              aria-hidden="true"
            />
            {apiOnline ? 'Live QML API' : 'Offline Mode'}
          </span>

          <button
            type="button"
            onClick={() => openDrawer('disease')}
            className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-accent-contrast transition-colors hover:bg-accent-hover"
          >
            <Atom className="h-3.5 w-3.5" aria-hidden="true" />
            Quantum Scan
          </button>

          <button
            type="button"
            aria-label="Toggle light and dark theme"
            onClick={toggleTheme}
            className={`inline-flex min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 items-center justify-center rounded-full border p-2 text-xs font-medium transition-colors ${
              isLight
                ? 'border-border-subtle bg-surface text-ink hover:bg-elevated'
                : 'border-specimen-border bg-specimen-elevated text-specimen-text hover:border-specimen-accent/50'
            }`}
          >
            {isLight ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5 text-specimen-highlight" />}
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              title={`Signed in as ${user.email} — sign out`}
              className={`inline-flex min-h-11 sm:min-h-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                isLight
                  ? 'border-border-subtle bg-surface text-ink'
                  : 'border-specimen-border bg-specimen-elevated text-specimen-text'
              }`}
            >
              <span className="hidden sm:inline max-w-[110px] truncate">{user.name}</span>
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <Link
              to="/login"
              className="inline-flex min-h-11 sm:min-h-0 items-center gap-1 rounded-full bg-accent px-3.5 py-1.5 text-xs font-bold text-accent-contrast"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" /> Sign In
            </Link>
          )}
        </div>
      </div>

      {/* Compact mobile console nav */}
      <div className="flex xl:hidden items-center justify-around gap-1 overflow-x-auto border-t border-specimen-border px-2 py-1 text-[11px]">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 py-2 font-medium ${
                active
                  ? isLight
                    ? 'bg-ink text-accent-contrast'
                    : 'bg-specimen-elevated text-specimen-accent'
                  : 'opacity-80'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
};
