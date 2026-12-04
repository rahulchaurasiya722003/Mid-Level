import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, Link } from 'react-router-dom';
import { api, subscribeAuthEvents } from './api';
import { Navbar } from './components/Navbar';
import { LandingPage } from './pages/LandingPage';
import type { UserProfile } from './types';

const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const GamePage = lazy(() => import('./pages/GamePage').then((m) => ({ default: m.GamePage })));
const LevelsPage = lazy(() => import('./pages/LevelsPage').then((m) => ({ default: m.LevelsPage })));
const ReportPage = lazy(() => import('./pages/ReportPage').then((m) => ({ default: m.ReportPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));

function PageLoader() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="h-32 animate-pulse rounded-2xl bg-slate-200/70" />
    </div>
  );
}

function ProtectedRoute({
  user,
  authReady,
  children,
}: {
  user: UserProfile | null;
  authReady: boolean;
  children: React.ReactNode;
}) {
  const location = useLocation();
  if (!authReady) return <PageLoader />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <>{children}</>;
}

function PublicOnlyRoute({
  user,
  authReady,
  children,
}: {
  user: UserProfile | null;
  authReady: boolean;
  children: React.ReactNode;
}) {
  if (!authReady) return <PageLoader />;
  if (user) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

function NotFoundPage({ user }: { user: UserProfile | null }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <span className="rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-bold text-[#0F766E]">404 — Page Not Found</span>
      <h1 className="mt-4 text-3xl font-extrabold text-[#1E293B]">This neural path doesn&apos;t exist</h1>
      <p className="mt-2 text-sm text-slate-600">
        The page you requested could not be found. Return to MINDLEVEL to continue your training.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          to={user ? '/dashboard' : '/'}
          className="rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#0D655E]"
        >
          {user ? 'Go to Dashboard' : 'Back to Home'}
        </Link>
        {!user && (
          <Link
            to="/login"
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-[#1E293B] hover:bg-slate-50"
          >
            Sign In
          </Link>
        )}
      </div>
    </div>
  );
}

export function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .restoreSession()
      .then((u) => {
        if (active) setUser(u);
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });

    const unsub = subscribeAuthEvents((ev) => {
      if (ev.type === 'expired') {
        setUser(null);
        setSessionMessage('Your session has expired or is no longer valid. Please sign in again.');
      } else if (ev.type === 'logout') {
        setUser(null);
        setSessionMessage('You have been signed out safely.');
      } else if (ev.type === 'user') {
        setUser(ev.user);
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  const handleLogout = useCallback(async () => {
    await api.logout();
  }, []);

  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col overflow-x-hidden bg-[#F8FAFC] text-[#1E293B]">
        <Navbar user={user} onLogout={handleLogout} />
        <main className="flex-1 min-w-0">
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<LandingPage user={user} />} />
              <Route
                path="/login"
                element={
                  <PublicOnlyRoute user={user} authReady={authReady}>
                    <LoginPage
                      onLoginSuccess={(u) => {
                        setSessionMessage(null);
                        setUser(u);
                      }}
                      sessionMessage={sessionMessage}
                      onClearSessionMessage={() => setSessionMessage(null)}
                    />
                  </PublicOnlyRoute>
                }
              />
              <Route
                path="/register"
                element={
                  <PublicOnlyRoute user={user} authReady={authReady}>
                    <RegisterPage />
                  </PublicOnlyRoute>
                }
              />
              <Route
                path="/forgot-password"
                element={
                  <PublicOnlyRoute user={user} authReady={authReady}>
                    <ForgotPasswordPage />
                  </PublicOnlyRoute>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute user={user} authReady={authReady}>
                    <DashboardPage onUserChange={setUser} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/play"
                element={
                  <ProtectedRoute user={user} authReady={authReady}>
                    <GamePage onUserChange={setUser} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/play/:levelNumber"
                element={
                  <ProtectedRoute user={user} authReady={authReady}>
                    <GamePage onUserChange={setUser} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/levels"
                element={
                  <ProtectedRoute user={user} authReady={authReady}>
                    <LevelsPage onUserChange={setUser} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/report"
                element={
                  <ProtectedRoute user={user} authReady={authReady}>
                    <ReportPage onUserChange={setUser} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute user={user} authReady={authReady}>
                    <ProfilePage onUserChange={setUser} onLogout={handleLogout} />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<NotFoundPage user={user} />} />
            </Routes>
          </Suspense>
        </main>
        <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500 px-4">
          <p>
            <strong>MINDLEVEL</strong> — Unified Cognitive Training &amp; Telemetry Platform • Designed for skill training
            and performance tracking (not clinical IQ assessment).
          </p>
        </footer>
      </div>
    </BrowserRouter>
  );
}

export default App;
