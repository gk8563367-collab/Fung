import { useEffect, useState } from 'react';
import { AboutPage } from './components/AboutPage';
import { AuthModal } from './components/AuthModal';
import { ContactPage } from './components/ContactPage';
import { Footer } from './components/Footer';
import { GamePage } from './components/GamePage';
import { LeaderboardPage } from './components/LeaderboardPage';
import { Navbar } from './components/Navbar';
import { PortalHome, SortMode } from './components/PortalHome';
import { PrivacyPage } from './components/PrivacyPage';
import { ProfilePage } from './components/ProfilePage';
import { GAMES_CATALOG, getGameBySlug } from './games/registry';
import {
  GameCategoryFilter,
  GameEngineType,
  PlayerLibrary,
  PlayerProfile,
  PortalRoute,
  ScoreSubmissionResult,
} from './types/game';
import {
  type AuthResponse,
  fetchPublicPlayCounts,
  recordPublicPlay,
  setAuthToken,
  toggleLibraryItem,
} from './utils/api';
import { soundFX } from './utils/audio';
import {
  loadUserData,
  PortalUserData,
  recordGamePlay,
  recordHighScore,
  saveUserData,
  toggleLikeGame,
} from './utils/storage';

function parseHashRoute(): PortalRoute {
  if (typeof window === 'undefined') return { page: 'home' };
  const hash = window.location.hash.replace(/^#/, '');
  if (hash.startsWith('/game/')) {
    const slug = hash.slice('/game/'.length).trim();
    if (getGameBySlug(slug)) return { page: 'game', slug };
  }
  if (hash === '/leaderboard') return { page: 'leaderboard' };
  if (hash === '/profile') return { page: 'profile' };
  if (hash.startsWith('/profile/')) {
    const username = decodeURIComponent(hash.slice('/profile/'.length).trim());
    if (username) return { page: 'profile', username };
  }
  if (hash === '/about') return { page: 'about' };
  if (hash === '/privacy') return { page: 'privacy' };
  if (hash === '/contact') return { page: 'contact' };
  return { page: 'home' };
}

function routeToHash(route: PortalRoute): string {
  if (route.page === 'game') return `#/game/${route.slug}`;
  if (route.page === 'leaderboard') return '#/leaderboard';
  if (route.page === 'profile') {
    return route.username ? `#/profile/${encodeURIComponent(route.username)}` : '#/profile';
  }
  if (route.page === 'about') return '#/about';
  if (route.page === 'privacy') return '#/privacy';
  if (route.page === 'contact') return '#/contact';
  return '#/';
}

export default function App() {
  const [route, setRoute] = useState<PortalRoute>(parseHashRoute);
  const [selectedCategory, setSelectedCategory] = useState<GameCategoryFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [engineFilter, setEngineFilter] = useState<'ALL' | GameEngineType>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('trending');
  const [userData, setUserData] = useState<PortalUserData>(loadUserData);

  // Authenticated player account state (token held in JS memory via api.ts)
  const [currentUser, setCurrentUser] = useState<PlayerProfile | null>(null);
  const [library, setLibrary] = useState<PlayerLibrary>({ favorites: [], saved: [] });
  const [serverBestScores, setServerBestScores] = useState<Record<string, number>>({});
  const [serverPlayCounts, setServerPlayCounts] = useState<Record<string, number>>({});
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    soundFX.setMuted(userData.muted);
  }, [userData.muted]);

  useEffect(() => {
    fetchPublicPlayCounts()
      .then(setServerPlayCounts)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (nextRoute: PortalRoute, scrollToId?: string) => {
    const nextHash = routeToHash(nextRoute);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    setRoute(nextRoute);
    if (scrollToId) {
      setTimeout(() => {
        document.getElementById(scrollToId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAuthSuccess = (res: AuthResponse) => {
    setCurrentUser(res.user);
    setLibrary(res.library);
    setServerBestScores(res.bestScores);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setCurrentUser(null);
    setLibrary({ favorites: [], saved: [] });
    setServerBestScores({});
    navigate({ page: 'home' });
  };

  const handlePlayGame = (slug: string) => {
    const updated = recordGamePlay(slug);
    setUserData(updated);
    void recordPublicPlay(slug);
    setServerPlayCounts((prev) => ({ ...prev, [slug]: (prev[slug] ?? 0) + 1 }));
    navigate({ page: 'game', slug });
  };

  const handleRandomGame = () => {
    const currentSlug = route.page === 'game' ? route.slug : '';
    const pool = GAMES_CATALOG.filter((g) => g.slug !== currentSlug);
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? GAMES_CATALOG[0];
    handlePlayGame(pick.slug);
  };

  const handleToggleMute = () => {
    const next = { ...userData, muted: !userData.muted };
    saveUserData(next);
    setUserData(next);
  };

  const handleToggleLibrary = async (slug: string, kind: 'favorite' | 'saved') => {
    if (!currentUser) {
      if (kind === 'favorite') {
        setUserData(toggleLikeGame(slug));
      } else {
        setAuthModalOpen(true);
      }
      return;
    }
    try {
      const res = await toggleLibraryItem(slug, kind);
      setLibrary(res.library);
    } catch {
      // ignore transient error
    }
  };

  const handleScoreRecorded = (slug: string, score: number) => {
    const { data, isNewBest } = recordHighScore(slug, score);
    if (isNewBest) {
      setUserData(data);
    }
  };

  const handleServerScoreValidated = (slug: string, result: ScoreSubmissionResult) => {
    if (typeof result.totalXp === 'number' && typeof result.level === 'number') {
      setCurrentUser((prev) =>
        prev ? { ...prev, xp: result.totalXp!, level: result.level! } : prev
      );
    }
    if (typeof result.personalBest === 'number') {
      setServerBestScores((prev) => ({
        ...prev,
        [slug]: Math.max(prev[slug] ?? 0, result.personalBest!),
      }));
    }
  };

  const activeGame = route.page === 'game' ? getGameBySlug(route.slug) : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-[#0E1016] text-[#F1F5F9]">
      <Navbar
        currentRoute={route}
        currentUser={currentUser}
        onNavigate={navigate}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      <div className="flex-1">
        {route.page === 'home' && (
          <PortalHome
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            engineFilter={engineFilter}
            onEngineFilterChange={setEngineFilter}
            sortMode={sortMode}
            onSortModeChange={setSortMode}
            userData={userData}
            currentUser={currentUser}
            library={library}
            serverBestScores={serverBestScores}
            serverPlayCounts={serverPlayCounts}
            onPlayGame={handlePlayGame}
            onRandomGame={handleRandomGame}
            onOpenLeaderboard={() => navigate({ page: 'leaderboard' })}
          />
        )}

        {route.page === 'game' && activeGame && (
          <GamePage
            game={activeGame}
            userData={userData}
            currentUser={currentUser}
            library={library}
            serverBestScores={serverBestScores}
            serverPlayCounts={serverPlayCounts}
            muted={userData.muted}
            onToggleMute={handleToggleMute}
            onToggleLibrary={handleToggleLibrary}
            onScoreRecorded={handleScoreRecorded}
            onServerScoreValidated={handleServerScoreValidated}
            onOpenAuth={() => setAuthModalOpen(true)}
            onOpenLeaderboard={() => navigate({ page: 'leaderboard' })}
            onBackHome={() => navigate({ page: 'home' })}
            onPlayGame={handlePlayGame}
          />
        )}

        {route.page === 'leaderboard' && (
          <LeaderboardPage
            currentUserId={currentUser?.id}
            onBackHome={() => navigate({ page: 'home' })}
            onOpenPlayer={(username) => navigate({ page: 'profile', username })}
            onPlayGame={handlePlayGame}
          />
        )}

        {route.page === 'profile' && (
          <ProfilePage
            currentUser={currentUser}
            targetUsername={route.username}
            library={library}
            bestScores={serverBestScores}
            onProfileUpdated={(u) => setCurrentUser(u)}
            onLogout={handleLogout}
            onOpenAuth={() => setAuthModalOpen(true)}
            onBackHome={() => navigate({ page: 'home' })}
            onPlayGame={handlePlayGame}
          />
        )}

        {route.page === 'about' && (
          <AboutPage onBackHome={() => navigate({ page: 'home' })} />
        )}

        {route.page === 'privacy' && (
          <PrivacyPage onBackHome={() => navigate({ page: 'home' })} />
        )}

        {route.page === 'contact' && (
          <ContactPage onBackHome={() => navigate({ page: 'home' })} />
        )}
      </div>

      <Footer
        onNavigate={navigate}
        onSelectCategory={(cat) => setSelectedCategory(cat)}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}
