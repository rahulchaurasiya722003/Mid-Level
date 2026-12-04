const DIFFICULTY_TIERS = [
  { min: 1, max: 5, name: 'Easy', label: 'Foundations', description: 'Basic logic, simple patterns, and core working memory', color: '#0F766E' },
  { min: 6, max: 10, name: 'Normal', label: 'Momentum', description: 'Improved reasoning, classification, and sustained concentration', color: '#0D9488' },
  { min: 11, max: 15, name: 'Intermediate', label: 'Synthesis', description: 'Complex multi-rule patterns and structured analytical thinking', color: '#2563EB' },
  { min: 16, max: 20, name: 'Hard', label: 'Precision', description: 'Multi-step reasoning, constraints, and decision-making under load', color: '#1D4ED8' },
  { min: 21, max: 25, name: 'Advanced', label: 'Mastery', description: 'Challenging cognitive tasks combining memory, logic, and speed', color: '#0F766E' },
  { min: 26, max: 30, name: 'Expert', label: 'Elite', description: 'Advanced intelligence training and multi-constraint problem solving', color: '#1E293B' },
];

const RANKS = [
  { name: 'Beginner', minXp: 0, badge: 'Seedling', color: '#64748B' },
  { name: 'Explorer', minXp: 500, badge: 'Compass', color: '#0D9488' },
  { name: 'Thinker', minXp: 1500, badge: 'Prism', color: '#0F766E' },
  { name: 'Strategist', minXp: 3500, badge: 'Vector', color: '#2563EB' },
  { name: 'Mastermind', minXp: 6500, badge: 'Synapse', color: '#1D4ED8' },
  { name: 'Intelligence Elite', minXp: 11000, badge: 'Apex', color: '#0F766E' },
];

const CHALLENGE_ROTATION = [
  'number_pattern',
  'memory_recall',
  'logical_reasoning',
  'sequence_completion',
  'odd_one_out',
  'focus_speed',
  'multi_step',
  'advanced_reasoning',
];

const CHALLENGE_META = {
  number_pattern: {
    label: 'Number Pattern',
    skills: ['Pattern Recognition', 'Analytical Thinking'],
    baseTimeSec: 24,
  },
  memory_recall: {
    label: 'Memory Recall',
    skills: ['Memory', 'Focus'],
    baseTimeSec: 20,
  },
  odd_one_out: {
    label: 'Odd-One-Out',
    skills: ['Pattern Recognition', 'Accuracy'],
    baseTimeSec: 20,
  },
  sequence_completion: {
    label: 'Sequence Completion',
    skills: ['Pattern Recognition', 'Planning'],
    baseTimeSec: 24,
  },
  logical_reasoning: {
    label: 'Logical Reasoning',
    skills: ['Logical Reasoning', 'Analytical Thinking'],
    baseTimeSec: 28,
  },
  multi_step: {
    label: 'Multi-Step Problem',
    skills: ['Problem-Solving', 'Planning'],
    baseTimeSec: 34,
  },
  focus_speed: {
    label: 'Focus & Speed',
    skills: ['Focus', 'Processing Speed', 'Accuracy'],
    baseTimeSec: 14,
  },
  advanced_reasoning: {
    label: 'Advanced Reasoning',
    skills: ['Logical Reasoning', 'Problem-Solving', 'Analytical Thinking'],
    baseTimeSec: 36,
  },
};

const MILESTONE_LEVELS = {
  5: 'Easy Stage Cleared',
  10: 'Normal Stage Cleared',
  15: 'Intermediate Stage Cleared',
  20: 'Hard Stage Cleared',
  25: 'Advanced Stage Cleared',
  30: 'MINDLEVEL Program Mastered',
};

function getTierForLevel(levelNumber) {
  const lvl = Math.max(1, Math.min(30, Number(levelNumber) || 1));
  return DIFFICULTY_TIERS.find((t) => lvl >= t.min && lvl <= t.max) || DIFFICULTY_TIERS[0];
}

function getRankForXp(xp) {
  const total = Math.max(0, Number(xp) || 0);
  let current = RANKS[0];
  let next = RANKS[1];
  for (let i = 0; i < RANKS.length; i++) {
    if (total >= RANKS[i].minXp) {
      current = RANKS[i];
      next = RANKS[i + 1] || null;
    }
  }
  const progressPct = next
    ? Math.min(100, Math.round(((total - current.minXp) / (next.minXp - current.minXp)) * 100))
    : 100;
  return {
    current: current.name,
    currentMinXp: current.minXp,
    next: next ? next.name : null,
    nextMinXp: next ? next.minXp : null,
    xpToNext: next ? Math.max(0, next.minXp - total) : 0,
    progressPct,
    ranks: RANKS,
  };
}

/**
 * Returns 3 distinct challenge types for a given level (1..30).
 * Ensures continuous cognitive rotation across the unified progression.
 */
function getChallengePlanForLevel(levelNumber) {
  const lvl = Math.max(1, Math.min(30, Number(levelNumber) || 1));
  const tier = getTierForLevel(lvl);
  // Early levels (1-3) focus on accessible core types before introducing advanced_reasoning
  const pool =
    lvl <= 3
      ? ['number_pattern', 'memory_recall', 'logical_reasoning', 'sequence_completion', 'odd_one_out', 'focus_speed', 'multi_step']
      : CHALLENGE_ROTATION;

  const startIdx = ((lvl - 1) * 3) % pool.length;
  const chosen = [];
  for (let i = 0; i < 3; i++) {
    chosen.push(pool[(startIdx + i) % pool.length]);
  }
  return {
    levelNumber: lvl,
    tier,
    challengeTypes: chosen,
  };
}

module.exports = {
  DIFFICULTY_TIERS,
  RANKS,
  CHALLENGE_ROTATION,
  CHALLENGE_META,
  MILESTONE_LEVELS,
  getTierForLevel,
  getRankForXp,
  getChallengePlanForLevel,
};
