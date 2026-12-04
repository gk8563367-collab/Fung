import React from 'react';

interface AdSlotProps {
  slotId: string;
  format: 'leaderboard' | 'rectangle';
  className?: string;
}

/**
 * AdSense-ready placement container.
 * Replace `data-ad-client` and include the Google AdSense script in index.html
 * when deploying with an approved publisher account.
 */
export const AdSlot: React.FC<AdSlotProps> = ({ slotId, format, className = '' }) => {
  const isLeaderboard = format === 'leaderboard';

  return (
    <aside
      aria-label="Advertisement slot"
      data-ad-slot={slotId}
      data-ad-format={format}
      className={`w-full flex flex-col items-center justify-center ${className}`}
    >
      <div
        className={`w-full bg-[#141821] border border-white/10 rounded-xl flex flex-col items-center justify-center text-center px-4 py-3 ${
          isLeaderboard
            ? 'max-w-[970px] min-h-[72px] sm:min-h-[90px]'
            : 'max-w-[336px] min-h-[250px]'
        }`}
      >
        <span className="text-[11px] font-medium tracking-wide text-slate-500 mb-1">
          Advertisement
        </span>
        <p className="text-xs text-slate-400">
          {isLeaderboard
            ? 'Responsive Display Banner (728×90 Desktop · 320×50 Mobile)'
            : 'Responsive Medium Rectangle (300×250 AdSense Ready)'}
        </p>
      </div>
    </aside>
  );
};
