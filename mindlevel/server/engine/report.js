const { CHALLENGE_META, getRankForXp, getTierForLevel } = require('./levels');

const ALL_SKILLS = [
  'Logical Reasoning',
  'Memory',
  'Focus',
  'Pattern Recognition',
  'Analytical Thinking',
  'Problem-Solving',
  'Planning',
  'Processing Speed',
  'Accuracy',
];

const CHALLENGE_SKILL_WEIGHTS = {
  number_pattern: { 'Pattern Recognition': 1.0, 'Analytical Thinking': 0.7, 'Problem-Solving': 0.4 },
  memory_recall: { Memory: 1.0, Focus: 0.5, Planning: 0.3 },
  odd_one_out: { 'Pattern Recognition': 0.7, Accuracy: 0.8, 'Analytical Thinking': 0.6, Focus: 0.4 },
  sequence_completion: { 'Pattern Recognition': 0.9, Planning: 0.6, 'Analytical Thinking': 0.5 },
  logical_reasoning: { 'Logical Reasoning': 1.0, 'Analytical Thinking': 0.8 },
  multi_step: { 'Problem-Solving': 1.0, Planning: 0.9, 'Logical Reasoning': 0.5, Memory: 0.3 },
  focus_speed: { Focus: 1.0, 'Processing Speed': 0.9, Accuracy: 0.7 },
  advanced_reasoning: { 'Logical Reasoning': 0.9, 'Problem-Solving': 0.9, 'Analytical Thinking': 0.9 },
};

/**
 * Computes a complete, 100% data-driven MINDLEVEL Intelligence Report from actual stored gameplay data.
 * Never fabricates scores when no attempts exist.
 */
