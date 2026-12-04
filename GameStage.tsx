import React from 'react';
import { GameDefinition, GameSessionProps } from '../types/game';
import { GAME_RENDERERS } from './registry';

interface GameStageProps extends GameSessionProps {
  game: GameDefinition;
}

export const GameStage: React.FC<GameStageProps> = ({ game, ...sessionProps }) => {
  const GameComponent = GAME_RENDERERS[game.slug];

  if (!GameComponent) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#0E1016] text-slate-300 p-6 text-center">
        <div>
          <p className="font-display text-lg font-bold text-white mb-1">Game Module Unavailable</p>
          <p className="text-sm text-slate-400">
            Could not locate renderer for {game.title}.
          </p>
        </div>
      </div>
    );
  }

  return <GameComponent key={game.slug} {...sessionProps} />;
};
