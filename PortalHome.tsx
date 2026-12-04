import React, { useMemo, useState } from 'react';
import { Bookmark, Flame, Play, Search, Shuffle, SlidersHorizontal, Trophy, X } from 'lucide-react';
import { GAMES_CATALOG } from '../games/registry';
import {
  GAME_CATEGORIES,
  GameCategoryFilter,
  GameEngineType,
  PlayerLibrary,
  PlayerProfile,
} from '../types/game';
import { formatPlayCount, PortalUserData } from '../utils/storage';
import { AdSlot } from './AdSlot';
import { GameCard } from './GameCard';
import { GameThumbnail } from './GameThumbnail';

export type SortMode = 'trending' | 'rating' | 'plays' | 'az';

interface PortalHomeProps {
  selectedCategory: GameCategoryFilter;
  onSelectCategory: (cat: GameCategoryFilter) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  engineFilter: 'ALL' | GameEngineType;
  onEngineFilterChange: (eng: 'ALL' | GameEngineType) => void;
  sortMode: SortMode;
  onSortModeChange: (sort: SortMode) => void;
  userData: PortalUserData;
  currentUser: PlayerProfile | null;
  library: PlayerLibrary;
  serverBestScores: Record<string, number>;
  serverPlayCounts: Record<string, number>;
  onPlayGame: (slug: string) => void;
  onRandomGame: () => void;
  onOpenLeaderboard: () => void;
}

