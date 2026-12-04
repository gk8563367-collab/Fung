import React, { useEffect, useRef, useState } from 'react';
import { GameSessionProps } from '../types/game';
import { soundFX } from '../utils/audio';

type Phase = 'TITLE' | 'PLAYING' | 'GAME_OVER';

interface Enemy {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  r: number;
  color: string;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export const CyberTurret: React.FC<GameSessionProps> = ({
  muted,
  touchControlsVisible,
  restartSignal,
  isPaused,
  onScoreUpdate,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>('TITLE');
  const [score, setScore] = useState(0);
  const [hp, setHp] = useState(100);
  const [wave, setWave] = useState(1);

  const callbacksRef = useRef({ onScoreUpdate, onGameOver });
  callbacksRef.current = { onScoreUpdate, onGameOver };

  const gRef = useRef({
    phase: 'TITLE' as Phase,
    isPaused: false,
    score: 0,
    wave: 1,
    spawnRemaining: 8,
    spawnTimer: 0,
    fireTimer: 0,
    player: { x: 400, y: 250, hp: 100, aimX: 500, aimY: 250, dashCd: 0, invuln: 0 },
    keys: { w: false, a: false, s: false, d: false },
    touchDir: { x: 0, y: 0 },
    enemies: [] as Enemy[],
    bullets: [] as Bullet[],
    sparks: [] as Spark[],
  });

  useEffect(() => {
    soundFX.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    gRef.current.isPaused = isPaused;
  }, [isPaused]);

  const startGame = () => {
    soundFX.click();
    const g = gRef.current;
    g.phase = 'PLAYING';
    g.score = 0;
    g.wave = 1;
    g.spawnRemaining = 8;
    g.spawnTimer = 0.5;
    g.player = { x: 400, y: 250, hp: 100, aimX: 520, aimY: 250, dashCd: 0, invuln: 0 };
    g.enemies = [];
    g.bullets = [];
    g.sparks = [];
    setPhase('PLAYING');
    setScore(0);
    setHp(100);
    setWave(1);
  };

  const triggerDash = () => {
    const g = gRef.current;
    if (g.phase !== 'PLAYING' || g.player.dashCd > 0) return;
    const dx = (g.keys.d ? 1 : 0) - (g.keys.a ? 1 : 0) + g.touchDir.x;
    const dy = (g.keys.s ? 1 : 0) - (g.keys.w ? 1 : 0) + g.touchDir.y;
    const len = Math.hypot(dx, dy) || 1;
    g.player.x = Math.max(24, Math.min(776, g.player.x + (dx / len) * 90));
    g.player.y = Math.max(24, Math.min(476, g.player.y + (dy / len) * 90));
    g.player.dashCd = 1.5;
    g.player.invuln = 0.4;
    soundFX.boost();
  };

  useEffect(() => {
    if (restartSignal > 0) startGame();
  }, [restartSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') gRef.current.keys.w = true;
      if (k === 's' || k === 'arrowdown') gRef.current.keys.s = true;
      if (k === 'a' || k === 'arrowleft') gRef.current.keys.a = true;
      if (k === 'd' || k === 'arrowright') gRef.current.keys.d = true;
      if (k === ' ') triggerDash();
    };
    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') gRef.current.keys.w = false;
      if (k === 's' || k === 'arrowdown') gRef.current.keys.s = false;
      if (k === 'a' || k === 'arrowleft') gRef.current.keys.a = false;
      if (k === 'd' || k === 'arrowright') gRef.current.keys.d = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;
      const g = gRef.current;
      const p = g.player;

      if (g.phase === 'PLAYING' && !g.isPaused) {
        if (p.dashCd > 0) p.dashCd -= dt;
        if (p.invuln > 0) p.invuln -= dt;

        let mx = (g.keys.d ? 1 : 0) - (g.keys.a ? 1 : 0) + g.touchDir.x;
        let my = (g.keys.s ? 1 : 0) - (g.keys.w ? 1 : 0) + g.touchDir.y;
        const mLen = Math.hypot(mx, my);
        if (mLen > 0) {
          mx /= mLen;
          my /= mLen;
          p.x = Math.max(24, Math.min(776, p.x + mx * 225 * dt));
          p.y = Math.max(24, Math.min(476, p.y + my * 225 * dt));
        }

        // Spawn wave enemies
        if (g.spawnRemaining > 0) {
          g.spawnTimer -= dt;
          if (g.spawnTimer <= 0) {
            g.spawnTimer = Math.max(0.35, 1.05 - g.wave * 0.08);
            g.spawnRemaining -= 1;
            const side = Math.floor(Math.random() * 4);
            let ex = 0;
            let ey = 0;
            if (side === 0) {
              ex = Math.random() * 800;
              ey = -20;
            } else if (side === 1) {
              ex = 820;
              ey = Math.random() * 500;
            } else if (side === 2) {
              ex = Math.random() * 800;
              ey = 520;
            } else {
              ex = -20;
              ey = Math.random() * 500;
            }
            const heavy = g.wave >= 2 && Math.random() < 0.25;
            g.enemies.push({
              x: ex,
              y: ey,
              hp: heavy ? 3 + Math.floor(g.wave / 2) : 1 + Math.floor(g.wave / 3),
              maxHp: heavy ? 3 + Math.floor(g.wave / 2) : 1 + Math.floor(g.wave / 3),
              speed: heavy ? 72 + g.wave * 4 : 105 + g.wave * 7,
              r: heavy ? 18 : 13,
              color: heavy ? '#f97316' : '#ef4444',
            });
          }
        } else if (g.enemies.length === 0) {
          g.wave += 1;
          g.spawnRemaining = 7 + g.wave * 3;
          p.hp = Math.min(100, p.hp + 15);
          setWave(g.wave);
          setHp(p.hp);
          soundFX.win();
        }

        // Auto-target nearest enemy when on touch/idle, or shoot toward mouse aim
        g.fireTimer -= dt;
        if (g.fireTimer <= 0 && g.enemies.length > 0) {
          g.fireTimer = 0.2;
          let targetX = p.aimX;
          let targetY = p.aimY;
          if (touchControlsVisible) {
            let bestDist = Infinity;
            g.enemies.forEach((en) => {
              const d = Math.hypot(en.x - p.x, en.y - p.y);
              if (d < bestDist) {
                bestDist = d;
                targetX = en.x;
                targetY = en.y;
              }
            });
          }
          const ang = Math.atan2(targetY - p.y, targetX - p.x);
          g.bullets.push({
            x: p.x + Math.cos(ang) * 16,
            y: p.y + Math.sin(ang) * 16,
            vx: Math.cos(ang) * 560,
            vy: Math.sin(ang) * 560,
          });
          soundFX.laser();
        }

        // Bullets
        for (let i = g.bullets.length - 1; i >= 0; i--) {
          const b = g.bullets[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x < -10 || b.x > 810 || b.y < -10 || b.y > 510) {
            g.bullets.splice(i, 1);
            continue;
          }
          for (let j = g.enemies.length - 1; j >= 0; j--) {
            const en = g.enemies[j];
            if (Math.hypot(b.x - en.x, b.y - en.y) < en.r + 5) {
              g.bullets.splice(i, 1);
              en.hp -= 1;
              if (en.hp <= 0) {
                for (let k = 0; k < 7; k++) {
                  const a = Math.random() * Math.PI * 2;
                  g.sparks.push({
                    x: en.x,
                    y: en.y,
                    vx: Math.cos(a) * 140,
                    vy: Math.sin(a) * 140,
                    life: 0.35,
                    color: en.color,
                  });
                }
                g.enemies.splice(j, 1);
                g.score += 100;
                soundFX.bounce();
                setScore(g.score);
                callbacksRef.current.onScoreUpdate?.(g.score);
              }
              break;
            }
          }
        }

        // Enemies move toward player
        for (let i = g.enemies.length - 1; i >= 0; i--) {
          const en = g.enemies[i];
          const ang = Math.atan2(p.y - en.y, p.x - en.x);
          en.x += Math.cos(ang) * en.speed * dt;
          en.y += Math.sin(ang) * en.speed * dt;

          if (p.invuln <= 0 && Math.hypot(en.x - p.x, en.y - p.y) < en.r + 14) {
            p.hp = Math.max(0, p.hp - 20);
            p.invuln = 0.7;
            setHp(p.hp);
            soundFX.hit();
            g.enemies.splice(i, 1);
            if (p.hp <= 0) {
              g.phase = 'GAME_OVER';
              setPhase('GAME_OVER');
              callbacksRef.current.onGameOver?.(g.score);
            }
          }
        }
      }

      for (let i = g.sparks.length - 1; i >= 0; i--) {
        const s = g.sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
        if (s.life <= 0) g.sparks.splice(i, 1);
      }

      // Render arena
      ctx.fillStyle = '#0e1016';
      ctx.fillRect(0, 0, 800, 500);
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= 800; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 500);
        ctx.stroke();
      }
      for (let y = 0; y <= 500; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(800, y);
        ctx.stroke();
      }

      // Enemies
      g.enemies.forEach((en) => {
        ctx.fillStyle = en.color;
        ctx.beginPath();
        ctx.arc(en.x, en.y, en.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0e1016';
        ctx.beginPath();
        ctx.arc(en.x, en.y, en.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      });

      // Bullets
      ctx.fillStyle = '#38bdf8';
      g.bullets.forEach((b) => {
        ctx.beginPath();
        ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Player turret
      const aimAngle = Math.atan2(p.aimY - p.y, p.aimX - p.x);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(aimAngle);
      ctx.fillStyle = p.invuln > 0 ? '#94a3b8' : '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.fillRect(4, -4, 18, 8);
      ctx.restore();

      g.sparks.forEach((s) => {
        ctx.fillStyle = s.color;
        ctx.globalAlpha = Math.max(0, s.life * 2.5);
        ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
      });
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [touchControlsVisible]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    gRef.current.player.aimX = ((e.clientX - rect.left) / rect.width) * 800;
    gRef.current.player.aimY = ((e.clientY - rect.top) / rect.height) * 500;
  };

  return (
    <div className="relative w-full h-full bg-[#0e1016] flex items-center justify-center overflow-hidden touch-game-surface">
      <canvas
        ref={canvasRef}
        width={800}
        height={500}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerMove}
        className="w-full h-full object-contain cursor-crosshair"
      />

      {phase === 'PLAYING' && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-4 flex items-center justify-between text-xs sm:text-sm">
            <div className="bg-[#0E1016]/85 border border-white/10 rounded-lg px-3.5 py-2 flex items-center gap-4">
              <span>
                Score: <strong className="font-mono-nums text-white">{score.toLocaleString()}</strong>
              </span>
              <span>
                Wave: <strong className="font-mono-nums text-[#F97316]">{wave}</strong>
              </span>
            </div>
            <div className="bg-[#0E1016]/85 border border-white/10 rounded-lg px-3.5 py-2">
              Hull: <strong className="font-mono-nums text-emerald-400">{hp}%</strong>
            </div>
          </div>

          {touchControlsVisible && (
            <div className="absolute inset-x-0 bottom-3 px-4 flex items-end justify-between z-20 pointer-events-none">
              <div className="grid grid-cols-3 gap-1.5 pointer-events-auto">
                <div />
                <button
                  type="button"
                  onPointerDown={() => (gRef.current.touchDir.y = -1)}
                  onPointerUp={() => (gRef.current.touchDir.y = 0)}
                  className="w-12 h-12 rounded-lg bg-[#0E1016]/85 border border-white/20 text-white font-bold"
                >
                  U
                </button>
                <div />
                <button
                  type="button"
                  onPointerDown={() => (gRef.current.touchDir.x = -1)}
                  onPointerUp={() => (gRef.current.touchDir.x = 0)}
                  className="w-12 h-12 rounded-lg bg-[#0E1016]/85 border border-white/20 text-white font-bold"
                >
                  L
                </button>
                <button
                  type="button"
                  onPointerDown={() => (gRef.current.touchDir.y = 1)}
                  onPointerUp={() => (gRef.current.touchDir.y = 0)}
                  className="w-12 h-12 rounded-lg bg-[#0E1016]/85 border border-white/20 text-white font-bold"
                >
                  D
                </button>
                <button
                  type="button"
                  onPointerDown={() => (gRef.current.touchDir.x = 1)}
                  onPointerUp={() => (gRef.current.touchDir.x = 0)}
                  className="w-12 h-12 rounded-lg bg-[#0E1016]/85 border border-white/20 text-white font-bold"
                >
                  R
                </button>
              </div>
              <button
                type="button"
                onPointerDown={triggerDash}
                className="pointer-events-auto px-5 h-14 rounded-xl bg-[#F97316] text-white font-display font-bold active:scale-95"
              >
                DASH
              </button>
            </div>
          )}
        </>
      )}

      {phase === 'TITLE' && (
        <div className="absolute inset-0 bg-[#0E1016]/80 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center">
            <p className="text-xs font-medium text-[#F97316] mb-1">HTML5 Action Arena</p>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">
              Cyber Turret Defense
            </h3>
            <p className="text-sm text-slate-300 mb-5">
              Survive relentless waves of rogue drones in an urban security courtyard. Auto-fire tracks your cursor or nearest threat on mobile.
            </p>
            <div className="text-xs text-slate-400 mb-5">
              Move with WASD or Arrow Keys · Mouse to Aim · Spacebar to Dash
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold transition-colors cursor-pointer"
            >
              Deploy Turret
            </button>
          </div>
        </div>
      )}

      {phase === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0E1016]/85 flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center">
            <p className="text-xs font-medium text-rose-400 mb-1">Wave {wave} Overrun</p>
            <h3 className="font-display text-2xl font-bold text-white mb-3">Turret Offline</h3>
            <div className="bg-[#0E1016] border border-white/10 rounded-lg py-3 px-4 mb-5">
              <div className="text-xs text-slate-400">Final Score</div>
              <div className="font-mono-nums text-3xl font-bold text-[#F97316]">{score.toLocaleString()}</div>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold transition-colors cursor-pointer"
            >
              Redeploy
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
