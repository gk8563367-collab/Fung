import React, { useEffect, useRef, useState } from 'react';
import { GameSessionProps } from '../types/game';
import { soundFX } from '../utils/audio';

type Phase = 'TITLE' | 'PLAYING' | 'GAME_OVER';

interface ScrapCrate {
  x: number;
  y: number;
  kind: 'scrap' | 'medkit';
}

interface Raider {
  x: number;
  y: number;
  hp: number;
  speed: number;
  r: number;
}

interface Bolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export const WastelandSurvival: React.FC<GameSessionProps> = ({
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
  const [scrap, setScrap] = useState(0);
  const [hp, setHp] = useState(100);
  const [nightCount, setNightCount] = useState(1);

  const callbacksRef = useRef({ onScoreUpdate, onGameOver });
  callbacksRef.current = { onScoreUpdate, onGameOver };

  const gRef = useRef({
    phase: 'TITLE' as Phase,
    isPaused: false,
    score: 0,
    scrap: 0,
    night: 1,
    nightTimer: 22,
    player: { x: 400, y: 250, hp: 100, aimX: 500, aimY: 250, invuln: 0 },
    turretLevel: 1,
    turretCd: 0,
    fireCd: 0,
    spawnCd: 0.8,
    keys: { w: false, a: false, s: false, d: false },
    touchDir: { x: 0, y: 0 },
    crates: [] as ScrapCrate[],
    raiders: [] as Raider[],
    bolts: [] as Bolt[],
  });

  useEffect(() => {
    soundFX.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    gRef.current.isPaused = isPaused;
  }, [isPaused]);

  const spawnCrates = () => {
    const g = gRef.current;
    while (g.crates.length < 4) {
      g.crates.push({
        x: 70 + Math.random() * 660,
        y: 70 + Math.random() * 360,
        kind: Math.random() < 0.25 ? 'medkit' : 'scrap',
      });
    }
  };

  const startGame = () => {
    soundFX.click();
    const g = gRef.current;
    g.phase = 'PLAYING';
    g.score = 0;
    g.scrap = 10;
    g.night = 1;
    g.nightTimer = 22;
    g.turretLevel = 1;
    g.player = { x: 400, y: 250, hp: 100, aimX: 520, aimY: 250, invuln: 0 };
    g.crates = [];
    g.raiders = [];
    g.bolts = [];
    spawnCrates();
    setPhase('PLAYING');
    setScore(0);
    setScrap(10);
    setHp(100);
    setNightCount(1);
  };

  const upgradeOutpost = () => {
    const g = gRef.current;
    const cost = g.turretLevel * 20;
    if (g.phase !== 'PLAYING' || g.scrap < cost) return;
    g.scrap -= cost;
    g.turretLevel += 1;
    g.player.hp = Math.min(100, g.player.hp + 20);
    setScrap(g.scrap);
    setHp(g.player.hp);
    soundFX.win();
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
      if (k === 'e') upgradeOutpost();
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
        if (p.invuln > 0) p.invuln -= dt;

        let mx = (g.keys.d ? 1 : 0) - (g.keys.a ? 1 : 0) + g.touchDir.x;
        let my = (g.keys.s ? 1 : 0) - (g.keys.w ? 1 : 0) + g.touchDir.y;
        const len = Math.hypot(mx, my);
        if (len > 0) {
          mx /= len;
          my /= len;
          p.x = Math.max(24, Math.min(776, p.x + mx * 210 * dt));
          p.y = Math.max(24, Math.min(476, p.y + my * 210 * dt));
        }

        // Night survival progression
        g.nightTimer -= dt;
        if (g.nightTimer <= 0) {
          g.night += 1;
          g.nightTimer = 22;
          g.score += 250;
          setNightCount(g.night);
          soundFX.win();
          spawnCrates();
        }

        // Collect scrap & medkits
        for (let i = g.crates.length - 1; i >= 0; i--) {
          const c = g.crates[i];
          if (Math.hypot(p.x - c.x, p.y - c.y) < 26) {
            if (c.kind === 'scrap') {
              g.scrap += 10;
              g.score += 50;
              setScrap(g.scrap);
            } else {
              p.hp = Math.min(100, p.hp + 25);
              g.score += 40;
              setHp(p.hp);
            }
            soundFX.coin();
            g.crates.splice(i, 1);
            spawnCrates();
          }
        }

        // Spawn raiders
        g.spawnCd -= dt;
        if (g.spawnCd <= 0) {
          g.spawnCd = Math.max(0.45, 1.35 - g.night * 0.1);
          const edge = Math.floor(Math.random() * 4);
          let rx = 0;
          let ry = 0;
          if (edge === 0) { rx = Math.random() * 800; ry = -16; }
          else if (edge === 1) { rx = 816; ry = Math.random() * 500; }
          else if (edge === 2) { rx = Math.random() * 800; ry = 516; }
          else { rx = -16; ry = Math.random() * 500; }
          g.raiders.push({
            x: rx,
            y: ry,
            hp: 1 + Math.floor(g.night / 2),
            speed: 78 + g.night * 8,
            r: 13,
          });
        }

        // Player auto-blaster + Outpost center sentry turret
        g.fireCd -= dt;
        if (g.fireCd <= 0 && g.raiders.length > 0) {
          g.fireCd = 0.28;
          let target = g.raiders[0];
          let minDist = Infinity;
          for (const r of g.raiders) {
            const d = Math.hypot(r.x - p.x, r.y - p.y);
            if (d < minDist) {
              minDist = d;
              target = r;
            }
          }
          const ang = Math.atan2(target.y - p.y, target.x - p.x);
          g.bolts.push({
            x: p.x,
            y: p.y,
            vx: Math.cos(ang) * 480,
            vy: Math.sin(ang) * 480,
          });
          soundFX.laser();
        }

        g.turretCd -= dt;
        if (g.turretCd <= 0 && g.raiders.length > 0) {
          g.turretCd = Math.max(0.25, 0.9 - g.turretLevel * 0.12);
          const target = g.raiders[0];
          const ang = Math.atan2(target.y - 250, target.x - 400);
          g.bolts.push({
            x: 400,
            y: 250,
            vx: Math.cos(ang) * 520,
            vy: Math.sin(ang) * 520,
          });
        }

        // Bolts
        for (let i = g.bolts.length - 1; i >= 0; i--) {
          const b = g.bolts[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x < -20 || b.x > 820 || b.y < -20 || b.y > 520) {
            g.bolts.splice(i, 1);
            continue;
          }
          for (let j = g.raiders.length - 1; j >= 0; j--) {
            const r = g.raiders[j];
            if (Math.hypot(b.x - r.x, b.y - r.y) < r.r + 5) {
              g.bolts.splice(i, 1);
              r.hp -= 1;
              if (r.hp <= 0) {
                g.raiders.splice(j, 1);
                g.score += 80;
                g.scrap += 3;
                setScrap(g.scrap);
                soundFX.bounce();
              }
              break;
            }
          }
        }

        // Raiders chase player
        for (let i = g.raiders.length - 1; i >= 0; i--) {
          const r = g.raiders[i];
          const ang = Math.atan2(p.y - r.y, p.x - r.x);
          r.x += Math.cos(ang) * r.speed * dt;
          r.y += Math.sin(ang) * r.speed * dt;
          if (p.invuln <= 0 && Math.hypot(r.x - p.x, r.y - p.y) < r.r + 14) {
            p.hp = Math.max(0, p.hp - 18);
            p.invuln = 0.65;
            setHp(p.hp);
            soundFX.hit();
            g.raiders.splice(i, 1);
            if (p.hp <= 0) {
              g.phase = 'GAME_OVER';
              setPhase('GAME_OVER');
              callbacksRef.current.onGameOver?.(Math.floor(g.score));
            }
          }
        }

        g.score += dt * 12;
        const rounded = Math.floor(g.score);
        setScore(rounded);
        callbacksRef.current.onScoreUpdate?.(rounded);
      }

      // Draw wasteland floor
      ctx.fillStyle = '#14171f';
      ctx.fillRect(0, 0, 800, 500);
      ctx.strokeStyle = 'rgba(249,115,22,0.08)';
      ctx.strokeRect(48, 48, 704, 404);

      // Center Outpost Sentry
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(400, 250, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(400, 250, 10, 0, Math.PI * 2);
      ctx.fill();

      // Crates
      g.crates.forEach((c) => {
        ctx.fillStyle = c.kind === 'scrap' ? '#f59e0b' : '#10b981';
        ctx.fillRect(c.x - 10, c.y - 10, 20, 20);
      });

      // Raiders
      g.raiders.forEach((r) => {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Bolts
      ctx.fillStyle = '#38bdf8';
      g.bolts.forEach((b) => {
        ctx.beginPath();
        ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
        ctx.fill();
      });

      // Survivor
      ctx.fillStyle = p.invuln > 0 ? '#94a3b8' : '#f8fafc';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 3;
      ctx.stroke();

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  const upgradeCost = gRef.current.turretLevel * 20;

  return (
    <div className="relative w-full h-full bg-[#14171f] flex items-center justify-center overflow-hidden touch-game-surface">
      <canvas ref={canvasRef} width={800} height={500} className="w-full h-full object-contain" />

      {phase === 'PLAYING' && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <div className="bg-[#0E1016]/90 border border-white/10 rounded-lg px-3.5 py-2 flex items-center gap-4">
              <span>Score: <strong className="font-mono-nums text-white">{score.toLocaleString()}</strong></span>
              <span>Night: <strong className="font-mono-nums text-[#F97316]">{nightCount}</strong></span>
              <span>Scrap: <strong className="font-mono-nums text-amber-400">{scrap}</strong></span>
              <span>HP: <strong className="font-mono-nums text-emerald-400">{hp}%</strong></span>
            </div>
            <button
              type="button"
              onClick={upgradeOutpost}
              disabled={scrap < upgradeCost}
              className="pointer-events-auto px-3.5 py-2 rounded-lg bg-[#F97316] hover:bg-[#ea580c] disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold cursor-pointer"
            >
              Upgrade Sentry ({upgradeCost} Scrap) [E]
            </button>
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
            </div>
          )}
        </>
      )}

      {phase === 'TITLE' && (
        <div className="absolute inset-0 bg-[#0E1016]/80 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center">
            <p className="text-xs font-medium text-[#F97316] mb-1">HTML5 Survival Defense</p>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">
              Wasteland Outpost Survival
            </h3>
            <p className="text-sm text-slate-300 mb-5">
              Scavenge amber scrap and medkits around the perimeter, upgrade the central sentry turret, and survive escalating wasteland nights.
            </p>
            <div className="text-xs text-slate-400 mb-5">
              Move with WASD or Arrow Keys · Auto-Fires at Nearest Threat · E to Upgrade Sentry
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold transition-colors cursor-pointer"
            >
              Enter Outpost
            </button>
          </div>
        </div>
      )}

      {phase === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0E1016]/85 flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center">
            <p className="text-xs font-medium text-rose-400 mb-1">Survived to Night {nightCount}</p>
            <h3 className="font-display text-2xl font-bold text-white mb-3">Outpost Fallen</h3>
            <div className="bg-[#0E1016] border border-white/10 rounded-lg py-3 px-4 mb-5">
              <div className="text-xs text-slate-400">Final Survival Score</div>
              <div className="font-mono-nums text-3xl font-bold text-[#F97316]">{score.toLocaleString()}</div>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold transition-colors cursor-pointer"
            >
              Survive Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
