import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Save,
  Sparkles,
  History,
  LogOut,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { api } from '../api';
import { evaluatePasswordRules } from './RegisterPage';
import type { AchievementItem, UserProfile } from '../types';

interface ProfilePageProps {
  onUserChange: (u: UserProfile) => void;
  onLogout: () => Promise<void>;
}

export function ProfilePage({ onUserChange, onLogout }: ProfilePageProps) {
  const navigate = useNavigate();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);
  const [completedLevelsCount, setCompletedLevelsCount] = useState(0);
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Edit profile form
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [trainingGoal, setTrainingGoal] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);

  // Change password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [changingPw, setChangingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const loadProfile = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.getProfile();
      setUser(res.user);
      onUserChange(res.user);
      setAchievements(res.achievements);
      setCompletedLevelsCount(res.completedLevelsCount);
      setSessions(res.sessions);
      setDisplayName(res.user.displayName || '');
      setEmail(res.user.email || '');
      setTrainingGoal(res.user.trainingGoal || 'Balanced Cognitive Enhancement');
    } catch (err: any) {
      setLoadError(err.message || 'Unable to load profile details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMsg(null);
    setSaveErr(null);

    if (displayName.trim().length < 2) {
      setSaveErr('Full name must be at least 2 characters.');
      return;
    }

    setSavingProfile(true);
    try {
      const res = await api.updateProfile({
        displayName: displayName.trim(),
        email: email.trim(),
        trainingGoal,
      });
      setUser(res.user);
      onUserChange(res.user);
      setSaveMsg('Profile updated successfully.');
    } catch (err: any) {
      setSaveErr(err.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    setPwErr(null);

    const rules = evaluatePasswordRules(newPassword);
    if (!Object.values(rules).every(Boolean)) {
      setPwErr('New password must be 8+ characters with uppercase, lowercase, and a number.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwErr('New passwords do not match.');
      return;
    }

    setChangingPw(true);
    try {
      const res = await api.changePassword({ currentPassword, newPassword });
      setPwMsg(res.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err: any) {
      setPwErr(err.message || 'Failed to update password.');
    } finally {
      setChangingPw(false);
    }
  };

  const handleLogoutClick = async () => {
    setLoggingOut(true);
    try {
      await onLogout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="h-44 animate-pulse rounded-3xl bg-slate-200/70" />
      </div>
    );
  }

  if (loadError || !user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h2 className="mt-3 text-lg font-extrabold text-[#1E293B]">Unable to Load Profile</h2>
          <p className="mt-1 text-sm text-slate-600">{loadError || 'Please try again.'}</p>
          <button
            type="button"
            onClick={loadProfile}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0D655E]"
          >
            <RotateCcw className="h-4 w-4" /> Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Profile Banner */}
      <div className="flex flex-col justify-between gap-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-center lg:p-8">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#2563EB] text-2xl font-black text-white shadow-md">
            {user.displayName.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold text-[#1E293B]">{user.displayName}</h1>
              <span className="rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-xs font-bold text-[#0F766E]">
                {user.rankName}
              </span>
              {user.isGuest && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  Guest Session
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              @{user.username}
              {user.email ? ` • ${user.email}` : ''} • {completedLevelsCount}/30 Levels Completed • Best Streak:{' '}
              {user.bestStreak}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-2xl bg-[#F8FAFC] px-4 py-3 text-center">
            <p className="text-[11px] font-bold uppercase text-slate-400">Total XP</p>
            <p className="flex items-center justify-center gap-1 text-xl font-extrabold text-[#2563EB]">
              <Sparkles className="h-4 w-4" />
              {user.totalXp.toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl bg-[#F8FAFC] px-4 py-3 text-center">
            <p className="text-[11px] font-bold uppercase text-slate-400">Current Level</p>
            <p className="text-xl font-extrabold text-[#0F766E]">{user.currentLevel} / 30</p>
          </div>
          <button
            type="button"
            onClick={handleLogoutClick}
            disabled={loggingOut}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
          >
            {loggingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
            {loggingOut ? 'Signing Out...' : 'Sign Out'}
          </button>
        </div>
      </div>

      {/* Rank Progression Ladder */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <h2 className="text-base font-extrabold text-[#1E293B]">MINDLEVEL Rank Progression</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {user.rankInfo.ranks.map((r) => {
            const reached = user.totalXp >= r.minXp;
            return (
              <div
                key={r.name}
                className={`rounded-xl border p-3.5 ${
                  reached ? 'border-[#0F766E]/40 bg-[#D1FAE5]/35' : 'border-slate-200 bg-[#F8FAFC] opacity-70'
                }`}
              >
                <p className="text-xs font-extrabold text-[#1E293B]">{r.name}</p>
                <p className="mt-1 text-[11px] font-semibold text-slate-500">{r.minXp.toLocaleString()}+ XP</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Forms: Edit Profile + Account Security */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSaveProfile}
          noValidate
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
        >
          <h2 className="text-lg font-extrabold text-[#1E293B]">Personal Details &amp; Training Goal</h2>
          <div>
            <label htmlFor="prof-name" className="block text-xs font-bold text-slate-600">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              disabled={savingProfile}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-medium text-[#1E293B] outline-none focus:border-[#0F766E] focus:bg-white"
              required
            />
          </div>
          <div>
            <label htmlFor="prof-email" className="block text-xs font-bold text-slate-600">
              Email Address
            </label>
            <input
              id="prof-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              disabled={savingProfile}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-medium text-[#1E293B] outline-none focus:border-[#0F766E] focus:bg-white"
            />
          </div>
          <div>
            <label htmlFor="prof-goal" className="block text-xs font-bold text-slate-600">
              Cognitive Training Goal
            </label>
            <select
              id="prof-goal"
              value={trainingGoal}
              onChange={(e) => setTrainingGoal(e.target.value)}
              disabled={savingProfile}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-medium text-[#1E293B] outline-none focus:border-[#0F766E] focus:bg-white"
            >
              <option>Balanced Cognitive Enhancement</option>
              <option>Logical &amp; Analytical Mastery</option>
              <option>Working Memory &amp; Recall</option>
              <option>Focus &amp; Decision Speed</option>
              <option>Exam &amp; Problem-Solving Readiness</option>
            </select>
          </div>
          {saveErr && <p className="text-xs font-bold text-rose-600">{saveErr}</p>}
          {saveMsg && <p className="text-xs font-bold text-[#0F766E]">{saveMsg}</p>}
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#0D655E] disabled:opacity-60"
          >
            {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        <form
          onSubmit={handleChangePassword}
          noValidate
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-[#1E293B]">Account Security &amp; Password</h2>
            <button
              type="button"
              onClick={() => setShowPasswords((s) => !s)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#1E293B]"
            >
              {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showPasswords ? 'Hide' : 'Show'}
            </button>
          </div>

          {!user.isGuest && (
            <div>
              <label htmlFor="sec-curr-pw" className="block text-xs font-bold text-slate-600">
                Current Password
              </label>
              <input
                id="sec-curr-pw"
                type={showPasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                disabled={changingPw}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] focus:bg-white"
                required
              />
            </div>
          )}

          <div>
            <label htmlFor="sec-new-pw" className="block text-xs font-bold text-slate-600">
              New Password
            </label>
            <input
              id="sec-new-pw"
              type={showPasswords ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="8+ chars, uppercase, lowercase & number"
              disabled={changingPw}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] focus:bg-white"
              required
            />
          </div>

          <div>
            <label htmlFor="sec-conf-pw" className="block text-xs font-bold text-slate-600">
              Confirm New Password
            </label>
            <input
              id="sec-conf-pw"
              type={showPasswords ? 'text' : 'password'}
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              placeholder="Re-enter new password"
              disabled={changingPw}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] focus:bg-white"
              required
            />
          </div>

          {pwErr && <p className="text-xs font-bold text-rose-600">{pwErr}</p>}
          {pwMsg && <p className="text-xs font-bold text-[#0F766E]">{pwMsg}</p>}
          <button
            type="submit"
            disabled={changingPw}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            {changingPw ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            {changingPw ? 'Updating Password...' : 'Update Password'}
          </button>
        </form>
      </div>

      {/* Achievements & Training History */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#0F766E]" />
            <h2 className="text-lg font-extrabold text-[#1E293B]">Achievements ({achievements.length})</h2>
          </div>
          <div className="mt-4 space-y-2.5">
            {achievements.length > 0 ? (
              achievements.map((a) => (
                <div key={a.badge_key} className="flex items-start gap-3 rounded-xl bg-[#F8FAFC] p-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                  <div>
                    <p className="text-sm font-bold text-[#1E293B]">{a.title}</p>
                    <p className="text-xs text-slate-500">{a.description}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">Play MINDLEVEL rounds to unlock milestone achievements.</p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-[#2563EB]" />
            <h2 className="text-lg font-extrabold text-[#1E293B]">Training History</h2>
          </div>
          <div className="mt-4 space-y-2.5">
            {sessions.length > 0 ? (
              sessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-xl bg-[#F8FAFC] px-4 py-3 text-xs">
                  <div>
                    <p className="font-bold text-[#1E293B]">
                      Level {s.level_number} ({s.difficulty_tier})
                    </p>
                    <p className="text-slate-500">
                      {s.correct_count}/{s.total_challenges} correct • {Math.round(s.accuracy_pct)}% accuracy
                    </p>
                  </div>
                  <span className="font-extrabold text-[#2563EB]">+{s.xp_earned} XP</span>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No completed sessions recorded yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
