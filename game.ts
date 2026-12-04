export const GAME_CATEGORIES = [
  'All',
  'Roleplay',
  'Simulator',
  'Obby',
  'Adventure',
  'Racing',
  'Survival',
  'Tycoon',
  'Open World',
  'Arcade',
  'Bike',
  'Puzzle',
  'Sports',
  'Action',
] as const;

export type GameCategoryFilter = (typeof GAME_CATEGORIES)[number];
export type GameCategory = Exclude<GameCategoryFilter, 'All'>;

export type GameEngineType = 'Three.js 3D' | 'HTML5 Canvas' | 'Interactive Logic';

export type CustomCoverKind =
  | 'neon-breakaway'
  | 'circuit-grid'
  | 'skyline-obby'
  | 'street-empire'
  | 'drift-mechanic'
  | 'wasteland-survival';

export interface GameDefinition {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  category: GameCategory;
  tags: GameCategory[];
  engine: GameEngineType;
  coverImage?: string;
  customCover?: CustomCoverKind;
  accentColor: string;
  controlsDesktop: string[];
  controlsMobile: string[];
  trendingRank: number;
  basePlays: number;
  rating: number;
  releaseYear: number;
  featured?: boolean;
  scoreUnit: string;
}

export interface GameSessionProps {
  muted: boolean;
  touchControlsVisible: boolean;
  restartSignal: number;
  isPaused: boolean;
  onScoreUpdate?: (score: number) => void;
  onGameOver?: (finalScore: number) => void;
}

export interface PlayerProfile {
  id: string;
  username: string;
  email: string;
  avatarId: string;
  avatarUrl: string;
  bio: string;
  xp: number;
  level: number;
  createdAt: number;
}

export interface PlayerLibrary {
  favorites: string[];
  saved: string[];
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatarId: string;
  avatarUrl: string;
  level: number;
  xp: number;
  scoreMetric: number;
  metricLabel: string;
  runsCount: number;
}

export interface ScoreSubmissionResult {
  accepted: boolean;
  finalized: boolean;
  score: number;
  xpEarned?: number;
  totalXp?: number;
  level?: number;
  leveledUp?: boolean;
  personalBest?: number;
  error?: string;
}

export type PortalRoute =
  | { page: 'home' }
  | { page: 'game'; slug: string }
  | { page: 'leaderboard' }
  | { page: 'profile'; username?: string }
  | { page: 'about' }
  | { page: 'privacy' }
  | { page: 'contact' };
