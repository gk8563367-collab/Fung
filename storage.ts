const STORAGE_KEY = 'street_king_games_portal_v1';

export interface PortalUserData {
  playsBySlug: Record<string, number>;
  highScoresBySlug: Record<string, number>;
  likedSlugs: string[];
  recentSlugs: string[];
  muted: boolean;
}

const DEFAULT_DATA: PortalUserData = {
  playsBySlug: {},
  highScoresBySlug: {},
  likedSlugs: [],
  recentSlugs: [],
  muted: false,
};

export function loadUserData(): PortalUserData {
  if (typeof window === 'undefined') return { ...DEFAULT_DATA };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DATA };
    const parsed = JSON.parse(raw) as Partial<PortalUserData>;
    return {
      playsBySlug: parsed.playsBySlug ?? {},
      highScoresBySlug: parsed.highScoresBySlug ?? {},
      likedSlugs: Array.isArray(parsed.likedSlugs) ? parsed.likedSlugs : [],
      recentSlugs: Array.isArray(parsed.recentSlugs) ? parsed.recentSlugs : [],
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_DATA };
  }
}

export function saveUserData(data: PortalUserData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in private mode
  }
}

export function recordGamePlay(slug: string): PortalUserData {
  const data = loadUserData();
  data.playsBySlug[slug] = (data.playsBySlug[slug] ?? 0) + 1;
  data.recentSlugs = [slug, ...data.recentSlugs.filter((s) => s !== slug)].slice(0, 6);
  saveUserData(data);
  return data;
}

export function recordHighScore(slug: string, score: number): { data: PortalUserData; isNewBest: boolean } {
  const data = loadUserData();
  const prev = data.highScoresBySlug[slug] ?? 0;
  const isNewBest = score > prev;
  if (isNewBest) {
    data.highScoresBySlug[slug] = score;
    saveUserData(data);
  }
  return { data, isNewBest };
}

export function toggleLikeGame(slug: string): PortalUserData {
  const data = loadUserData();
  if (data.likedSlugs.includes(slug)) {
    data.likedSlugs = data.likedSlugs.filter((s) => s !== slug);
  } else {
    data.likedSlugs = [...data.likedSlugs, slug];
  }
  saveUserData(data);
  return data;
}

export function formatPlayCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return String(count);
}
