import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import {
  type AuthenticatedRequest,
  hashPassword,
  requireAuth,
  signAuthToken,
  verifyPassword,
} from './server/auth.ts';
import { db, type DbUserRow, sanitizePublicUser } from './server/db.ts';
import {
  AVATAR_IDS,
  calculateLevelFromXp,
  GAME_VALIDATION_RULES,
  validateScoreAgainstSession,
} from './server/gameRules.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const app = express();
app.use(express.json({ limit: '64kb' }));

function isValidAvatarUrl(raw: string): boolean {
  if (!raw) return true;
  if (raw.length > 350) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function getUserLibrary(userId: string) {
  const rows = db
    .prepare('SELECT game_slug, kind FROM user_library WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId) as { game_slug: string; kind: 'favorite' | 'saved' }[];
  return {
    favorites: rows.filter((r) => r.kind === 'favorite').map((r) => r.game_slug),
    saved: rows.filter((r) => r.kind === 'saved').map((r) => r.game_slug),
  };
}

function getUserBestScores(userId: string): Record<string, number> {
  const rows = db
    .prepare('SELECT game_slug, MAX(score) as best FROM scores WHERE user_id = ? GROUP BY game_slug')
    .all(userId) as { game_slug: string; best: number }[];
  const out: Record<string, number> = {};
  for (const r of rows) out[r.game_slug] = r.best;
  return out;
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: Date.now() });
});

// Register player account
app.post('/api/auth/register', (req, res) => {
  const body = req.body as Record<string, unknown>;
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const avatarId =
    typeof body.avatarId === 'string' && (AVATAR_IDS as readonly string[]).includes(body.avatarId)
      ? body.avatarId
      : 'crown-orange';

  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    res.status(400).json({
      error: 'Username must be 3–20 characters using letters, numbers, or underscores.',
    });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 6 || password.length > 100) {
    res.status(400).json({ error: 'Password must be between 6 and 100 characters.' });
    return;
  }

  const existing = db
    .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
    .get(username, email) as { id: string } | undefined;
  if (existing) {
    res.status(409).json({ error: 'Username or email is already registered.' });
    return;
  }

  const id = crypto.randomUUID();
  const passwordHash = hashPassword(password);
  const now = Date.now();

  try {
    db.prepare(
      `INSERT INTO users (id, username, email, password_hash, avatar_id, avatar_url, bio, xp, level, created_at)
       VALUES (?, ?, ?, ?, ?, '', '', 0, 1, ?)`
    ).run(id, username, email, passwordHash, avatarId, now);
  } catch {
    res.status(409).json({ error: 'Username or email is already registered.' });
    return;
  }

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as DbUserRow;
  const token = signAuthToken(id);

  res.status(201).json({
    token,
    user: sanitizePublicUser(userRow),
    library: { favorites: [], saved: [] },
    bestScores: {},
  });
});

// Login player account
app.post('/api/auth/login', (req, res) => {
  const body = req.body as Record<string, unknown>;
  const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!identifier || !password) {
    res.status(400).json({ error: 'Username/email and password are required.' });
    return;
  }

  const userRow = db
    .prepare('SELECT * FROM users WHERE username = ? OR email = ?')
    .get(identifier, identifier.toLowerCase()) as DbUserRow | undefined;

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    res.status(401).json({ error: 'Invalid credentials.' });
    return;
  }

  const token = signAuthToken(userRow.id);
  res.json({
    token,
    user: sanitizePublicUser(userRow),
    library: getUserLibrary(userRow.id),
    bestScores: getUserBestScores(userRow.id),
  });
});

// Current user profile & progress
app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  res.json({
    user,
    library: getUserLibrary(user.id),
    bestScores: getUserBestScores(user.id),
  });
});

