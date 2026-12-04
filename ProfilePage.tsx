import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bookmark, Check, Heart, LogOut, Save, Trophy } from 'lucide-react';
import { GAMES_CATALOG, getGameBySlug } from '../games/registry';
import { PlayerLibrary, PlayerProfile } from '../types/game';
import { fetchPublicPlayerProfile, updatePlayerProfile } from '../utils/api';
import { GameCard } from './GameCard';
import { AVATAR_PRESETS, PlayerAvatar } from './PlayerAvatar';

function getRankTitle(level: number): string {
  if (level >= 12) return 'Street King';
  if (level >= 8) return 'District Legend';
  if (level >= 5) return 'Asphalt Ace';
  if (level >= 3) return 'Street Challenger';
  return 'Street Rookie';
}

function xpForLevel(level: number): number {
  return level <= 1 ? 0 : (level - 1) * (level - 1) * 100;
}

interface ProfilePageProps {
  currentUser: PlayerProfile | null;
  targetUsername?: string;
  library: PlayerLibrary;
  bestScores: Record<string, number>;
  onProfileUpdated: (user: PlayerProfile) => void;
  onLogout: () => void;
  onOpenAuth: () => void;
  onBackHome: () => void;
  onPlayGame: (slug: string) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  currentUser,
  targetUsername,
  library,
  bestScores,
  onProfileUpdated,
  onLogout,
  onOpenAuth,
  onBackHome,
  onPlayGame,
}) => {
  const isOwnProfile =
    !targetUsername || (currentUser && targetUsername.toLowerCase() === currentUser.username.toLowerCase());

  const [publicData, setPublicData] = useState<{
    player: Omit<PlayerProfile, 'email'>;
    bestScores: Record<string, number>;
  } | null>(null);
  const [loadingPublic, setLoadingPublic] = useState(false);

  const [tab, setTab] = useState<'favorites' | 'saved' | 'scores'>('favorites');
  const [editing, setEditing] = useState(false);
  const [editUsername, setEditUsername] = useState(currentUser?.username ?? '');
  const [editAvatarId, setEditAvatarId] = useState(currentUser?.avatarId ?? 'crown-orange');
  const [editAvatarUrl, setEditAvatarUrl] = useState(currentUser?.avatarUrl ?? '');
  const [editBio, setEditBio] = useState(currentUser?.bio ?? '');
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (currentUser) {
      setEditUsername(currentUser.username);
      setEditAvatarId(currentUser.avatarId);
      setEditAvatarUrl(currentUser.avatarUrl);
      setEditBio(currentUser.bio);
    }
  }, [currentUser]);

  useEffect(() => {
    if (isOwnProfile || !targetUsername) {
      setPublicData(null);
      return;
    }
    setLoadingPublic(true);
    fetchPublicPlayerProfile(targetUsername)
      .then((res) => setPublicData({ player: res.player, bestScores: res.bestScores }))
      .catch(() => setPublicData(null))
      .finally(() => setLoadingPublic(false));
  }, [isOwnProfile, targetUsername]);

  if (isOwnProfile && !currentUser) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Games
        </button>

        <div className="bg-[#161A23] border border-white/10 rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Sign In to View Your Player Profile
          </h1>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Create a free STREET KING GAMES account to customize your avatar, save favourite games, earn XP, and climb the global leaderboard.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-6 py-3 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold text-sm cursor-pointer"
          >
            Sign In or Register
          </button>
        </div>
      </main>
    );
  }

  if (!isOwnProfile && loadingPublic) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-12 text-center text-sm text-slate-400">
        Loading player profile...
      </main>
    );
  }

  const profile = isOwnProfile ? currentUser! : publicData?.player;
  const shownBestScores = isOwnProfile ? bestScores : (publicData?.bestScores ?? {});

  if (!profile) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-white font-display text-xl font-bold">Player Not Found</p>
        <button
          type="button"
          onClick={onBackHome}
          className="px-4 py-2 rounded-lg bg-[#F97316] text-white text-sm font-semibold cursor-pointer"
        >
          Return Home
        </button>
      </main>
    );
  }

  const currentFloor = xpForLevel(profile.level);
  const nextCeil = xpForLevel(profile.level + 1);
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round(((profile.xp - currentFloor) / Math.max(1, nextCeil - currentFloor)) * 100))
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError('');
    setSaveMessage('');
    try {
      const res = await updatePlayerProfile({
        username: editUsername,
        avatarId: editAvatarId,
        avatarUrl: editAvatarUrl,
        bio: editBio,
      });
      onProfileUpdated(res.user);
      setEditing(false);
      setSaveMessage('Profile saved!');
      setTimeout(() => setSaveMessage(''), 2500);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save profile');
    }
  };

  const favoriteGames = GAMES_CATALOG.filter((g) => library.favorites.includes(g.slug));
  const savedGames = GAMES_CATALOG.filter((g) => library.saved.includes(g.slug));
  const scoredEntries = Object.entries(shownBestScores)
    .map(([slug, score]) => ({ game: getGameBySlug(slug), score }))
    .filter((item): item is { game: NonNullable<typeof item.game>; score: number } => Boolean(item.game))
    .sort((a, b) => b.score - a.score);

  return (
    <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <button
        type="button"
        onClick={onBackHome}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Games
      </button>

      {/* Player Card */}
      <section className="bg-[#161A23] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <PlayerAvatar
              avatarId={profile.avatarId}
              avatarUrl={profile.avatarUrl}
              username={profile.username}
              size="lg"
            />
            <div>
              <div className="text-xs font-semibold text-[#F97316] mb-1">
                Level {profile.level} · {getRankTitle(profile.level)}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {profile.username}
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                {profile.bio || 'No bio set yet.'}
              </p>
            </div>
          </div>

          {isOwnProfile && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                className="px-4 py-2.5 rounded-lg bg-[#0E1016] border border-white/10 text-xs font-semibold text-white hover:border-white/25 cursor-pointer"
              >
                {editing ? 'Cancel Edit' : 'Edit Profile'}
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0E1016] border border-white/10 text-xs font-semibold text-rose-300 hover:border-rose-500/40 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>

        {/* XP Progress Bar */}
        <div className="bg-[#0E1016] border border-white/5 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300 font-medium">
              Experience Points (<strong className="font-mono-nums text-white">{profile.xp.toLocaleString()} XP</strong>)
            </span>
            <span className="font-mono-nums text-slate-400">
              Next Level: {nextCeil.toLocaleString()} XP
            </span>
          </div>
          <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#F97316] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {saveMessage && (
          <div className="inline-flex items-center gap-2 text-xs text-emerald-400">
            <Check className="w-4 h-4" />
            {saveMessage}
          </div>
        )}

        {/* Edit Profile Form */}
        {isOwnProfile && editing && (
          <form onSubmit={handleSaveProfile} className="pt-4 border-t border-white/10 space-y-4">
            {saveError && (
              <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                {saveError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="prof-user">
                  Username
                </label>
                <input
                  id="prof-user"
                  type="text"
                  required
                  minLength={3}
                  maxLength={20}
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#0E1016] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="prof-url">
                  Custom Profile Picture URL (optional https://)
                </label>
                <input
                  id="prof-url"
                  type="url"
                  value={editAvatarUrl}
                  onChange={(e) => setEditAvatarUrl(e.target.value)}
                  placeholder="https://example.com/avatar.png"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#0E1016] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="prof-bio">
                Bio (max 160 chars)
              </label>
              <input
                id="prof-bio"
                type="text"
                maxLength={160}
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                placeholder="Racing & Obby specialist"
                className="w-full h-11 px-3.5 rounded-lg bg-[#0E1016] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-300 mb-2">
                Avatar Emblem Preset
              </span>
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                {AVATAR_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.label}
                    onClick={() => setEditAvatarId(preset.id)}
                    className={`p-1.5 rounded-xl border flex items-center justify-center cursor-pointer ${
                      editAvatarId === preset.id
                        ? 'border-[#F97316] bg-[#F97316]/15'
                        : 'border-white/10 bg-[#0E1016]'
                    }`}
                  >
                    <PlayerAvatar avatarId={preset.id} username={editUsername || 'SK'} size="sm" />
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white text-xs font-semibold cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save Profile Changes
            </button>
          </form>
        )}
      </section>

      {/* Library & Personal Bests Tabs */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          {isOwnProfile && (
            <>
              <button
                type="button"
                onClick={() => setTab('favorites')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${
                  tab === 'favorites'
                    ? 'bg-[#F97316] text-white'
                    : 'bg-[#161A23] text-slate-300 border border-white/10'
                }`}
              >
                <Heart className="w-4 h-4" />
                Favourites ({favoriteGames.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('saved')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${
                  tab === 'saved'
                    ? 'bg-[#F97316] text-white'
                    : 'bg-[#161A23] text-slate-300 border border-white/10'
                }`}
              >
                <Bookmark className="w-4 h-4" />
                Saved Library ({savedGames.length})
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setTab('scores')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${
              tab === 'scores' || !isOwnProfile
                ? 'bg-[#F97316] text-white'
                : 'bg-[#161A23] text-slate-300 border border-white/10'
            }`}
          >
            <Trophy className="w-4 h-4" />
            Verified High Scores ({scoredEntries.length})
          </button>
        </div>

        {isOwnProfile && tab === 'favorites' && (
          favoriteGames.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {favoriteGames.map((g) => (
                <GameCard
                  key={g.id}
                  game={g}
                  highScore={shownBestScores[g.slug] ?? 0}
                  onPlay={onPlayGame}
                />
              ))}
            </div>
          ) : (
            <div className="bg-[#161A23] border border-white/10 rounded-xl p-8 text-center text-sm text-slate-400">
              No favourite games yet. Open any game and click Like Game to add it here.
            </div>
          )
        )}

        {isOwnProfile && tab === 'saved' && (
          savedGames.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {savedGames.map((g) => (
                <GameCard
                  key={g.id}
                  game={g}
                  highScore={shownBestScores[g.slug] ?? 0}
                  onPlay={onPlayGame}
                />
              ))}
            </div>
          ) : (
            <div className="bg-[#161A23] border border-white/10 rounded-xl p-8 text-center text-sm text-slate-400">
              No saved games yet. Click Save to Library on any game page to bookmark it for later.
            </div>
          )
        )}

        {(tab === 'scores' || !isOwnProfile) && (
          scoredEntries.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {scoredEntries.map(({ game, score }) => (
                <div
                  key={game.id}
                  className="bg-[#161A23] border border-white/10 rounded-xl p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-xs text-slate-400">{game.category}</div>
                    <h3 className="font-display font-bold text-white">{game.title}</h3>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-nums text-lg font-bold text-[#F97316]">
                      {score.toLocaleString()}
                    </div>
                    <button
                      type="button"
                      onClick={() => onPlayGame(game.slug)}
                      className="text-xs text-slate-300 hover:text-white underline cursor-pointer"
                    >
                      Play
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-[#161A23] border border-white/10 rounded-xl p-8 text-center text-sm text-slate-400">
              No verified high scores recorded yet.
            </div>
          )
        )}
      </section>
    </main>
  );
};
