const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL ? '/tmp/mindlevel-data' : path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = process.env.MINDLEVEL_DB_PATH || path.join(DATA_DIR, 'mindlevel.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    email TEXT,
    password_hash TEXT NOT NULL,
    training_goal TEXT DEFAULT 'Balanced Cognitive Enhancement',
    total_xp INTEGER DEFAULT 0,
    current_level INTEGER DEFAULT 1,
    highest_unlocked_level INTEGER DEFAULT 1,
    rank_name TEXT DEFAULT 'Beginner',
    adaptive_offset INTEGER DEFAULT 0,
    cognitive_load_state TEXT DEFAULT 'Optimal',
    current_streak INTEGER DEFAULT 0,
    best_streak INTEGER DEFAULT 0,
    is_guest INTEGER DEFAULT 1,
    is_demo INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS level_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    level_number INTEGER NOT NULL,
    difficulty_tier TEXT NOT NULL,
    completed INTEGER DEFAULT 0,
    best_score INTEGER DEFAULT 0,
    best_accuracy REAL DEFAULT 0,
    attempts_count INTEGER DEFAULT 0,
    stars INTEGER DEFAULT 0,
    last_played_at TEXT,
    UNIQUE(user_id, level_number),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS game_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    level_number INTEGER NOT NULL,
    difficulty_tier TEXT NOT NULL,
    status TEXT DEFAULT 'in_progress',
    total_challenges INTEGER DEFAULT 3,
    correct_count INTEGER DEFAULT 0,
    incorrect_count INTEGER DEFAULT 0,
    total_score INTEGER DEFAULT 0,
    xp_earned INTEGER DEFAULT 0,
    accuracy_pct REAL DEFAULT 0,
    avg_response_ms REAL DEFAULT 0,
    adaptive_start_offset INTEGER DEFAULT 0,
    adaptive_end_offset INTEGER DEFAULT 0,
    cognitive_load_state TEXT DEFAULT 'Optimal',
    is_demo INTEGER DEFAULT 0,
    started_at TEXT DEFAULT CURRENT_TIMESTAMP,
    completed_at TEXT,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS challenge_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    level_number INTEGER NOT NULL,
    challenge_index INTEGER NOT NULL,
    challenge_uid TEXT NOT NULL,
    challenge_type TEXT NOT NULL,
    difficulty_tier TEXT NOT NULL,
    effective_difficulty INTEGER NOT NULL,
    prompt TEXT NOT NULL,
    selected_answer TEXT,
    correct_answer TEXT NOT NULL,
    is_correct INTEGER NOT NULL,
    response_time_ms INTEGER NOT NULL,
    target_time_ms INTEGER NOT NULL,
    score_awarded INTEGER NOT NULL,
    xp_awarded INTEGER NOT NULL,
    skills_json TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(session_id) REFERENCES game_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS achievements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    badge_key TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    unlocked_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, badge_key),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token_hash TEXT UNIQUE NOT NULL,
    expires_at TEXT NOT NULL,
    used INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  PRAGMA synchronous = NORMAL;
  PRAGMA temp_store = MEMORY;
  PRAGMA cache_size = -8000;

  CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users(LOWER(email));
  CREATE INDEX IF NOT EXISTS idx_reset_tokens_hash ON password_reset_tokens(token_hash);
  CREATE INDEX IF NOT EXISTS idx_sessions_user_status ON game_sessions(user_id, status, id);
  CREATE INDEX IF NOT EXISTS idx_attempts_user_id ON challenge_attempts(user_id, id);
  CREATE INDEX IF NOT EXISTS idx_attempts_session ON challenge_attempts(session_id, challenge_index);
  CREATE INDEX IF NOT EXISTS idx_level_prog_user ON level_progress(user_id, level_number);
`);

module.exports = { db, DB_PATH };
