const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const zlib = require('zlib');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Load .env from mindlevel/ when running locally without --env-file
const localEnvPath = path.resolve(__dirname, '..', '.env');
if (typeof process.loadEnvFile === 'function' && fs.existsSync(localEnvPath)) {
  process.loadEnvFile(localEnvPath);
}

const { db } = require('./db');
const {
  DIFFICULTY_TIERS,
  MILESTONE_LEVELS,
  getTierForLevel,
  getRankForXp,
  getChallengePlanForLevel,
} = require('./engine/levels');
const { generateChallenge } = require('./engine/challenges');
const { evaluateAdaptiveState, calculateRewards } = require('./engine/adaptive');
const { buildIntelligenceReport } = require('./engine/report');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.MINDLEVEL_JWT_SECRET || 'mindlevel-dev-secret-key-2026';

const corsOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
app.use(cors(corsOrigins.length ? { origin: corsOrigins } : undefined));
app.use(express.json());

// Lightweight gzip compression for JSON API payloads > 1 KB
app.use('/api', (req, res, next) => {
  const accept = req.headers['accept-encoding'] || '';
  if (!accept.includes('gzip')) return next();
  const origJson = res.json.bind(res);
  res.json = (body) => {
    const raw = JSON.stringify(body);
    if (raw.length < 1024) return origJson(body);
    const gz = zlib.gzipSync(raw);
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.send(gz);
  };
  next();
});

// In-memory store for active challenge answers & plans per session (keyed by `${sessionId}:${challengeIndex}`)
const activeChallengesStore = new Map();
const CHALLENGE_KEY = crypto.createHash('sha256').update(JWT_SECRET).digest();

function sealChallengeToken(payload) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', CHALLENGE_KEY, iv);
  const enc = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${enc.toString('base64url')}`;
}

function openChallengeToken(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  try {
    const iv = Buffer.from(parts[0], 'base64url');
    const tag = Buffer.from(parts[1], 'base64url');
    const data = Buffer.from(parts[2], 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', CHALLENGE_KEY, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    return JSON.parse(plain);
  } catch {
    return null;
  }
}

function hashResetToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

function validatePasswordStrength(password) {
  const pw = String(password || '');
  if (pw.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Z]/.test(pw)) return 'Password must include at least one uppercase letter.';
  if (!/[a-z]/.test(pw)) return 'Password must include at least one lowercase letter.';
  if (!/[0-9]/.test(pw)) return 'Password must include at least one number.';
  return null;
}

function generateUniqueUsername(rawSeed) {
  const cleaned = String(rawSeed || 'learner')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 16) || 'learner';
  let candidate = cleaned.length >= 3 ? cleaned : `${cleaned}_user`;
  const exists = db.prepare('SELECT id FROM users WHERE LOWER(username) = ?').get(candidate);
  if (!exists) return candidate;
  for (let i = 0; i < 8; i++) {
    const suffixed = `${candidate.slice(0, 14)}_${crypto.randomBytes(2).toString('hex')}`;
    if (!db.prepare('SELECT id FROM users WHERE LOWER(username) = ?').get(suffixed)) {
      return suffixed;
    }
  }
  return `user_${crypto.randomBytes(4).toString('hex')}`;
}

function signToken(user, rememberMe = true) {
  return jwt.sign(
    {
      userId: user.id,
      username: user.username,
      displayName: user.display_name,
      email: user.email || null,
      isGuest: Boolean(user.is_guest),
    },
    JWT_SECRET,
    { expiresIn: rememberMe ? '30d' : '12h' }
  );
}

function getUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

function sanitizeUser(u) {
  if (!u) return null;
  const rankInfo = getRankForXp(u.total_xp);
  return {
    id: u.id,
    username: u.username,
    displayName: u.display_name,
    email: u.email,
    trainingGoal: u.training_goal,
    totalXp: u.total_xp,
    currentLevel: u.current_level,
    highestUnlockedLevel: u.highest_unlocked_level,
    rankName: rankInfo.current,
    rankInfo,
    adaptiveOffset: u.adaptive_offset,
    cognitiveLoadState: u.cognitive_load_state,
    currentStreak: u.current_streak,
    bestStreak: u.best_streak,
    isGuest: Boolean(u.is_guest),
    isDemo: Boolean(u.is_demo),
    createdAt: u.created_at,
  };
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentication token required' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    let user = getUserById(payload.userId);
    if (!user && process.env.VERCEL && payload.username) {
      db.prepare(
        `INSERT OR IGNORE INTO users (id, username, display_name, email, password_hash, is_guest) VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        payload.userId,
        payload.username,
        payload.displayName || payload.username,
        payload.email || null,
        'rehydrated-serverless',
        payload.isGuest ? 1 : 0
      );
      user = getUserById(payload.userId);
    }
    if (!user) return res.status(401).json({ error: 'User not found' });
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function unlockAchievement(userId, badgeKey, title, description) {
  const existing = db
    .prepare('SELECT id FROM achievements WHERE user_id = ? AND badge_key = ?')
    .get(userId, badgeKey);
  if (existing) return null;
  db.prepare('INSERT INTO achievements (user_id, badge_key, title, description) VALUES (?, ?, ?, ?)').run(
    userId,
    badgeKey,
    title,
    description
  );
  return { badgeKey, title, description };
}