export const PortalHome: React.FC<PortalHomeProps> = ({
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  engineFilter,
  onEngineFilterChange,
  sortMode,
  onSortModeChange,
  userData,
  currentUser,
  library,
  serverBestScores,
  serverPlayCounts,
  onPlayGame,
  onRandomGame,
  onOpenLeaderboard,
}) => {
  const [libraryOnly, setLibraryOnly] = useState(false);

  const featuredGame = useMemo(
    () => GAMES_CATALOG.find((g) => g.featured) ?? GAMES_CATALOG[0],
    []
  );

  const trendingGames = useMemo(
    () =>
      [...GAMES_CATALOG]
        .sort((a, b) => a.trendingRank - b.trendingRank)
        .slice(0, 4),
    []
  );

  const getPlays = (slug: string, base: number) =>
    base + (userData.playsBySlug[slug] ?? 0) + (serverPlayCounts[slug] ?? 0);

  const getHighScore = (slug: string) =>
    Math.max(userData.highScoresBySlug[slug] ?? 0, serverBestScores[slug] ?? 0);

  const savedAndFavSet = useMemo(() => {
    const s = new Set<string>([...library.favorites, ...library.saved]);
    if (!currentUser) {
      userData.likedSlugs.forEach((slug) => s.add(slug));
    }
    return s;
  }, [library, currentUser, userData.likedSlugs]);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = GAMES_CATALOG.filter((g) => {
      const matchesCat =
        selectedCategory === 'All' ||
        g.category === selectedCategory ||
        g.tags.includes(selectedCategory);
      const matchesEngine = engineFilter === 'ALL' || g.engine === engineFilter;
      const matchesLib = !libraryOnly || savedAndFavSet.has(g.slug);
      const matchesQuery =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.tagline.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q));
      return matchesCat && matchesEngine && matchesLib && matchesQuery;
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'rating') return b.rating - a.rating;
      if (sortMode === 'az') return a.title.localeCompare(b.title);
      if (sortMode === 'plays') {
        return getPlays(b.slug, b.basePlays) - getPlays(a.slug, a.basePlays);
      }
      return a.trendingRank - b.trendingRank;
    });
  }, [
    selectedCategory,
    searchQuery,
    engineFilter,
    libraryOnly,
    savedAndFavSet,
    sortMode,
    userData.playsBySlug,
    serverPlayCounts,
  ]);

  const hasActiveFilters =
    selectedCategory !== 'All' ||
    searchQuery.trim() !== '' ||
    engineFilter !== 'ALL' ||
    libraryOnly;

  const resetFilters = () => {
    onSelectCategory('All');
    onSearchChange('');
    onEngineFilterChange('ALL');
    onSortModeChange('trending');
    setLibraryOnly(false);
  };

  return (
    <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-10">
      {/* Hero Spotlight */}
      <section aria-label="Featured game" className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#161A23]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 relative min-h-[240px] sm:min-h-[340px] lg:min-h-[400px]">
            <GameThumbnail game={featuredGame} className="lg:h-full" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#161A23] via-black/30 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:via-black/25 lg:to-[#161A23]" />
          </div>

          <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-3">
              <span className="text-[#F97316] font-semibold">Featured Release</span>
              <span aria-hidden="true">·</span>
              <span>{featuredGame.category}</span>
              <span aria-hidden="true">·</span>
              <span>{featuredGame.engine}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-white leading-[1.08] text-balance mb-3">
              {featuredGame.title}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed mb-6">
              {featuredGame.description}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onPlayGame(featuredGame.slug)}
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold text-base transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Now
              </button>
              <button
                type="button"
                onClick={onRandomGame}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-lg bg-[#0E1016] border border-white/10 hover:border-white/25 text-slate-200 text-sm font-semibold transition-colors cursor-pointer"
              >
                <Shuffle className="w-4 h-4" />
                Random Game
              </button>
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-lg bg-[#0E1016] border border-white/10 hover:border-white/25 text-slate-200 text-sm font-semibold transition-colors cursor-pointer"
              >
                <Trophy className="w-4 h-4 text-amber-400" />
                Rankings
              </button>
            </div>

            <div className="mt-4 text-xs text-slate-400 font-mono-nums">
              {formatPlayCount(getPlays(featuredGame.slug, featuredGame.basePlays))} plays · {featuredGame.rating.toFixed(1)} rating · {GAMES_CATALOG.length} original playable titles
            </div>
          </div>
        </div>
      </section>

      {/* Top AdSense Leaderboard */}
      <AdSlot slotId="home-top-leaderboard" format="leaderboard" />

      {/* Search & Category Filter Workspace */}
      <section id="catalog" aria-label="Search and filter games" className="space-y-4 scroll-mt-20">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={`Search ${GAMES_CATALOG.length} playable games by title or genre...`}
              aria-label="Search games"
              className="w-full h-11 pl-10 pr-10 rounded-lg bg-[#161A23] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F97316]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Engine + Library + Sort Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setLibraryOnly((v) => !v)}
              className={`inline-flex items-center gap-2 px-3.5 h-11 rounded-lg border text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                libraryOnly
                  ? 'bg-[#F97316] border-[#F97316] text-white'
                  : 'bg-[#161A23] border-white/10 text-slate-200 hover:border-white/25'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              Saved & Favourites ({savedAndFavSet.size})
            </button>

            <div className="inline-flex items-center gap-2 bg-[#161A23] border border-white/10 rounded-lg px-3 h-11">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
              <select
                aria-label="Filter by engine"
                value={engineFilter}
                onChange={(e) => onEngineFilterChange(e.target.value as 'ALL' | GameEngineType)}
                className="bg-transparent text-xs sm:text-sm text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-[#161A23]">All Engines</option>
                <option value="Three.js 3D" className="bg-[#161A23]">Three.js 3D</option>
                <option value="HTML5 Canvas" className="bg-[#161A23]">HTML5 Canvas</option>
                <option value="Interactive Logic" className="bg-[#161A23]">Interactive Logic</option>
              </select>
            </div>

            <div className="inline-flex items-center gap-2 bg-[#161A23] border border-white/10 rounded-lg px-3 h-11">
              <span className="text-xs text-slate-400">Sort:</span>
              <select
                aria-label="Sort games"
                value={sortMode}
                onChange={(e) => onSortModeChange(e.target.value as SortMode)}
                className="bg-transparent text-xs sm:text-sm text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="trending" className="bg-[#161A23]">Trending</option>
                <option value="plays" className="bg-[#161A23]">Most Played</option>
                <option value="rating" className="bg-[#161A23]">Top Rated</option>
                <option value="az" className="bg-[#161A23]">A to Z</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Tabs (Classic + Roblox-Inspired Categories) */}
        <div
          role="tablist"
          aria-label="Game categories"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {GAME_CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => onSelectCategory(category)}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F97316] text-white'
                    : 'bg-[#161A23] text-slate-300 border border-white/10 hover:text-white hover:border-white/20'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </section>

      {/* Trending Section */}
      {!hasActiveFilters && (
        <section id="trending" aria-label="Trending games" className="space-y-4 scroll-mt-20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Flame className="w-5 h-5 text-[#F97316]" />
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Trending Now
              </h2>
            </div>
            <span className="text-xs text-slate-400">Most played browser titles</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {trendingGames.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                extraPlays={(userData.playsBySlug[game.slug] ?? 0) + (serverPlayCounts[game.slug] ?? 0)}
                highScore={getHighScore(game.slug)}
                onPlay={onPlayGame}
              />
            ))}
          </div>
        </section>
      )}

      {/* Full Playable Game Grid */}
      <section aria-label="All playable games" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
            {libraryOnly
              ? 'Saved & Favourite Games'
              : selectedCategory === 'All'
                ? 'All Original Games'
                : `${selectedCategory} Games`}
          </h2>
          <div className="flex items-center gap-3 text-xs text-slate-400 font-mono-nums">
            <span>{filteredGames.length} playable</span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-[#F97316] hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {filteredGames.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredGames.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                extraPlays={(userData.playsBySlug[game.slug] ?? 0) + (serverPlayCounts[game.slug] ?? 0)}
                highScore={getHighScore(game.slug)}
                onPlay={onPlayGame}
              />
            ))}
          </div>
        ) : (
          <div className="bg-[#161A23] border border-white/10 rounded-xl p-10 text-center">
            <p className="font-display text-lg font-bold text-white mb-1">
              No matching games found
            </p>
            <p className="text-sm text-slate-400 mb-4">
              {libraryOnly
                ? 'You have not saved or liked any games matching these filters yet.'
                : 'Try clearing your search query or switching back to All categories.'}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 rounded-lg bg-[#F97316] text-white text-sm font-semibold cursor-pointer"
            >
              Show All Games
            </button>
          </div>
        )}
      </section>

      {/* Bottom AdSense Leaderboard */}
      <AdSlot slotId="home-bottom-leaderboard" format="leaderboard" />
    </main>
  );
};
