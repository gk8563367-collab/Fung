import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface StaticPageProps {
  onBackHome: () => void;
}

export const PrivacyPage: React.FC<StaticPageProps> = ({ onBackHome }) => {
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

      <article className="bg-[#161A23] border border-white/10 rounded-2xl p-6 sm:p-10 space-y-6 text-sm text-slate-300 leading-relaxed">
        <div>
          <p className="text-xs font-semibold text-[#F97316] mb-2">Legal Information</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">Privacy Policy</h1>
          <p className="text-xs text-slate-500 mt-2">Effective Date: December 1, 2026</p>
        </div>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-white">1. Local Browser Storage</h2>
          <p>
            STREET KING GAMES stores your personal high scores, liked titles, sound preferences, and local play history directly inside your browser via <code className="text-slate-200">localStorage</code>. We do not require account registration or collect passwords to play games.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-white">2. Advertising & Google AdSense</h2>
          <p>
            This portal includes designated advertising placements designed for Google AdSense. When enabled in production, third-party vendors, including Google, may use cookies to serve ads based on prior visits to this website or other websites on the internet. Users may opt out of personalized advertising by visiting Google Ads Settings.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-white">3. Contact Form Submissions</h2>
          <p>
            If you submit a message through our Contact page, the information you provide (name, email, and message) is used solely to respond to your inquiry or game feedback.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-white">4. Children’s Privacy</h2>
          <p>
            Our browser games are family-friendly and do not knowingly collect personally identifiable information from children under 13.
          </p>
        </section>
      </article>
    </main>
  );
};
