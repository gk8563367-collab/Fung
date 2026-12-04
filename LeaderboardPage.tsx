import React, { useEffect, useState } from 'react';
import { ArrowLeft, Crown, Trophy } from 'lucide-react';
import { GAMES_CATALOG } from '../games/registry';
import { LeaderboardEntry } from '../types/game';
import { fetchLeaderboard } from '../utils/api';
import { PlayerAvatar } from './PlayerAvatar';

interface LeaderboardPageProps {
  currentUserId?: string;
  onBackHome: () => void;
  onOpenPlayer: (username: string) => void;
  onPlayGame: (slug: string) => void;
}

export const LeaderboardPage: React.FC<LeaderboardPageProps> = ({
  currentUserId,
  onBackHome,
  onOpenPlayer,
  onPlayGame,
}) => {
  const [period, setPeriod] = useState<'weekly' | 'alltime'>('weekly');
  const [selectedGame, setSelectedGame] = useState<string>('all');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchLeaderboard(period, selectedGame)
      .then((res) => {
        if (active) setEntries(res.entries);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load rankings');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [period, selectedGame]);

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Games
        </button>

        {selectedGame !== 'all' && (
          <button
            type="button"
            onClick={() => onPlayGame(selectedGame)}
            className="px-4 py-2 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white text-xs font-semibold cursor-pointer"
          >
            Play Selected Game
          </button>
        )}
      </div>

      <section className="bg-[#161A23] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#F97316] mb-1">Verified Rankings</p>
            <h1 className="font-display text-3xl font-bold text-white flex items-center gap-2.5">
              <Trophy className="w-7 h-7 text-[#F97316]" />
              Global Leaderboard
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              All scores are verified server-side before awarding XP and updating weekly or all-time rankings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Period Segmented Switch */}
            <div className="inline-flex p-1 rounded-lg bg-[#0E1016] border border-white/10">
              <button
                type="button"
                onClick={() => setPeriod('weekly')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  period === 'weekly' ? 'bg-[#F97316] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Weekly
              </button>
              <button
                type="button"
                onClick={() => setPeriod('alltime')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  period === 'alltime' ? 'bg-[#F97316] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                All-Time
              </button>
            </div>

            <select
              aria-label="Filter leaderboard by game"
              value={selectedGame}
              onChange={(e) => setSelectedGame(e.target.value)}
              className="h-9 px-3 rounded-lg bg-[#0E1016] border border-white/10 text-xs font-medium text-white focus:outline-none focus:border-[#F97316] cursor-pointer"
            >
              <option value="all">Overall XP Rankings</option>
              {GAMES_CATALOG.map((g) => (
                <option key={g.slug} value={g.slug}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-950/50 border border-rose-500/30 text-sm text-rose-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">Loading verified rankings...</div>
        ) : entries.length === 0 ? (
          <div className="bg-[#0E1016] border border-white/10 rounded-xl p-10 text-center space-y-3">
            <Crown className="w-8 h-8 text-[#F97316] mx-auto" />
            <h2 className="font-display text-lg font-bold text-white">No Verified Scores Yet</h2>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              Sign in and complete a game run to claim the #1 spot on the {period === 'weekly' ? 'weekly' : 'all-time'} leaderboard.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="py-3 px-3 font-medium">Rank</th>
                  <th className="py-3 px-3 font-medium">Player</th>
                  <th className="py-3 px-3 font-medium">Level</th>
                  <th className="py-3 px-3 font-medium">Verified Runs</th>
                  <th className="py-3 px-3 font-medium text-right">
                    {entries[0]?.metricLabel ?? 'Score'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm">
                {entries.map((entry) => {
                  const isSelf = currentUserId === entry.userId;
                  return (
                    <tr
                      key={entry.userId}
                      className={`hover:bg-white/[0.02] ${isSelf ? 'bg-[#F97316]/10' : ''}`}
                    >
                      <td className="py-3.5 px-3 font-mono-nums font-bold text-white">
                        #{entry.rank}
                      </td>
                      <td className="py-3.5 px-3">
                        <button
                          type="button"
                          onClick={() => onOpenPlayer(entry.username)}
                          className="inline-flex items-center gap-3 text-left hover:text-[#F97316] transition-colors cursor-pointer"
                        >
                          <PlayerAvatar
                            avatarId={entry.avatarId}
                            avatarUrl={entry.avatarUrl}
                            username={entry.username}
                            size="sm"
                          />
                          <span className="font-semibold text-white">{entry.username}</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-3 font-mono-nums text-slate-300">
                        Lv. {entry.level}
                      </td>
                      <td className="py-3.5 px-3 font-mono-nums text-slate-400">
                        {entry.runsCount}
                      </td>
                      <td className="py-3.5 px-3 font-mono-nums font-bold text-[#F97316] text-right">
                        {Number(entry.scoreMetric).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
};
