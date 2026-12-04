import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'streetking.db');

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL COLLATE NOCASE,
    email TEXT UNIQUE NOT NULL COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    avatar_id TEXT NOT NULL DEFAULT 'crown-orange',
    avatar_url TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    xp INTEGER NOT NULL DEFAULT 0,
    level INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS game_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    game_slug TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    last_score INTEGER NOT NULL DEFAULT 0,
    finalized INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS scores (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    game_slug TEXT NOT NULL,
    score INTEGER NOT NULL,
    xp_awarded INTEGER NOT NULL,
    duration_ms INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_scores_game_score ON scores(game_slug, score DESC);
  CREATE INDEX IF NOT EXISTS idx_scores_created ON scores(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_scores_user ON scores(user_id, game_slug);

  CREATE TABLE IF NOT EXISTS user_library (
    user_id TEXT NOT NULL,
    game_slug TEXT NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('favorite', 'saved')),
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, game_slug, kind),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS game_stats (
    game_slug TEXT PRIMARY KEY,
    total_plays INTEGER NOT NULL DEFAULT 0
  );
`);

export interface DbUserRow {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  avatar_id: string;
  avatar_url: string;
  bio: string;
  xp: number;
  level: number;
  created_at: number;
}

export function sanitizePublicUser(row: DbUserRow) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    avatarId: row.avatar_id,
    avatarUrl: row.avatar_url,
    bio: row.bio,
    xp: row.xp,
    level: row.level,
    createdAt: row.created_at,
  };
}
