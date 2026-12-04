export interface GameValidationRule {
  slug: string;
  maxScore: number;
  maxPointsPerSecond: number;
  baseAllowance: number;
  minDurationMs: number;
  xpDivisor: number;
}

export const GAME_VALIDATION_RULES: Record<string, GameValidationRule> = {
  'apex-street-drift-3d': {
    slug: 'apex-street-drift-3d',
    maxScore: 250000,
    maxPointsPerSecond: 320,
    baseAllowance: 400,
    minDurationMs: 1500,
    xpDivisor: 15,
  },
  'metro-roam-3d': {
    slug: 'metro-roam-3d',
    maxScore: 50000,
    maxPointsPerSecond: 600,
    baseAllowance: 800,
    minDurationMs: 1500,
    xpDivisor: 12,
  },
  'moto-canyon-rush-3d': {
    slug: 'moto-canyon-rush-3d',
    maxScore: 250000,
    maxPointsPerSecond: 350,
    baseAllowance: 450,
    minDurationMs: 1500,
    xpDivisor: 15,
  },
  'shadow-rooftop-runner': {
    slug: 'shadow-rooftop-runner',
    maxScore: 150000,
    maxPointsPerSecond: 260,
    baseAllowance: 350,
    minDurationMs: 1500,
    xpDivisor: 12,
  },
  'cyber-turret-defense': {
    slug: 'cyber-turret-defense',
    maxScore: 300000,
    maxPointsPerSecond: 400,
    baseAllowance: 500,
    minDurationMs: 1500,
    xpDivisor: 15,
  },
  'street-hoops-showdown': {
    slug: 'street-hoops-showdown',
    maxScore: 500,
    maxPointsPerSecond: 6,
    baseAllowance: 12,
    minDurationMs: 2000,
    xpDivisor: 1,
  },
  'neon-breakaway-arcade': {
    slug: 'neon-breakaway-arcade',
    maxScore: 200000,
    maxPointsPerSecond: 420,
    baseAllowance: 500,
    minDurationMs: 1500,
    xpDivisor: 15,
  },
  'circuit-grid-puzzle': {
    slug: 'circuit-grid-puzzle',
    maxScore: 10000,
    maxPointsPerSecond: 250,
    baseAllowance: 600,
    minDurationMs: 1000,
    xpDivisor: 8,
  },
  'skyline-obby-3d': {
    slug: 'skyline-obby-3d',
    maxScore: 100000,
    maxPointsPerSecond: 450,
    baseAllowance: 700,
    minDurationMs: 1500,
    xpDivisor: 12,
  },
  'street-empire-tycoon': {
    slug: 'street-empire-tycoon',
    maxScore: 5000000,
    maxPointsPerSecond: 12000,
    baseAllowance: 2500,
    minDurationMs: 1500,
    xpDivisor: 120,
  },
  'drift-mechanic-simulator': {
    slug: 'drift-mechanic-simulator',
    maxScore: 250000,
    maxPointsPerSecond: 900,
    baseAllowance: 1200,
    minDurationMs: 1500,
    xpDivisor: 18,
  },
  'wasteland-outpost-survival': {
    slug: 'wasteland-outpost-survival',
    maxScore: 250000,
    maxPointsPerSecond: 380,
    baseAllowance: 500,
    minDurationMs: 1500,
    xpDivisor: 14,
  },
};

export function calculateLevelFromXp(xp: number): number {
  if (xp <= 0) return 1;
  return Math.floor(Math.sqrt(xp / 100)) + 1;
}

export function xpThresholdForLevel(level: number): number {
  if (level <= 1) return 0;
  return (level - 1) * (level - 1) * 100;
}

export const AVATAR_IDS = [
  'crown-orange',
  'drift-helmet',
  'cyber-visor',
  'neon-skull',
  'street-ball',
  'nitro-bolt',
  'pixel-knight',
  'apex-wheel',
  'turret-core',
  'sky-runner',
] as const;

export type AvatarPresetId = (typeof AVATAR_IDS)[number];

export function validateScoreAgainstSession(params: {
  gameSlug: string;
  score: number;
  clientDurationMs: number;
  serverElapsedMs: number;
  previousBestInSession: number;
}): { valid: boolean; reason?: string; xpEarned: number } {
  const rule = GAME_VALIDATION_RULES[params.gameSlug];
  if (!rule) {
    return { valid: false, reason: 'Unknown game slug', xpEarned: 0 };
  }

  if (!Number.isFinite(params.score) || !Number.isInteger(params.score) || params.score < 0) {
    return { valid: false, reason: 'Score must be a non-negative integer', xpEarned: 0 };
  }

  if (params.score > rule.maxScore) {
    return { valid: false, reason: `Score exceeds maximum limit (${rule.maxScore})`, xpEarned: 0 };
  }

  if (params.score < params.previousBestInSession) {
    return { valid: false, reason: 'Score regressed within active session', xpEarned: 0 };
  }

  if (params.score > 0 && params.serverElapsedMs < rule.minDurationMs) {
    return {
      valid: false,
      reason: 'Run completed faster than minimum server duration threshold',
      xpEarned: 0,
    };
  }

  const effectiveSeconds = Math.max(1, params.serverElapsedMs / 1000);
  const maxAllowedForDuration = Math.ceil(
    rule.baseAllowance + effectiveSeconds * rule.maxPointsPerSecond
  );

  if (params.score > maxAllowedForDuration) {
    return {
      valid: false,
      reason: 'Score rate exceeds physically possible gameplay rate',
      xpEarned: 0,
    };
  }

  // Prevent wildly spoofed client duration mismatch (> 10s ahead of server clock)
  if (params.clientDurationMs > params.serverElapsedMs + 10000) {
    return {
      valid: false,
      reason: 'Client duration mismatch against server session clock',
      xpEarned: 0,
    };
  }

  const xpEarned =
    params.score === 0 ? 10 : Math.min(450, Math.max(15, Math.floor(params.score / rule.xpDivisor)));

  return { valid: true, xpEarned };
}
