import React, { useState } from 'react';
import { LogIn, Menu, X } from 'lucide-react';
import { PlayerProfile, PortalRoute } from '../types/game';
import { PlayerAvatar } from './PlayerAvatar';

interface NavbarProps {
  currentRoute: PortalRoute;
  currentUser: PlayerProfile | null;
  onNavigate: (route: PortalRoute, scrollToId?: string) => void;
  onOpenAuth: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentRoute,
  currentUser,
  onNavigate,
  onOpenAuth,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (route: PortalRoute, scrollToId?: string) => {
    setMobileOpen(false);
    onNavigate(route, scrollToId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0E1016]/95 border-b border-white/10">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            handleLink({ page: 'home' });
          }}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-[#F97316] transition-colors"
        >
          STREET KING GAMES
        </a>

        {/* Zone 2: 5 single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              handleLink({ page: 'home' });
            }}
            className={`whitespace-nowrap shrink-0 hover:text-white hover:underline underline-offset-4 transition-colors ${
              currentRoute.page === 'home' ? 'text-white' : ''
            }`}
          >
            Home
          </a>
          <a
            href="#catalog"
            onClick={(e) => {
              e.preventDefault();
              handleLink({ page: 'home' }, 'catalog');
            }}
            className="whitespace-nowrap shrink-0 hover:text-white hover:underline underline-offset-4 transition-colors"
          >
            Categories
          </a>
          <a
            href="#/leaderboard"
            onClick={(e) => {
              e.preventDefault();
              handleLink({ page: 'leaderboard' });
            }}
            className={`whitespace-nowrap shrink-0 hover:text-white hover:underline underline-offset-4 transition-colors ${
              currentRoute.page === 'leaderboard' ? 'text-white' : ''
            }`}
          >
            Leaderboard
          </a>
          <a
            href="#/profile"
            onClick={(e) => {
              e.preventDefault();
              handleLink({ page: 'profile' });
            }}
            className={`whitespace-nowrap shrink-0 hover:text-white hover:underline underline-offset-4 transition-colors ${
              currentRoute.page === 'profile' ? 'text-white' : ''
            }`}
          >
            Profile
          </a>
          <a
            href="#/about"
            onClick={(e) => {
              e.preventDefault();
              handleLink({ page: 'about' });
            }}
            className={`whitespace-nowrap shrink-0 hover:text-white hover:underline underline-offset-4 transition-colors ${
              currentRoute.page === 'about' ? 'text-white' : ''
            }`}
          >
            About
          </a>
        </nav>

        {/* Zone 3: 1 primary action (+ mobile menu toggle) */}
        <div className="flex items-center gap-3 shrink-0">
          {currentUser ? (
            <button
              type="button"
              onClick={() => handleLink({ page: 'profile' })}
              className="hidden sm:inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#161A23] border border-white/10 hover:border-[#F97316]/60 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <PlayerAvatar
                avatarId={currentUser.avatarId}
                avatarUrl={currentUser.avatarUrl}
                username={currentUser.username}
                size="sm"
              />
              <span>{currentUser.username}</span>
              <span className="font-mono-nums text-[#F97316]">Lv.{currentUser.level}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenAuth();
              }}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden w-11 h-11 inline-flex items-center justify-center rounded-lg bg-[#161A23] border border-white/10 text-slate-200 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#161A23] px-4 py-4 space-y-2">
          <button
            type="button"
            onClick={() => handleLink({ page: 'home' })}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/5"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleLink({ page: 'home' }, 'catalog')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/5"
          >
            Categories
          </button>
          <button
            type="button"
            onClick={() => handleLink({ page: 'leaderboard' })}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/5"
          >
            Global Leaderboard
          </button>
          <button
            type="button"
            onClick={() => handleLink({ page: 'profile' })}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/5"
          >
            {currentUser ? `${currentUser.username} (Lv.${currentUser.level})` : 'Player Profile'}
          </button>
          <button
            type="button"
            onClick={() => handleLink({ page: 'about' })}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/5"
          >
            About Us
          </button>
          <button
            type="button"
            onClick={() => handleLink({ page: 'contact' })}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/5"
          >
            Contact
          </button>
          {!currentUser && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenAuth();
              }}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#F97316] text-white text-sm font-semibold"
            >
              <LogIn className="w-4 h-4" />
              Sign In / Register
            </button>
          )}
        </div>
      )}
    </header>
  );
};
