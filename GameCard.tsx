import React from 'react';
import { Play, Star } from 'lucide-react';
import { GameDefinition } from '../types/game';
import { formatPlayCount } from '../utils/storage';
import { GameThumbnail } from './GameThumbnail';

interface GameCardProps {
  game: GameDefinition;
  extraPlays?: number;
  highScore?: number;
  onPlay: (slug: string) => void;
}

export const GameCard: React.FC<GameCardProps> = ({
  game,
  extraPlays = 0,
  highScore = 0,
  onPlay,
}) => {
  const totalPlays = game.basePlays + extraPlays;

  return (
    <article className="group bg-[#161A23] border border-white/10 rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/20">
      <button
        type="button"
        onClick={() => onPlay(game.slug)}
        aria-label={`Play ${game.title}`}
        className="relative aspect-video w-full overflow-hidden bg-[#0E1016] block cursor-pointer text-left"
      >
        <GameThumbnail
          game={game}
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-80 group-hover:opacity-95 transition-opacity" />
        <div className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F97316] text-white text-xs font-semibold shadow-lg">
          <Play className="w-3.5 h-3.5 fill-current" />
          Play
        </div>
      </button>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-white leading-snug mb-1">
            <button
              type="button"
              onClick={() => onPlay(game.slug)}
              className="text-left hover:text-[#F97316] transition-colors cursor-pointer"
            >
              {game.title}
            </button>
          </h3>
          <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">{game.tagline}</p>
        </div>

        {/* Clean unboxed metadata with typographic separators */}
        <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-1.5 truncate">
            <span className="text-slate-200 font-medium">{game.category}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{game.engine}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0 font-mono-nums">
            {highScore > 0 ? (
              <span className="text-[#F97316]">Best {highScore.toLocaleString()}</span>
            ) : (
              <span>{formatPlayCount(totalPlays)} plays</span>
            )}
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-amber-400">
              <Star className="w-3 h-3 fill-current" />
              {game.rating.toFixed(1)}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
};