// Update player profile (username, avatar preset, safe https avatar URL, bio)
app.patch('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const body = req.body as Record<string, unknown>;

  const nextUsername =
    typeof body.username === 'string' ? body.username.trim() : user.username;
  const nextAvatarId =
    typeof body.avatarId === 'string' && (AVATAR_IDS as readonly string[]).includes(body.avatarId)
      ? body.avatarId
      : user.avatarId;
  const nextAvatarUrl =
    typeof body.avatarUrl === 'string' ? body.avatarUrl.trim() : user.avatarUrl;
  const nextBio = typeof body.bio === 'string' ? body.bio.trim().slice(0, 160) : user.bio;

  if (!/^[a-zA-Z0-9_]{3,20}$/.test(nextUsername)) {
    res.status(400).json({
      error: 'Username must be 3–20 characters using letters, numbers, or underscores.',
    });
    return;
  }
  if (!isValidAvatarUrl(nextAvatarUrl)) {
    res.status(400).json({ error: 'Custom profile picture URL must use https://.' });
    return;
  }

  if (nextUsername.toLowerCase() !== user.username.toLowerCase()) {
    const taken = db
      .prepare('SELECT id FROM users WHERE username = ? AND id != ?')
      .get(nextUsername, user.id) as { id: string } | undefined;
    if (taken) {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }
  }

  db.prepare(
    'UPDATE users SET username = ?, avatar_id = ?, avatar_url = ?, bio = ? WHERE id = ?'
  ).run(nextUsername, nextAvatarId, nextAvatarUrl, nextBio, user.id);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as unknown as DbUserRow;
  res.json({ user: sanitizePublicUser(updated) });
});

// Toggle favourite or saved game in user library
app.post('/api/library/toggle', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const body = req.body as Record<string, unknown>;
  const gameSlug = typeof body.gameSlug === 'string' ? body.gameSlug.trim() : '';
  const kind = body.kind === 'saved' ? 'saved' : body.kind === 'favorite' ? 'favorite' : null;

  if (!GAME_VALIDATION_RULES[gameSlug] || !kind) {
    res.status(400).json({ error: 'Invalid game slug or library kind.' });
    return;
  }

  const exists = db
    .prepare('SELECT 1 FROM user_library WHERE user_id = ? AND game_slug = ? AND kind = ?')
    .get(user.id, gameSlug, kind);

  if (exists) {
    db.prepare('DELETE FROM user_library WHERE user_id = ? AND game_slug = ? AND kind = ?').run(
      user.id,
      gameSlug,
      kind
    );
  } else {
    db.prepare(
      'INSERT INTO user_library (user_id, game_slug, kind, created_at) VALUES (?, ?, ?, ?)'
    ).run(user.id, gameSlug, kind, Date.now());
  }

  res.json({ library: getUserLibrary(user.id) });
});

// Record public game play counter
app.post('/api/games/:slug/play', (req, res) => {
  const slug = req.params.slug;
  if (!GAME_VALIDATION_RULES[slug]) {
    res.status(404).json({ error: 'Game not found' });
    return;
  }
  db.prepare(
    `INSERT INTO game_stats (game_slug, total_plays) VALUES (?, 1)
     ON CONFLICT(game_slug) DO UPDATE SET total_plays = total_plays + 1`
  ).run(slug);
  const row = db
    .prepare('SELECT total_plays FROM game_stats WHERE game_slug = ?')
    .get(slug) as { total_plays: number };
  res.json({ slug, totalPlays: row.total_plays });
});

app.get('/api/stats/plays', (_req, res) => {
  const rows = db.prepare('SELECT game_slug, total_plays FROM game_stats').all() as {
    game_slug: string;
    total_plays: number;
  }[];
  const plays: Record<string, number> = {};
  for (const r of rows) plays[r.game_slug] = r.total_plays;
  res.json({ plays });
});

// Issue server-tracked game session for anti-cheat score validation
app.post('/api/games/:slug/session', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const slug = req.params.slug;
  if (!GAME_VALIDATION_RULES[slug]) {
    res.status(404).json({ error: 'Game not found' });
    return;
  }
  const sessionId = crypto.randomUUID();
  const startedAt = Date.now();
  db.prepare(
    'INSERT INTO game_sessions (id, user_id, game_slug, started_at, last_score, finalized) VALUES (?, ?, ?, ?, 0, 0)'
  ).run(sessionId, user.id, slug, startedAt);

  res.status(201).json({ sessionId, startedAt });
});

