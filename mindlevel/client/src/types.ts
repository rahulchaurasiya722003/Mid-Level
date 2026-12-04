export interface RankInfo {
  current: string;
  currentMinXp: number;
  next: string | null;
  nextMinXp: number | null;
  xpToNext: number;
  progressPct: number;
  ranks: { name: string; minXp: number; badge: string; color: string }[];
}

export interface UserProfile {
  id: number;
  username: string;
  displayName: string;
  email: string | null;
  trainingGoal: string;
  totalXp: number;
  currentLevel: number;
  highestUnlockedLevel: number;
  rankName: string;
  rankInfo: RankInfo;
  adaptiveOffset: number;
  cognitiveLoadState: string;
  currentStreak: number;
  bestStreak: number;
  isGuest: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface AdaptiveState {
  newOffset: number;
  loadState: string;
  paceProfile: string;
  ruleTrigger: string;
  reason: string;
  timerMultiplier: number;
  recentAccuracyPct?: number;
  avgTimeRatio?: number;
}

export interface ChallengeData {
  uid: string;
  type: string;
  typeLabel: string;
  skills: string[];
  difficultyTier: string;
  effectiveDifficulty: number;
  targetTimeMs: number;
  prompt: string;
  recallPrompt?: string;
  visualData: any;
  options: string[];
  levelNumber: number;
}

export interface DifficultyTier {
  min: number;
  max: number;
  name: string;
  label: string;
  description: string;
  color: string;
}

export interface LevelItem {
  levelNumber: number;
  tier: DifficultyTier;
  challengeTypes: string[];
  milestone: string | null;
  unlocked: boolean;
  completed: boolean;
  bestScore: number;
  bestAccuracy: number;
  stars: number;
  attemptsCount: number;
  isCurrent: boolean;
}

export interface SkillMetric {
  skill: string;
  score: number;
  assessed: boolean;
  attemptsCount: number;
  status: string;
}

export interface SessionHistoryItem {
  sessionId: number;
  label: string;
  levelNumber: number;
  difficultyTier: string;
  score: number;
  xpEarned: number;
  accuracyPct: number;
  avgResponseSec: number;
  loadState: string;
  isDemo: boolean;
  completedAt: string;
}

export interface IntelligenceReport {
  hasData: boolean;
  isDemo: boolean;
  scopeLabel: string;
  disclaimer: string;
  methodology: {
    scoring: string;
    analysis: string;
  };
  overall: {
    performanceScore: number;
    totalChallenges: number;
    correctAnswers: number;
    incorrectAnswers: number;
    accuracyPct: number;
    avgResponseTimeSec: number;
    totalXp: number;
    currentLevel: number;
    highestUnlockedLevel?: number;
    rank: string;
    bestStreak?: number;
  };
  skills: SkillMetric[];
  strengths: { skill: string; score: number; evidence: string }[];
  areasForImprovement: { skill: string; score: number; recommendation: string }[];
  insights: string[];
  improvementPlan: string[];
  challengeTypeBreakdown: {
    type: string;
    label: string;
    attempts: number;
    correct: number;
    accuracy: number;
    avgSec: number;
  }[];
  sessionHistory: SessionHistoryItem[];
  comparison?: {
    previousScore: number;
    currentScore: number;
    accuracyDelta: number;
    responseTimeDeltaSec: number;
  } | null;
}

export interface AchievementItem {
  badge_key: string;
  title: string;
  description: string;
  unlocked_at: string;
}
