import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, CheckCircle2, Play, Star, Award, Sparkles, AlertCircle, RotateCcw } from 'lucide-react';
import { api } from '../api';
import type { DifficultyTier, LevelItem, UserProfile } from '../types';

interface LevelsPageProps {
  onUserChange: (u: UserProfile) => void;
}

export function LevelsPage({ onUserChange }: LevelsPageProps) {
  const [tiers, setTiers] = useState<DifficultyTier[]>([]);
  const [levels, setLevels] = useState<LevelItem[]>([]);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [selectedTier, setSelectedTier] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLevels = async () => {
    setLoading(true);
    setError(null);
    try {
      const [prof, res] = await Promise.all([api.getProfile(), api.getLevels()]);
      setUser(prof.user);
      onUserChange(prof.user);
      setTiers(res.tiers);
      setLevels(res.levels);
    } catch (err: any) {
      setError(err.message || 'Unable to load the 30-level cognitive roadmap.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLevels();
  }, []);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-44 animate-pulse rounded-3xl bg-slate-200/70" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h2 className="mt-3 text-lg font-extrabold text-[#1E293B]">Unable to Load Levels</h2>
          <p className="mt-1 text-sm text-slate-600">{error}</p>
          <button
            type="button"
            onClick={loadLevels}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0D655E]"
          >
            <RotateCcw className="h-4 w-4" /> Retry
          </button>
        </div>
      </div>
    );
  }

  const visibleTiers = selectedTier === 'ALL' ? tiers : tiers.filter((t) => t.name === selectedTier);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header & XP Overview */}
      <div className="flex flex-col justify-between gap-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:p-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#0F766E]">
            MINDLEVEL Unified Progression
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-[#1E293B] sm:text-3xl">30-Level Cognitive Roadmap</h1>
          <p className="mt-1 text-sm text-slate-600">
            Progress through 6 difficulty tiers. Each level integrates 3 rotating cognitive challenge types.
          </p>
        </div>
        {user && (
          <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 sm:min-w-[260px]">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-[#0F766E]">{user.rankName}</span>
              <span className="flex items-center gap-1 text-[#2563EB]">
                <Sparkles className="h-3.5 w-3.5" /> {user.totalXp.toLocaleString()} XP
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0F766E] to-[#2563EB]"
                style={{ width: `${user.rankInfo.progressPct}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] font-medium text-slate-500">
              Unlocked up to Level {user.highestUnlockedLevel} of 30
            </p>
          </div>
        )}
      </div>

      {/* Tier Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedTier('ALL')}
          className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
            selectedTier === 'ALL'
              ? 'bg-[#0F766E] text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          All 30 Levels
        </button>
        {tiers.map((t) => (
          <button
            key={t.name}
            type="button"
            onClick={() => setSelectedTier(t.name)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              selectedTier === t.name
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.name} ({t.min}–{t.max})
          </button>
        ))}
      </div>

      {/* Tier Sections */}
      {visibleTiers.map((tier) => {
        const tierLevels = levels.filter((l) => l.levelNumber >= tier.min && l.levelNumber <= tier.max);
        return (
          <section key={tier.name} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-xl bg-[#0F766E] px-3 py-1 text-xs font-extrabold text-white">
                  Levels {tier.min}–{tier.max}
                </span>
                <h2 className="text-xl font-extrabold text-[#1E293B]">
                  {tier.name} Tier <span className="text-sm font-semibold text-slate-400">• {tier.label}</span>
                </h2>
              </div>
              <p className="text-xs font-medium text-slate-500">{tier.description}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {tierLevels.map((lvl) => {
                const cardClass = lvl.completed
                  ? 'border-[#0F766E]/40 bg-white shadow-sm'
                  : lvl.unlocked
                  ? 'border-[#2563EB]/40 bg-white shadow-sm ring-2 ring-[#2563EB]/10'
                  : 'border-slate-200 bg-[#F1F5F9]/80 opacity-80';

                return (
                  <div key={lvl.levelNumber} className={`flex flex-col justify-between rounded-2xl border p-4 transition hover:shadow-md ${cardClass}`}>
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-base font-extrabold text-[#1E293B]">Level {lvl.levelNumber}</span>
                        {lvl.completed ? (
                          <CheckCircle2 className="h-5 w-5 text-[#0F766E]" />
                        ) : lvl.unlocked ? (
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#2563EB]">
                            UNLOCKED
                          </span>
                        ) : (
                          <Lock className="h-4 w-4 text-slate-400" />
                        )}
                      </div>

                      {lvl.milestone && (
                        <div className="mt-2 inline-flex items-center gap-1 rounded-md bg-[#D1FAE5] px-2 py-0.5 text-[10px] font-bold text-[#0F766E]">
                          <Award className="h-3 w-3" /> {lvl.milestone}
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap gap-1">
                        {lvl.challengeTypes.map((ct, idx) => (
                          <span
                            key={`${ct}-${idx}`}
                            className="rounded bg-[#F8FAFC] px-1.5 py-0.5 text-[10px] font-semibold text-slate-500"
                          >
                            {ct.replace(/_/g, ' ')}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`h-3.5 w-3.5 ${
                                s <= lvl.stars ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                        {lvl.bestAccuracy > 0 && (
                          <span className="font-bold text-slate-600">{lvl.bestAccuracy}% best</span>
                        )}
                      </div>

                      {lvl.unlocked ? (
                        <Link
                          to={`/play/${lvl.levelNumber}`}
                          className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                            lvl.completed
                              ? 'bg-[#F1F5F9] text-[#1E293B] hover:bg-[#D1FAE5] hover:text-[#0F766E]'
                              : 'bg-[#0F766E] text-white hover:bg-[#0D655E]'
                          }`}
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          {lvl.completed ? 'Replay Level' : 'Start Level'}
                        </Link>
                      ) : (
                        <div className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl bg-slate-200/70 py-2 text-xs font-bold text-slate-500">
                          <Lock className="h-3 w-3" /> Locked
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