// Submit score with strict server-side validation & XP/Level progression
app.post('/api/scores', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const body = req.body as Record<string, unknown>;
  const gameSlug = typeof body.gameSlug === 'string' ? body.gameSlug.trim() : '';
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  const score = typeof body.score === 'number' ? Math.floor(body.score) : -1;
  const durationMs = typeof body.durationMs === 'number' ? Math.max(0, Math.floor(body.durationMs)) : 0;
  const isFinal = Boolean(body.isFinal);

  if (!GAME_VALIDATION_RULES[gameSlug] || !sessionId) {
    res.status(400).json({ error: 'Missing gameSlug or sessionId.' });
    return;
  }

  const sessionRow = db
    .prepare('SELECT * FROM game_sessions WHERE id = ? AND user_id = ? AND game_slug = ?')
    .get(sessionId, user.id, gameSlug) as
    | {
        id: string;
        user_id: string;
        game_slug: string;
        started_at: number;
        last_score: number;
        finalized: number;
      }
    | undefined;

  if (!sessionRow) {
    res.status(403).json({ error: 'Invalid or unauthorized game session.' });
    return;
  }

  if (sessionRow.finalized) {
    res.status(409).json({ error: 'This game session has already been finalized.' });
    return;
  }

  const serverElapsedMs = Math.max(0, Date.now() - sessionRow.started_at);
  const verdict = validateScoreAgainstSession({
    gameSlug,
    score,
    clientDurationMs: durationMs,
    serverElapsedMs,
    previousBestInSession: sessionRow.last_score,
  });

  if (!verdict.valid) {
    res.status(422).json({
      error: verdict.reason ?? 'Score rejected by server validation.',
      rejected: true,
    });
    return;
  }

  // Only record leaderboard & XP once on final submission or meaningful milestone
  if (!isFinal) {
    db.prepare('UPDATE game_sessions SET last_score = ? WHERE id = ?').run(score, sessionId);
    res.json({ accepted: true, finalized: false, score });
    return;
  }

  const scoreId = crypto.randomUUID();
  const now = Date.now();
  let nextXp = 0;
  let nextLevel = 1;
  let leveledUp = false;
  let personalBest = score;

  db.exec('BEGIN IMMEDIATE');
  try {
    const lockedSession = db
      .prepare('SELECT finalized FROM game_sessions WHERE id = ? AND user_id = ?')
      .get(sessionId, user.id) as { finalized: number } | undefined;

    if (!lockedSession || lockedSession.finalized) {
      db.exec('ROLLBACK');
      res.status(409).json({ error: 'This game session has already been finalized.' });
      return;
    }

    db.prepare('UPDATE game_sessions SET last_score = ?, finalized = 1 WHERE id = ?').run(
      score,
      sessionId
    );

    db.prepare(
      'INSERT INTO scores (id, user_id, game_slug, score, xp_awarded, duration_ms, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(scoreId, user.id, gameSlug, score, verdict.xpEarned, serverElapsedMs, now);

    const currentUser = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as unknown as DbUserRow;
    nextXp = currentUser.xp + verdict.xpEarned;
    nextLevel = calculateLevelFromXp(nextXp);
    leveledUp = nextLevel > currentUser.level;

    db.prepare('UPDATE users SET xp = ?, level = ? WHERE id = ?').run(nextXp, nextLevel, user.id);

    const bestRow = db
      .prepare('SELECT MAX(score) as best FROM scores WHERE user_id = ? AND game_slug = ?')
      .get(user.id, gameSlug) as { best: number };
    personalBest = bestRow.best;
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  res.status(201).json({
    accepted: true,
    finalized: true,
    score,
    xpEarned: verdict.xpEarned,
    totalXp: nextXp,
    level: nextLevel,
    leveledUp,
    personalBest,
  });
});

// Global Leaderboard (Weekly & All-Time, Overall XP or By Game)
app.get('/api/leaderboard', (req, res) => {
  const period = req.query.period === 'weekly' ? 'weekly' : 'alltime';
  const game = typeof req.query.game === 'string' ? req.query.game.trim() : 'all';
  const weekCutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;

  if (game !== 'all' && !GAME_VALIDATION_RULES[game]) {
    res.status(400).json({ error: 'Unknown game filter' });
    return;
  }

  if (game === 'all') {
    if (period === 'weekly') {
      const rows = db
        .prepare(
          `SELECT u.id as userId, u.username, u.avatar_id as avatarId, u.avatar_url as avatarUrl,
                  u.level, u.xp,
                  COALESCE(SUM(s.xp_awarded), 0) as weeklyXp,
                  COUNT(s.id) as runsCount,
                  COALESCE(MAX(s.score), 0) as topScore
           FROM users u
           JOIN scores s ON s.user_id = u.id
           WHERE s.created_at >= ?
           GROUP BY u.id
           ORDER BY weeklyXp DESC, topScore DESC
           LIMIT 50`
        )
        .all(weekCutoff) as Record<string, unknown>[];

      res.json({
        period,
        game,
        entries: rows.map((r, i) => ({
          rank: i + 1,
          userId: r.userId,
          username: r.username,
          avatarId: r.avatarId,
          avatarUrl: r.avatarUrl,
          level: r.level,
          xp: r.xp,
          scoreMetric: r.weeklyXp,
          metricLabel: 'Weekly XP',
          runsCount: r.runsCount,
        })),
      });
      return;
    }

    const rows = db
      .prepare(
        `SELECT u.id as userId, u.username, u.avatar_id as avatarId, u.avatar_url as avatarUrl,
                u.level, u.xp,
                COUNT(s.id) as runsCount
         FROM users u
         LEFT JOIN scores s ON s.user_id = u.id
         GROUP BY u.id
         ORDER BY u.xp DESC, u.created_at ASC
         LIMIT 50`
      )
      .all() as Record<string, unknown>[];

    res.json({
      period,
      game,
      entries: rows.map((r, i) => ({
        rank: i + 1,
        userId: r.userId,
        username: r.username,
        avatarId: r.avatarId,
        avatarUrl: r.avatarUrl,
        level: r.level,
        xp: r.xp,
        scoreMetric: r.xp,
        metricLabel: 'Total XP',
        runsCount: r.runsCount,
      })),
    });
    return;
  }

  // Per-game leaderboard (best validated score per player)
  const minTime = period === 'weekly' ? weekCutoff : 0;
  const rows = db
    .prepare(
      `SELECT u.id as userId, u.username, u.avatar_id as avatarId, u.avatar_url as avatarUrl,
              u.level, u.xp,
              MAX(s.score) as bestScore,
              COUNT(s.id) as runsCount
       FROM scores s
       JOIN users u ON u.id = s.user_id
       WHERE s.game_slug = ? AND s.created_at >= ?
       GROUP BY u.id
       ORDER BY bestScore DESC, u.xp DESC
       LIMIT 50`
    )
    .all(game, minTime) as Record<string, unknown>[];

  res.json({
    period,
    game,
    entries: rows.map((r, i) => ({
      rank: i + 1,
      userId: r.userId,
      username: r.username,
      avatarId: r.avatarId,
      avatarUrl: r.avatarUrl,
      level: r.level,
      xp: r.xp,
      scoreMetric: r.bestScore,
      metricLabel: 'Best Score',
      runsCount: r.runsCount,
    })),
  });
});

// Public player summary (for viewing another player from leaderboard)
app.get('/api/players/:username', (req, res) => {
  const username = req.params.username.trim();
  const row = db
    .prepare('SELECT * FROM users WHERE username = ?')
    .get(username) as DbUserRow | undefined;
  if (!row) {
    res.status(404).json({ error: 'Player not found' });
    return;
  }
  const bestScores = getUserBestScores(row.id);
  const recentRuns = db
    .prepare(
      'SELECT game_slug as gameSlug, score, xp_awarded as xpAwarded, created_at as createdAt FROM scores WHERE user_id = ? ORDER BY created_at DESC LIMIT 10'
    )
    .all(row.id);

  res.json({
    player: {
      id: row.id,
      username: row.username,
      avatarId: row.avatar_id,
      avatarUrl: row.avatar_url,
      bio: row.bio,
      xp: row.xp,
      level: row.level,
      createdAt: row.created_at,
    },
    bestScores,
    recentRuns,
  });
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`STREET KING GAMES server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
