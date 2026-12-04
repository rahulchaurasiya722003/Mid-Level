# MINDLEVEL — Unified Intelligence Training Game & Cognitive Telemetry Platform

MINDLEVEL is a full-stack, light-themed cognitive training web application built around **one unified 30-level game** (`MINDLEVEL – Intelligence Training`) that dynamically rotates eight cognitive challenge types while balancing cognitive load in real time and computing an evidence-backed **Intelligence Report**.

> **Ethical & Scientific Scope:** MINDLEVEL is a cognitive training and performance tracking tool grounded in Cognitive Load Theory. It does **not** measure clinical IQ or diagnose intelligence.

---

## Key Features

1. **Complete Authentication & Protected Access**:
   - **Registration (`/register`):** Full name, email validation, live password strength validation (8+ characters, uppercase, lowercase, number), duplicate email prevention, and redirect to login.
   - **Login (`/login`):** Sign in with email or username, show/hide password toggle, Remember Me (persistent `localStorage` vs session-scoped `sessionStorage`), server validation, and redirect to `/dashboard`.
   - **Forgot & Reset Password (`/forgot-password`):** Time-limited SHA-256 hashed reset tokens (`password_reset_tokens` table, 15-minute expiry, one-time use) and password update workflow.
   - **Logout & Session Guard:** Protected routes (`/dashboard`, `/play`, `/levels`, `/report`, `/profile`) redirect unauthenticated or expired sessions to `/login`; authenticated users visiting `/login`, `/register`, or `/forgot-password` redirect to `/dashboard`.
2. **One Unified Game (`MINDLEVEL – Intelligence Training`)**:
   - **30 Progressive Levels** across **6 Difficulty Tiers** (`Easy` 1–5, `Normal` 6–10, `Intermediate` 11–15, `Hard` 16–20, `Advanced` 21–25, `Expert` 26–30) with milestone badges.
   - **8 Rotating Challenge Types**: Number Patterns, Memory Recall (2-phase timed reveal → recall), Odd-One-Out, Sequence Completion, Logical Reasoning, Multi-Step Problem Solving, Focus & Speed, and Advanced Reasoning.
3. **Rule-Based Adaptive Difficulty Engine**:
   - Evaluates recent accuracy, streaks/errors, and response pace (`Underloaded`, `Optimal`, `Elevated`, `Overloaded`), protecting **Deliberate & Accurate** thinkers while adding +20% timer buffer under elevated load.
4. **Data-Driven MINDLEVEL Intelligence Report + PDF Export**:
   - Computed strictly from recorded SQLite `challenge_attempts` and `game_sessions` across **9 Cognitive Skills**, with interactive Radar/Bar/Trend charts and one-click **PDF Report Download** (`jsPDF`).

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite 6 / esbuild, Tailwind CSS v4, Recharts, Lucide React, jsPDF
- **Backend:** Node.js v24 (built-in `node:sqlite`), Express 5, JWT (`jsonwebtoken`), `bcryptjs`

---

## Setup & Installation

### 1. Prerequisites
- **Node.js v22.5+ / v24.x** (required for built-in `node:sqlite`)
- **npm**

### 2. Environment Configuration
Copy `.env.example` to `.env` in the project root and set a strong `MINDLEVEL_JWT_SECRET`:

```bash
cp .env.example .env
```

Environment variables (never commit `.env` with real secrets):
- `PORT`: Backend HTTP port (default `5000`).
- `MINDLEVEL_JWT_SECRET`: Secret key used to sign JWT auth tokens and encrypted challenge tokens.
- `MINDLEVEL_DB_PATH`: Optional SQLite database file path (defaults to `server/data/mindlevel.db` locally, or `/tmp/mindlevel-data/mindlevel.db` on Vercel).
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`: Optional SMTP mail configuration for forgot-password emails. When omitted in local/demo environments, the backend issues a 15-minute verification token directly in the reset flow for testing.

### 3. Database Setup & Migrations
No manual SQL scripts are required. On server startup, [server/db.js](server/db.js) automatically creates the SQLite file and runs idempotent `CREATE TABLE IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS` statements for:
- `users`
- `level_progress`
- `game_sessions`
- `challenge_attempts`
- `achievements`
- `password_reset_tokens`

To reset your local database cleanly, stop the server and delete `server/data/mindlevel.db*`.

### 4. Install, Build & Run

```bash
npm install
npm --prefix client install
npm run build
npm start
```

Open **`http://localhost:5000`**.

- **Development Mode (hot reload):** `npm run dev` (Backend `:5000` + Vite `:5173`)
- **TypeScript Check:** `npm --prefix client run typecheck`
- **Automated Engine & Auth API Tests:** `npm test`
