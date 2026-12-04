import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface StaticPageProps {
  onBackHome: () => void;
}

export const AboutPage: React.FC<StaticPageProps> = ({ onBackHome }) => {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <button
        type="button"
        onClick={onBackHome}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Games
      </button>

      <section className="bg-[#161A23] border border-white/10 rounded-2xl p-6 sm:p-10 space-y-6">
        <div>
          <p className="text-xs font-semibold text-[#F97316] mb-2">About Us</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white text-balance">
            Built for Instant Browser Play on Desktop and Android
          </h1>
        </div>

        <p className="text-slate-300 leading-relaxed">
          STREET KING GAMES is an independent HTML5 and Three.js browser gaming portal designed around one promise: every title on the front page launches instantly and plays smoothly without app store installs, paywalls, or dead links.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-4 border-t border-white/10">
          <div className="bg-[#0E1016] border border-white/5 rounded-xl p-4">
            <h2 className="font-display text-lg font-bold text-white mb-1">Original 3D & 2D Engines</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              From WebGL 3D street racing and open-world cruising to precision HTML5 puzzle and sports physics.
            </p>
          </div>
          <div className="bg-[#0E1016] border border-white/5 rounded-xl p-4">
            <h2 className="font-display text-lg font-bold text-white mb-1">Android Touch Ready</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Every game adapts cleanly to mobile viewports with responsive on-screen touch pads and gesture controls.
            </p>
          </div>
          <div className="bg-[#0E1016] border border-white/5 rounded-xl p-4">
            <h2 className="font-display text-lg font-bold text-white mb-1">Modular Catalog</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Architected with a clean game registry so new original titles can be added cleanly across all eight genres.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
};
