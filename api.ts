import type {
  LeaderboardEntry,
  PlayerLibrary,
  PlayerProfile,
  ScoreSubmissionResult,
} from '../types/game';

// Session Bearer token held strictly in JS memory (never localStorage or sessionStorage)
let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryAuthToken}`);
  }

  const res = await fetch(url, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export interface AuthResponse {
  token: string;
  user: PlayerProfile;
  library: PlayerLibrary;
  bestScores: Record<string, number>;
}

export async function registerPlayer(payload: {
  username: string;
  email: string;
  password: string;
  avatarId: string;
}): Promise<AuthResponse> {
  const res = await apiFetch<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(res.token);
  return res;
}

export async function loginPlayer(payload: {
  identifier: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await apiFetch<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(res.token);
  return res;
}

export async function updatePlayerProfile(payload: {
  username: string;
  avatarId: string;
  avatarUrl: string;
  bio: string;
}): Promise<{ user: PlayerProfile }> {
  return apiFetch<{ user: PlayerProfile }>('/api/profile', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function toggleLibraryItem(
  gameSlug: string,
  kind: 'favorite' | 'saved'
): Promise<{ library: PlayerLibrary }> {
  return apiFetch<{ library: PlayerLibrary }>('/api/library/toggle', {
    method: 'POST',
    body: JSON.stringify({ gameSlug, kind }),
  });
}

export async function startGameSession(
  slug: string
): Promise<{ sessionId: string; startedAt: number }> {
  return apiFetch<{ sessionId: string; startedAt: number }>(`/api/games/${encodeURIComponent(slug)}/session`, {
    method: 'POST',
  });
}

export async function submitValidatedScore(payload: {
  gameSlug: string;
  sessionId: string;
  score: number;
  durationMs: number;
  isFinal: boolean;
}): Promise<ScoreSubmissionResult> {
  return apiFetch<ScoreSubmissionResult>('/api/scores', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchLeaderboard(
  period: 'weekly' | 'alltime',
  game: string
): Promise<{ period: string; game: string; entries: LeaderboardEntry[] }> {
  const params = new URLSearchParams({ period, game });
  return apiFetch<{ period: string; game: string; entries: LeaderboardEntry[] }>(
    `/api/leaderboard?${params.toString()}`
  );
}

export async function recordPublicPlay(slug: string): Promise<void> {
  await apiFetch(`/api/games/${encodeURIComponent(slug)}/play`, { method: 'POST' }).catch(() => {});
}

export async function fetchPublicPlayCounts(): Promise<Record<string, number>> {
  const res = await apiFetch<{ plays: Record<string, number> }>('/api/stats/plays');
  return res.plays;
}

export async function fetchPublicPlayerProfile(username: string): Promise<{
  player: Omit<PlayerProfile, 'email'>;
  bestScores: Record<string, number>;
  recentRuns: { gameSlug: string; score: number; xpAwarded: number; createdAt: number }[];
}> {
  return apiFetch(`/api/players/${encodeURIComponent(username)}`);
}
