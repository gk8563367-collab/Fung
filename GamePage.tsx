import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Gamepad2,
  Heart,
  LogIn,
  Maximize2,
  Minimize2,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameStage } from '../games/GameStage';
import { GAMES_CATALOG } from '../games/registry';
import {
  GameDefinition,
  PlayerLibrary,
  PlayerProfile,
  ScoreSubmissionResult,
} from '../types/game';
import { startGameSession, submitValidatedScore } from '../utils/api';
import { formatPlayCount, PortalUserData } from '../utils/storage';
import { AdSlot } from './AdSlot';
import { GameCard } from './GameCard';

interface GamePageProps {
  game: GameDefinition;
  userData: PortalUserData;
  currentUser: PlayerProfile | null;
  library: PlayerLibrary;
  serverBestScores: Record<string, number>;
  serverPlayCounts: Record<string, number>;
  muted: boolean;
  onToggleMute: () => void;
  onToggleLibrary: (slug: string, kind: 'favorite' | 'saved') => void;
  onScoreRecorded: (slug: string, score: number) => void;
  onServerScoreValidated: (slug: string, result: ScoreSubmissionResult) => void;
  onOpenAuth: () => void;
  onOpenLeaderboard: () => void;
  onBackHome: () => void;
  onPlayGame: (slug: string) => void;
}

