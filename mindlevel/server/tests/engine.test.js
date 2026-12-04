const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

// Use isolated temporary database for automated testing
const tempDbPath = path.join(os.tmpdir(), `mindlevel_test_${Date.now()}.db`);
process.env.MINDLEVEL_DB_PATH = tempDbPath;

const { CHALLENGE_ROTATION, getTierForLevel, getRankForXp, getChallengePlanForLevel } = require('../engine/levels');
const { generateChallenge } = require('../engine/challenges');
const { evaluateAdaptiveState, calculateRewards } = require('../engine/adaptive');
const { buildIntelligenceReport } = require('../engine/report');
const { app } = require('../index');

async function runTests() {
  console.log('1. Testing 30-level structure & tiers...');
  assert.equal(getTierForLevel(1).name, 'Easy');
  assert.equal(getTierForLevel(6).name, 'Normal');
  assert.equal(getTierForLevel(12).name, 'Intermediate');
  assert.equal(getTierForLevel(18).name, 'Hard');
  assert.equal(getTierForLevel(23).name, 'Advanced');
  assert.equal(getTierForLevel(30).name, 'Expert');
  assert.equal(getRankForXp(0).current, 'Beginner');
  assert.equal(getRankForXp(1500).current, 'Thinker');
  assert.equal(getRankForXp(11500).current, 'Intelligence Elite');

  for (let lvl = 1; lvl <= 30; lvl++) {
    const plan = getChallengePlanForLevel(lvl);
    assert.equal(plan.challengeTypes.length, 3, `Level ${lvl} must have 3 rotating challenges`);
    assert.equal(new Set(plan.challengeTypes).size, 3, `Level ${lvl} challenge types must be distinct`);
  }

  console.log('2. Testing all 8 challenge generators across levels 1..30...');
  const seenUids = new Set();
  for (const type of CHALLENGE_ROTATION) {
    for (const lvl of [1, 8, 14, 19, 24, 30]) {
      const ch = generateChallenge({ type, levelNumber: lvl, adaptiveOffset: 0, excludeUids: seenUids });
      assert.ok(ch.uid, `Missing uid for ${type}`);
      assert.ok(ch.prompt && ch.prompt.length > 5, `Missing prompt for ${type}`);
      assert.equal(ch.options.length, 4, `${type} at L${lvl} must have 4 options`);
      assert.equal(new Set(ch.options).size, 4, `${type} at L${lvl} options must be unique: ${ch.options}`);
      assert.ok(
        ch.options.includes(ch.correctAnswer),
        `${type} correctAnswer "${ch.correctAnswer}" not in options [${ch.options.join(', ')}]`
      );
      assert.ok(ch.explanation && ch.explanation.length > 10, `Missing explanation for ${type}`);
      seenUids.add(ch.uid);
    }
  }

  console.log('3. Testing Adaptive Cognitive Load Engine...');
  const fastStreak = [
    { is_correct: 1, response_time_ms: 8000, target_time_ms: 30000 },
    { is_correct: 1, response_time_ms: 9000, target_time_ms: 30000 },
    { is_correct: 1, response_time_ms: 7500, target_time_ms: 30000 },
  ];
  const up = evaluateAdaptiveState(fastStreak, 0);
  assert.equal(up.newOffset, 1, 'Should scale up adaptive offset after 3 rapid accurate answers');

  const deliberateStreak = [
    { is_correct: 1, response_time_ms: 26000, target_time_ms: 30000 },
    { is_correct: 1, response_time_ms: 27000, target_time_ms: 30000 },
    { is_correct: 1, response_time_ms: 25000, target_time_ms: 30000 },
  ];
  const delib = evaluateAdaptiveState(deliberateStreak, 0);
  assert.equal(delib.paceProfile, 'Deliberate & Accurate');
  assert.ok(delib.timerMultiplier >= 1.0, 'Deliberate & Accurate should not shrink timer');

  const overloadStreak = [
    { is_correct: 0, response_time_ms: 25000, target_time_ms: 30000 },
    { is_correct: 0, response_time_ms: 28000, target_time_ms: 30000 },
  ];
  const down = evaluateAdaptiveState(overloadStreak, 0);
  assert.equal(down.newOffset, -1, 'Should reduce offset on consecutive errors');
  assert.ok(down.timerMultiplier > 1.0, 'Should expand timer buffer under elevated load');

  const rew = calculateRewards({
    isCorrect: true,
    levelNumber: 1,
    effectiveDifficulty: 1,
    responseTimeMs: 8000,
    targetTimeMs: 30000,
    currentStreak: 2,
  });
  assert.ok(rew.xpAwarded > 50 && rew.scoreAwarded > 100);

  console.log('4. Testing Intelligence Report calculations (no fake scores)...');
  const emptyRep = buildIntelligenceReport({ total_xp: 0, current_level: 1, is_demo: 0 }, [], []);
  assert.equal(emptyRep.hasData, false);
  assert.equal(emptyRep.overall.performanceScore, 0);

  console.log('5. Testing live Express API + SQLite persistence...');
  const server = app.listen(0);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const guestRes = await fetch(`${base}/api/auth/guest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: 'Test Scholar' }),
    });
    assert.equal(guestRes.status, 200);
    const guestData = await guestRes.json();
    const token = guestData.token;
    assert.ok(token);

    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

    // Start Level 1
    const startRes = await fetch(`${base}/api/game/start-level`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ levelNumber: 1 }),
    });
    assert.equal(startRes.status, 200);
    let state = await startRes.json();
    assert.equal(state.levelNumber, 1);
    assert.equal(state.totalChallenges, 3);

    // Submit 3 answers (pick option[0] just to test full pipeline & adaptive responses)
    let ch = state.challenge;
    let idx = state.challengeIndex;
    for (let i = 0; i < 3; i++) {
      const subRes = await fetch(`${base}/api/game/submit-answer`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          sessionId: state.sessionId,
          challengeIndex: idx,
          selectedAnswer: ch.options[0],
          responseTimeMs: 7500,
        }),
      });
      assert.equal(subRes.status, 200);
      const subData = await subRes.json();
      assert.ok(typeof subData.isCorrect === 'boolean');
      assert.ok(subData.explanation.length > 5);
      ch = subData.nextChallenge;
      idx = subData.nextChallengeIndex;
    }

    // Complete session
    const compRes = await fetch(`${base}/api/game/complete-session`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ sessionId: state.sessionId }),
    });
    assert.equal(compRes.status, 200);
    const compData = await compRes.json();
    assert.equal(compData.sessionReport.hasData, true);
    assert.equal(compData.sessionReport.overall.totalChallenges, 3);

    // Report endpoint
    const repRes = await fetch(`${base}/api/report`, { headers: authHeaders });
    assert.equal(repRes.status, 200);
    const repData = await repRes.json();
    assert.equal(repData.report.hasData, true);

    // Levels endpoint
    const lvlRes = await fetch(`${base}/api/levels`, { headers: authHeaders });
    assert.equal(lvlRes.status, 200);
    const lvlData = await lvlRes.json();
    assert.equal(lvlData.levels.length, 30);

    // Demo seed + clear
    const seedRes = await fetch(`${base}/api/demo/seed`, { method: 'POST', headers: authHeaders, body: '{}' });
    assert.equal(seedRes.status, 200);
    const dashRes = await fetch(`${base}/api/dashboard`, { headers: authHeaders });
    const dashData = await dashRes.json();
    assert.equal(dashData.user.isDemo, true);
    assert.equal(dashData.report.sessionHistory.length, 4);

    const clearRes = await fetch(`${base}/api/demo/clear`, { method: 'POST', headers: authHeaders, body: '{}' });
    assert.equal(clearRes.status, 200);

    console.log('6. Testing Authentication, Route Protection, Registration, Login & Password Reset...');
    // Protected routes reject missing or invalid tokens
    const unauthDash = await fetch(`${base}/api/dashboard`);
    assert.equal(unauthDash.status, 401);
    const badTokDash = await fetch(`${base}/api/dashboard`, {
      headers: { Authorization: 'Bearer invalid.jwt.token' },
    });
    assert.equal(badTokDash.status, 401);

    // Registration validation: weak password & invalid email rejected
    const weakReg = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'Jane Doe', email: 'jane@example.com', password: 'weak' }),
    });
    assert.equal(weakReg.status, 400);

    const badEmailReg = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'Jane Doe', email: 'not-an-email', password: 'Password123' }),
    });
    assert.equal(badEmailReg.status, 400);

    // Successful registration
    const regRes = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Jane Doe',
        email: 'jane@example.com',
        password: 'Password123',
        trainingGoal: 'Logical & Analytical Mastery',
      }),
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    assert.equal(regData.user.email, 'jane@example.com');
    assert.equal(regData.user.password_hash, undefined);

    // Duplicate email rejected
    const dupReg = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Jane Two',
        email: 'JANE@example.com',
        password: 'Password123',
      }),
    });
    assert.equal(dupReg.status, 409);

    // Wrong password rejected
    const wrongLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'jane@example.com', password: 'WrongPassword1' }),
    });
    assert.equal(wrongLogin.status, 401);

    // Login with email succeeds
    const loginEmailRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'jane@example.com', password: 'Password123', rememberMe: false }),
    });
    assert.equal(loginEmailRes.status, 200);
    const loginEmailData = await loginEmailRes.json();
    assert.ok(loginEmailData.token);
    assert.equal(loginEmailData.rememberMe, false);

    // Login with username succeeds
    const loginUserRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: regData.user.username, password: 'Password123', rememberMe: true }),
    });
    assert.equal(loginUserRes.status, 200);

    // Forgot password & reset workflow
    const unknownFp = await fetch(`${base}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@example.com' }),
    });
    assert.equal(unknownFp.status, 404);

    const fpRes = await fetch(`${base}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'jane@example.com' }),
    });
    assert.equal(fpRes.status, 200);
    const fpData = await fpRes.json();
    assert.ok(fpData.previewResetToken);

    const verifyTokRes = await fetch(`${base}/api/auth/verify-reset-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: fpData.previewResetToken }),
    });
    assert.equal(verifyTokRes.status, 200);

    const resetRes = await fetch(`${base}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: fpData.previewResetToken, newPassword: 'NewPassword99' }),
    });
    assert.equal(resetRes.status, 200);

    // Reusing spent reset token is rejected
    const reuseRes = await fetch(`${base}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: fpData.previewResetToken, newPassword: 'AnotherPassword1' }),
    });
    assert.equal(reuseRes.status, 400);

    // Old password fails, new password works
    const oldPwLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'jane@example.com', password: 'Password123' }),
    });
    assert.equal(oldPwLogin.status, 401);

    const newPwLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'jane@example.com', password: 'NewPassword99' }),
    });
    assert.equal(newPwLogin.status, 200);

    // Logout endpoint
    const logoutRes = await fetch(`${base}/api/auth/logout`, { method: 'POST' });
    assert.equal(logoutRes.status, 200);
  } finally {
    server.close();
  }

  // Cleanup temp DB
  try {
    fs.unlinkSync(tempDbPath);
  } catch {}

  console.log('ALL MINDLEVEL ENGINE & API TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