function buildIntelligenceReport(user, sessions, attempts, options = {}) {
  const { scopeLabel = 'Cumulative Profile Assessment', filterSessionId = null } = options;

  const filteredAttempts = filterSessionId
    ? attempts.filter((a) => Number(a.session_id) === Number(filterSessionId))
    : attempts;

  const completedSessions = sessions.filter((s) => s.status === 'completed');

  if (filteredAttempts.length === 0) {
    return {
      hasData: false,
      isDemo: Boolean(user.is_demo),
      scopeLabel,
      disclaimer:
        'MINDLEVEL evaluates cognitive training performance and skill progression; it does not measure clinical IQ or provide medical diagnoses.',
      methodology: {
        scoring: 'Deterministic Rule-Based Telemetry (Awaiting Gameplay Data)',
        analysis: 'Synthesized Performance Insights (Requires >= 1 Completed Challenge)',
      },
      overall: {
        performanceScore: 0,
        totalChallenges: 0,
        correctAnswers: 0,
        incorrectAnswers: 0,
        accuracyPct: 0,
        avgResponseTimeSec: 0,
        totalXp: user.total_xp || 0,
        currentLevel: user.current_level || 1,
        rank: getRankForXp(user.total_xp || 0).current,
      },
      skills: ALL_SKILLS.map((name) => ({
        skill: name,
        score: 0,
        assessed: false,
        attemptsCount: 0,
        status: 'Not Yet Assessed',
      })),
      strengths: [],
      areasForImprovement: [],
      insights: [
        'No challenge attempts recorded yet. Complete your first MINDLEVEL training round to unlock real telemetry-driven insights.',
      ],
      improvementPlan: [
        'Start Level 1 in the Unified Game Interface to establish your baseline across Pattern Recognition, Memory, and Logical Reasoning.',
      ],
      challengeTypeBreakdown: [],
      sessionHistory: [],
    };
  }

  const totalChallenges = filteredAttempts.length;
  const correctAnswers = filteredAttempts.filter((a) => Number(a.is_correct) === 1).length;
  const incorrectAnswers = totalChallenges - correctAnswers;
  const accuracyPct = Math.round((correctAnswers / totalChallenges) * 100);
  const avgResponseMs =
    filteredAttempts.reduce((sum, a) => sum + Number(a.response_time_ms), 0) / totalChallenges;
  const avgResponseTimeSec = Number((avgResponseMs / 1000).toFixed(2));

  // Per-challenge score = correctness + time efficiency + difficulty weighting
  const skillAccum = {};
  for (const s of ALL_SKILLS) {
    skillAccum[s] = { weightedSum: 0, weightTotal: 0, count: 0 };
  }

  const byType = {};

  for (const att of filteredAttempts) {
    const isCorrect = Number(att.is_correct) === 1;
    const target = Math.max(5000, Number(att.target_time_ms) || 30000);
    const ratio = Number(att.response_time_ms) / target;
    const speedFactor = isCorrect ? (ratio <= 0.5 ? 100 : ratio <= 0.85 ? 88 : 76) : 25;
    const challengeQuality = isCorrect ? Math.min(100, 78 + (1 - Math.min(1, ratio)) * 22) : 22;

    if (!byType[att.challenge_type]) {
      byType[att.challenge_type] = {
        type: att.challenge_type,
        label: (CHALLENGE_META[att.challenge_type] || {}).label || att.challenge_type,
        attempts: 0,
        correct: 0,
        totalMs: 0,
      };
    }
    byType[att.challenge_type].attempts += 1;
    if (isCorrect) byType[att.challenge_type].correct += 1;
    byType[att.challenge_type].totalMs += Number(att.response_time_ms);

    const weights = CHALLENGE_SKILL_WEIGHTS[att.challenge_type] || {};
    for (const [skill, w] of Object.entries(weights)) {
      if (!skillAccum[skill]) continue;
      skillAccum[skill].weightedSum += challengeQuality * w;
      skillAccum[skill].weightTotal += w;
      skillAccum[skill].count += 1;
    }

    // Universal contributions to Accuracy & Processing Speed
    skillAccum['Accuracy'].weightedSum += isCorrect ? 100 : 0;
    skillAccum['Accuracy'].weightTotal += 1;
    skillAccum['Accuracy'].count += 1;

    skillAccum['Processing Speed'].weightedSum += speedFactor;
    skillAccum['Processing Speed'].weightTotal += 1;
    skillAccum['Processing Speed'].count += 1;
  }

  const skills = ALL_SKILLS.map((name) => {
    const acc = skillAccum[name];
    if (acc.weightTotal === 0) {
      return {
        skill: name,
        score: 0,
        assessed: false,
        attemptsCount: 0,
        status: 'Not Yet Assessed',
      };
    }
    const score = Math.round(acc.weightedSum / acc.weightTotal);
    const status =
      score >= 82 ? 'Strong' : score >= 68 ? 'Proficient' : score >= 50 ? 'Developing' : 'Needs Focus';
    return {
      skill: name,
      score,
      assessed: true,
      attemptsCount: acc.count,
      status,
    };
  });

  const assessedSkills = skills.filter((s) => s.assessed);
  const avgSkillScore =
    assessedSkills.length > 0
      ? Math.round(assessedSkills.reduce((s, item) => s + item.score, 0) / assessedSkills.length)
      : accuracyPct;

  // Overall performance blends assessed cognitive skills + accuracy + difficulty progression bonus
  const avgDiff =
    filteredAttempts.reduce((s, a) => s + Number(a.effective_difficulty || 1), 0) / totalChallenges;
  const difficultyLift = Math.min(8, Math.round((avgDiff - 1) * 1.6));
  const performanceScore = Math.min(100, Math.max(10, Math.round(avgSkillScore * 0.85 + accuracyPct * 0.15 + difficultyLift * 0.4)));

  // Data-backed Strengths (only skills >= 72, top 4)
  const strengths = assessedSkills
    .filter((s) => s.score >= 72)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((s) => ({
      skill: s.skill,
      score: s.score,
      evidence: `Scored ${s.score}/100 across ${s.attemptsCount} evaluated challenge${s.attemptsCount > 1 ? 's' : ''}.`,
    }));

  // Data-backed Areas for Improvement (skills < 72 or lowest 2 if all high)
  let weakCandidates = assessedSkills.filter((s) => s.score < 72).sort((a, b) => a.score - b.score);
  if (weakCandidates.length === 0 && assessedSkills.length > 2) {
    weakCandidates = [...assessedSkills].sort((a, b) => a.score - b.score).slice(0, 2);
  }
  const areasForImprovement = weakCandidates.slice(0, 3).map((s) => ({
    skill: s.skill,
    score: s.score,
    recommendation: getRecommendationForSkill(s.skill, s.score),
  }));

  // Performance Insights (strictly derived from real numbers)
  const insights = [];
  const typeList = Object.values(byType).map((t) => ({
    ...t,
    accuracy: Math.round((t.correct / t.attempts) * 100),
    avgSec: Number((t.totalMs / t.attempts / 1000).toFixed(1)),
  }));

  if (typeList.length >= 2) {
    const sortedByAcc = [...typeList].sort((a, b) => b.accuracy - a.accuracy);
    const bestType = sortedByAcc[0];
    const hardestType = sortedByAcc[sortedByAcc.length - 1];
    if (bestType.type !== hardestType.type) {
      insights.push(
        `You achieved ${bestType.accuracy}% accuracy in ${bestType.label} challenges (${bestType.avgSec}s avg), compared to ${hardestType.accuracy}% in ${hardestType.label} tasks (${hardestType.avgSec}s avg).`
      );
    }
  }

  // Deliberate vs Rushed speed-accuracy observation
  const avgRatio =
    filteredAttempts.reduce((s, a) => s + Number(a.response_time_ms) / Math.max(5000, Number(a.target_time_ms)), 0) /
    totalChallenges;

  if (accuracyPct >= 75 && avgRatio > 0.72) {
    insights.push(
      `Your pace averages ${avgResponseTimeSec}s per challenge with ${accuracyPct}% accuracy — reflecting a deliberate, analytical processing style that prioritizes precision over haste.`
    );
  } else if (accuracyPct >= 75 && avgRatio <= 0.55) {
    insights.push(
      `You combine rapid response speed (${avgResponseTimeSec}s avg) with ${accuracyPct}% accuracy, demonstrating fluent pattern & rule retrieval under time constraints.`
    );
  } else if (accuracyPct < 65 && avgRatio < 0.55) {
    insights.push(
      `Your average response time is fast (${avgResponseTimeSec}s), while accuracy is ${accuracyPct}%. Slowing down slightly on multi-condition checks could raise accuracy significantly.`
    );
  } else {
    insights.push(
      `Across ${totalChallenges} challenges (${correctAnswers} correct, ${incorrectAnswers} missed), your cumulative accuracy is ${accuracyPct}% at ${avgResponseTimeSec}s average response time.`
    );
  }

  // Trend insight across completed sessions
  const chronological = [...completedSessions].sort((a, b) => a.id - b.id);
  if (chronological.length >= 2) {
    const prev = chronological[chronological.length - 2];
    const curr = chronological[chronological.length - 1];
    const accDelta = Math.round(curr.accuracy_pct - prev.accuracy_pct);
    const timeDelta = Number(((curr.avg_response_ms - prev.avg_response_ms) / 1000).toFixed(2));
    insights.push(
      `Session trend: accuracy changed by ${accDelta >= 0 ? `+${accDelta}` : accDelta}% (${Math.round(prev.accuracy_pct)}% → ${Math.round(curr.accuracy_pct)}%) and response speed shifted by ${timeDelta >= 0 ? `+${timeDelta}` : timeDelta}s.`
    );
  }

  // Personalized Improvement Plan
  const improvementPlan = [];
  if (areasForImprovement.length > 0) {
    for (const area of areasForImprovement) {
      improvementPlan.push(`Target ${area.skill} (${area.score}/100): ${area.recommendation}`);
    }
  }
  const nextLvl = Math.min(30, user.highest_unlocked_level || 1);
  const nextTier = getTierForLevel(nextLvl);
  improvementPlan.push(
    `Recommended next session: Play Level ${nextLvl} (${nextTier.name} tier) and aim for ≥80% accuracy while keeping load in the Optimal zone.`
  );

  // Session History for Performance History Chart & Table
  const sessionHistory = chronological.map((s, idx) => ({
    sessionId: s.id,
    label: `S${idx + 1} (L${s.level_number})`,
    levelNumber: s.level_number,
    difficultyTier: s.difficulty_tier,
    score: s.total_score,
    xpEarned: s.xp_earned,
    accuracyPct: Math.round(s.accuracy_pct),
    avgResponseSec: Number((s.avg_response_ms / 1000).toFixed(2)),
    loadState: s.cognitive_load_state,
    isDemo: Boolean(s.is_demo),
    completedAt: s.completed_at || s.started_at,
  }));

  const prevSession = sessionHistory.length >= 2 ? sessionHistory[sessionHistory.length - 2] : null;
  const currSession = sessionHistory.length >= 1 ? sessionHistory[sessionHistory.length - 1] : null;

  return {
    hasData: true,
    isDemo: Boolean(user.is_demo) || sessionHistory.some((s) => s.isDemo),
    scopeLabel,
    disclaimer:
      'MINDLEVEL evaluates cognitive training performance and skill progression; it does not measure clinical IQ or diagnose intelligence.',
    methodology: {
      scoring: 'Deterministic Rule-Based Telemetry (weighted challenge accuracy, difficulty tier & response efficiency)',
      analysis: 'Cognitive Load & Pattern Insight Engine (derived strictly from recorded attempts)',
    },
    overall: {
      performanceScore,
      totalChallenges,
      correctAnswers,
      incorrectAnswers,
      accuracyPct,
      avgResponseTimeSec,
      totalXp: user.total_xp || 0,
      currentLevel: user.current_level || 1,
      highestUnlockedLevel: user.highest_unlocked_level || 1,
      rank: getRankForXp(user.total_xp || 0).current,
      bestStreak: user.best_streak || 0,
    },
    skills,
    strengths,
    areasForImprovement,
    insights,
    improvementPlan,
    challengeTypeBreakdown: typeList,
    sessionHistory,
    comparison: currSession && prevSession
      ? {
          previousScore: prevSession.score,
          currentScore: currSession.score,
          accuracyDelta: currSession.accuracyPct - prevSession.accuracyPct,
          responseTimeDeltaSec: Number((currSession.avgResponseSec - prevSession.avgResponseSec).toFixed(2)),
        }
      : null,
  };
}

