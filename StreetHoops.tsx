import React, { useEffect, useRef, useState } from 'react';
import { GameSessionProps } from '../types/game';
import { soundFX } from '../utils/audio';

type Phase = 'TITLE' | 'PLAYING' | 'GAME_OVER';

export const StreetHoops: React.FC<GameSessionProps> = ({
  muted,
  restartSignal,
  isPaused,
  onScoreUpdate,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>('TITLE');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [streak, setStreak] = useState(0);

  const callbacksRef = useRef({ onScoreUpdate, onGameOver });
  callbacksRef.current = { onScoreUpdate, onGameOver };

  const gRef = useRef({
    phase: 'TITLE' as Phase,
    isPaused: false,
    score: 0,
    streak: 0,
    timeLeft: 60,
    ball: { x: 160, y: 375, vx: 0, vy: 0, r: 18, active: false, scored: false, isMoney: false },
    hoop: { x: 640, y: 205, dir: 1, baseY: 205 },
    aim: { dragging: false, startX: 0, startY: 0, curX: 0, curY: 0 },
    flashText: '',
    flashTimer: 0,
  });

  useEffect(() => {
    soundFX.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    gRef.current.isPaused = isPaused;
  }, [isPaused]);

  const resetBall = () => {
    const g = gRef.current;
    g.ball.x = 120 + Math.random() * 140;
    g.ball.y = 355 + Math.random() * 45;
    g.ball.vx = 0;
    g.ball.vy = 0;
    g.ball.active = false;
    g.ball.scored = false;
    g.ball.isMoney = g.streak >= 2 && (g.streak + 1) % 3 === 0;
  };

  const startGame = () => {
    soundFX.click();
    const g = gRef.current;
    g.phase = 'PLAYING';
    g.score = 0;
    g.streak = 0;
    g.timeLeft = 60;
    g.hoop.y = 205;
    g.flashText = '';
    g.flashTimer = 0;
    resetBall();
    setPhase('PLAYING');
    setScore(0);
    setStreak(0);
    setTimeLeft(60);
  };

  useEffect(() => {
    if (restartSignal > 0) startGame();
  }, [restartSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;
      const g = gRef.current;

      if (g.phase === 'PLAYING' && !g.isPaused) {
        g.timeLeft -= dt;
        if (g.timeLeft <= 0) {
          g.timeLeft = 0;
          g.phase = 'GAME_OVER';
          setTimeLeft(0);
          setPhase('GAME_OVER');
          soundFX.win();
          callbacksRef.current.onGameOver?.(g.score);
        } else {
          setTimeLeft(Math.ceil(g.timeLeft));
        }

        if (g.flashTimer > 0) g.flashTimer -= dt;

        // Move hoop slightly once score >= 6
        if (g.score >= 6) {
          g.hoop.y += g.hoop.dir * 52 * dt;
          if (g.hoop.y < 145) {
            g.hoop.y = 145;
            g.hoop.dir = 1;
          } else if (g.hoop.y > 265) {
            g.hoop.y = 265;
            g.hoop.dir = -1;
          }
        }

        const b = g.ball;
        if (b.active) {
          const prevY = b.y;
          b.vy += 980 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;

          // Backboard bounce
          const boardX = g.hoop.x + 42;
          const boardTop = g.hoop.y - 68;
          const boardBottom = g.hoop.y + 22;
          if (b.x + b.r >= boardX && b.x - b.r <= boardX + 12 && b.y >= boardTop && b.y <= boardBottom && b.vx > 0) {
            b.x = boardX - b.r;
            b.vx = -b.vx * 0.68;
            soundFX.bounce();
          }

          // Rim edge collisions
          const rimLeft = g.hoop.x - 32;
          const rimRight = g.hoop.x + 32;
          for (const rx of [rimLeft, rimRight]) {
            const dx = b.x - rx;
            const dy = b.y - g.hoop.y;
            const dist = Math.hypot(dx, dy);
            if (dist < b.r + 5 && dist > 0.001) {
              const nx = dx / dist;
              const ny = dy / dist;
              b.x = rx + nx * (b.r + 5);
              b.y = g.hoop.y + ny * (b.r + 5);
              const dot = b.vx * nx + b.vy * ny;
              b.vx = (b.vx - 2 * dot * nx) * 0.72;
              b.vy = (b.vy - 2 * dot * ny) * 0.72;
              soundFX.bounce();
            }
          }

          // Score check (crossing rim downward)
          if (!b.scored && b.vy > 0 && prevY <= g.hoop.y && b.y >= g.hoop.y && b.x > rimLeft + 4 && b.x < rimRight - 4) {
            b.scored = true;
            g.streak += 1;
            const pts = (b.isMoney ? 4 : 2) + (g.streak >= 3 ? 1 : 0);
            g.score += pts;
            g.flashText = b.isMoney ? `MONEY SWISH +${pts}` : g.streak >= 3 ? `HOT STREAK +${pts}` : `BUCKET +${pts}`;
            g.flashTimer = 1.0;
            soundFX.swish();
            setScore(g.score);
            setStreak(g.streak);
            callbacksRef.current.onScoreUpdate?.(g.score);
          }

          if (b.y > 520 || b.x > 840 || b.x < -40) {
            if (!b.scored) {
              g.streak = 0;
              setStreak(0);
            }
            resetBall();
          }
        }
      }

      // Draw court sunset backdrop
      const sky = ctx.createLinearGradient(0, 0, 0, 500);
      sky.addColorStop(0, '#1e1b4b');
      sky.addColorStop(0.55, '#9a3412');
      sky.addColorStop(1, '#f97316');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 800, 500);

      // Court asphalt
      ctx.fillStyle = '#1e2430';
      ctx.fillRect(0, 420, 800, 80);
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 420);
      ctx.lineTo(800, 420);
      ctx.stroke();

      // Stanchion pole & backboard
      ctx.fillStyle = '#334155';
      ctx.fillRect(g.hoop.x + 48, g.hoop.y - 25, 16, 445 - (g.hoop.y - 25));
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(g.hoop.x + 40, g.hoop.y - 70, 10, 92);
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 3;
      ctx.strokeRect(g.hoop.x + 40, g.hoop.y - 70, 10, 92);

      // Net
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      for (let i = -28; i <= 28; i += 14) {
        ctx.beginPath();
        ctx.moveTo(g.hoop.x + i, g.hoop.y);
        ctx.lineTo(g.hoop.x + i * 0.65, g.hoop.y + 42);
        ctx.stroke();
      }
      // Rim
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(g.hoop.x - 32, g.hoop.y);
      ctx.lineTo(g.hoop.x + 32, g.hoop.y);
      ctx.stroke();

      // Aim trajectory preview
      if (g.aim.dragging && !g.ball.active) {
        const vx = (g.aim.startX - g.aim.curX) * 4.4;
        const vy = (g.aim.startY - g.aim.curY) * 4.4;
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        for (let step = 1; step <= 10; step++) {
          const t = step * 0.06;
          const px = g.ball.x + vx * t;
          const py = g.ball.y + vy * t + 0.5 * 980 * t * t;
          ctx.beginPath();
          ctx.arc(px, py, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Basketball
      const b = g.ball;
      ctx.fillStyle = b.isMoney ? '#facc15' : '#ea580c';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (g.flashTimer > 0) {
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 22px Chakra Petch, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(g.flashText, 400, 105);
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 800,
      y: ((e.clientY - rect.top) / rect.height) * 500,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gRef.current;
    if (g.phase !== 'PLAYING' || g.isPaused || g.ball.active) return;
    const pt = toCanvasCoords(e);
    g.aim = { dragging: true, startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y };
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gRef.current;
    if (!g.aim.dragging) return;
    const pt = toCanvasCoords(e);
    g.aim.curX = pt.x;
    g.aim.curY = pt.y;
  };

  const handleUp = () => {
    const g = gRef.current;
    if (!g.aim.dragging) return;
    g.aim.dragging = false;
    const dx = g.aim.startX - g.aim.curX;
    const dy = g.aim.startY - g.aim.curY;
    if (Math.hypot(dx, dy) > 15) {
      g.ball.vx = Math.max(120, Math.min(920, dx * 4.4));
      g.ball.vy = Math.max(-980, Math.min(-180, dy * 4.4));
      g.ball.active = true;
      soundFX.jump();
    }
  };

  return (
    <div className="relative w-full h-full bg-[#1e1b4b] flex items-center justify-center overflow-hidden touch-game-surface">
      <canvas
        ref={canvasRef}
        width={800}
        height={500}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        className="w-full h-full object-contain cursor-grab active:cursor-grabbing"
      />

      {phase === 'PLAYING' && (
        <div className="pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-4 flex items-center justify-between text-xs sm:text-sm">
          <div className="bg-[#0E1016]/85 border border-white/10 rounded-lg px-3.5 py-2 flex items-center gap-4">
            <span>
              Points: <strong className="font-mono-nums text-white">{score}</strong>
            </span>
            <span>
              Streak: <strong className="font-mono-nums text-amber-400">{streak}x</strong>
            </span>
          </div>
          <div className="bg-[#0E1016]/85 border border-white/10 rounded-lg px-3.5 py-2">
            Clock: <strong className="font-mono-nums text-[#F97316]">{timeLeft}s</strong>
          </div>
        </div>
      )}

      {phase === 'TITLE' && (
        <div className="absolute inset-0 bg-[#0E1016]/80 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center">
            <p className="text-xs font-medium text-[#F97316] mb-1">HTML5 Sports Shootout</p>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">
              Street Hoops Showdown
            </h3>
            <p className="text-sm text-slate-300 mb-5">
              Drag back anywhere on the court to line up your arc and release to shoot. Sink streaks for Money Balls!
            </p>
            <div className="text-xs text-slate-400 mb-5">
              Click & Drag (or Touch & Drag) to Aim and Shoot
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold transition-colors cursor-pointer"
            >
              Tip Off
            </button>
          </div>
        </div>
      )}

      {phase === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0E1016]/85 flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center">
            <p className="text-xs font-medium text-amber-400 mb-1">Buzzer Sounded</p>
            <h3 className="font-display text-2xl font-bold text-white mb-3">Final Box Score</h3>
            <div className="bg-[#0E1016] border border-white/10 rounded-lg py-3 px-4 mb-5">
              <div className="text-xs text-slate-400">Total Points</div>
              <div className="font-mono-nums text-3xl font-bold text-[#F97316]">{score}</div>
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
