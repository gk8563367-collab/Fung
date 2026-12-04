import React, { useEffect, useRef, useState } from 'react';
import { GameSessionProps } from '../types/game';
import { soundFX } from '../utils/audio';

type Phase = 'TITLE' | 'PLAYING' | 'GAME_OVER';

interface RoofSegment {
  x: number;
  w: number;
  y: number;
  hasVent: boolean;
  ventX: number;
}

interface Drone {
  x: number;
  y: number;
  r: number;
}

interface Relic {
  x: number;
  y: number;
  taken: boolean;
}

export const RooftopRunner: React.FC<GameSessionProps> = ({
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
  const [relics, setRelics] = useState(0);

  const callbacksRef = useRef({ onScoreUpdate, onGameOver });
  callbacksRef.current = { onScoreUpdate, onGameOver };

  const gRef = useRef({
    phase: 'TITLE' as Phase,
    isPaused: false,
    speed: 310,
    score: 0,
    relics: 0,
    player: {
      x: 150,
      y: 280,
      vy: 0,
      w: 30,
      h: 52,
      jumpsLeft: 2,
      sliding: false,
      slideTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
    },
    roofs: [] as RoofSegment[],
    drones: [] as Drone[],
    relicItems: [] as Relic[],
  });

  useEffect(() => {
    soundFX.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    gRef.current.isPaused = isPaused;
  }, [isPaused]);

  const initWorld = () => {
    const g = gRef.current;
    g.speed = 315;
    g.score = 0;
    g.relics = 0;
    g.player = {
      x: 150,
      y: 280,
      vy: 0,
      w: 30,
      h: 52,
      jumpsLeft: 2,
      sliding: false,
      slideTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
    };
    g.roofs = [
      { x: 0, w: 520, y: 340, hasVent: false, ventX: 0 },
      { x: 610, w: 420, y: 320, hasVent: true, ventX: 820 },
      { x: 1120, w: 460, y: 350, hasVent: true, ventX: 1360 },
    ];
    g.drones = [{ x: 960, y: 268, r: 15 }];
    g.relicItems = [
      { x: 420, y: 285, taken: false },
      { x: 760, y: 245, taken: false },
      { x: 1220, y: 295, taken: false },
    ];
  };

  const startGame = () => {
    soundFX.click();
    initWorld();
    gRef.current.phase = 'PLAYING';
    setPhase('PLAYING');
    setScore(0);
    setRelics(0);
  };

  const triggerJump = () => {
    const p = gRef.current.player;
    if (gRef.current.phase !== 'PLAYING' || gRef.current.isPaused) return;
    if (p.jumpsLeft > 0) {
      p.vy = -560;
      p.jumpsLeft -= 1;
      p.sliding = false;
      p.slideTimer = 0;
      soundFX.jump();
    }
  };

  const triggerSlide = () => {
    const p = gRef.current.player;
    if (gRef.current.phase !== 'PLAYING' || gRef.current.isPaused) return;
    p.sliding = true;
    p.slideTimer = 0.52;
    if (p.vy < 120) p.vy = 260;
    soundFX.click();
  };

  const triggerDash = () => {
    const p = gRef.current.player;
    if (gRef.current.phase !== 'PLAYING' || gRef.current.isPaused) return;
    if (p.dashCooldown <= 0) {
      p.dashTimer = 0.25;
      p.dashCooldown = 1.6;
      p.vy = Math.min(p.vy, 0);
      soundFX.boost();
    }
  };

  useEffect(() => {
    if (restartSignal > 0) startGame();
  }, [restartSignal]);

  useEffect(() => {
    initWorld();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const handleKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'w' || k === 'arrowup') {
        e.preventDefault();
        triggerJump();
      } else if (k === 's' || k === 'arrowdown') {
        e.preventDefault();
        triggerSlide();
      } else if (k === 'shift' || k === 'e' || k === 'd' || k === 'arrowright') {
        triggerDash();
      }
    };
    window.addEventListener('keydown', handleKey);

    let last = performance.now();
    let raf = 0;
    let skyScroll = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;
      const g = gRef.current;
      const p = g.player;

      if (g.phase === 'PLAYING' && !g.isPaused) {
        g.speed = Math.min(540, g.speed + dt * 6);
        const effSpeed = p.dashTimer > 0 ? g.speed * 1.8 : g.speed;
        skyScroll += effSpeed * dt * 0.2;

        if (p.dashTimer > 0) p.dashTimer -= dt;
        if (p.dashCooldown > 0) p.dashCooldown -= dt;
        if (p.slideTimer > 0) {
          p.slideTimer -= dt;
          if (p.slideTimer <= 0) p.sliding = false;
        }

        const prevBottom = p.y;
        if (p.dashTimer <= 0) {
          p.vy += 1450 * dt;
          p.y += p.vy * dt;
        }

        // Scroll roofs
        g.roofs.forEach((r) => {
          r.x -= effSpeed * dt;
          r.ventX -= effSpeed * dt;
        });

        // Spawn next roof if needed
        const lastRoof = g.roofs[g.roofs.length - 1];
        if (lastRoof.x + lastRoof.w < 1100) {
          const gap = 85 + Math.random() * 85;
          const nextW = 320 + Math.random() * 260;
          const nextY = Math.max(250, Math.min(390, lastRoof.y + (Math.random() * 80 - 40)));
          const nextX = lastRoof.x + lastRoof.w + gap;
          const hasVent = nextW > 360 && Math.random() < 0.65;
          const ventX = nextX + nextW * 0.55;
          g.roofs.push({ x: nextX, w: nextW, y: nextY, hasVent, ventX });

          // Relic arc
          g.relicItems.push({ x: nextX - gap * 0.5, y: nextY - 82, taken: false });
          if (Math.random() < 0.6) {
            g.drones.push({ x: nextX + nextW * 0.35, y: nextY - 58, r: 14 });
          }
        }
        if (g.roofs[0].x + g.roofs[0].w < -120) g.roofs.shift();

        // Ground collision with roofs
        for (const r of g.roofs) {
          if (p.x + p.w * 0.4 > r.x && p.x - p.w * 0.4 < r.x + r.w) {
            if (prevBottom <= r.y + 8 && p.y >= r.y && p.vy >= 0) {
              p.y = r.y;
              p.vy = 0;
              p.jumpsLeft = 2;
            }
          }
          // Vent obstacle
          if (r.hasVent && p.dashTimer <= 0) {
            if (
              Math.abs(p.x - r.ventX) < 22 &&
              p.y > r.y - 34 &&
              p.y - (p.sliding ? 26 : p.h) < r.y
            ) {
              soundFX.hit();
              g.phase = 'GAME_OVER';
              setPhase('GAME_OVER');
              callbacksRef.current.onGameOver?.(Math.floor(g.score));
            }
          }
        }

        // Drones
        for (let i = g.drones.length - 1; i >= 0; i--) {
          const d = g.drones[i];
          d.x -= (effSpeed + 55) * dt;
          const pTop = p.y - (p.sliding ? 24 : p.h);
          if (
            p.dashTimer <= 0 &&
            Math.abs(p.x - d.x) < d.r + 12 &&
            pTop < d.y + d.r &&
            p.y > d.y - d.r
          ) {
            soundFX.hit();
            g.phase = 'GAME_OVER';
            setPhase('GAME_OVER');
            callbacksRef.current.onGameOver?.(Math.floor(g.score));
          }
          if (d.x < -60) g.drones.splice(i, 1);
        }

        // Relics
        for (let i = g.relicItems.length - 1; i >= 0; i--) {
          const rel = g.relicItems[i];
          rel.x -= effSpeed * dt;
          if (!rel.taken && Math.abs(p.x - rel.x) < 28 && Math.abs(p.y - 26 - rel.y) < 34) {
            rel.taken = true;
            g.relics += 1;
            g.score += 120;
            soundFX.coin();
            setRelics(g.relics);
          }
          if (rel.x < -50) g.relicItems.splice(i, 1);
        }

        // Fall off rooftop
        if (p.y > 540) {
          soundFX.hit();
          g.phase = 'GAME_OVER';
          setPhase('GAME_OVER');
          callbacksRef.current.onGameOver?.(Math.floor(g.score));
        }

        g.score += effSpeed * dt * 0.14;
        const rounded = Math.floor(g.score);
        setScore(rounded);
        callbacksRef.current.onScoreUpdate?.(rounded);
      }

      // Draw twilight dusk sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, 500);
      skyGrad.addColorStop(0, '#0f172a');
      skyGrad.addColorStop(0.6, '#1e293b');
      skyGrad.addColorStop(1, '#7c2d12');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, 800, 500);

      // Parallax city silhouettes
      ctx.fillStyle = '#141a26';
      for (let i = 0; i < 14; i++) {
        const bx = ((i * 95 - (skyScroll % 95)) + 95) % 950 - 80;
        const bh = 130 + ((i * 53) % 150);
        ctx.fillRect(bx, 500 - bh, 72, bh);
        ctx.fillStyle = '#fbbf24';
        ctx.globalAlpha = 0.22;
        for (let wy = 500 - bh + 18; wy < 460; wy += 24) {
          ctx.fillRect(bx + 12, wy, 10, 10);
          ctx.fillRect(bx + 42, wy, 10, 10);
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#141a26';
      }

      // Rooftops
      g.roofs.forEach((r) => {
        ctx.fillStyle = '#1e2430';
        ctx.fillRect(r.x, r.y, r.w, 500 - r.y);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(r.x, r.y, r.w, 5);
        if (r.hasVent) {
          ctx.fillStyle = '#475569';
          ctx.fillRect(r.ventX - 18, r.y - 34, 36, 34);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(r.ventX - 14, r.y - 26, 28, 6);
        }
      });

      // Relics
      g.relicItems.forEach((rel) => {
        if (rel.taken) return;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(rel.x, rel.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      // Drones
      g.drones.forEach((d) => {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(d.x - 6, d.y - 3, 12, 6);
      });

      // Runner silhouette
      const drawH = p.sliding ? 24 : p.h;
      ctx.fillStyle = p.dashTimer > 0 ? '#38bdf8' : '#f8fafc';
      ctx.fillRect(p.x - p.w / 2, p.y - drawH, p.w, drawH);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(p.x - p.w / 2, p.y - drawH + 8, p.w, 7);

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', handleKey);
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#0f172a] flex items-center justify-center overflow-hidden touch-game-surface">
      <canvas
        ref={canvasRef}
        width={800}
        height={500}
        onPointerDown={triggerJump}
        className="w-full h-full object-contain"
      />

      {phase === 'PLAYING' && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-4 flex items-center justify-between text-xs sm:text-sm">
            <div className="bg-[#0E1016]/85 border border-white/10 rounded-lg px-3.5 py-2 flex items-center gap-4">
              <span>
                Score: <strong className="font-mono-nums text-white">{score.toLocaleString()}</strong>
              </span>
              <span>
                Relics: <strong className="font-mono-nums text-amber-400">{relics}</strong>
              </span>
            </div>
          </div>

          {touchControlsVisible && (
            <div className="absolute inset-x-0 bottom-3 px-4 flex items-end justify-between z-20 pointer-events-none">
              <div className="flex gap-2 pointer-events-auto">
                <button
                  type="button"
                  onPointerDown={triggerSlide}
                  className="px-5 h-14 rounded-xl bg-[#0E1016]/85 border border-white/20 text-white font-display font-bold active:bg-[#F97316]"
                >
                  SLIDE
                </button>
                <button
                  type="button"
                  onPointerDown={triggerDash}
                  className="px-5 h-14 rounded-xl bg-cyan-500 text-slate-950 font-display font-bold active:scale-95"
                >
                  DASH
                </button>
              </div>
              <button
                type="button"
                onPointerDown={triggerJump}
                className="pointer-events-auto px-6 h-14 rounded-xl bg-[#F97316] text-white font-display font-bold active:scale-95"
              >
                JUMP
              </button>
            </div>
          )}
        </>
      )}

      {phase === 'TITLE' && (
        <div className="absolute inset-0 bg-[#0E1016]/80 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center">
            <p className="text-xs font-medium text-[#F97316] mb-1">HTML5 Parkour Adventure</p>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">
              Shadow Rooftop Runner
            </h3>
            <p className="text-sm text-slate-300 mb-5">
              Sprint across twilight city rooftops, double-jump gaps, slide under patrol drones, and dash through hazards.
            </p>
            <div className="text-xs text-slate-400 mb-5">
              Space / W / Up to Double Jump · S / Down to Slide · Shift to Air Dash
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold transition-colors cursor-pointer"
            >
              Start Run
            </button>
          </div>
        </div>
      )}

      {phase === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0E1016]/85 flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center">
            <p className="text-xs font-medium text-rose-400 mb-1">Run Ended</p>
            <h3 className="font-display text-2xl font-bold text-white mb-3">Down on the Skyline</h3>
            <div className="bg-[#0E1016] border border-white/10 rounded-lg py-3 px-4 mb-5">
              <div className="text-xs text-slate-400">Final Score ({relics} Relics)</div>
              <div className="font-mono-nums text-3xl font-bold text-[#F97316]">{score.toLocaleString()}</div>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold transition-colors cursor-pointer"
            >
              Run Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
