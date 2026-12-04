import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Brain,
  Clock,
  Flame,
  Sparkles,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Cpu,
  Eye,
  FileBarChart2,
  Star,
  RotateCcw,
  Layers,
} from 'lucide-react';
import { api } from '../api';
import type { AdaptiveState, ChallengeData, UserProfile } from '../types';

interface GamePageProps {
  onUserChange: (u: UserProfile) => void;
}

export function GamePage({ onUserChange }: GamePageProps) {
  const { levelNumber: paramLevel } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [levelNumber, setLevelNumber] = useState<number>(1);
  const [tier, setTier] = useState<{ name: string; label: string; description: string } | null>(null);
  const [totalChallenges, setTotalChallenges] = useState(3);
  const [challengeIndex, setChallengeIndex] = useState(0);
  const [challenge, setChallenge] = useState<ChallengeData | null>(null);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [adaptive, setAdaptive] = useState<AdaptiveState | null>(null);

  // Gameplay live state
  const [sessionScore, setSessionScore] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [streak, setStreak] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Memory Recall 2-phase state
  const [memoryPhase, setMemoryPhase] = useState<'memorize' | 'recall'>('recall');
  const [memoryCountdownMs, setMemoryCountdownMs] = useState(0);

  // Elapsed timer for current challenge response
  const [elapsedMs, setElapsedMs] = useState(0);
  const startTimeRef = useRef<number>(Date.now());

  // Feedback after submitting an answer
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    correctAnswer: string;
    explanation: string;
    rewards: any;
    adaptive: AdaptiveState;
    hasNextChallenge: boolean;
    nextChallengeIndex: number | null;
    nextChallenge: ChallengeData | null;
    nextChallengeToken?: string | null;
  } | null>(null);

  // Level completion summary
  const [completionSummary, setCompletionSummary] = useState<any | null>(null);

  const initLevelSession = async (targetLvl?: number) => {
    setLoading(true);
    setError(null);
    setFeedback(null);
    setCompletionSummary(null);
    setSelectedAnswer(null);
    setSessionScore(0);
    setSessionXp(0);
    try {
      const prof = await api.getProfile();
      const user = prof.user;
      onUserChange(user);
      setStreak(user.currentStreak || 0);
      const lvl = targetLvl || (paramLevel ? Number(paramLevel) : user.currentLevel || 1);
      const res = await api.startLevel(lvl);
      setSessionId(res.sessionId);
      setLevelNumber(res.levelNumber);
      setTier(res.tier);
      setTotalChallenges(res.totalChallenges);
      setChallengeIndex(res.challengeIndex);
      setAdaptive(res.adaptive);
      setChallengeToken(res.challengeToken || null);
      activateChallenge(res.challenge);
    } catch (err: any) {
      setError(err.message || 'Unable to start level');
    } finally {
      setLoading(false);
    }
  };

  const activateChallenge = (ch: ChallengeData) => {
    setChallenge(ch);
    setSelectedAnswer(null);
    setFeedback(null);
    setElapsedMs(0);

    if (ch.type === 'memory_recall' && ch.visualData?.revealMs) {
      setMemoryPhase('memorize');
      setMemoryCountdownMs(ch.visualData.revealMs);
    } else {
      setMemoryPhase('recall');
      setMemoryCountdownMs(0);
      startTimeRef.current = Date.now();
    }
  };

  useEffect(() => {
    initLevelSession(paramLevel ? Number(paramLevel) : undefined);
  }, [paramLevel]);

  // Memory reveal countdown timer
  useEffect(() => {
    if (!challenge || challenge.type !== 'memory_recall' || memoryPhase !== 'memorize') return;
    const startedAt = Date.now();
    const totalReveal = challenge.visualData?.revealMs || 3500;
    const timer = setInterval(() => {
      const left = Math.max(0, totalReveal - (Date.now() - startedAt));
      setMemoryCountdownMs(left);
      if (left <= 0) {
        clearInterval(timer);
        setMemoryPhase('recall');
        startTimeRef.current = Date.now();
      }
    }, 80);
    return () => clearInterval(timer);
  }, [challenge, memoryPhase]);

  // Response timer while in active recall/question phase
  useEffect(() => {
    if (!challenge || feedback || completionSummary || memoryPhase === 'memorize') return;
    const interval = setInterval(() => {
      setElapsedMs(Date.now() - startTimeRef.current);
    }, 250);
    return () => clearInterval(interval);
  }, [challenge, feedback, completionSummary, memoryPhase]);

  // Fast keyboard shortcuts: 1-4 / A-D to answer, Enter / Space to advance or start recall
  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandlerRef.current = (e: KeyboardEvent) => {
    if (loading || completionSummary || !challenge) return;
    const key = e.key.toLowerCase();

    if (memoryPhase === 'memorize' && (key === ' ' || key === 'enter')) {
      e.preventDefault();
      setMemoryPhase('recall');
      startTimeRef.current = Date.now();
      return;
    }

    if (feedback && (key === 'enter' || key === ' ')) {
      e.preventDefault();
      handleNextStep();
      return;
    }

    if (!feedback && memoryPhase === 'recall' && !submitting) {
      const idxMap: Record<string, number> = {
        '1': 0, a: 0,
        '2': 1, b: 1,
        '3': 2, c: 2,
        '4': 3, d: 3,
      };
      if (key in idxMap && challenge.options[idxMap[key]]) {
        e.preventDefault();
        handleSubmitOption(challenge.options[idxMap[key]]);
      }
    }
  };

  useEffect(() => {
    const listener = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const handleSubmitOption = async (option: string) => {
    if (!sessionId || !challenge || feedback || submitting) return;
    setSubmitting(true);
    setSelectedAnswer(option);
    const responseTimeMs = Math.max(400, Date.now() - startTimeRef.current);
    try {
      const res = await api.submitAnswer({
        sessionId,
        challengeIndex,
        selectedAnswer: option,
        responseTimeMs,
        challengeToken,
      });
      setSessionScore((prev) => prev + res.rewards.scoreAwarded);
      setSessionXp((prev) => prev + res.rewards.xpAwarded);
      setStreak(res.rewards.newStreak);
      setAdaptive(res.adaptive);
      onUserChange(res.user);
      setFeedback(res);
    } catch (err: any) {
      setError(err.message || 'Failed to submit answer');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextStep = async () => {
    if (!feedback || !sessionId) return;
    if (feedback.hasNextChallenge && feedback.nextChallenge && feedback.nextChallengeIndex !== null) {
      setChallengeIndex(feedback.nextChallengeIndex);
      setChallengeToken(feedback.nextChallengeToken || null);
      activateChallenge(feedback.nextChallenge);
    } else {
      setLoading(true);
      try {
        const summary = await api.completeSession(sessionId);
        onUserChange(summary.user);
        setCompletionSummary(summary);
      } catch (err: any) {
        setError(err.message || 'Failed to finalize level');
      } finally {
        setLoading(false);
      }
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14">
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <Brain className="mx-auto h-10 w-10 animate-pulse text-[#0F766E]" />
          <p className="mt-3 text-sm font-bold text-[#1E293B]">Calibrating Adaptive Cognitive Challenge...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14">
        <div className="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <XCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h2 className="mt-3 text-lg font-extrabold text-[#1E293B]">Unable to Load Level</h2>
          <p className="mt-1 text-sm text-slate-600">{error}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/levels" className="rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-bold text-white">
              Browse Unlocked Levels
            </Link>
            <button
              onClick={() => initLevelSession(1)}
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-bold text-[#1E293B]"
            >
              Play Level 1
            </button>
          </div>
        </div>
      </div>
    );
  }

  // LEVEL COMPLETE SCREEN
  if (completionSummary) {
    const stars = completionSummary.accuracyPct === 100 ? 3 : completionSummary.accuracyPct >= 66 ? 2 : 1;
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 animate-fade-up">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-lg">
          <div className="flex flex-col items-center text-center">
            <div className="flex items-center gap-1.5">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`h-8 w-8 ${
                    s <= stars && completionSummary.levelPassed
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-200'
                  }`}
                />
              ))}
            </div>
            <span className="mt-3 rounded-full bg-[#D1FAE5] px-3.5 py-1 text-xs font-bold text-[#0F766E]">
              {completionSummary.levelPassed ? `Level ${completionSummary.levelNumber} Completed` : `Level ${completionSummary.levelNumber} Attempted`}
            </span>
            <h1 className="mt-3 text-3xl font-extrabold text-[#1E293B]">
              {completionSummary.levelPassed ? 'Cognitive Round Cleared!' : 'Keep Training — Almost There'}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {completionSummary.levelPassed
                ? completionSummary.levelNumber < 30
                  ? `Level ${completionSummary.levelNumber + 1} is now unlocked in your unified progression.`
                  : 'Congratulations! You completed all 30 MINDLEVEL tiers!'
                : 'Achieve at least 60% accuracy (2/3 challenges) to unlock the next level.'}
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl bg-[#F8FAFC] p-4 text-center">
              <p className="text-xs font-bold uppercase text-slate-400">Accuracy</p>
              <p className="mt-1 text-2xl font-extrabold text-[#0F766E]">{completionSummary.accuracyPct}%</p>
            </div>
            <div className="rounded-2xl bg-[#F8FAFC] p-4 text-center">
              <p className="text-xs font-bold uppercase text-slate-400">Session Score</p>
              <p className="mt-1 text-2xl font-extrabold text-[#1E293B]">{completionSummary.totalScore}</p>
            </div>
            <div className="rounded-2xl bg-[#F8FAFC] p-4 text-center">
              <p className="text-xs font-bold uppercase text-slate-400">XP Earned</p>
              <p className="mt-1 text-2xl font-extrabold text-[#2563EB]">+{completionSummary.xpEarned}</p>
            </div>
            <div className="rounded-2xl bg-[#F8FAFC] p-4 text-center">
              <p className="text-xs font-bold uppercase text-slate-400">Avg Pace</p>
              <p className="mt-1 text-2xl font-extrabold text-[#1E293B]">{completionSummary.avgResponseSec}s</p>
            </div>
          </div>

          {completionSummary.newlyUnlockedAchievements?.length > 0 && (
            <div className="mt-6 rounded-2xl border border-[#0F766E]/20 bg-[#D1FAE5]/40 p-4">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#0F766E]">
                New Milestone Unlocked
              </p>
              <div className="mt-2 space-y-1">
                {completionSummary.newlyUnlockedAchievements.map((a: any) => (
                  <p key={a.badgeKey} className="text-sm font-bold text-[#1E293B]">
                    ★ {a.title} — <span className="font-normal text-slate-600">{a.description}</span>
                  </p>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {completionSummary.levelPassed && completionSummary.levelNumber < 30 ? (
              <button
                onClick={() => {
                  const next = completionSummary.levelNumber + 1;
                  navigate(`/play/${next}`);
                  initLevelSession(next);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-6 py-3.5 text-sm font-bold text-white shadow-md hover:bg-[#0D655E]"
              >
                Continue to Level {completionSummary.levelNumber + 1}
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                onClick={() => initLevelSession(completionSummary.levelNumber)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-6 py-3.5 text-sm font-bold text-white shadow-md hover:bg-[#0D655E]"
              >
                <RotateCcw className="h-4 w-4" />
                Retry Level {completionSummary.levelNumber}
              </button>
            )}

            <Link
              to="/report"
              className="inline-flex items-center gap-2 rounded-xl border border-[#2563EB]/30 bg-blue-50/60 px-6 py-3.5 text-sm font-bold text-[#2563EB] hover:bg-blue-100/70"
            >
              <FileBarChart2 className="h-4 w-4" />
              View Intelligence Report
            </Link>
            <Link
              to="/levels"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-bold text-[#1E293B] hover:bg-slate-50"
            >
              <Layers className="h-4 w-4" />
              30-Level Map
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!challenge) return null;

  const targetSec = Math.round(challenge.targetTimeMs / 1000);
  const elapsedSec = (elapsedMs / 1000).toFixed(1);
  const timeProgressPct = Math.min(100, (elapsedMs / challenge.targetTimeMs) * 100);

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6">
      {/* Unified Header HUD */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F766E] to-[#2563EB] text-sm font-extrabold text-white">
              L{levelNumber}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold text-[#1E293B]">
                  MINDLEVEL • Level {levelNumber} of 30
                </span>
                {tier && (
                  <span className="rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-[11px] font-bold text-[#0F766E]">
                    {tier.name}
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-slate-500">
                Challenge {challengeIndex + 1} of {totalChallenges} •{' '}
                <span className="font-bold text-[#2563EB]">{challenge.typeLabel}</span>
              </p>
            </div>
          </div>

          {/* Live HUD Metrics */}
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
            <div className="flex items-center gap-1.5 rounded-lg bg-[#F1F5F9] px-3 py-1.5 text-[#1E293B]">
              <Flame className="h-3.5 w-3.5 text-amber-500" />
              Streak: {streak}
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-[#F1F5F9] px-3 py-1.5 text-[#1E293B]">
              Score: {sessionScore}
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-[#D1FAE5]/70 px-3 py-1.5 text-[#0F766E]">
              <Sparkles className="h-3.5 w-3.5" />+{sessionXp} XP
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-600">
              <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
              {elapsedSec}s / {targetSec}s
            </div>
          </div>
        </div>

        {/* Challenge Step Progress + Timer Bar */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 sm:items-center">
          <div className="flex items-center gap-2">
            {Array.from({ length: totalChallenges }, (_, idx) => (
              <div
                key={idx}
                className={`h-2 flex-1 rounded-full transition-all ${
                  idx < challengeIndex
                    ? 'bg-[#0F766E]'
                    : idx === challengeIndex
                    ? 'bg-[#2563EB]'
                    : 'bg-slate-200'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-400">Target Pace</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full transition-all duration-150 ${
                  timeProgressPct > 90 ? 'bg-amber-500' : 'bg-[#2563EB]'
                }`}
                style={{ width: `${timeProgressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Adaptive Engine Transparency Strip */}
        {adaptive && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8FAFC] px-3.5 py-2 text-xs">
            <div className="flex items-center gap-2 text-slate-600">
              <Cpu className="h-3.5 w-3.5 text-[#0F766E]" />
              <span className="font-bold text-[#1E293B]">Rule-Based Load Engine:</span>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                  adaptive.loadState === 'Overloaded' || adaptive.loadState === 'Elevated'
                    ? 'bg-amber-100 text-amber-800'
                    : adaptive.loadState === 'Underloaded'
                    ? 'bg-blue-100 text-[#2563EB]'
                    : 'bg-[#D1FAE5] text-[#0F766E]'
                }`}
              >
                {adaptive.loadState} Zone (Offset {adaptive.newOffset >= 0 ? `+${adaptive.newOffset}` : adaptive.newOffset})
              </span>
            </div>
            <span className="text-[11px] text-slate-500">{adaptive.reason}</span>
          </div>
        )}
      </div>

      {/* Main Challenge Stage Card */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-md sm:p-8 animate-fade-up">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {challenge.skills.map((skill) => (
              <span
                key={skill}
                className="rounded-md bg-[#F1F5F9] px-2.5 py-1 text-[11px] font-bold text-slate-600"
              >
                Trains: {skill}
              </span>
            ))}
          </div>
          <span className="text-xs font-bold text-slate-400">
            Adaptive Complexity {challenge.effectiveDifficulty}/6
          </span>
        </div>

        <h2 className="mt-4 text-lg font-extrabold text-[#1E293B] sm:text-xl">
          {challenge.type === 'memory_recall' && memoryPhase === 'recall' && challenge.recallPrompt
            ? challenge.recallPrompt
            : challenge.prompt}
        </h2>

        {/* Dynamic Visual Stimulus Renderer */}
        <div className="mt-6">
          {/* 1. Sequence Cards (Number Pattern / Sequence Completion) */}
          {challenge.visualData?.kind === 'sequence_cards' && (
            <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-[#F8FAFC] p-6">
              {challenge.visualData.items.map((item: string, idx: number) => (
                <div
                  key={idx}
                  className={`flex min-w-[68px] items-center justify-center rounded-xl border px-4 py-3.5 text-lg font-extrabold shadow-2xs ${
                    item === '?'
                      ? 'border-dashed border-[#2563EB] bg-blue-50 text-[#2563EB]'
                      : 'border-slate-200 bg-white text-[#1E293B]'
                  }`}
                >
                  {item}
                </div>
              ))}
            </div>
          )}

          {/* 2. Memory Sequence (2-phase) */}
          {challenge.visualData?.kind === 'memory_sequence' && (
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 text-center">
              {memoryPhase === 'memorize' ? (
                <>
                  <div className="mb-4 flex items-center justify-between text-xs font-bold text-[#0F766E]">
                    <span className="flex items-center gap-1.5">
                      <Eye className="h-4 w-4" /> Memorize Window
                    </span>
                    <span>{(memoryCountdownMs / 1000).toFixed(1)}s remaining</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    {challenge.visualData.items.map((item: string, idx: number) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[#0F766E]/30 bg-white px-4 py-3 text-center shadow-sm"
                      >
                        <span className="block text-[10px] font-bold text-slate-400">#{idx + 1}</span>
                        <span className="text-base font-extrabold text-[#1E293B]">{item}</span>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMemoryPhase('recall');
                      startTimeRef.current = Date.now();
                    }}
                    className="mt-5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-bold text-white hover:bg-[#0D655E]"
                  >
                    I&apos;ve Memorized It — Ready to Recall
                  </button>
                </>
              ) : (
                <div className="py-3">
                  <p className="text-sm font-bold text-[#2563EB]">
                    Sequence Hidden — Recall Position #{challenge.visualData.targetPosition} Below
                  </p>
                </div>
              )}
            </div>
          )}

          {/* 3. Spatial Memory Grid (2-phase) */}
          {challenge.visualData?.kind === 'memory_grid' && (
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 text-center">
              {memoryPhase === 'memorize' ? (
                <>
                  <div className="mb-4 flex items-center justify-between text-xs font-bold text-[#0F766E]">
                    <span className="flex items-center gap-1.5">
                      <Eye className="h-4 w-4" /> Memorize Highlighted Coordinates (Row, Col)
                    </span>
                    <span>{(memoryCountdownMs / 1000).toFixed(1)}s</span>
                  </div>
                  <div
                    className="mx-auto grid max-w-[240px] gap-2"
                    style={{ gridTemplateColumns: `repeat(${challenge.visualData.gridSize}, minmax(0, 1fr))` }}
                  >
                    {Array.from(
                      { length: challenge.visualData.gridSize * challenge.visualData.gridSize },
                      (_, idx) => {
                        const isLit = challenge.visualData.litIndices.includes(idx);
                        const r = Math.floor(idx / challenge.visualData.gridSize) + 1;
                        const c = (idx % challenge.visualData.gridSize) + 1;
                        return (
                          <div
                            key={idx}
                            className={`flex h-14 items-center justify-center rounded-xl border text-xs font-bold transition ${
                              isLit
                                ? 'border-[#0F766E] bg-[#0F766E] text-white shadow-md'
                                : 'border-slate-200 bg-white text-slate-400'
                            }`}
                          >
                            R{r}C{c}
                          </div>
                        );
                      }
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMemoryPhase('recall');
                      startTimeRef.current = Date.now();
                    }}
                    className="mt-5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-bold text-white hover:bg-[#0D655E]"
                  >
                    Ready to Recall Pattern
                  </button>
                </>
              ) : (
                <p className="py-2 text-sm font-bold text-[#2563EB]">
                  Grid Hidden — Select the Exact Highlighted Coordinate Set Below
                </p>
              )}
            </div>
          )}

          {/* 4. Classification Cards (Odd-One-Out) */}
          {challenge.visualData?.kind === 'classification_cards' && (
            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-[#F8FAFC] p-5 sm:grid-cols-4">
              {challenge.visualData.items.map((item: string) => (
                <div
                  key={item}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-4 text-center text-base font-extrabold text-[#1E293B] shadow-2xs"
                >
                  {item}
                </div>
              ))}
            </div>
          )}

          {/* 5. Premise Cards (Logical & Advanced Reasoning) */}
          {challenge.visualData?.kind === 'premise_cards' && (
            <div className="space-y-2.5 rounded-2xl bg-[#F8FAFC] p-5">
              {challenge.visualData.clues.map((clue: string, idx: number) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-[#1E293B]"
                >
                  {clue}
                </div>
              ))}
            </div>
          )}

          {/* 6. Step Pipeline (Multi-Step Problem Solving) */}
          {challenge.visualData?.kind === 'step_pipeline' && (
            <div className="grid gap-2.5 rounded-2xl bg-[#F8FAFC] p-5 sm:grid-cols-2">
              {challenge.visualData.steps.map((step: string, idx: number) => (
                <div
                  key={idx}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-[#1E293B]"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-[11px] font-bold text-white">
                    {idx + 1}
                  </span>
                  {step}
                </div>
              ))}
            </div>
          )}

          {/* 7. Stroop Focus Card */}
          {challenge.visualData?.kind === 'stroop_card' && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-[#F8FAFC] p-8">
              <span className="rounded-full bg-white px-3 py-1 text-[11px] font-extrabold tracking-wider text-slate-500 ring-1 ring-slate-200">
                {challenge.visualData.rule}
              </span>
              <div
                className="mt-4 text-5xl font-black tracking-widest"
                style={{ color: challenge.visualData.inkHex }}
              >
                {challenge.visualData.word}
              </div>
            </div>
          )}

          {/* 8. Selective Attention Token Grid */}
          {challenge.visualData?.kind === 'focus_grid' && (
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5">
              <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6">
                {challenge.visualData.tokens.map((tok: any, idx: number) => (
                  <div
                    key={idx}
                    className="flex h-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-xl font-bold shadow-2xs"
                    style={{ color: tok.hex }}
                  >
                    {tok.shape}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 9. 3x3 Matrix Grid */}
          {challenge.visualData?.kind === 'matrix_3x3' && (
            <div className="mx-auto grid max-w-xs grid-cols-3 gap-2.5 rounded-2xl bg-[#F8FAFC] p-5">
              {challenge.visualData.rows.flat().map((cell: string, idx: number) => (
                <div
                  key={idx}
                  className={`flex h-16 items-center justify-center rounded-xl border text-lg font-extrabold ${
                    cell === '?'
                      ? 'border-dashed border-[#2563EB] bg-blue-50 text-[#2563EB]'
                      : 'border-slate-200 bg-white text-[#1E293B]'
                  }`}
                >
                  {cell}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Answer Options (hidden during memorize phase of memory_recall) */}
        {memoryPhase === 'recall' && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {challenge.options.map((option, idx) => {
              const isSelected = selectedAnswer === option;
              const isCorrectChoice = feedback && option === feedback.correctAnswer;
              const isWrongChoice = feedback && isSelected && !feedback.isCorrect;

              let btnStyle =
                'border-slate-200 bg-white text-[#1E293B] hover:border-[#0F766E] hover:bg-[#D1FAE5]/20';
              if (isCorrectChoice) {
                btnStyle = 'border-[#0F766E] bg-[#D1FAE5] text-[#0F766E] ring-2 ring-[#0F766E]/30';
              } else if (isWrongChoice) {
                btnStyle = 'border-rose-400 bg-rose-50 text-rose-800 ring-2 ring-rose-200';
              } else if (feedback) {
                btnStyle = 'border-slate-200 bg-slate-50 text-slate-400';
              }

              return (
                <button
                  key={option}
                  type="button"
                  disabled={Boolean(feedback) || submitting}
                  onClick={() => handleSubmitOption(option)}
                  className={`flex items-center justify-between rounded-2xl border p-4 text-left text-sm font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] active:scale-[0.99] disabled:cursor-not-allowed ${btnStyle}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F9] text-xs font-extrabold text-slate-600">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span>{option}</span>
                  </div>
                  {isCorrectChoice && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#0F766E]" />}
                  {isWrongChoice && <XCircle className="h-5 w-5 shrink-0 text-rose-600" />}
                </button>
              );
            })}
          </div>
        )}

        {/* Instant Explanation & Adaptive Feedback Panel */}
        {feedback && (
          <div
            className={`mt-6 rounded-2xl border p-5 animate-fade-up ${
              feedback.isCorrect
                ? 'border-[#0F766E]/30 bg-[#D1FAE5]/40'
                : 'border-rose-200 bg-rose-50/70'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {feedback.isCorrect ? (
                  <CheckCircle2 className="h-5 w-5 text-[#0F766E]" />
                ) : (
                  <XCircle className="h-5 w-5 text-rose-600" />
                )}
                <span className="text-base font-extrabold text-[#1E293B]">
                  {feedback.isCorrect ? 'Correct Solution!' : `Incorrect — Correct Answer: ${feedback.correctAnswer}`}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold">
                <span className="rounded-lg bg-white px-2.5 py-1 text-[#0F766E]">
                  +{feedback.rewards.xpAwarded} XP
                </span>
                <span className="rounded-lg bg-white px-2.5 py-1 text-[#2563EB]">
                  +{feedback.rewards.scoreAwarded} pts
                </span>
              </div>
            </div>

            <p className="mt-2.5 text-sm leading-relaxed text-slate-700">{feedback.explanation}</p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-4">
              <p className="text-xs font-medium text-slate-600">
                <strong>Adaptive Engine:</strong> {feedback.adaptive.ruleTrigger} ({feedback.adaptive.paceProfile})
              </p>
              <button
                type="button"
                onClick={handleNextStep}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#0D655E]"
              >
                {feedback.hasNextChallenge ? 'Next Challenge' : 'Complete Level'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
