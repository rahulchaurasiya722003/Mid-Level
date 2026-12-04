import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Brain,
  LayoutDashboard,
  Play,
  Layers,
  FileBarChart2,
  User,
  Menu,
  X,
  Sparkles,
  LogOut,
  LogIn,
  UserPlus,
} from 'lucide-react';
import type { UserProfile } from '../types';

interface NavbarProps {
  user: UserProfile | null;
  onLogout: () => Promise<void>;
}

export function Navbar({ user, onLogout }: NavbarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const navLinks = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/play', label: 'Play Game', icon: Play },
    { to: '/levels', label: '30 Levels', icon: Layers },
    { to: '/report', label: 'Intelligence Report', icon: FileBarChart2 },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  const isActive = (path: string) =>
    location.pathname === path || (path === '/play' && location.pathname.startsWith('/play/'));

  const handleLogoutClick = async () => {
    setLoggingOut(true);
    try {
      await onLogout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex shrink-0 items-center gap-2.5 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F766E] to-[#2563EB] text-white shadow-sm transition-transform group-hover:scale-105">
            <Brain className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-[#1E293B]">MIND</span>
            <span className="text-lg font-extrabold tracking-tight text-[#0F766E]">LEVEL</span>
            <p className="hidden text-[10px] font-semibold uppercase tracking-wider text-slate-400 sm:block">
              Intelligence Training
            </p>
          </div>
        </Link>

        {user ? (
          <nav className="hidden items-center gap-1 lg:flex">
            {navLinks.map(({ to, label, icon: Icon }) => {
              const active = isActive(to);
              return (
                <Link
                  key={to}
                  to={to}
                  className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-semibold transition-all ${
                    active
                      ? 'bg-[#D1FAE5]/70 text-[#0F766E]'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-[#1E293B]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                </Link>
              );
            })}
          </nav>
        ) : (
          <nav className="hidden items-center gap-2 md:flex">
            <Link
              to="/"
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                location.pathname === '/' ? 'bg-[#D1FAE5]/60 text-[#0F766E]' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Overview
            </Link>
          </nav>
        )}

        <div className="flex shrink-0 items-center gap-2.5">
          {user ? (
            <>
              <Link
                to="/profile"
                className="hidden shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#1E293B] shadow-2xs transition hover:border-[#0F766E]/40 sm:flex"
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#0F766E] text-[10px] font-bold text-white">
                  {user.currentLevel}
                </span>
                <span>{user.rankName}</span>
                <span className="text-slate-300">•</span>
                <span className="flex items-center gap-1 text-[#2563EB]">
                  <Sparkles className="h-3.5 w-3.5" />
                  {user.totalXp.toLocaleString()} XP
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogoutClick}
                disabled={loggingOut}
                className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 lg:inline-flex"
              >
                <LogOut className="h-3.5 w-3.5" />
                {loggingOut ? 'Signing Out...' : 'Logout'}
              </button>
            </>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                to="/login"
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  location.pathname === '/login'
                    ? 'bg-slate-100 text-[#1E293B]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#1E293B]'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#0D655E]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Create Account
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle navigation"
            aria-expanded={mobileOpen}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
          {user ? (
            <div className="flex flex-col gap-1">
              <div className="mb-2 flex items-center justify-between rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#1E293B]">
                <span>{user.displayName} ({user.rankName})</span>
                <span className="text-[#2563EB]">{user.totalXp.toLocaleString()} XP • L{user.currentLevel}</span>
              </div>
              {navLinks.map(({ to, label, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold ${
                    isActive(to)
                      ? 'bg-[#D1FAE5]/70 text-[#0F766E]'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              ))}
              <button
                type="button"
                onClick={handleLogoutClick}
                disabled={loggingOut}
                className="mt-1 flex items-center gap-2.5 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2.5 text-left text-sm font-bold text-rose-700 hover:bg-rose-100"
              >
                <LogOut className="h-4 w-4" />
                {loggingOut ? 'Signing Out...' : 'Logout'}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Link
                to="/login"
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-[#1E293B] hover:bg-slate-50"
              >
                <LogIn className="h-4 w-4" />
                Sign In
              </Link>
              <Link
                to="/register"
                className="flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#0D655E]"
              >
                <UserPlus className="h-4 w-4" />
                Create Account
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
