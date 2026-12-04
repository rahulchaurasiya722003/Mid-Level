import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Play,
  Trophy,
  Flame,
  Sparkles,
  Activity,
  FileBarChart2,
  Clock,
  CheckCircle2,
  Database,
  RotateCcw,
  ArrowUpRight,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { api } from '../api';
import { SkillRadarChart } from '../components/SkillRadarChart';
import type { AchievementItem, IntelligenceReport, UserProfile } from '../types';

interface DashboardPageProps {
  onUserChange: (u: UserProfile) => void;
}

export function DashboardPage({ onUserChange }: DashboardPageProps) {
  const [data, setData] = useState<{
    user: UserProfile;
    completedLevelsCount: number;
    totalLevels: number;
    lastSession: any;
    recentSessions: any[];
    achievements: AchievementItem[];
    report: IntelligenceReport;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDashboard();
      setData(res);
      onUserChange(res.user);
    } catch (err: any) {
      setError(err.message || 'Unable to load dashboard telemetry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleLoadDemo = async () => {
    setBusyAction(true);
    setActionError(null);
    try {
      await api.seedDemo();
      await loadDashboard();
    } catch (err: any) {
      setActionError(err.message || 'Failed to load demo sample.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleClearDemo = async () => {
    setBusyAction(true);
    setActionError(null);
    try {
      await api.clearDemo();
      await loadDashboard();
    } catch (err: any) {
      setActionError(err.message || 'Failed to clear demo data.');
    } finally {
      setBusyAction(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-44 animate-pulse rounded-3xl bg-slate-200/70" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h2 className="mt-3 text-lg font-extrabold text-[#1E293B]">Unable to Load Dashboard</h2>
          <p className="mt-1 text-sm text-slate-600">{error || 'Please try again.'}</p>
          <button
            type="button"
            onClick={loadDashboard}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0D655E]"
          >
            <RotateCcw className="h-4 w-4" /> Retry
          </button>
        </div>
      </div>
    );
  }

  const { user, completedLevelsCount, totalLevels, lastSession, recentSessions, achievements, report } = data;
  const rank = user.rankInfo;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {actionError && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}
      {/* Demo Indicator Banner if active */}
      {user.isDemo && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="flex items-center gap-2 font-medium">
            <Database className="h-4 w-4 text-amber-600" />
            <span>
              <strong>Demo Sample Mode Active:</strong> Current metrics reflect sample demonstration sessions.
            </span>
          </div>
          <button
            onClick={handleClearDemo}
            disabled={busyAction}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-amber-900 shadow-2xs ring-1 ring-amber-300 hover:bg-amber-100"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset to Clean Profile
          </button>
        </div>
      )}

      {/* Welcome & Primary CTA */}
      <div className="flex flex-col justify-between gap-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-center lg:p-8">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-bold text-[#0F766E]">
              {user.rankName} Rank
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              Load State: {user.cognitiveLoadState}
            </span>
          </div>
          <h1 className="mt-3 text-2xl font-extrabold text-[#1E293B] sm:text-3xl">
            Welcome back, {user.displayName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Goal: <span className="font-semibold text-[#1E293B]">{user.trainingGoal}</span> •{' '}
            {completedLevelsCount}/{totalLevels} Levels Completed
          </p>

          {/* XP Bar */}
          <div className="mt-4 max-w-md">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>{user.totalXp.toLocaleString()} XP</span>
              <span>
                {rank.next ? `${rank.xpToNext.toLocaleString()} XP to ${rank.next}` : 'Max Rank Achieved'}
              </span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0F766E] to-[#2563EB] transition-all duration-500"
                style={{ width: `${rank.progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to={`/play/${user.currentLevel}`}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-6 py-3.5 text-sm font-bold text-white shadow-md shadow-[#0F766E]/20 transition hover:bg-[#0D655E]"
          >
            <Play className="h-4 w-4 fill-current" />
            {report.hasData ? `Continue Level ${user.currentLevel}` : 'Start Level 1 Training'}
          </Link>
          <Link
            to="/report"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-5 py-3.5 text-sm font-bold text-[#1E293B] transition hover:border-[#2563EB]/40"
          >
            <FileBarChart2 className="h-4 w-4 text-[#2563EB]" />
            Intelligence Report
          </Link>
          {!report.hasData && (
            <button
              type="button"
              onClick={handleLoadDemo}
              disabled={busyAction}
              className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-3.5 text-xs font-bold text-slate-600 transition hover:border-[#0F766E] hover:text-[#0F766E] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busyAction ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Database className="h-3.5 w-3.5" />}
              {busyAction ? 'Loading...' : 'Load Demo Sample'}
            </button>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Current Level',
            value: `Level ${user.currentLevel} / 30`,
            sub: `Highest Unlocked: L${user.highestUnlockedLevel}`,
            icon: Trophy,
            accent: 'text-[#0F766E] bg-[#D1FAE5]/70',
          },
          {
            label: 'Cognitive Score',
            value: report.hasData ? `${report.overall.performanceScore}/100` : 'Unassessed',
            sub: report.hasData ? `${report.overall.accuracyPct}% overall accuracy` : 'Play 1 level to compute',
            icon: Activity,
            accent: 'text-[#2563EB] bg-blue-50',
          },
          {
            label: 'Total XP & Rank',
            value: `${user.totalXp.toLocaleString()} XP`,
            sub: `Rank: ${user.rankName}`,
            icon: Sparkles,
            accent: 'text-[#0F766E] bg-[#D1FAE5]/70',
          },
          {
            label: 'Accuracy Streak',
            value: `${user.currentStreak} Active`,
            sub: `Best Streak: ${user.bestStreak} challenges`,
            icon: Flame,
            accent: 'text-amber-600 bg-amber-50',
          },
        ].map(({ label, value, sub, icon: Icon, accent }) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</span>
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${accent}`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-[#1E293B]">{value}</p>
            <p className="mt-1 text-xs font-medium text-slate-500">{sub}</p>
          </div>
        ))}
      </div>

      {/* Main Grid: Skill Overview + Performance Trend */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-[#1E293B]">Cognitive Skill Overview</h2>
              <p className="text-xs text-slate-500">9 dimensions derived from real challenge telemetry</p>
            </div>
            <Link to="/report" className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline">
              Full Analysis <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {report.hasData ? (
            <div className="mt-2">
              <SkillRadarChart skills={report.skills} height={290} />
            </div>
          ) : (
            <div className="mt-5 flex flex-col items-center rounded-2xl bg-[#F8FAFC] p-5 text-center">
              <img
                src="/images/cognitive_skills_matrix.jpg"
                alt="Cognitive Skills Matrix"
                className="h-40 w-40 rounded-xl object-contain"
              />
              <p className="mt-3 text-sm font-bold text-[#1E293B]">No Session Telemetry Yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Complete your first level or click "Load Demo Sample" to inspect live skill radar charts.
              </p>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-[#1E293B]">Session Accuracy & Score Trend</h2>
              <p className="text-xs text-slate-500">Performance trajectory across completed training levels</p>
            </div>
            {lastSession && (
              <span className="rounded-lg bg-[#F1F5F9] px-3 py-1 text-xs font-semibold text-slate-600">
                Last: Level {lastSession.level_number} ({Math.round(lastSession.accuracy_pct)}%)
              </span>
            )}
          </div>

          {report.sessionHistory.length > 0 ? (
            <div className="mt-4 h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={report.sessionHistory}>
                  <defs>
                    <linearGradient id="accGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0F766E" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#0F766E" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="accuracyPct"
                    name="Accuracy %"
                    stroke="#0F766E"
                    strokeWidth={2.5}
                    fill="url(#accGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-6 flex h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFC] p-6 text-center">
              <Clock className="h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-bold text-[#1E293B]">Performance History Awaits</p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Each completed MINDLEVEL round logs accuracy, response latency, and XP progression here.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Grid: Recent Activity + Achievements */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-7">
          <h2 className="text-lg font-extrabold text-[#1E293B]">Recent Training Activity</h2>
          {recentSessions.length > 0 ? (
            <div className="mt-4 divide-y divide-slate-100">
              {recentSessions.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D1FAE5] text-xs font-extrabold text-[#0F766E]">
                      L{s.level_number}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#1E293B]">
                        Level {s.level_number} • {s.difficulty_tier}
                        {s.is_demo ? (
                          <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            DEMO
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-slate-500">
                        {s.correct_count}/{s.total_challenges} correct • {(s.avg_response_ms / 1000).toFixed(1)}s avg •{' '}
                        {s.cognitive_load_state} Load
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-extrabold text-[#2563EB]">+{s.xp_earned} XP</p>
                    <p className="text-xs font-semibold text-slate-500">{Math.round(s.accuracy_pct)}% accuracy</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500">No completed sessions yet. Start Level 1 to record your first session.</p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-5">
          <h2 className="text-lg font-extrabold text-[#1E293B]">Unlocked Milestones & Badges</h2>
          {achievements.length > 0 ? (
            <div className="mt-4 space-y-2.5">
              {achievements.slice(0, 5).map((a) => (
                <div key={a.badge_key} className="flex items-start gap-3 rounded-xl bg-[#F8FAFC] p-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                  <div>
                    <p className="text-sm font-bold text-[#1E293B]">{a.title}</p>
                    <p className="text-xs text-slate-500">{a.description}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500">
              Complete levels, build 3+ accuracy streaks, and clear difficulty tiers to unlock badges.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
