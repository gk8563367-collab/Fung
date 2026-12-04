import React, { useEffect, useState } from 'react';

export const AVATAR_PRESETS = [
  { id: 'crown-orange', label: 'Street Crown', bg: '#F97316', fg: '#0E1016' },
  { id: 'drift-helmet', label: 'Drift Helmet', bg: '#06B6D4', fg: '#0E1016' },
  { id: 'cyber-visor', label: 'Cyber Visor', bg: '#6366F1', fg: '#F8FAFC' },
  { id: 'neon-skull', label: 'Outpost Mask', bg: '#EF4444', fg: '#F8FAFC' },
  { id: 'street-ball', label: 'Court Rim', bg: '#EA580C', fg: '#F8FAFC' },
  { id: 'nitro-bolt', label: 'Nitro Bolt', bg: '#FACC15', fg: '#0E1016' },
  { id: 'pixel-knight', label: 'Obby Runner', bg: '#10B981', fg: '#0E1016' },
  { id: 'apex-wheel', label: 'Apex Rim', bg: '#3B82F6', fg: '#F8FAFC' },
  { id: 'turret-core', label: 'Sentry Core', bg: '#14B8A6', fg: '#0E1016' },
  { id: 'sky-runner', label: 'Skyline Ace', bg: '#A855F7', fg: '#F8FAFC' },
] as const;

interface PlayerAvatarProps {
  avatarId: string;
  avatarUrl?: string;
  username: string;
  size?: 'sm' | 'md' | 'lg';
}

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  avatarId,
  avatarUrl,
  username,
  size = 'md',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  const dims =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
        ? 'w-20 h-20 text-2xl'
        : 'w-10 h-10 text-sm';

  const safeUrl =
    avatarUrl && avatarUrl.startsWith('https://') && !imgError ? avatarUrl : '';

  if (safeUrl) {
    return (
      <img
        src={safeUrl}
        alt={`${username} avatar`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${dims} rounded-xl object-cover border border-white/15 shrink-0 bg-[#0E1016]`}
      />
    );
  }

  const preset = AVATAR_PRESETS.find((p) => p.id === avatarId) ?? AVATAR_PRESETS[0];
  const initials = (username || 'SK').slice(0, 2).toUpperCase();

  return (
    <div
      aria-label={`${username} profile avatar`}
      className={`${dims} rounded-xl flex items-center justify-center font-display font-bold shrink-0 border border-white/15 relative overflow-hidden`}
      style={{ backgroundColor: preset.bg, color: preset.fg }}
    >
      <svg viewBox="0 0 48 48" className="absolute inset-0 w-full h-full opacity-20">
        {avatarId === 'crown-orange' && (
          <path d="M8 34L12 16L24 24L36 16L40 34H8Z" fill="currentColor" />
        )}
        {avatarId === 'nitro-bolt' && (
          <path d="M26 6L12 26H23L21 42L36 22H25L26 6Z" fill="currentColor" />
        )}
        {avatarId !== 'crown-orange' && avatarId !== 'nitro-bolt' && (
          <circle cx="24" cy="24" r="16" fill="none" stroke="currentColor" strokeWidth="4" />
        )}
      </svg>
      <span className="relative z-10">{initials}</span>
    </div>
  );
};