function getRecommendationForSkill(skill, score) {
  switch (skill) {
    case 'Memory':
      return 'Chunk sequences into 2–3 item groups during the reveal window before recall.';
    case 'Focus':
      return 'Filter out color/shape distractors deliberately on Focus & Speed challenges.';
    case 'Logical Reasoning':
      return 'Verify contrapositives and write/trace intermediate ordering chains step by step.';
    case 'Pattern Recognition':
      return 'Inspect first- and second-order differences before testing multiplicative rules.';
    case 'Analytical Thinking':
      return 'Check multiple constraints simultaneously rather than relying on the first matching clue.';
    case 'Problem-Solving':
      return 'Decompose multi-step pipelines into smaller arithmetic checkpoints to avoid working-memory overload.';
    case 'Planning':
      return 'Predict intermediate states one step ahead in sequence and resource-allocation tasks.';
    case 'Processing Speed':
      return score < 60
        ? 'Focus on accuracy first; speed improves naturally as pattern templates consolidate.'
        : 'Practice faster recognition on Familiar Easy/Normal levels while maintaining ≥85% accuracy.';
    default:
      return 'Double-check edge cases and distractors before locking in your final selection.';
  }
}

module.exports = {
  ALL_SKILLS,
  buildIntelligenceReport,
};
