/**
 * Rule-based Adaptive Cognitive Load Engine.
 * Grounded in Cognitive Load Theory (Sweller; Wang et al., 2026):
 * keeps the learner in the Optimal Cognitive Load Zone without penalizing deliberate accurate thinking.
 */

function evaluateAdaptiveState(recentAttempts, currentOffset = 0) {
  const offset = Math.max(-1, Math.min(2, Number(currentOffset) || 0));
  if (!recentAttempts || recentAttempts.length === 0) {
    return {
      newOffset: 0,
      loadState: 'Optimal',
      paceProfile: 'Baseline',
      ruleTrigger: 'Initial baseline calibration (0 prior attempts)',
      reason: 'Starting at standard baseline complexity for this level tier.',
      timerMultiplier: 1.0,
    };
  }

  const window = recentAttempts.slice(-6);
  const total = window.length;
  const correctCount = window.filter((a) => Number(a.is_correct) === 1).length;
  const accuracy = correctCount / total;

  const avgTimeRatio =
    window.reduce((acc, a) => {
      const target = Math.max(5000, Number(a.target_time_ms) || 30000);
      return acc + Number(a.response_time_ms) / target;
    }, 0) / total;

  // Check consecutive tail errors or consecutive tail successes
  let consecutiveErrors = 0;
  for (let i = window.length - 1; i >= 0; i--) {
    if (Number(window[i].is_correct) === 0) consecutiveErrors++;
    else break;
  }

  let consecutiveCorrect = 0;
  for (let i = window.length - 1; i >= 0; i--) {
    if (Number(window[i].is_correct) === 1) consecutiveCorrect++;
    else break;
  }

  let newOffset = offset;
  let loadState = 'Optimal';
  let paceProfile = 'Balanced';
  let ruleTrigger = 'Maintain current load';
  let reason = 'Performance is well-balanced in the optimal cognitive challenge zone.';
  let timerMultiplier = 1.0;

  // Deliberate & Accurate check: slow response time + high accuracy is NOT low ability
  if (accuracy >= 0.75 && avgTimeRatio > 0.75) {
    paceProfile = 'Deliberate & Accurate';
  } else if (accuracy >= 0.75 && avgTimeRatio <= 0.55) {
    paceProfile = 'Rapid & Accurate';
  } else if (accuracy < 0.5 && avgTimeRatio < 0.5) {
    paceProfile = 'Rushed / High Error';
  } else if (accuracy < 0.5) {
    paceProfile = 'High Cognitive Load';
  }

  // Adaptation rules
  if (consecutiveErrors >= 2 || (total >= 3 && accuracy < 0.45)) {
    newOffset = Math.max(-1, offset - 1);
    loadState = consecutiveErrors >= 3 ? 'Overloaded' : 'Elevated';
    timerMultiplier = 1.2;
    ruleTrigger = `${consecutiveErrors} consecutive misses / ${(accuracy * 100).toFixed(0)}% recent accuracy`;
    reason =
      'Detected elevated cognitive load. Temporarily simplifying distractor density and extending time buffer by 20% to restore flow.';
  } else if (consecutiveCorrect >= 3 && accuracy >= 0.83 && avgTimeRatio <= 0.62) {
    newOffset = Math.min(2, offset + 1);
    loadState = 'Underloaded';
    timerMultiplier = 0.92;
    ruleTrigger = `${consecutiveCorrect} consecutive accurate & rapid answers (${(avgTimeRatio * 100).toFixed(0)}% target time)`;
    reason =
      'High mastery and fast processing detected. Scaling up complexity and tightening pace to keep you challenged.';
  } else if (consecutiveCorrect >= 3 && accuracy >= 0.83) {
    // Deliberate & Accurate: step up gently without rushing timer
    newOffset = Math.min(2, offset + 1);
    loadState = 'Optimal';
    timerMultiplier = 1.05;
    ruleTrigger = `${consecutiveCorrect} consecutive deliberate & accurate answers`;
    reason =
      'Strong accuracy with thoughtful pacing detected. Increasing reasoning depth while preserving comfortable thinking time.';
  } else if (accuracy >= 0.65 && offset < 0) {
    newOffset = 0;
    loadState = 'Optimal';
    timerMultiplier = 1.0;
    ruleTrigger = 'Recovered accuracy >= 65%';
    reason = 'Accuracy stabilized. Returning challenge complexity to standard level baseline.';
  }

  return {
    newOffset,
    loadState,
    paceProfile,
    ruleTrigger,
    reason,
    timerMultiplier,
    recentAccuracyPct: Math.round(accuracy * 100),
    avgTimeRatio: Number(avgTimeRatio.toFixed(2)),
  };
}

function calculateRewards({ isCorrect, levelNumber, effectiveDifficulty, responseTimeMs, targetTimeMs, currentStreak }) {
  if (!isCorrect) {
    return {
      scoreAwarded: 10, // effort recognition
      xpAwarded: 12,
      accuracyBonus: 0,
      speedBonus: 0,
      streakBonus: 0,
      newStreak: 0,
    };
  }

  const newStreak = currentStreak + 1;
  const baseScore = 80 + levelNumber * 6 + effectiveDifficulty * 15;
  const accuracyBonus = 25;
  const ratio = responseTimeMs / Math.max(5000, targetTimeMs);
  const speedBonus = ratio <= 0.45 ? 35 : ratio <= 0.7 ? 20 : 5;
  const streakBonus = Math.min(50, (newStreak - 1) * 10);

  const scoreAwarded = baseScore + accuracyBonus + speedBonus + streakBonus;
  const xpAwarded = Math.round(45 + levelNumber * 5 + effectiveDifficulty * 10 + speedBonus * 0.6 + streakBonus * 0.5);

  return {
    scoreAwarded,
    xpAwarded,
    accuracyBonus,
    speedBonus,
    streakBonus,
    newStreak,
  };
}

module.exports = {
  evaluateAdaptiveState,
  calculateRewards,
};
