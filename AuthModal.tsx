import React, { useState } from 'react';
import { X } from 'lucide-react';
import { AuthResponse, loginPlayer, registerPlayer } from '../utils/api';
import { AVATAR_PRESETS, PlayerAvatar } from './PlayerAvatar';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onSuccess: (auth: AuthResponse) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [avatarId, setAvatarId] = useState<string>('crown-orange');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await loginPlayer({ identifier, password });
        onSuccess(res);
      } else {
        const res = await registerPlayer({ username, email, password, avatarId });
        onSuccess(res);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Player account authentication"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-[#161A23] border border-white/10 rounded-2xl p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 w-9 h-9 rounded-lg bg-[#0E1016] border border-white/10 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <p className="text-xs font-semibold text-[#F97316] mb-1">STREET KING GAMES</p>
        <h2 className="font-display text-2xl font-bold text-white mb-4">
          {mode === 'login' ? 'Player Sign In' : 'Create Player Account'}
        </h2>

        {/* Segmented Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#0E1016] rounded-lg border border-white/10 mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-[#F97316] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-[#F97316] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'login' ? (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="auth-id">
                Username or Email
              </label>
              <input
                id="auth-id"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="street_ace or you@example.com"
                className="w-full h-11 px-3.5 rounded-lg bg-[#0E1016] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="auth-user">
                  Username (3–20 letters, numbers, underscores)
                </label>
                <input
                  id="auth-user"
                  type="text"
                  required
                  minLength={3}
                  maxLength={20}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="StreetKing_99"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#0E1016] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="auth-email">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="player@example.com"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#0E1016] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-300 mb-2">
                  Choose Avatar Emblem
                </span>
                <div className="grid grid-cols-5 gap-2">
                  {AVATAR_PRESETS.slice(0, 5).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setAvatarId(preset.id)}
                      className={`p-1.5 rounded-xl border flex items-center justify-center cursor-pointer ${
                        avatarId === preset.id
                          ? 'border-[#F97316] bg-[#F97316]/15'
                          : 'border-white/10 bg-[#0E1016]'
                      }`}
                    >
                      <PlayerAvatar avatarId={preset.id} username={username || 'SK'} size="sm" />
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="auth-pass">
              Password
            </label>
            <input
              id="auth-pass"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full h-11 px-3.5 rounded-lg bg-[#0E1016] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] disabled:opacity-50 text-white font-display font-bold text-sm transition-colors cursor-pointer"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In & Sync Progress'
                : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
};
