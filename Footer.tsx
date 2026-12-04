import React from 'react';
import { GameCategoryFilter, PortalRoute } from '../types/game';

interface FooterProps {
  onNavigate: (route: PortalRoute, scrollToId?: string) => void;
  onSelectCategory: (cat: GameCategoryFilter) => void;
}

const FOOTER_CATEGORIES: GameCategoryFilter[] = [
  'Roleplay',
  'Simulator',
  'Obby',
  'Adventure',
  'Racing',
  'Survival',
  'Tycoon',
  'Action',
];

export const Footer: React.FC<FooterProps> = ({ onNavigate, onSelectCategory }) => {
  return (
    <footer className="border-t border-white/10 bg-[#0B0D12] mt-16">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <p className="font-display text-lg font-bold text-white mb-2">STREET KING GAMES</p>
          <p className="text-sm text-slate-400 leading-relaxed max-w-xs">
            Instant browser-based 3D and HTML5 arcade gaming built for desktop keyboards and Android touchscreens. Zero downloads required.
          </p>
        </div>

        <div>
          <h4 className="font-display text-sm font-bold text-white mb-3">Popular Genres</h4>
          <ul className="grid grid-cols-2 gap-y-2 gap-x-4 text-sm text-slate-400">
            {FOOTER_CATEGORIES.map((cat) => (
              <li key={cat}>
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat);
                    onNavigate({ page: 'home' }, 'catalog');
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {cat}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="font-display text-sm font-bold text-white mb-3">Community & Legal</h4>
          <ul className="space-y-2 text-sm text-slate-400">
            <li>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'leaderboard' })}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Global Leaderboard
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'about' })}
                className="hover:text-white transition-colors cursor-pointer"
              >
                About Us
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'privacy' })}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'contact' })}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Contact
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-display text-sm font-bold text-white mb-3">Platform Support</h4>
          <p className="text-sm text-slate-400 leading-relaxed">
            Every title runs directly in modern Chrome, Safari, Edge, and Android mobile browsers with hardware-accelerated WebGL and HTML5 Canvas.
          </p>
        </div>
      </div>

      <div className="border-t border-white/5 py-5 px-4 sm:px-6 lg:px-8 max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
        <span>© 2026 STREET KING GAMES. All original browser titles.</span>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'leaderboard' })}
            className="hover:text-slate-300 cursor-pointer"
          >
            Rankings
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'privacy' })}
            className="hover:text-slate-300 cursor-pointer"
          >
            Privacy
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'about' })}
            className="hover:text-slate-300 cursor-pointer"
          >
            About
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'contact' })}
            className="hover:text-slate-300 cursor-pointer"
          >
            Contact
          </button>
        </div>
      </div>
    </footer>
  );
};
