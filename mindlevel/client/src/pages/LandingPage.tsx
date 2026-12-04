import { Link } from 'react-router-dom';
import {
  Brain,
  ArrowRight,
  Zap,
  ShieldCheck,
  Target,
  BarChart3,
  Layers,
  Cpu,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

import type { UserProfile } from '../types';

const CHALLENGE_TYPES = [
  { title: 'Number Patterns', desc: 'Arithmetic, second-order, quadratic & dual-series recognition' },
  { title: 'Memory Recall', desc: 'Timed spatial grid & symbol sequence working-memory tasks' },
  { title: 'Logical Reasoning', desc: 'Transitive chains, modus tollens & truth-deduction puzzles' },
  { title: 'Sequence Completion', desc: 'Alphanumeric, clock-angle & geometric progression rules' },
  { title: 'Odd-One-Out', desc: 'Multi-attribute classification & invariant outlier detection' },
  { title: 'Focus & Speed', desc: 'Stroop interference control & rapid selective visual scanning' },
  { title: 'Multi-Step Planning', desc: 'Chained state pipelines & resource optimization constraints' },
  { title: 'Advanced Reasoning', desc: 'Symbolic constraint systems & 3×3 matrix rule inference' },
];

const TIERS = [
  { range: 'Levels 1–5', name: 'Easy', desc: 'Core logic, simple patterns & working memory' },
  { range: 'Levels 6–10', name: 'Normal', desc: 'Sustained concentration & rule classification' },
  { range: 'Levels 11–15', name: 'Intermediate', desc: 'Multi-rule sequences & analytical synthesis' },
  { range: 'Levels 16–20', name: 'Hard', desc: 'Multi-step reasoning & decision-making under load' },
  { range: 'Levels 21–25', name: 'Advanced', desc: 'High-complexity cognitive integration' },
  { range: 'Levels 26–30', name: 'Expert', desc: 'Elite intelligence training & constraint mastery' },
];

interface LandingPageProps {
  user: UserProfile | null;
}

export function LandingPage({ user }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(209,250,229,0.55),_transparent_45%),radial-gradient(circle_at_bottom_left,_rgba(37,99,235,0.06),_transparent_45%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#0F766E]/20 bg-[#D1FAE5]/60 px-3.5 py-1.5 text-xs font-bold text-[#0F766E]">
              <Sparkles className="h-3.5 w-3.5" />
              ONE UNIFIED INTELLIGENCE TRAINING GAME • 30 ADAPTIVE LEVELS
            </div>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-[#1E293B] sm:text-5xl lg:text-[52px] lg:leading-[1.1]">
              Train Your Mind with{' '}
              <span className="bg-gradient-to-r from-[#0F766E] to-[#2563EB] bg-clip-text text-transparent">
                Adaptive Cognitive Precision
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              <strong>MINDLEVEL</strong> unifies logic, working memory, pattern recognition, focus, and multi-step
              problem solving into a single 30-level intelligence training experience — powered by real-time
              cognitive load adaptation and a telemetry-backed Intelligence Report.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              {user ? (
                <>
                  <Link
                    to="/play"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-6 py-3.5 text-sm font-bold text-white shadow-md shadow-[#0F766E]/20 transition hover:bg-[#0D655E]"
                  >
                    Continue Training (L{user.currentLevel})
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-[#1E293B] shadow-2xs transition hover:border-[#2563EB]/40 hover:bg-[#F8FAFC]"
                  >
                    Open Dashboard
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-6 py-3.5 text-sm font-bold text-white shadow-md shadow-[#0F766E]/20 transition hover:bg-[#0D655E]"
                  >
                    Get Started Free
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-[#1E293B] shadow-2xs transition hover:border-[#2563EB]/40 hover:bg-[#F8FAFC]"
                  >
                    Sign In to Account
                  </Link>
                </>
              )}
            </div>

            <div className="mt-9 grid grid-cols-3 gap-4 border-t border-slate-100 pt-6">
              <div>
                <p className="text-2xl font-extrabold text-[#0F766E]">1 Game</p>
                <p className="text-xs font-medium text-slate-500">Unified 30-Level Journey</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-[#2563EB]">8 Modes</p>
                <p className="text-xs font-medium text-slate-500">Dynamic Challenge Rotation</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-[#1E293B]">9 Skills</p>
                <p className="text-xs font-medium text-slate-500">Real Data-Driven Report</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-3xl border border-slate-200/90 bg-[#F8FAFC] p-4 shadow-xl shadow-slate-200/60">
              <img
                src="/images/hero_brain_network.jpg"
                alt="MINDLEVEL Neural Cognitive Architecture Illustration"
                className="w-full rounded-2xl object-cover"
              />
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                    Cognitive Load Engine
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Adjusts complexity & time buffers without penalizing deliberate thinking.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                    Telemetry Report
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Calculates 9 skill dimensions from your real attempts — zero fake scores.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why One Unified Game */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-3 shadow-md">
              <img
                src="/images/adaptive_cognitive_ai.jpg"
                alt="Adaptive Human-AI Cognitive Load Balancing"
                className="w-full rounded-2xl object-cover"
              />
            </div>
          </div>
          <div className="lg:col-span-7">
            <span className="text-xs font-bold uppercase tracking-widest text-[#2563EB]">
              Unified Cognitive Architecture
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-[#1E293B]">
              One Progressive Game. Eight Rotating Cognitive Challenges.
            </h2>
            <p className="mt-3 text-slate-600">
              Instead of fragmented mini-games, MINDLEVEL weaves every cognitive discipline into a single 30-level
              training path. Every level combines three distinct challenge types so your working memory, logic, focus,
              and analytical speed develop together.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {CHALLENGE_TYPES.map((item) => (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#1E293B]">{item.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-[#0F766E]">How MINDLEVEL Works</span>
            <h2 className="mt-2 text-3xl font-extrabold text-[#1E293B]">
              From Real-Time Gameplay to Actionable Intelligence Insights
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-4">
            {[
              {
                step: '01',
                icon: Layers,
                title: 'Enter Unified Level',
                desc: 'Play 3 rotating cognitive challenges tailored to your current level (1–30).',
              },
              {
                step: '02',
                icon: Cpu,
                title: 'Adaptive Load Control',
                desc: 'Rule-based telemetry tracks accuracy & pace to prevent cognitive overload.',
              },
              {
                step: '03',
                icon: Zap,
                title: 'Earn XP & Climb Ranks',
                desc: 'Unlock milestones from Beginner up to Intelligence Elite with streak bonuses.',
              },
              {
                step: '04',
                icon: BarChart3,
                title: 'Intelligence Report',
                desc: 'Inspect 9 skill scores, strengths, gaps, trends & export a PDF report.',
              },
            ].map(({ step, icon: Icon, title, desc }) => (
              <div key={step} className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6">
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E] text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-sm font-extrabold text-slate-300">{step}</span>
                </div>
                <h3 className="mt-4 text-base font-bold text-[#1E293B]">{title}</h3>
                <p className="mt-1.5 text-sm text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 30-Level Progression Overview */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#2563EB]">
              Structured 30-Level Mastery
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-[#1E293B]">Six Progressive Difficulty Stages</h2>
          </div>
          <Link to="/levels" className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F766E] hover:underline">
            Explore All 30 Levels <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TIERS.map((t) => (
            <div key={t.name} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-bold text-[#0F766E]">{t.range}</span>
                <Target className="h-4 w-4 text-[#2563EB]" />
              </div>
              <h3 className="mt-3 text-lg font-extrabold text-[#1E293B]">{t.name}</h3>
              <p className="mt-1 text-sm text-slate-600">{t.desc}</p>
            </div>
          ))}
        </div>

        {/* Ethical Banner */}
        <div className="mt-12 flex flex-col items-start justify-between gap-6 rounded-2xl border border-[#0F766E]/20 bg-gradient-to-r from-[#0F766E] to-[#2563EB] p-8 text-white sm:flex-row sm:items-center">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D1FAE5]">
              <ShieldCheck className="h-4 w-4" />
              Scientific & Ethical Integrity
            </div>
            <h3 className="mt-2 text-xl font-extrabold">
              Transparent Telemetry — Not a Clinical IQ Test
            </h3>
            <p className="mt-1 text-sm text-white/90">
              MINDLEVEL measures training progress, accuracy, response pace, and cognitive skill development from real
              session records. Start Level 1 now to build your authentic cognitive profile.
            </p>
          </div>
          <Link
            to={user ? '/play' : '/register'}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-[#0F766E] shadow-md transition hover:bg-[#D1FAE5]"
          >
            <Brain className="h-4 w-4" />
            {user ? 'Launch MINDLEVEL' : 'Create Free Account'}
          </Link>
        </div>
      </section>
    </div>
  );
}
