import React, { useEffect, useRef, useState } from 'react';
import { GameSessionProps } from '../types/game';
import { soundFX } from '../utils/audio';

type Phase = 'TITLE' | 'PLAYING' | 'GAME_OVER';

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  color: string;
}

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

interface PowerUp {
  x: number;
  y: number;
  vy: number;
  kind: 'WIDE' | 'MULTI' | 'LASER';
}

interface LaserBolt {
  x: number;
  y: number;
  vy: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const ROW_COLORS = ['#f97316', '#f59e0b', '#10b981', '#06b6d4', '#3b82f6'];

export const NeonBreakaway: React.FC<GameSessionProps> = ({
  muted,
  restartSignal,
  isPaused,
  onScoreUpdate,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>('TITLE');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);

  const callbacksRef = useRef({ onScoreUpdate, onGameOver });
  callbacksRef.current = { onScoreUpdate, onGameOver };

  const gameRef = useRef({
    phase: 'TITLE' as Phase,
    isPaused: false,
    score: 0,
    lives: 3,
    level: 1,
    paddleX: 400,
    paddleW: 118,
    wideTimer: 0,
    laserTimer: 0,
    laserCooldown: 0,
    keys: { left: false, right: false },
    balls: [] as Ball[],
    bricks: [] as Brick[],
    powerUps: [] as PowerUp[],
    lasers: [] as LaserBolt[],
    particles: [] as Particle[],
  });

  useEffect(() => {
    soundFX.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    gameRef.current.isPaused = isPaused;
  }, [isPaused]);

  const buildLevel = (lvl: number): Brick[] => {
    const bricks: Brick[] = [];
    const cols = 10;
    const rows = Math.min(7, 4 + lvl);
    const marginX = 36;
    const gap = 8;
    const w = (800 - marginX * 2 - gap * (cols - 1)) / cols;
    const h = 22;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (lvl % 2 === 0 && (r + c) % 5 === 0) continue;
        const hp = r < 2 && lvl > 1 ? 2 : 1;
        bricks.push({
          x: marginX + c * (w + gap),
          y: 66 + r * (h + gap),
          w,
          h,
          hp,
          maxHp: hp,
          color: ROW_COLORS[r % ROW_COLORS.length],
        });
      }
    }
    return bricks;
  };

  const resetBall = () => {
    const g = gameRef.current;
    const angle = -Math.PI / 2 + (Math.random() * 0.5 - 0.25);
    const speed = 360 + g.level * 22;
    g.balls = [
      {
        x: g.paddleX,
        y: 446,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 7,
      },
    ];
  };

  const startGame = () => {
    soundFX.click();
    const g = gameRef.current;
    g.phase = 'PLAYING';
    g.score = 0;
    g.lives = 3;
    g.level = 1;
    g.paddleX = 400;
    g.paddleW = 118;
    g.wideTimer = 0;
    g.laserTimer = 0;
    g.powerUps = [];
    g.lasers = [];
    g.particles = [];
    g.bricks = buildLevel(1);
    resetBall();
    setPhase('PLAYING');
    setScore(0);
    setLives(3);
    setLevel(1);
  };

  useEffect(() => {
    if (restartSignal > 0) startGame();
  }, [restartSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') gameRef.current.keys.left = true;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') gameRef.current.keys.right = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') gameRef.current.keys.left = false;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') gameRef.current.keys.right = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    let last = performance.now();
    let raf = 0;

    const spawnBurst = (x: number, y: number, color: string) => {
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 60 + Math.random() * 140;
        gameRef.current.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.45,
          color,
        });
      }
    };

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;
      const g = gameRef.current;

      if (g.phase === 'PLAYING' && !g.isPaused) {
        if (g.keys.left) g.paddleX -= 540 * dt;
        if (g.keys.right) g.paddleX += 540 * dt;
        const targetW = g.wideTimer > 0 ? 172 : 118;
        g.paddleW += (targetW - g.paddleW) * Math.min(1, dt * 10);
        g.paddleX = Math.max(g.paddleW / 2 + 12, Math.min(800 - g.paddleW / 2 - 12, g.paddleX));

        if (g.wideTimer > 0) g.wideTimer -= dt;
        if (g.laserTimer > 0) {
          g.laserTimer -= dt;
          g.laserCooldown -= dt;
          if (g.laserCooldown <= 0) {
            g.laserCooldown = 0.28;
            soundFX.laser();
            g.lasers.push({ x: g.paddleX - g.paddleW * 0.36, y: 454, vy: -620 });
            g.lasers.push({ x: g.paddleX + g.paddleW * 0.36, y: 454, vy: -620 });
          }
        }

        // Lasers
        for (let i = g.lasers.length - 1; i >= 0; i--) {
          const l = g.lasers[i];
          l.y += l.vy * dt;
          if (l.y < 0) {
            g.lasers.splice(i, 1);
            continue;
          }
          for (let j = g.bricks.length - 1; j >= 0; j--) {
            const b = g.bricks[j];
            if (l.x >= b.x && l.x <= b.x + b.w && l.y >= b.y && l.y <= b.y + b.h) {
              b.hp -= 1;
              g.lasers.splice(i, 1);
              if (b.hp <= 0) {
                spawnBurst(b.x + b.w / 2, b.y + b.h / 2, b.color);
                g.bricks.splice(j, 1);
                g.score += 50;
                soundFX.bounce();
              }
              break;
            }
          }
        }

        // Powerups
        for (let i = g.powerUps.length - 1; i >= 0; i--) {
          const p = g.powerUps[i];
          p.y += p.vy * dt;
          if (
            p.y >= 456 &&
            p.y <= 482 &&
            Math.abs(p.x - g.paddleX) <= g.paddleW / 2 + 14
          ) {
            soundFX.coin();
            if (p.kind === 'WIDE') g.wideTimer = 9;
            if (p.kind === 'LASER') g.laserTimer = 7;
            if (p.kind === 'MULTI' && g.balls.length > 0) {
              const ref = g.balls[0];
              g.balls.push(
                { x: ref.x, y: ref.y, vx: -ref.vx * 0.95, vy: ref.vy, r: 7 },
                { x: ref.x, y: ref.y, vx: ref.vx * 0.7, vy: -Math.abs(ref.vy), r: 7 }
              );
            }
            g.score += 100;
            g.powerUps.splice(i, 1);
          } else if (p.y > 515) {
            g.powerUps.splice(i, 1);
          }
        }

        // Balls
        for (let bi = g.balls.length - 1; bi >= 0; bi--) {
          const b = g.balls[bi];
          b.x += b.vx * dt;
          b.y += b.vy * dt;

          if (b.x - b.r < 10) {
            b.x = 10 + b.r;
            b.vx = Math.abs(b.vx);
            soundFX.bounce();
          } else if (b.x + b.r > 790) {
            b.x = 790 - b.r;
            b.vx = -Math.abs(b.vx);
            soundFX.bounce();
          }
          if (b.y - b.r < 42) {
            b.y = 42 + b.r;
            b.vy = Math.abs(b.vy);
            soundFX.bounce();
          }

          // Paddle hit
          if (
            b.vy > 0 &&
            b.y + b.r >= 462 &&
            b.y - b.r <= 478 &&
            Math.abs(b.x - g.paddleX) <= g.paddleW / 2 + b.r
          ) {
            const offset = (b.x - g.paddleX) / (g.paddleW / 2);
            const speed = Math.hypot(b.vx, b.vy);
            const bounceAngle = -Math.PI / 2 + offset * (Math.PI / 3);
            b.vx = Math.cos(bounceAngle) * speed;
            b.vy = Math.sin(bounceAngle) * speed;
            b.y = 462 - b.r;
            soundFX.bounce();
          }

          // Brick hit
          for (let j = g.bricks.length - 1; j >= 0; j--) {
            const br = g.bricks[j];
            if (
              b.x + b.r > br.x &&
              b.x - b.r < br.x + br.w &&
              b.y + b.r > br.y &&
              b.y - b.r < br.y + br.h
            ) {
              const overlapX = Math.min(b.x + b.r - br.x, br.x + br.w - (b.x - b.r));
              const overlapY = Math.min(b.y + b.r - br.y, br.y + br.h - (b.y - b.r));
              if (overlapX < overlapY) b.vx = -b.vx;
              else b.vy = -b.vy;

              br.hp -= 1;
              if (br.hp <= 0) {
                spawnBurst(br.x + br.w / 2, br.y + br.h / 2, br.color);
                g.bricks.splice(j, 1);
                g.score += 60 * g.level;
                if (Math.random() < 0.16) {
                  const kinds: PowerUp['kind'][] = ['WIDE', 'MULTI', 'LASER'];
                  g.powerUps.push({
                    x: br.x + br.w / 2,
                    y: br.y + br.h / 2,
                    vy: 135,
                    kind: kinds[Math.floor(Math.random() * kinds.length)],
                  });
                }
              } else {
                g.score += 20;
              }
              soundFX.bounce();
              break;
            }
          }

          if (b.y > 520) {
            g.balls.splice(bi, 1);
          }
        }

        if (g.balls.length === 0) {
          g.lives -= 1;
          setLives(g.lives);
          soundFX.hit();
          if (g.lives <= 0) {
            g.phase = 'GAME_OVER';
            setPhase('GAME_OVER');
            callbacksRef.current.onGameOver?.(g.score);
          } else {
            resetBall();
          }
        }

        if (g.bricks.length === 0 && g.phase === 'PLAYING') {
          g.level += 1;
          g.score += 300;
          setLevel(g.level);
          soundFX.win();
          g.bricks = buildLevel(g.level);
          resetBall();
        }

        setScore(g.score);
        callbacksRef.current.onScoreUpdate?.(g.score);
      }

      // Particles update
      for (let i = g.particles.length - 1; i >= 0; i--) {
        const pt = g.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) g.particles.splice(i, 1);
      }

      // Draw frame
      ctx.fillStyle = '#0e1016';
      ctx.fillRect(0, 0, 800, 500);

      // Subtle arena grid
      ctx.strokeStyle = 'rgba(255,255,255,0.03)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= 800; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 42);
        ctx.lineTo(x, 500);
        ctx.stroke();
      }

      // Bricks
      g.bricks.forEach((br) => {
        ctx.fillStyle = br.color;
        ctx.globalAlpha = br.hp === 1 && br.maxHp > 1 ? 0.65 : 1;
        ctx.fillRect(br.x, br.y, br.w, br.h);
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(br.x, br.y, br.w, 4);
      });

      // Powerups
      g.powerUps.forEach((p) => {
        ctx.fillStyle = p.kind === 'WIDE' ? '#10b981' : p.kind === 'MULTI' ? '#06b6d4' : '#f97316';
        ctx.fillRect(p.x - 22, p.y - 10, 44, 20);
        ctx.fillStyle = '#0e1016';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.kind, p.x, p.y + 3.5);
      });

      // Lasers
      ctx.fillStyle = '#fb923c';
      g.lasers.forEach((l) => ctx.fillRect(l.x - 2, l.y - 10, 4, 14));

      // Paddle
      ctx.fillStyle = g.laserTimer > 0 ? '#f97316' : '#f8fafc';
      ctx.fillRect(g.paddleX - g.paddleW / 2, 464, g.paddleW, 13);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(g.paddleX - g.paddleW / 2, 464, 10, 13);
      ctx.fillRect(g.paddleX + g.paddleW / 2 - 10, 464, 10, 13);

      // Balls
      g.balls.forEach((b) => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Particles
      g.particles.forEach((pt) => {
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = Math.max(0, pt.life * 2);
        ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
      });
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || gameRef.current.phase !== 'PLAYING') return;
    const rect = canvas.getBoundingClientRect();
    const normX = ((e.clientX - rect.left) / rect.width) * 800;
    gameRef.current.paddleX = Math.max(
      gameRef.current.paddleW / 2 + 12,
      Math.min(800 - gameRef.current.paddleW / 2 - 12, normX)
    );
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
        <div className="pointer-events-none absolute inset-x-0 top-0 px-4 py-2.5 flex items-center justify-between bg-[#0e1016]/90 border-b border-white/10 text-xs sm:text-sm">
          <div className="flex items-center gap-5">
            <span>
              Score: <strong className="font-mono-nums text-white">{score.toLocaleString()}</strong>
            </span>
            <span>
              Stage: <strong className="font-mono-nums text-[#F97316]">{level}</strong>
            </span>
          </div>
          <div>
            Balls Left: <strong className="font-mono-nums text-cyan-400">{lives}</strong>
          </div>
        </div>
      )}

      {phase === 'TITLE' && (
        <div className="absolute inset-0 bg-[#0e1016]/85 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center">
            <p className="text-xs font-medium text-[#F97316] mb-1">HTML5 Arcade</p>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">Neon Breakaway</h3>
            <p className="text-sm text-slate-300 mb-5">
              Smash through stacked arcade walls, catch WIDE, MULTI, and LASER drops, and clear every stage.
            </p>
            <div className="text-xs text-slate-400 mb-5">
              Move with Mouse, Touch Drag, or Left/Right Arrow Keys
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold transition-colors cursor-pointer"
            >
              Launch Ball
            </button>
          </div>
        </div>
      )}

      {phase === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0e1016]/85 flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center">
            <p className="text-xs font-medium text-rose-400 mb-1">Stage {level} Reached</p>
            <h3 className="font-display text-2xl font-bold text-white mb-3">Game Over</h3>
            <div className="bg-[#0E1016] border border-white/10 rounded-lg py-3 px-4 mb-5">
              <div className="text-xs text-slate-400">Final Score</div>
              <div className="font-mono-nums text-3xl font-bold text-[#F97316]">{score.toLocaleString()}</div>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold transition-colors cursor-pointer"
            >
              Play Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