export const GamePage: React.FC<GamePageProps> = ({
  game,
  userData,
  currentUser,
  library,
  serverBestScores,
  serverPlayCounts,
  muted,
  onToggleMute,
  onToggleLibrary,
  onScoreRecorded,
  onServerScoreValidated,
  onOpenAuth,
  onOpenLeaderboard,
  onBackHome,
  onPlayGame,
}) => {
  const stageWrapperRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<{ id: string | null; startedAt: number }>({
    id: null,
    startedAt: Date.now(),
  });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [theatreFallback, setTheatreFallback] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [restartSignal, setRestartSignal] = useState(0);
  const [sessionScore, setSessionScore] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [validationBanner, setValidationBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [touchControlsVisible, setTouchControlsVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
  });

  // Acquire a server-verified game session whenever authenticated or restarting
  const refreshServerSession = async () => {
    sessionRef.current = { id: null, startedAt: Date.now() };
    if (!currentUser) return;
    try {
      const res = await startGameSession(game.slug);
      sessionRef.current = { id: res.sessionId, startedAt: res.startedAt };
    } catch {
      sessionRef.current = { id: null, startedAt: Date.now() };
    }
  };

  useEffect(() => {
    setIsPaused(false);
    setSessionScore(0);
    setRestartSignal(0);
    setTheatreFallback(false);
    setValidationBanner(null);
    void refreshServerSession();
  }, [game.slug, currentUser?.id]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    const el = stageWrapperRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      setTheatreFallback(false);
      return;
    }
    if (theatreFallback) {
      setTheatreFallback(false);
      return;
    }
    try {
      await el.requestFullscreen();
    } catch {
      setTheatreFallback(true);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  const handleScoreUpdate = (score: number) => {
    setSessionScore(score);
    onScoreRecorded(game.slug, score);
  };

  const handleGameOver = async (finalScore: number) => {
    setSessionScore(finalScore);
    onScoreRecorded(game.slug, finalScore);

    if (!currentUser) {
      return;
    }

    const activeSessionId = sessionRef.current.id;
    const durationMs = Math.max(0, Date.now() - sessionRef.current.startedAt);
    if (!activeSessionId) return;

    try {
      const result = await submitValidatedScore({
        gameSlug: game.slug,
        sessionId: activeSessionId,
        score: Math.floor(finalScore),
        durationMs,
        isFinal: true,
      });
      onServerScoreValidated(game.slug, result);
      setValidationBanner({
        type: 'success',
        text: result.leveledUp
          ? `Verified ${result.score.toLocaleString()} pts · +${result.xpEarned} XP · Level Up to Lv.${result.level}!`
          : `Verified ${result.score.toLocaleString()} pts · +${result.xpEarned} XP awarded`,
      });
      // Start a fresh session ready for Play Again
      void refreshServerSession();
    } catch (err) {
      setValidationBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Score could not be verified by server.',
      });
    }
  };

  const handleRestart = () => {
    setIsPaused(false);
    setValidationBanner(null);
    setRestartSignal((n) => n + 1);
    void refreshServerSession();
  };

  const personalBest = Math.max(
    sessionScore,
    userData.highScoresBySlug[game.slug] ?? 0,
    serverBestScores[game.slug] ?? 0
  );
  const totalPlays =
    game.basePlays + (userData.playsBySlug[game.slug] ?? 0) + (serverPlayCounts[game.slug] ?? 0);

  const isLiked = currentUser
    ? library.favorites.includes(game.slug)
    : userData.likedSlugs.includes(game.slug);
  const isSaved = library.saved.includes(game.slug);

  const relatedGames = useMemo(() => {
    return GAMES_CATALOG.filter((g) => g.slug !== game.slug)
      .sort((a, b) => {
        const aMatch = a.category === game.category || a.tags.includes(game.category) ? 1 : 0;
        const bMatch = b.category === game.category || b.tags.includes(game.category) ? 1 : 0;
        return bMatch - aMatch || a.trendingRank - b.trendingRank;
      })
      .slice(0, 4);
  }, [game.slug, game.category]);

  return (
    <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to All Games
        </button>
        <div className="text-xs text-slate-400">
          {game.category} · {game.engine} · {formatPlayCount(totalPlays)} plays
        </div>
      </div>

      {/* Main Playable Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-9 space-y-3">
          <div
            ref={stageWrapperRef}
            className={`${
              theatreFallback
                ? 'fixed inset-0 z-50 bg-[#0E1016] flex flex-col'
                : 'bg-[#161A23] border border-white/10 rounded-2xl overflow-hidden flex flex-col'
            }`}
          >
            <div
              className={`relative w-full bg-[#0E1016] ${
                theatreFallback || isFullscreen
                  ? 'flex-1 min-h-0'
                  : 'h-[420px] sm:h-[520px] lg:h-[580px]'
              }`}
            >
              <GameStage
                game={game}
                muted={muted}
                touchControlsVisible={touchControlsVisible}
                restartSignal={restartSignal}
                isPaused={isPaused}
                onScoreUpdate={handleScoreUpdate}
                onGameOver={handleGameOver}
              />

              {isPaused && (
                <div className="absolute inset-0 bg-[#0E1016]/80 flex items-center justify-center z-30">
                  <div className="bg-[#161A23] border border-white/10 rounded-xl p-6 text-center max-w-xs w-full">
                    <p className="font-display text-xl font-bold text-white mb-4">Game Paused</p>
                    <button
                      type="button"
                      onClick={() => setIsPaused(false)}
                      className="w-full py-2.5 px-5 rounded-lg bg-[#F97316] text-white font-display font-bold cursor-pointer"
                    >
                      Resume
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Stage Control Bar */}
            <div className="bg-[#161A23] border-t border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="font-display text-lg sm:text-xl font-bold text-white truncate">
                  {game.title}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPaused((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0E1016] border border-white/10 text-xs font-medium text-slate-200 hover:border-white/25 cursor-pointer"
                >
                  {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  {isPaused ? 'Resume' : 'Pause'}
                </button>

                <button
                  type="button"
                  onClick={handleRestart}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0E1016] border border-white/10 text-xs font-medium text-slate-200 hover:border-white/25 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restart
                </button>

                <button
                  type="button"
                  onClick={onToggleMute}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0E1016] border border-white/10 text-xs font-medium text-slate-200 hover:border-white/25 cursor-pointer"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                  {muted ? 'Muted' : 'Sound'}
                </button>

                <button
                  type="button"
                  onClick={() => setTouchControlsVisible((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer ${
                    touchControlsVisible
                      ? 'bg-[#F97316]/15 border-[#F97316]/50 text-[#F97316]'
                      : 'bg-[#0E1016] border-white/10 text-slate-200 hover:border-white/25'
                  }`}
                >
                  <Gamepad2 className="w-3.5 h-3.5" />
                  Touch Pad
                </button>

                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white text-xs font-semibold cursor-pointer"
                >
                  {isFullscreen || theatreFallback ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5" />
                      Exit Fullscreen
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-3.5 h-3.5" />
                      Fullscreen
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Server Validation & XP Status */}
          {validationBanner && (
            <div
              className={`rounded-xl px-4 py-3 border flex items-center justify-between gap-3 text-xs sm:text-sm ${
                validationBanner.type === 'success'
                  ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-200'
                  : 'bg-rose-950/50 border-rose-500/35 text-rose-200'
              }`}
            >
              <span className="inline-flex items-center gap-2 font-medium">
                {validationBanner.type === 'success' && <Sparkles className="w-4 h-4 text-amber-400" />}
                {validationBanner.text}
              </span>
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="text-xs font-semibold underline shrink-0 cursor-pointer"
              >
                View Rankings
              </button>
            </div>
          )}

          {!currentUser && (
            <div className="bg-[#161A23] border border-white/10 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-slate-300 inline-flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#F97316]" />
                Sign in to submit server-verified scores, earn XP, and rank on the global leaderboard.
              </span>
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F97316] text-white font-semibold cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
            </div>
          )}

          {/* Game Description & Controls */}
          <div className="bg-[#161A23] border border-white/10 rounded-xl p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-white mb-2">About {game.title}</h2>
              <p className="text-sm text-slate-300 leading-relaxed">{game.description}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-white/10">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-white mb-2">
                  <Monitor className="w-4 h-4 text-[#F97316]" />
                  Desktop Controls
                </div>
                <ul className="space-y-1.5 text-xs sm:text-sm text-slate-400">
                  {game.controlsDesktop.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-white mb-2">
                  <Smartphone className="w-4 h-4 text-cyan-400" />
                  Android & Touch Controls
                </div>
                <ul className="space-y-1.5 text-xs sm:text-sm text-slate-400">
                  {game.controlsMobile.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Right Sidebar */}
        <aside className="xl:col-span-3 space-y-5">
          <div className="bg-[#161A23] border border-white/10 rounded-xl p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#0E1016] border border-white/5 rounded-lg p-3">
                <div className="text-[11px] text-slate-400">Session</div>
                <div className="font-mono-nums text-xl font-bold text-white">
                  {sessionScore.toLocaleString()}
                </div>
              </div>
              <div className="bg-[#0E1016] border border-white/5 rounded-lg p-3">
                <div className="text-[11px] text-slate-400">Personal Best</div>
                <div className="font-mono-nums text-xl font-bold text-[#F97316]">
                  {personalBest.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onToggleLibrary(game.slug, 'favorite')}
                className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                  isLiked
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    : 'bg-[#0E1016] border-white/10 text-slate-200 hover:border-white/25'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
                {isLiked ? 'Favourited' : 'Favourite'}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!currentUser) {
                    onOpenAuth();
                    return;
                  }
                  onToggleLibrary(game.slug, 'saved');
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                  isSaved
                    ? 'bg-[#F97316]/15 border-[#F97316]/50 text-[#F97316]'
                    : 'bg-[#0E1016] border-white/10 text-slate-200 hover:border-white/25'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                {isSaved ? 'Saved' : 'Save'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#0E1016] border border-white/10 text-xs font-semibold text-amber-300 hover:border-amber-400/40 cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5" />
                Rankings
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#0E1016] border border-white/10 text-xs font-semibold text-slate-200 hover:border-white/25 cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                {copiedLink ? 'Copied' : 'Share'}
              </button>
            </div>
          </div>

          <AdSlot slotId="game-sidebar-rect" format="rectangle" />
        </aside>
      </div>

      {/* Related Games */}
      <section aria-label="More playable games" className="space-y-4 pt-4">
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
          More Games You Can Play Next
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {relatedGames.map((rel) => (
            <GameCard
              key={rel.id}
              game={rel}
              extraPlays={(userData.playsBySlug[rel.slug] ?? 0) + (serverPlayCounts[rel.slug] ?? 0)}
              highScore={Math.max(userData.highScoresBySlug[rel.slug] ?? 0, serverBestScores[rel.slug] ?? 0)}
              onPlay={onPlayGame}
            />
          ))}
        </div>
      </section>

      <AdSlot slotId="game-bottom-leaderboard" format="leaderboard" />
    </main>
  );
};