function checkAndAwardAchievements(user, sessionStats = null) {
  const unlocked = [];
  if (user.total_xp >= 500) {
    const a = unlockAchievement(user.id, 'rank_explorer', 'Explorer Rank', 'Earned 500+ total XP in MINDLEVEL.');
    if (a) unlocked.push(a);
  }
  if (user.total_xp >= 1500) {
    const a = unlockAchievement(user.id, 'rank_thinker', 'Thinker Rank', 'Earned 1,500+ total XP.');
    if (a) unlocked.push(a);
  }
  if (user.total_xp >= 3500) {
    const a = unlockAchievement(user.id, 'rank_strategist', 'Strategist Rank', 'Earned 3,500+ total XP.');
    if (a) unlocked.push(a);
  }
  if (user.best_streak >= 3) {
    const a = unlockAchievement(user.id, 'streak_3', 'Triple Focus Streak', 'Answered 3 challenges accurately in a row.');
    if (a) unlocked.push(a);
  }
  if (user.best_streak >= 5) {
    const a = unlockAchievement(user.id, 'streak_5', 'Synapse Surge', 'Achieved a 5-challenge accuracy streak.');
    if (a) unlocked.push(a);
  }
  if (sessionStats) {
    const a1 = unlockAchievement(user.id, 'first_session', 'First Step', 'Completed your first unified MINDLEVEL training level.');
    if (a1) unlocked.push(a1);
    if (sessionStats.accuracyPct === 100) {
      const a2 = unlockAchievement(user.id, 'perfect_level', 'Precision Sweep', 'Completed a level with 100% accuracy.');
      if (a2) unlocked.push(a2);
    }
    if (sessionStats.levelCompleted && MILESTONE_LEVELS[sessionStats.levelNumber]) {
      const a3 = unlockAchievement(
        user.id,
        `tier_lvl_${sessionStats.levelNumber}`,
        MILESTONE_LEVELS[sessionStats.levelNumber],
        `Completed Level ${sessionStats.levelNumber} milestone.`
      );
      if (a3) unlocked.push(a3);
    }
  }
  return unlocked;
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'MINDLEVEL Cognitive Engine', timestamp: new Date().toISOString() });
});

// Guest / instant onboarding
app.post('/api/auth/guest', (req, res) => {
  const suffix = crypto.randomBytes(3).toString('hex');
  const username = `player_${suffix}`;
  const displayName = (req.body && req.body.displayName) || `Learner ${suffix.toUpperCase()}`;
  const hash = bcrypt.hashSync(crypto.randomBytes(12).toString('hex'), 6);

  const info = db
    .prepare(
      `INSERT INTO users (username, display_name, password_hash, is_guest) VALUES (?, ?, ?, 1)`
    )
    .run(username, displayName, hash);

  const user = getUserById(info.lastInsertRowid);
  const token = signToken(user);
  res.json({ token, user: sanitizeUser(user) });
});

