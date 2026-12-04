import React, { useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import { GameDefinition } from '../types/game';

interface GameThumbnailProps {
  game: GameDefinition;
  className?: string;
}

export const GameThumbnail: React.FC<GameThumbnailProps> = ({ game, className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (game.customCover === 'neon-breakaway') {
    return (
      <div className={`relative w-full h-full bg-[#0B111E] overflow-hidden ${className}`}>
        <svg viewBox="0 0 400 225" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="nbBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="100%" stopColor="#091d1c" />
            </linearGradient>
          </defs>
          <rect width="400" height="225" fill="url(#nbBg)" />
          <g>
            {[0, 1, 2, 3, 4, 5].map((col) => (
              <rect key={`r1-${col}`} x={36 + col * 56} y={34} width={48} height={14} rx={3} fill="#F97316" />
            ))}
            {[0, 1, 2, 3, 4, 5].map((col) => (
              <rect key={`r2-${col}`} x={36 + col * 56} y={54} width={48} height={14} rx={3} fill="#F59E0B" />
            ))}
            {[0, 1, 3, 4, 5].map((col) => (
              <rect key={`r3-${col}`} x={36 + col * 56} y={74} width={48} height={14} rx={3} fill="#10B981" />
            ))}
            {[0, 2, 3, 5].map((col) => (
              <rect key={`r4-${col}`} x={36 + col * 56} y={94} width={48} height={14} rx={3} fill="#06B6D4" />
            ))}
          </g>
          <line x1="205" y1="184" x2="176" y2="116" stroke="#38BDF8" strokeWidth="2" strokeDasharray="4 4" />
          <circle cx="176" cy="116" r="8" fill="#F8FAFC" />
          <rect x="148" y="186" width="104" height="12" rx="6" fill="#F8FAFC" />
          <rect x="148" y="186" width="16" height="12" rx="4" fill="#F97316" />
          <rect x="236" y="186" width="16" height="12" rx="4" fill="#F97316" />
        </svg>
      </div>
    );
  }

  if (game.customCover === 'circuit-grid') {
    return (
      <div className={`relative w-full h-full bg-[#111520] overflow-hidden ${className}`}>
        <svg viewBox="0 0 400 225" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <rect width="400" height="225" fill="#111520" />
          <g stroke="rgba(255,255,255,0.06)" strokeWidth="1">
            {[80, 140, 200, 260, 320].map((x) => (
              <line key={x} x1={x} y1="20" x2={x} y2="205" />
            ))}
            {[50, 112, 174].map((y) => (
              <line key={y} x1="60" y1={y} x2="340" y2={y} />
            ))}
          </g>
          <path
            d="M200 112 L200 50 L290 50 M200 112 L110 112 L110 174 M200 112 L290 112 L290 174"
            fill="none"
            stroke="#F97316"
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M110 50 L140 50 L140 80" fill="none" stroke="#475569" strokeWidth="8" strokeLinecap="round" />
          <circle cx="200" cy="112" r="20" fill="#F97316" />
          <circle cx="200" cy="112" r="9" fill="#FEF3C7" />
          <circle cx="290" cy="50" r="12" fill="#FACC15" />
          <circle cx="110" cy="174" r="12" fill="#FACC15" />
          <circle cx="290" cy="174" r="12" fill="#FACC15" />
          <circle cx="110" cy="50" r="12" fill="#1E293B" stroke="#64748B" strokeWidth="3" />
        </svg>
      </div>
    );
  }

  if (game.customCover === 'skyline-obby') {
    return (
      <div className={`relative w-full h-full bg-[#0B1324] overflow-hidden ${className}`}>
        <svg viewBox="0 0 400 225" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="obbySky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
          </defs>
          <rect width="400" height="225" fill="url(#obbySky)" />
          <rect x="35" y="130" width="38" height="95" fill="#162032" />
          <rect x="315" y="110" width="48" height="115" fill="#162032" />
          {/* Floating sky pads */}
          <rect x="44" y="158" width="76" height="16" rx="4" fill="#10B981" />
          <rect x="148" y="128" width="72" height="16" rx="4" fill="#06B6D4" />
          <rect x="242" y="96" width="66" height="16" rx="4" fill="#F59E0B" />
          <rect x="310" y="64" width="68" height="16" rx="4" fill="#FACC15" />
          {/* Sweeper beam */}
          <line x1="150" y1="120" x2="218" y2="120" stroke="#EF4444" strokeWidth="5" strokeLinecap="round" />
          {/* Runner jumping */}
          <rect x="174" y="84" width="18" height="24" rx="3" fill="#F97316" />
          <rect x="176" y="68" width="14" height="14" rx="3" fill="#E2E8F0" />
          <rect x="180" y="72" width="10" height="5" fill="#38BDF8" />
        </svg>
      </div>
    );
  }

  if (game.customCover === 'street-empire') {
    return (
      <div className={`relative w-full h-full bg-[#101824] overflow-hidden ${className}`}>
        <svg viewBox="0 0 400 225" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <rect width="400" height="225" fill="#101824" />
          {/* Growth bars & buildings */}
          <rect x="46" y="138" width="52" height="58" rx="4" fill="#1E293B" stroke="#334155" />
          <rect x="114" y="108" width="56" height="88" rx="4" fill="#1E293B" stroke="#334155" />
          <rect x="186" y="78" width="62" height="118" rx="4" fill="#1E293B" stroke="#F97316" strokeWidth="2" />
          <rect x="266" y="48" width="72" height="148" rx="4" fill="#1E293B" stroke="#10B981" strokeWidth="2" />
          <path d="M56 122 L140 92 L214 60 L302 28" fill="none" stroke="#10B981" strokeWidth="4" strokeLinecap="round" />
          <circle cx="302" cy="28" r="10" fill="#FACC15" />
          <circle cx="214" cy="60" r="7" fill="#F97316" />
        </svg>
      </div>
    );
  }

  if (game.customCover === 'drift-mechanic') {
    return (
      <div className={`relative w-full h-full bg-[#131720] overflow-hidden ${className}`}>
        <svg viewBox="0 0 400 225" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <rect width="400" height="225" fill="#131720" />
          {/* Dyno curve */}
          <path d="M40 185 Q140 165 215 95 T360 48" fill="none" stroke="#F97316" strokeWidth="5" strokeLinecap="round" />
          <path d="M40 192 Q155 182 230 128 T360 88" fill="none" stroke="#06B6D4" strokeWidth="3" strokeDasharray="6 6" />
          {/* Tachometer gauge */}
          <circle cx="122" cy="96" r="46" fill="#0E1016" stroke="#334155" strokeWidth="5" />
          <path d="M88 120 A40 40 0 1 1 156 120" fill="none" stroke="#F97316" strokeWidth="5" strokeLinecap="round" />
          <line x1="122" y1="96" x2="148" y2="72" stroke="#F8FAFC" strokeWidth="4" strokeLinecap="round" />
          <circle cx="122" cy="96" r="6" fill="#F97316" />
        </svg>
      </div>
    );
  }

  if (game.customCover === 'wasteland-survival') {
    return (
      <div className={`relative w-full h-full bg-[#151821] overflow-hidden ${className}`}>
        <svg viewBox="0 0 400 225" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <rect width="400" height="225" fill="#151821" />
          <rect x="64" y="34" width="272" height="157" rx="8" fill="none" stroke="#F97316" strokeOpacity="0.28" strokeWidth="3" />
          {/* Sentry Core */}
          <circle cx="200" cy="112" r="24" fill="#334155" />
          <circle cx="200" cy="112" r="11" fill="#F97316" />
          {/* Laser bolts */}
          <line x1="200" y1="112" x2="300" y2="68" stroke="#38BDF8" strokeWidth="3" />
          <line x1="200" y1="112" x2="105" y2="152" stroke="#38BDF8" strokeWidth="3" />
          {/* Raiders & Scrap */}
          <circle cx="305" cy="66" r="10" fill="#EF4444" />
          <circle cx="102" cy="154" r="10" fill="#EF4444" />
          <rect x="116" y="64" width="16" height="16" rx="2" fill="#F59E0B" />
          <rect x="274" y="142" width="16" height="16" rx="2" fill="#10B981" />
        </svg>
      </div>
    );
  }

  if (game.coverImage && !imgFailed) {
    return (
      <img
        src={game.coverImage}
        alt={`${game.title} — ${game.category} browser game artwork`}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setImgFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#161A23] to-[#0E1016] ${className}`}
    >
      <Gamepad2 className="w-9 h-9 text-[#F97316] mb-2" />
      <span className="font-display font-bold text-sm text-white">{game.title}</span>
    </div>
  );
};
