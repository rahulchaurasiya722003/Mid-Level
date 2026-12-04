import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Download,
  ShieldCheck,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Lightbulb,
  Target,
  Play,
  Database,
  Cpu,
  RotateCcw,
  Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
} from 'recharts';
import { api } from '../api';
import { SkillRadarChart } from '../components/SkillRadarChart';
import { exportIntelligenceReportPdf } from '../utils/pdfExport';
import type { IntelligenceReport, UserProfile } from '../types';

interface ReportPageProps {
  onUserChange: (u: UserProfile) => void;
}

export function ReportPage({ onUserChange }: ReportPageProps) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [report, setReport] = useState<IntelligenceReport | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportToast, setExportToast] = useState<string | null>(null);

  const loadReport = async (sessionIdParam?: number | null) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getReport(sessionIdParam);
      setUser(res.user);
      setReport(res.report);
      onUserChange(res.user);
    } catch (err: any) {
      setError(err.message || 'Unable to load Intelligence Report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport(selectedSessionId === 'all' ? null : Number(selectedSessionId));
  }, [selectedSessionId]);

  const handleExportPdf = async () => {
    if (!user || !report) return;
    setExportingPdf(true);
    setExportToast(null);
    try {
      await exportIntelligenceReportPdf(user, report);
      setExportToast('PDF Intelligence Report generated successfully.');
    } catch (err: any) {
      setError(err.message || 'Failed to generate PDF report.');
    } finally {
      setExportingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  if (error || !report || !user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h2 className="mt-3 text-lg font-extrabold text-[#1E293B]">Unable to Load Intelligence Report</h2>
          <p className="mt-1 text-sm text-slate-600">{error || 'Please try again.'}</p>
          <button
            type="button"
            onClick={() => loadReport(selectedSessionId === 'all' ? null : Number(selectedSessionId))}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0D655E]"
          >
            <RotateCcw className="h-4 w-4" /> Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header & Controls */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-center lg:p-8">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-bold text-[#0F766E]">
              MINDLEVEL TELEMETRY REPORT
            </span>
            {report.isDemo && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                <Database className="h-3 w-3" /> Demo Sample Data
              </span>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-[#1E293B] sm:text-3xl">
            MINDLEVEL Intelligence Report
          </h1>
          <p className="mt-1 text-sm text-slate-600">{report.scopeLabel} — calculated strictly from recorded gameplay attempts.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {report.sessionHistory.length > 0 && (
            <select
              value={selectedSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-semibold text-[#1E293B]"
            >
              <option value="all">Cumulative Profile (All Sessions)</option>
              {[...report.sessionHistory].reverse().map((s) => (
                <option key={s.sessionId} value={String(s.sessionId)}>
                  Session #{s.sessionId} — Level {s.levelNumber} ({s.accuracyPct}%)
                </option>
              ))}
            </select>
          )}

          {report.hasData && (
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exportingPdf}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#0D655E] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {exportingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {exportingPdf ? 'Generating PDF...' : 'Download PDF Report'}
            </button>
          )}
        </div>
      </div>

      {exportToast && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-[#0F766E]/30 bg-[#D1FAE5]/60 px-4 py-3 text-xs font-bold text-[#0F766E]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{exportToast}</span>
        </div>
      )}

      {/* Methodology Transparency Strip */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-[#F1F5F9]/80 p-4 text-xs text-slate-600 sm:grid-cols-2">
        <div className="flex items-start gap-2">
          <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
          <div>
            <strong className="text-[#1E293B]">Rule-Based Scoring:</strong> {report.methodology.scoring}
          </div>
        </div>
        <div className="flex items-start gap-2">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
          <div>
            <strong className="text-[#1E293B]">Pattern Analysis:</strong> {report.methodology.analysis}
          </div>
        </div>
      </div>

      {!report.hasData ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <Target className="mx-auto h-12 w-12 text-[#0F766E]" />
          <h2 className="mt-3 text-xl font-extrabold text-[#1E293B]">No Recorded Gameplay Telemetry Yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            MINDLEVEL never fabricates fake intelligence scores. Complete your first training level to unlock real skill
            charts, strengths, and a personalized improvement plan.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/play/1"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-6 py-3 text-sm font-bold text-white"
            >
              <Play className="h-4 w-4 fill-current" /> Play Level 1
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-[#1E293B]"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Section A: Overall Intelligence Performance */}
          <section className="space-y-3">
            <h2 className="text-lg font-extrabold text-[#1E293B]">A. Overall Cognitive Performance</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#0F766E]/20 bg-gradient-to-br from-[#0F766E] to-[#0D9488] p-5 text-white shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-[#D1FAE5]">Performance Score</p>
                <p className="mt-2 text-4xl font-black">{report.overall.performanceScore}/100</p>
                <p className="mt-1 text-xs text-white/90">Rank: {report.overall.rank}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Accuracy & Volume</p>
                <p className="mt-2 text-3xl font-extrabold text-[#1E293B]">{report.overall.accuracyPct}%</p>
                <p className="mt-1 text-xs text-slate-500">
                  {report.overall.correctAnswers} correct / {report.overall.incorrectAnswers} missed ({report.overall.totalChallenges} total)
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Avg Response Time</p>
                <p className="mt-2 text-3xl font-extrabold text-[#2563EB]">{report.overall.avgResponseTimeSec}s</p>
                <p className="mt-1 text-xs text-slate-500">Measured per active challenge</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">XP & Level</p>
                <p className="mt-2 text-3xl font-extrabold text-[#1E293B]">{report.overall.totalXp.toLocaleString()} XP</p>
                <p className="mt-1 text-xs text-slate-500">Current Level {report.overall.currentLevel} of 30</p>
              </div>
            </div>
          </section>

          {/* Section B: Cognitive Skill Analysis */}
          <section className="space-y-4">
            <h2 className="text-lg font-extrabold text-[#1E293B]">B. Cognitive Skill Analysis (9 Dimensions)</h2>
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-5">
                <h3 className="text-sm font-extrabold text-[#1E293B]">Multi-Skill Cognitive Radar</h3>
                <SkillRadarChart skills={report.skills} height={320} />
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-7">
                <h3 className="text-sm font-extrabold text-[#1E293B]">Challenge Category Accuracy</h3>
                <div className="mt-4 h-[290px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.challengeTypeBreakdown} layout="vertical" margin={{ left: 8, right: 12 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
                      <YAxis dataKey="label" type="category" width={110} tick={{ fontSize: 11, fill: '#1E293B' }} />
                      <Tooltip />
                      <Bar dataKey="accuracy" name="Accuracy %" fill="#2563EB" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* 9 Skill Cards */}
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-3">
              {report.skills.map((s) => (
                <div key={s.skill} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#1E293B]">{s.skill}</span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        !s.assessed
                          ? 'bg-slate-100 text-slate-500'
                          : s.score >= 78
                          ? 'bg-[#D1FAE5] text-[#0F766E]'
                          : s.score >= 60
                          ? 'bg-blue-50 text-[#2563EB]'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {s.assessed ? `${s.score}/100` : 'Unassessed'}
                    </span>
                  </div>
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0F766E] to-[#2563EB]"
                      style={{ width: `${s.assessed ? s.score : 0}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    {s.assessed ? `${s.status} • ${s.attemptsCount} evaluated challenges` : 'Play more challenge types to assess'}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Sections C & D: Strengths & Areas for Improvement */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-[#0F766E]" />
                <h2 className="text-lg font-extrabold text-[#1E293B]">C. Data-Backed Strengths</h2>
              </div>
              <div className="mt-4 space-y-3">
                {report.strengths.length > 0 ? (
                  report.strengths.map((st) => (
                    <div key={st.skill} className="rounded-xl bg-[#D1FAE5]/40 p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-extrabold text-[#0F766E]">{st.skill}</span>
                        <span className="text-xs font-extrabold text-[#0F766E]">{st.score}/100</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-700">{st.evidence}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">Complete additional challenges with ≥72% skill score to surface verified strengths.</p>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-[#2563EB]" />
                <h2 className="text-lg font-extrabold text-[#1E293B]">D. Areas for Improvement</h2>
              </div>
              <div className="mt-4 space-y-3">
                {report.areasForImprovement.length > 0 ? (
                  report.areasForImprovement.map((ar) => (
                    <div key={ar.skill} className="rounded-xl bg-[#F8FAFC] p-4 ring-1 ring-slate-200">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-extrabold text-[#1E293B]">{ar.skill}</span>
                        <span className="text-xs font-bold text-[#2563EB]">{ar.score}/100</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{ar.recommendation}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No weak dimensions identified in the current sample.</p>
                )}
              </div>
            </section>
          </div>

          {/* Sections E & F: Performance Insights & Personalized Improvement Plan */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <div className="flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-amber-500" />
                <h2 className="text-lg font-extrabold text-[#1E293B]">E. Performance Insights</h2>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
                {report.insights.map((ins, idx) => (
                  <li key={idx} className="rounded-xl bg-[#F8FAFC] p-3.5 leading-relaxed">
                    {ins}
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <div className="flex items-center gap-2">
                <Target className="h-5 w-5 text-[#0F766E]" />
                <h2 className="text-lg font-extrabold text-[#1E293B]">F. Personalized Improvement Plan</h2>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
                {report.improvementPlan.map((plan, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 rounded-xl bg-[#F8FAFC] p-3.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0F766E] text-[10px] font-bold text-white">
                      {idx + 1}
                    </span>
                    <span>{plan}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Section G: Cross-Session Performance History */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-[#2563EB]" />
                <h2 className="text-lg font-extrabold text-[#1E293B]">G. Cross-Session Performance History</h2>
              </div>
              {report.comparison && (
                <div className="flex flex-wrap gap-2 text-xs font-bold">
                  <span className="rounded-lg bg-[#F1F5F9] px-3 py-1 text-[#1E293B]">
                    Prev Score: {report.comparison.previousScore} → Curr: {report.comparison.currentScore}
                  </span>
                  <span className="rounded-lg bg-[#D1FAE5] px-3 py-1 text-[#0F766E]">
                    Accuracy Δ: {report.comparison.accuracyDelta >= 0 ? `+${report.comparison.accuracyDelta}` : report.comparison.accuracyDelta}%
                  </span>
                </div>
              )}
            </div>

            {report.sessionHistory.length > 0 && (
              <>
                <div className="mt-5 h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={report.sessionHistory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis yAxisId="left" domain={[0, 100]} tick={{ fontSize: 11 }} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Line yAxisId="left" type="monotone" dataKey="accuracyPct" name="Accuracy %" stroke="#0F766E" strokeWidth={2.5} />
                      <Line yAxisId="right" type="monotone" dataKey="avgResponseSec" name="Avg Speed (s)" stroke="#2563EB" strokeWidth={2.5} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-6 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2.5 pr-4">Session</th>
                        <th className="py-2.5 pr-4">Level & Tier</th>
                        <th className="py-2.5 pr-4">Score</th>
                        <th className="py-2.5 pr-4">Accuracy</th>
                        <th className="py-2.5 pr-4">Avg Speed</th>
                        <th className="py-2.5 pr-4">Load State</th>
                        <th className="py-2.5">XP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.sessionHistory.map((row) => (
                        <tr key={row.sessionId}>
                          <td className="py-2.5 pr-4 font-bold text-[#1E293B]">
                            #{row.sessionId}{' '}
                            {row.isDemo && (
                              <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                                DEMO
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pr-4">
                            Level {row.levelNumber} ({row.difficultyTier})
                          </td>
                          <td className="py-2.5 pr-4 font-semibold">{row.score}</td>
                          <td className="py-2.5 pr-4 font-bold text-[#0F766E]">{row.accuracyPct}%</td>
                          <td className="py-2.5 pr-4">{row.avgResponseSec}s</td>
                          <td className="py-2.5 pr-4">{row.loadState}</td>
                          <td className="py-2.5 font-bold text-[#2563EB]">+{row.xpEarned}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          {/* Ethical Disclaimer */}
          <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
            <p>{report.disclaimer}</p>
          </div>
        </>
      )}
    </div>
  );
}