// Register (fullName/displayName, email, password, optional username; prevents duplicates & enforces strong passwords)
app.post('/api/auth/register', (req, res) => {
  const { fullName, displayName, email, username, password, trainingGoal } = req.body || {};
  const cleanName = String(fullName || displayName || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (cleanName.length < 2) {
    return res.status(400).json({ error: 'Full name is required (minimum 2 characters).' });
  }
  if (!cleanEmail || !isValidEmail(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  const pwErr = validatePasswordStrength(password);
  if (pwErr) {
    return res.status(400).json({ error: pwErr });
  }

  const existingEmail = db
    .prepare('SELECT id FROM users WHERE email IS NOT NULL AND LOWER(email) = ?')
    .get(cleanEmail);
  if (existingEmail) {
    return res.status(409).json({ error: 'An account with this email address already exists.' });
  }

  let cleanUser;
  if (username && String(username).trim()) {
    cleanUser = String(username).trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(cleanUser)) {
      return res.status(400).json({ error: 'Username must be 3–24 characters using letters, numbers, or underscores.' });
    }
    const existingUser = db.prepare('SELECT id FROM users WHERE LOWER(username) = ?').get(cleanUser);
    if (existingUser) {
      return res.status(409).json({ error: 'That username is already taken.' });
    }
  } else {
    cleanUser = generateUniqueUsername(cleanEmail.split('@')[0] || cleanName);
  }

  const hash = bcrypt.hashSync(String(password), 10);
  const authHeader = req.headers.authorization || '';
  const maybeToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (maybeToken) {
    try {
      const payload = jwt.verify(maybeToken, JWT_SECRET);
      const guest = getUserById(payload.userId);
      if (guest && guest.is_guest) {
        db.prepare(
          `UPDATE users SET username = ?, display_name = ?, email = ?, password_hash = ?, training_goal = ?, is_guest = 0 WHERE id = ?`
        ).run(
          cleanUser,
          cleanName,
          cleanEmail,
          hash,
          trainingGoal ? String(trainingGoal).trim() : guest.training_goal,
          guest.id
        );
        const upgraded = getUserById(guest.id);
        return res.status(201).json({
          ok: true,
          message: 'Account created successfully. Please sign in to continue.',
          token: signToken(upgraded, true),
          user: sanitizeUser(upgraded),
        });
      }
    } catch (_) {
      // fall through to new user creation
    }
  }

  const info = db
    .prepare(
      `INSERT INTO users (username, display_name, email, password_hash, training_goal, is_guest) VALUES (?, ?, ?, ?, ?, 0)`
    )
    .run(
      cleanUser,
      cleanName,
      cleanEmail,
      hash,
      trainingGoal ? String(trainingGoal).trim() : 'Balanced Cognitive Enhancement'
    );
  const user = getUserById(info.lastInsertRowid);
  res.status(201).json({
    ok: true,
    message: 'Account created successfully. Please sign in to continue.',
    token: signToken(user, true),
    user: sanitizeUser(user),
  });
});

// Login (supports email or username + rememberMe)
app.post('/api/auth/login', (req, res) => {
  const { identifier, username, email, password, rememberMe } = req.body || {};
  const loginKey = String(identifier || username || email || '').trim().toLowerCase();
  if (!loginKey || !password) {
    return res.status(400).json({ error: 'Email or username and password are required.' });
  }
  const user = db
    .prepare('SELECT * FROM users WHERE LOWER(username) = ? OR (email IS NOT NULL AND LOWER(email) = ?) LIMIT 1')
    .get(loginKey, loginKey);
  if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email/username or password.' });
  }
  const persist = rememberMe !== false;
  res.json({ token: signToken(user, persist), user: sanitizeUser(user), rememberMe: persist });
});

// Logout acknowledgment
app.post('/api/auth/logout', (req, res) => {
  res.json({ ok: true, message: 'Signed out successfully.' });
});

// Forgot password: issue time-limited reset token
app.post('/api/auth/forgot-password', (req, res) => {
  const cleanEmail = String((req.body && req.body.email) || '').trim().toLowerCase();
  if (!cleanEmail || !isValidEmail(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid registered email address.' });
  }

  const user = db
    .prepare('SELECT id, email, display_name FROM users WHERE email IS NOT NULL AND LOWER(email) = ? LIMIT 1')
    .get(cleanEmail);
  if (!user) {
    return res.status(404).json({ error: 'No account found with that email address.' });
  }

  // Invalidate any prior active tokens for this user
  db.prepare('UPDATE password_reset_tokens SET used = 1 WHERE user_id = ? AND used = 0').run(user.id);

  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  db.prepare('INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, used) VALUES (?, ?, ?, 0)').run(
    user.id,
    tokenHash,
    expiresAt
  );

  const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
  res.json({
    ok: true,
    message: smtpConfigured
      ? 'Password reset instructions have been sent to your registered email.'
      : 'Reset token generated. Use the verification token below within 15 minutes to reset your password.',
    expiresInMinutes: 15,
    emailDeliveryConfigured: smtpConfigured,
    ...(smtpConfigured ? {} : { previewResetToken: rawToken }),
  });
});

// Validate reset token before submitting new password
app.post('/api/auth/verify-reset-token', (req, res) => {
  const rawToken = String((req.body && req.body.token) || '').trim();
  if (!rawToken) {
    return res.status(400).json({ error: 'Reset token is required.' });
  }
  const row = db
    .prepare(
      `SELECT t.*, u.email FROM password_reset_tokens t
       JOIN users u ON u.id = t.user_id
       WHERE t.token_hash = ? LIMIT 1`
    )
    .get(hashResetToken(rawToken));

  if (!row || row.used) {
    return res.status(400).json({ error: 'Invalid or already used password reset token.' });
  }
  if (Date.parse(row.expires_at) <= Date.now()) {
    return res.status(400).json({ error: 'This password reset token has expired. Please request a new one.' });
  }
  res.json({ valid: true, email: row.email });
});

// Complete password reset with verified token
app.post('/api/auth/reset-password', (req, res) => {
  const { token, newPassword, password } = req.body || {};
  const rawToken = String(token || '').trim();
  const nextPw = newPassword || password;

  if (!rawToken) {
    return res.status(400).json({ error: 'Reset token is required.' });
  }
  const pwErr = validatePasswordStrength(nextPw);
  if (pwErr) {
    return res.status(400).json({ error: pwErr });
  }

  const row = db.prepare('SELECT * FROM password_reset_tokens WHERE token_hash = ? LIMIT 1').get(hashResetToken(rawToken));
  if (!row || row.used) {
    return res.status(400).json({ error: 'Invalid or already used password reset token.' });
  }
  if (Date.parse(row.expires_at) <= Date.now()) {
    return res.status(400).json({ error: 'This password reset token has expired. Please request a new one.' });
  }

  const hash = bcrypt.hashSync(String(nextPw), 10);
  db.prepare('UPDATE users SET password_hash = ?, is_guest = 0 WHERE id = ?').run(hash, row.user_id);
  db.prepare('UPDATE password_reset_tokens SET used = 1 WHERE user_id = ?').run(row.user_id);

  res.json({ ok: true, message: 'Password updated successfully. You can now sign in with your new password.' });
});

// Profile GET / PUT / Change Password
app.get('/api/profile', authMiddleware, (req, res) => {
  const achievements = db
    .prepare('SELECT badge_key, title, description, unlocked_at FROM achievements WHERE user_id = ? ORDER BY id DESC')
    .all(req.user.id);
  const completedLevelsCount = db
    .prepare('SELECT COUNT(*) as cnt FROM level_progress WHERE user_id = ? AND completed = 1')
    .get(req.user.id).cnt;
  const sessions = db
    .prepare("SELECT * FROM game_sessions WHERE user_id = ? AND status = 'completed' ORDER BY id DESC LIMIT 20")
    .all(req.user.id);

  res.json({
    user: sanitizeUser(req.user),
    achievements,
    completedLevelsCount,
    sessions,
  });
});

app.put('/api/profile', authMiddleware, (req, res) => {
  const { displayName, email, trainingGoal } = req.body || {};
  const nextName = displayName !== undefined ? String(displayName).trim() : req.user.display_name;
  if (!nextName || nextName.length < 2) {
    return res.status(400).json({ error: 'Display name must be at least 2 characters.' });
  }

  let nextEmail = req.user.email;
  if (email !== undefined) {
    const trimmedEmail = String(email).trim().toLowerCase();
    if (trimmedEmail) {
      if (!isValidEmail(trimmedEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      const conflict = db
        .prepare('SELECT id FROM users WHERE email IS NOT NULL AND LOWER(email) = ? AND id != ?')
        .get(trimmedEmail, req.user.id);
      if (conflict) {
        return res.status(409).json({ error: 'That email address is already linked to another account.' });
      }
      nextEmail = trimmedEmail;
    } else if (!req.user.is_guest) {
      return res.status(400).json({ error: 'Registered accounts must maintain a valid email address.' });
    } else {
      nextEmail = null;
    }
  }

  db.prepare('UPDATE users SET display_name = ?, email = ?, training_goal = ? WHERE id = ?').run(
    nextName,
    nextEmail,
    trainingGoal ? String(trainingGoal).trim() : req.user.training_goal,
    req.user.id
  );
  res.json({ user: sanitizeUser(getUserById(req.user.id)) });
});

app.post('/api/profile/change-password', authMiddleware, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!req.user.is_guest) {
    if (!currentPassword || !bcrypt.compareSync(String(currentPassword), req.user.password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
  }
  const pwErr = validatePasswordStrength(newPassword);
  if (pwErr) {
    return res.status(400).json({ error: pwErr });
  }
  const hash = bcrypt.hashSync(String(newPassword), 10);
  db.prepare('UPDATE users SET password_hash = ?, is_guest = 0 WHERE id = ?').run(hash, req.user.id);
  res.json({ ok: true, message: 'Password updated successfully.' });
});

// Levels 1..30
app.get('/api/levels', authMiddleware, (req, res) => {
  const rows = db.prepare('SELECT * FROM level_progress WHERE user_id = ?').all(req.user.id);
  const progressMap = new Map(rows.map((r) => [r.level_number, r]));
  const unlockedMax = req.user.highest_unlocked_level || 1;

  const levels = Array.from({ length: 30 }, (_, idx) => {
    const levelNumber = idx + 1;
    const plan = getChallengePlanForLevel(levelNumber);
    const prog = progressMap.get(levelNumber);
    return {
      levelNumber,
      tier: plan.tier,
      challengeTypes: plan.challengeTypes,
      milestone: MILESTONE_LEVELS[levelNumber] || null,
      unlocked: levelNumber <= unlockedMax,
      completed: prog ? Boolean(prog.completed) : false,
      bestScore: prog ? prog.best_score : 0,
      bestAccuracy: prog ? Math.round(prog.best_accuracy) : 0,
      stars: prog ? prog.stars : 0,
      attemptsCount: prog ? prog.attempts_count : 0,
      isCurrent: levelNumber === req.user.current_level,
    };
  });

  res.json({
    tiers: DIFFICULTY_TIERS,
    highestUnlockedLevel: unlockedMax,
    currentLevel: req.user.current_level,
    levels,
  });
});

// Start a unified level session
app.post('/api/game/start-level', authMiddleware, (req, res) => {
  const requestedLevel = Number((req.body && req.body.levelNumber) || req.user.current_level || 1);
  if (requestedLevel < 1 || requestedLevel > 30) {
    return res.status(400).json({ error: 'Level number must be between 1 and 30.' });
  }
  if (requestedLevel > req.user.highest_unlocked_level) {
    return res.status(403).json({
      error: `Level ${requestedLevel} is locked. Complete Level ${req.user.highest_unlocked_level} first.`,
    });
  }

  const plan = getChallengePlanForLevel(requestedLevel);
  const recentAttempts = db
    .prepare('SELECT * FROM challenge_attempts WHERE user_id = ? ORDER BY id DESC LIMIT 12')
    .all(req.user.id)
    .reverse();

  const adaptive = evaluateAdaptiveState(recentAttempts, req.user.adaptive_offset);
  const usedUidsRows = db
    .prepare('SELECT challenge_uid FROM challenge_attempts WHERE user_id = ? ORDER BY id DESC LIMIT 80')
    .all(req.user.id);
  const excludeUids = new Set(usedUidsRows.map((r) => r.challenge_uid));

  const sessionInfo = db
    .prepare(
      `INSERT INTO game_sessions (user_id, level_number, difficulty_tier, status, total_challenges, adaptive_start_offset, adaptive_end_offset, cognitive_load_state)
       VALUES (?, ?, ?, 'in_progress', ?, ?, ?, ?)`
    )
    .run(
      req.user.id,
      requestedLevel,
      plan.tier.name,
      plan.challengeTypes.length,
      adaptive.newOffset,
      adaptive.newOffset,
      adaptive.loadState
    );

  const sessionId = Number(sessionInfo.lastInsertRowid);

  // Generate challenge #0 immediately; subsequent challenges are generated dynamically after each answer so adaptive engine reacts live!
  const firstType = plan.challengeTypes[0];
  const firstChallenge = generateChallenge({
    type: firstType,
    levelNumber: requestedLevel,
    adaptiveOffset: adaptive.newOffset,
    timerMultiplier: adaptive.timerMultiplier,
    excludeUids,
  });

  activeChallengesStore.set(`${sessionId}:0`, {
    challenge: firstChallenge,
    plan,
    excludeUids,
  });

  // Update current level pointer
  db.prepare('UPDATE users SET current_level = ? WHERE id = ?').run(requestedLevel, req.user.id);

  const { correctAnswer, explanation, ...clientChallenge } = firstChallenge;
  const challengeToken = sealChallengeToken({
    sessionId,
    challengeIndex: 0,
    levelNumber: requestedLevel,
    challenge: firstChallenge,
    excludeUids: [...excludeUids],
  });

  res.json({
    sessionId,
    levelNumber: requestedLevel,
    tier: plan.tier,
    totalChallenges: plan.challengeTypes.length,
    challengeIndex: 0,
    adaptive,
    challenge: clientChallenge,
    challengeToken,
  });
});

// Submit answer for current challenge
app.post('/api/game/submit-answer', authMiddleware, (req, res) => {
  const { sessionId, challengeIndex, selectedAnswer, responseTimeMs, challengeToken } = req.body || {};
  const session = db
    .prepare('SELECT * FROM game_sessions WHERE id = ? AND user_id = ?')
    .get(Number(sessionId), req.user.id);

  if (!session) {
    return res.status(404).json({ error: 'Active session not found.' });
  }
  if (session.status === 'completed') {
    return res.status(400).json({ error: 'Session is already completed.' });
  }

  const idx = Number(challengeIndex);
  const key = `${session.id}:${idx}`;
  let stored = activeChallengesStore.get(key);
  if (stored) {
    activeChallengesStore.delete(key);
  } else if (challengeToken) {
    const sealed = openChallengeToken(challengeToken);
    if (sealed && Number(sealed.sessionId) === Number(session.id) && Number(sealed.challengeIndex) === idx) {
      stored = {
        challenge: sealed.challenge,
        plan: getChallengePlanForLevel(sealed.levelNumber || session.level_number),
        excludeUids: new Set(sealed.excludeUids || []),
      };
    }
  }
  if (!stored) {
    return res.status(400).json({ error: 'Challenge has already been submitted or expired.' });
  }

  const { challenge, plan, excludeUids } = stored;

  const cleanSelected = selectedAnswer != null ? String(selectedAnswer) : '';
  const isCorrect = cleanSelected === String(challenge.correctAnswer);
  const timeMs = Math.max(400, Math.min(180000, Number(responseTimeMs) || challenge.targetTimeMs));

  const rewards = calculateRewards({
    isCorrect,
    levelNumber: session.level_number,
    effectiveDifficulty: challenge.effectiveDifficulty,
    responseTimeMs: timeMs,
    targetTimeMs: challenge.targetTimeMs,
    currentStreak: req.user.current_streak,
  });

  db.prepare(
    `INSERT INTO challenge_attempts
     (session_id, user_id, level_number, challenge_index, challenge_uid, challenge_type, difficulty_tier, effective_difficulty,
      prompt, selected_answer, correct_answer, is_correct, response_time_ms, target_time_ms, score_awarded, xp_awarded, skills_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    session.id,
    req.user.id,
    session.level_number,
    idx,
    challenge.uid,
    challenge.type,
    challenge.difficultyTier,
    challenge.effectiveDifficulty,
    challenge.prompt,
    cleanSelected,
    challenge.correctAnswer,
    isCorrect ? 1 : 0,
    timeMs,
    challenge.targetTimeMs,
    rewards.scoreAwarded,
    rewards.xpAwarded,
    JSON.stringify(challenge.skills)
  );

  excludeUids.add(challenge.uid);

  // Re-evaluate adaptive difficulty LIVE based on updated telemetry
  const recentAttempts = db
    .prepare('SELECT * FROM challenge_attempts WHERE user_id = ? ORDER BY id DESC LIMIT 12')
    .all(req.user.id)
    .reverse();
  const adaptive = evaluateAdaptiveState(recentAttempts, req.user.adaptive_offset);

  // Update user XP, rank, streaks, adaptive offset
  const newTotalXp = req.user.total_xp + rewards.xpAwarded;
  const newRank = getRankForXp(newTotalXp).current;
  const newBestStreak = Math.max(req.user.best_streak, rewards.newStreak);

  db.prepare(
    `UPDATE users SET total_xp = ?, rank_name = ?, current_streak = ?, best_streak = ?, adaptive_offset = ?, cognitive_load_state = ? WHERE id = ?`
  ).run(
    newTotalXp,
    newRank,
    rewards.newStreak,
    newBestStreak,
    adaptive.newOffset,
    adaptive.loadState,
    req.user.id
  );

  // Update running session totals
  db.prepare(
    `UPDATE game_sessions
     SET correct_count = correct_count + ?,
         incorrect_count = incorrect_count + ?,
         total_score = total_score + ?,
         xp_earned = xp_earned + ?,
         adaptive_end_offset = ?,
         cognitive_load_state = ?
     WHERE id = ?`
  ).run(
    isCorrect ? 1 : 0,
    isCorrect ? 0 : 1,
    rewards.scoreAwarded,
    rewards.xpAwarded,
    adaptive.newOffset,
    adaptive.loadState,
    session.id
  );

  const updatedUser = getUserById(req.user.id);
  const newlyUnlockedAchievements = checkAndAwardAchievements(updatedUser);

  // Generate next challenge dynamically if more remain in this level
  const nextIndex = idx + 1;
  let nextClientChallenge = null;
  let nextChallengeToken = null;
  if (nextIndex < plan.challengeTypes.length) {
    const nextType = plan.challengeTypes[nextIndex];
    const nextCh = generateChallenge({
      type: nextType,
      levelNumber: session.level_number,
      adaptiveOffset: adaptive.newOffset,
      timerMultiplier: adaptive.timerMultiplier,
      excludeUids,
    });
    activeChallengesStore.set(`${session.id}:${nextIndex}`, {
      challenge: nextCh,
      plan,
      excludeUids,
    });
    nextChallengeToken = sealChallengeToken({
      sessionId: session.id,
      challengeIndex: nextIndex,
      levelNumber: session.level_number,
      challenge: nextCh,
      excludeUids: [...excludeUids],
    });
    const { correctAnswer: _ans, explanation: _exp, ...rest } = nextCh;
    nextClientChallenge = rest;
  }

  res.json({
    isCorrect,
    correctAnswer: challenge.correctAnswer,
    explanation: challenge.explanation,
    rewards,
    adaptive,
    user: sanitizeUser(updatedUser),
    newlyUnlockedAchievements,
    hasNextChallenge: Boolean(nextClientChallenge),
    nextChallengeIndex: nextClientChallenge ? nextIndex : null,
    nextChallenge: nextClientChallenge,
    nextChallengeToken,
  });
});

// Complete level session
app.post('/api/game/complete-session', authMiddleware, (req, res) => {
  const { sessionId } = req.body || {};
  const session = db
    .prepare('SELECT * FROM game_sessions WHERE id = ? AND user_id = ?')
    .get(Number(sessionId), req.user.id);
  if (!session) {
    return res.status(404).json({ error: 'Session not found.' });
  }

  const attempts = db
    .prepare('SELECT * FROM challenge_attempts WHERE session_id = ? ORDER BY challenge_index ASC')
    .all(session.id);

  const total = attempts.length || 1;
  const correct = attempts.filter((a) => Number(a.is_correct) === 1).length;
  const incorrect = total - correct;
  const accuracyPct = Math.round((correct / total) * 100);
  const avgResponseMs = Math.round(
    attempts.reduce((s, a) => s + Number(a.response_time_ms), 0) / total
  );
  const totalScore = attempts.reduce((s, a) => s + Number(a.score_awarded), 0);
  const xpEarned = attempts.reduce((s, a) => s + Number(a.xp_awarded), 0);

  // Level completion bonus XP if >= 60% accuracy (at least 2/3 correct)
  const levelPassed = accuracyPct >= 60;
  const completionBonusXp = levelPassed ? 30 + session.level_number * 5 : 0;
  const finalSessionXp = xpEarned + completionBonusXp;

  if (session.status !== 'completed') {
    db.prepare(
      `UPDATE game_sessions
       SET status = 'completed',
           correct_count = ?,
           incorrect_count = ?,
           total_score = ?,
           xp_earned = ?,
           accuracy_pct = ?,
           avg_response_ms = ?,
           completed_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(correct, incorrect, totalScore, finalSessionXp, accuracyPct, avgResponseMs, session.id);

    // Level progress & unlock logic
    const stars = accuracyPct === 100 ? 3 : accuracyPct >= 66 ? 2 : accuracyPct >= 33 ? 1 : 0;
    const existingProg = db
      .prepare('SELECT * FROM level_progress WHERE user_id = ? AND level_number = ?')
      .get(req.user.id, session.level_number);

    if (!existingProg) {
      db.prepare(
        `INSERT INTO level_progress (user_id, level_number, difficulty_tier, completed, best_score, best_accuracy, attempts_count, stars, last_played_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, CURRENT_TIMESTAMP)`
      ).run(
        req.user.id,
        session.level_number,
        session.difficulty_tier,
        levelPassed ? 1 : 0,
        totalScore,
        accuracyPct,
        stars
      );
    } else {
      db.prepare(
        `UPDATE level_progress
         SET completed = MAX(completed, ?),
             best_score = MAX(best_score, ?),
             best_accuracy = MAX(best_accuracy, ?),
             attempts_count = attempts_count + 1,
             stars = MAX(stars, ?),
             last_played_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      ).run(levelPassed ? 1 : 0, totalScore, accuracyPct, stars, existingProg.id);
    }

    const newTotalXp = req.user.total_xp + completionBonusXp;
    const newHighestUnlocked = levelPassed
      ? Math.min(30, Math.max(req.user.highest_unlocked_level, session.level_number + 1))
      : req.user.highest_unlocked_level;
    const nextCurrent = levelPassed && session.level_number < 30 ? session.level_number + 1 : session.level_number;
    const newRank = getRankForXp(newTotalXp).current;

    db.prepare(
      `UPDATE users SET total_xp = ?, rank_name = ?, highest_unlocked_level = ?, current_level = ? WHERE id = ?`
    ).run(newTotalXp, newRank, newHighestUnlocked, nextCurrent, req.user.id);
  }

  const updatedUser = getUserById(req.user.id);
  const newlyUnlockedAchievements = checkAndAwardAchievements(updatedUser, {
    accuracyPct,
    levelCompleted: levelPassed,
    levelNumber: session.level_number,
  });

  const allSessions = db
    .prepare('SELECT * FROM game_sessions WHERE user_id = ? ORDER BY id ASC')
    .all(req.user.id);
  const allAttempts = db
    .prepare('SELECT * FROM challenge_attempts WHERE user_id = ? ORDER BY id ASC')
    .all(req.user.id);

  const sessionReport = buildIntelligenceReport(updatedUser, allSessions, allAttempts, {
    scopeLabel: `Level ${session.level_number} Session Report`,
    filterSessionId: session.id,
  });

  res.json({
    sessionId: session.id,
    levelNumber: session.level_number,
    levelPassed,
    completionBonusXp,
    accuracyPct,
    avgResponseSec: Number((avgResponseMs / 1000).toFixed(2)),
    totalScore,
    xpEarned: finalSessionXp,
    newlyUnlockedAchievements,
    user: sanitizeUser(updatedUser),
    sessionReport,
  });
});

// Dashboard aggregation
app.get('/api/dashboard', authMiddleware, (req, res) => {
  const sessions = db
    .prepare("SELECT * FROM game_sessions WHERE user_id = ? AND status = 'completed' ORDER BY id DESC")
    .all(req.user.id);
  const attempts = db
    .prepare('SELECT * FROM challenge_attempts WHERE user_id = ? ORDER BY id ASC')
    .all(req.user.id);
  const achievements = db
    .prepare('SELECT badge_key, title, description, unlocked_at FROM achievements WHERE user_id = ? ORDER BY id DESC')
    .all(req.user.id);
  const completedLevelsCount = db
    .prepare('SELECT COUNT(*) as cnt FROM level_progress WHERE user_id = ? AND completed = 1')
    .get(req.user.id).cnt;

  const report = buildIntelligenceReport(req.user, [...sessions].reverse(), attempts, {
    scopeLabel: 'Cumulative Profile Overview',
  });

  res.json({
    user: sanitizeUser(req.user),
    completedLevelsCount,
    totalLevels: 30,
    lastSession: sessions[0] || null,
    recentSessions: sessions.slice(0, 6),
    achievements,
    report,
  });
});

// Full Intelligence Report
app.get('/api/report', authMiddleware, (req, res) => {
  const sessionId = req.query.sessionId ? Number(req.query.sessionId) : null;
  const sessions = db
    .prepare('SELECT * FROM game_sessions WHERE user_id = ? ORDER BY id ASC')
    .all(req.user.id);
  const attempts = db
    .prepare('SELECT * FROM challenge_attempts WHERE user_id = ? ORDER BY id ASC')
    .all(req.user.id);

  const scopeLabel = sessionId ? `Session #${sessionId} Intelligence Report` : 'Cumulative Cognitive Intelligence Report';
  const report = buildIntelligenceReport(req.user, sessions, attempts, {
    scopeLabel,
    filterSessionId: sessionId,
  });

  res.json({
    user: sanitizeUser(req.user),
    report,
  });
});

// Explicit Demo Sample Mode (clearly marked is_demo = 1)
app.post('/api/demo/seed', authMiddleware, (req, res) => {
  // Remove previous demo rows for this user
  db.prepare('DELETE FROM challenge_attempts WHERE user_id = ?').run(req.user.id);
  db.prepare('DELETE FROM game_sessions WHERE user_id = ?').run(req.user.id);
  db.prepare('DELETE FROM level_progress WHERE user_id = ?').run(req.user.id);
  db.prepare('DELETE FROM achievements WHERE user_id = ?').run(req.user.id);

  const sampleSessions = [
    { level: 1, types: ['number_pattern', 'memory_recall', 'logical_reasoning'], outcomes: [1, 1, 0], times: [9200, 11800, 19400] },
    { level: 2, types: ['sequence_completion', 'odd_one_out', 'focus_speed'], outcomes: [1, 1, 1], times: [8500, 9100, 6800] },
    { level: 3, types: ['memory_recall', 'number_pattern', 'multi_step'], outcomes: [1, 1, 1], times: [10400, 8100, 18200] },
    { level: 4, types: ['logical_reasoning', 'focus_speed', 'advanced_reasoning'], outcomes: [1, 1, 1], times: [12200, 6200, 16900] },
  ];

  let totalXp = 0;
  for (const s of sampleSessions) {
    const tier = getTierForLevel(s.level);
    const sInfo = db
      .prepare(
        `INSERT INTO game_sessions
         (user_id, level_number, difficulty_tier, status, total_challenges, correct_count, incorrect_count, total_score, xp_earned, accuracy_pct, avg_response_ms, cognitive_load_state, is_demo, completed_at)
         VALUES (?, ?, ?, 'completed', 3, ?, ?, ?, ?, ?, ?, 'Optimal', 1, CURRENT_TIMESTAMP)`
      )
      .run(
        req.user.id,
        s.level,
        tier.name,
        s.outcomes.filter(Boolean).length,
        3 - s.outcomes.filter(Boolean).length,
        s.outcomes.filter(Boolean).length * 145 + 20,
        s.outcomes.filter(Boolean).length * 95 + 40,
        Math.round((s.outcomes.filter(Boolean).length / 3) * 100),
        Math.round(s.times.reduce((a, b) => a + b, 0) / 3)
      );
    const sid = Number(sInfo.lastInsertRowid);
    let sessXp = 40;
    s.types.forEach((t, idx) => {
      const ch = generateChallenge({ type: t, levelNumber: s.level, adaptiveOffset: 0 });
      const ok = s.outcomes[idx];
      const xp = ok ? 95 : 12;
      sessXp += xp;
      db.prepare(
        `INSERT INTO challenge_attempts
         (session_id, user_id, level_number, challenge_index, challenge_uid, challenge_type, difficulty_tier, effective_difficulty,
          prompt, selected_answer, correct_answer, is_correct, response_time_ms, target_time_ms, score_awarded, xp_awarded, skills_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        sid,
        req.user.id,
        s.level,
        idx,
        `demo_${s.level}_${idx}_${Date.now()}`,
        t,
        tier.name,
        ch.effectiveDifficulty,
        ch.prompt,
        ok ? ch.correctAnswer : 'Sample Incorrect Option',
        ch.correctAnswer,
        ok,
        s.times[idx],
        ch.targetTimeMs,
        ok ? 145 : 10,
        xp,
        JSON.stringify(ch.skills)
      );
    });
    totalXp += sessXp;
    const acc = Math.round((s.outcomes.filter(Boolean).length / 3) * 100);
    db.prepare(
      `INSERT INTO level_progress (user_id, level_number, difficulty_tier, completed, best_score, best_accuracy, attempts_count, stars, last_played_at)
       VALUES (?, ?, ?, 1, ?, ?, 1, ?, CURRENT_TIMESTAMP)`
    ).run(req.user.id, s.level, tier.name, s.outcomes.filter(Boolean).length * 145, acc, acc === 100 ? 3 : 2);
  }

  db.prepare(
    `UPDATE users SET total_xp = ?, current_level = 5, highest_unlocked_level = 5, rank_name = ?, current_streak = 6, best_streak = 6, is_demo = 1 WHERE id = ?`
  ).run(totalXp, getRankForXp(totalXp).current, req.user.id);

  checkAndAwardAchievements(getUserById(req.user.id), { accuracyPct: 100, levelCompleted: true, levelNumber: 4 });
  res.json({ ok: true, user: sanitizeUser(getUserById(req.user.id)) });
});

app.post('/api/demo/clear', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM challenge_attempts WHERE user_id = ?').run(req.user.id);
  db.prepare('DELETE FROM game_sessions WHERE user_id = ?').run(req.user.id);
  db.prepare('DELETE FROM level_progress WHERE user_id = ?').run(req.user.id);
  db.prepare('DELETE FROM achievements WHERE user_id = ?').run(req.user.id);
  db.prepare(
    `UPDATE users SET total_xp = 0, current_level = 1, highest_unlocked_level = 1, rank_name = 'Beginner', adaptive_offset = 0, cognitive_load_state = 'Optimal', current_streak = 0, best_streak = 0, is_demo = 0 WHERE id = ?`
  ).run(req.user.id);
  res.json({ ok: true, user: sanitizeUser(getUserById(req.user.id)) });
});

// Serve static React build if available
const distDir = path.resolve(__dirname, '..', 'client', 'dist');
if (fs.existsSync(distDir)) {
  const indexHtmlPath = path.join(distDir, 'index.html');
  const indexHtmlContent = fs.existsSync(indexHtmlPath) ? fs.readFileSync(indexHtmlPath, 'utf8') : null;
  app.use(
    '/assets',
    express.static(path.join(distDir, 'assets'), { dotfiles: 'allow', maxAge: '7d', immutable: true })
  );
  app.use(express.static(distDir, { dotfiles: 'allow' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    if (indexHtmlContent) {
      return res.type('html').send(indexHtmlContent);
    }
    return next();
  });
} else {
  app.get('/', (req, res) => {
    res.json({ ok: true, service: 'mindlevel-api', health: '/api/health' });
  });
}

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`MINDLEVEL server listening on http://localhost:${PORT}`);
  });
}

module.exports = { app };
