import React, { useEffect, useState } from 'react';
import { Lightbulb, RotateCcw, Undo2 } from 'lucide-react';
import { GameSessionProps } from '../types/game';
import { soundFX } from '../utils/audio';

type TileKind = 'source' | 'bulb' | 'straight' | 'elbow' | 'tee' | 'cross';

interface Cell {
  kind: TileKind;
  rot: number; // 0, 1, 2, 3 (90 deg clockwise steps)
  solutionRot: number;
  powered: boolean;
}

// Directions: 0=Top, 1=Right, 2=Bottom, 3=Left
const BASE_PORTS: Record<TileKind, number[]> = {
  source: [0, 1, 2, 3],
  bulb: [0],
  straight: [0, 2],
  elbow: [0, 1],
  tee: [0, 1, 3],
  cross: [0, 1, 2, 3],
};

function getPorts(kind: TileKind, rot: number): number[] {
  return BASE_PORTS[kind].map((d) => (d + rot) % 4);
}

interface LevelBlueprint {
  size: number;
  par: number;
  cells: { kind: TileKind; solutionRot: number }[];
}

const LEVELS: LevelBlueprint[] = [
  {
    size: 4,
    par: 8,
    cells: [
      { kind: 'source', solutionRot: 0 }, { kind: 'straight', solutionRot: 1 }, { kind: 'elbow', solutionRot: 2 }, { kind: 'bulb', solutionRot: 2 },
      { kind: 'straight', solutionRot: 0 }, { kind: 'elbow', solutionRot: 1 }, { kind: 'tee', solutionRot: 0 }, { kind: 'elbow', solutionRot: 3 },
      { kind: 'elbow', solutionRot: 0 }, { kind: 'straight', solutionRot: 1 }, { kind: 'straight', solutionRot: 1 }, { kind: 'bulb', solutionRot: 3 },
      { kind: 'bulb', solutionRot: 0 }, { kind: 'elbow', solutionRot: 0 }, { kind: 'straight', solutionRot: 1 }, { kind: 'elbow', solutionRot: 3 },
    ],
  },
  {
    size: 4,
    par: 10,
    cells: [
      { kind: 'bulb', solutionRot: 1 }, { kind: 'straight', solutionRot: 1 }, { kind: 'tee', solutionRot: 2 }, { kind: 'bulb', solutionRot: 3 },
      { kind: 'elbow', solutionRot: 1 }, { kind: 'elbow', solutionRot: 2 }, { kind: 'source', solutionRot: 0 }, { kind: 'elbow', solutionRot: 2 },
      { kind: 'straight', solutionRot: 0 }, { kind: 'tee', solutionRot: 0 }, { kind: 'tee', solutionRot: 3 }, { kind: 'straight', solutionRot: 0 },
      { kind: 'bulb', solutionRot: 0 }, { kind: 'straight', solutionRot: 1 }, { kind: 'elbow', solutionRot: 3 }, { kind: 'bulb', solutionRot: 0 },
    ],
  },
  {
    size: 5,
    par: 14,
    cells: [
      { kind: 'bulb', solutionRot: 1 }, { kind: 'tee', solutionRot: 2 }, { kind: 'straight', solutionRot: 1 }, { kind: 'elbow', solutionRot: 2 }, { kind: 'bulb', solutionRot: 2 },
      { kind: 'elbow', solutionRot: 1 }, { kind: 'tee', solutionRot: 3 }, { kind: 'elbow', solutionRot: 1 }, { kind: 'tee', solutionRot: 3 }, { kind: 'straight', solutionRot: 0 },
      { kind: 'straight', solutionRot: 0 }, { kind: 'elbow', solutionRot: 0 }, { kind: 'source', solutionRot: 0 }, { kind: 'cross', solutionRot: 0 }, { kind: 'bulb', solutionRot: 3 },
      { kind: 'elbow', solutionRot: 0 }, { kind: 'straight', solutionRot: 1 }, { kind: 'tee', solutionRot: 0 }, { kind: 'elbow', solutionRot: 3 }, { kind: 'elbow', solutionRot: 2 },
      { kind: 'bulb', solutionRot: 1 }, { kind: 'straight', solutionRot: 1 }, { kind: 'elbow', solutionRot: 3 }, { kind: 'bulb', solutionRot: 1 }, { kind: 'bulb', solutionRot: 0 },
    ],
  },
];

function computePower(grid: Cell[], size: number): { updated: Cell[]; allBulbsLit: boolean } {
  const next = grid.map((c) => ({ ...c, powered: false }));
  const queue: number[] = [];
  next.forEach((c, idx) => {
    if (c.kind === 'source') {
      c.powered = true;
      queue.push(idx);
    }
  });

  const dirs: [number, number, number, number][] = [
    [-1, 0, 0, 2],
    [0, 1, 1, 3],
    [1, 0, 2, 0],
    [0, -1, 3, 1],
  ];

  while (queue.length > 0) {
    const idx = queue.shift()!;
    const r = Math.floor(idx / size);
    const col = idx % size;
    const ports = getPorts(next[idx].kind, next[idx].rot);
    for (const [dr, dc, outDir, oppDir] of dirs) {
      if (!ports.includes(outDir)) continue;
      const nr = r + dr;
      const nc = col + dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      const nIdx = nr * size + nc;
      if (next[nIdx].powered) continue;
      if (getPorts(next[nIdx].kind, next[nIdx].rot).includes(oppDir)) {
        next[nIdx].powered = true;
        queue.push(nIdx);
      }
    }
  }

  const allBulbsLit = next.filter((c) => c.kind === 'bulb').every((c) => c.powered);
  return { updated: next, allBulbsLit };
}

function buildGridFromBlueprint(bp: LevelBlueprint): Cell[] {
  const raw: Cell[] = bp.cells.map((c, idx) => {
    const scramble = c.kind === 'source' || c.kind === 'cross' ? 0 : (idx % 3) + 1;
    return {
      kind: c.kind,
      rot: (c.solutionRot + scramble) % 4,
      solutionRot: c.solutionRot,
      powered: false,
    };
  });
  return computePower(raw, bp.size).updated;
}

export const CircuitGridPuzzle: React.FC<GameSessionProps> = ({
  muted,
  restartSignal,
  onScoreUpdate,
  onGameOver,
}) => {
  const [levelIdx, setLevelIdx] = useState(0);
  const [grid, setGrid] = useState<Cell[]>(() => buildGridFromBlueprint(LEVELS[0]));
  const [moves, setMoves] = useState(0);
  const [history, setHistory] = useState<number[]>([]);
  const [hintIdx, setHintIdx] = useState<number | null>(null);
  const [totalScore, setTotalScore] = useState(0);
  const [solved, setSolved] = useState(false);

  useEffect(() => {
    soundFX.setMuted(muted);
  }, [muted]);

  const loadLevel = (idx: number, resetScore = false) => {
    const bp = LEVELS[idx % LEVELS.length];
    setLevelIdx(idx % LEVELS.length);
    setGrid(buildGridFromBlueprint(bp));
    setMoves(0);
    setHistory([]);
    setHintIdx(null);
    setSolved(false);
    if (resetScore) setTotalScore(0);
  };

  useEffect(() => {
    if (restartSignal > 0) loadLevel(0, true);
  }, [restartSignal]);

  const bp = LEVELS[levelIdx];

  const rotateTile = (idx: number) => {
    if (solved || grid[idx].kind === 'source') return;
    soundFX.click();
    setHintIdx(null);
    const nextRaw = grid.map((cell, i) =>
      i === idx ? { ...cell, rot: (cell.rot + 1) % 4 } : cell
    );
    const { updated, allBulbsLit } = computePower(nextRaw, bp.size);
    const nextMoves = moves + 1;
    setGrid(updated);
    setMoves(nextMoves);
    setHistory((h) => [...h, idx]);

    if (allBulbsLit) {
      soundFX.win();
      setSolved(true);
      const lvlScore = Math.max(150, 500 - Math.max(0, nextMoves - bp.par) * 25);
      const nextTotal = totalScore + lvlScore;
      setTotalScore(nextTotal);
      onScoreUpdate?.(nextTotal);
      if (levelIdx === LEVELS.length - 1) {
        onGameOver?.(nextTotal);
      }
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || solved) return;
    soundFX.click();
    const lastIdx = history[history.length - 1];
    const nextRaw = grid.map((cell, i) =>
      i === lastIdx ? { ...cell, rot: (cell.rot + 3) % 4 } : cell
    );
    setGrid(computePower(nextRaw, bp.size).updated);
    setMoves((m) => Math.max(0, m - 1));
    setHistory((h) => h.slice(0, -1));
  };

  const handleHint = () => {
    if (solved) return;
    const mismatch = grid.findIndex(
      (c) => c.kind !== 'source' && c.kind !== 'cross' && c.rot !== c.solutionRot
    );
    if (mismatch >= 0) {
      soundFX.coin();
      setHintIdx(mismatch);
    }
  };

  return (
    <div className="w-full h-full bg-[#0E1016] flex flex-col items-center justify-between p-4 sm:p-6 overflow-y-auto">
      {/* Top HUD */}
      <div className="w-full max-w-xl flex flex-wrap items-center justify-between gap-3 bg-[#161A23] border border-white/10 rounded-xl px-4 py-3">
        <div className="flex items-center gap-4">
          <div>
            <div className="text-[11px] text-slate-400">Circuit</div>
            <div className="font-display font-bold text-white">
              Level {levelIdx + 1} / {LEVELS.length}
            </div>
          </div>
          <div className="h-7 w-px bg-white/10" />
          <div>
            <div className="text-[11px] text-slate-400">Moves (Par {bp.par})</div>
            <div className="font-mono-nums font-bold text-[#F97316]">{moves}</div>
          </div>
          <div className="h-7 w-px bg-white/10" />
          <div>
            <div className="text-[11px] text-slate-400">Score</div>
            <div className="font-mono-nums font-bold text-white">{totalScore}</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0 || solved}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0E1016] border border-white/10 text-xs font-medium text-slate-200 hover:border-white/25 disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" /> Undo
          </button>
          <button
            type="button"
            onClick={handleHint}
            disabled={solved}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0E1016] border border-white/10 text-xs font-medium text-amber-300 hover:border-amber-400/40 disabled:opacity-40 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5" /> Hint
          </button>
          <button
            type="button"
            onClick={() => loadLevel(levelIdx)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0E1016] border border-white/10 text-xs font-medium text-slate-200 hover:border-white/25 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* Interactive Conduit Grid */}
      <div className="my-4 relative">
        <div
          className="grid gap-1.5 bg-[#161A23] p-3 rounded-xl border border-white/10"
          style={{ gridTemplateColumns: `repeat(${bp.size}, minmax(0, 1fr))` }}
        >
          {grid.map((cell, idx) => {
            const strokeColor = cell.powered ? '#F97316' : '#475569';
            const isHint = hintIdx === idx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => rotateTile(idx)}
                aria-label={`Rotate conduit tile ${idx + 1}`}
                className={`w-14 h-14 sm:w-16 sm:h-16 rounded-lg bg-[#0E1016] border transition-colors flex items-center justify-center cursor-pointer ${
                  isHint
                    ? 'border-amber-400 ring-2 ring-amber-400/50'
                    : cell.powered
                      ? 'border-[#F97316]/50'
                      : 'border-white/10 hover:border-white/25'
                }`}
              >
                <svg
                  viewBox="0 0 64 64"
                  className="w-full h-full transition-transform duration-150"
                  style={{ transform: `rotate(${cell.rot * 90}deg)` }}
                >
                  {cell.kind === 'straight' && (
                    <line x1="32" y1="0" x2="32" y2="64" stroke={strokeColor} strokeWidth="10" strokeLinecap="round" />
                  )}
                  {cell.kind === 'elbow' && (
                    <path d="M32 0 L32 32 L64 32" fill="none" stroke={strokeColor} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
                  )}
                  {cell.kind === 'tee' && (
                    <path d="M0 32 L64 32 M32 0 L32 32" fill="none" stroke={strokeColor} strokeWidth="10" strokeLinecap="round" />
                  )}
                  {cell.kind === 'cross' && (
                    <path d="M0 32 L64 32 M32 0 L32 64" fill="none" stroke={strokeColor} strokeWidth="10" strokeLinecap="round" />
                  )}
                  {cell.kind === 'source' && (
                    <>
                      <path d="M0 32 L64 32 M32 0 L32 64" fill="none" stroke="#F97316" strokeWidth="8" />
                      <circle cx="32" cy="32" r="14" fill="#F97316" />
                      <circle cx="32" cy="32" r="6" fill="#FEF3C7" />
                    </>
                  )}
                  {cell.kind === 'bulb' && (
                    <>
                      <line x1="32" y1="0" x2="32" y2="32" stroke={strokeColor} strokeWidth="10" />
                      <circle
                        cx="32"
                        cy="36"
                        r="13"
                        fill={cell.powered ? '#FACC15' : '#1E293B'}
                        stroke={cell.powered ? '#FEF08A' : '#64748B'}
                        strokeWidth="3"
                      />
                    </>
                  )}
                </svg>
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer / Completion Banner */}
      {solved ? (
        <div className="w-full max-w-xl bg-emerald-950/60 border border-emerald-500/40 rounded-xl px-4 py-3 flex items-center justify-between gap-4">
          <div>
            <p className="font-display font-bold text-emerald-300">Grid Powered!</p>
            <p className="text-xs text-emerald-100/80">All street beacons connected in {moves} moves.</p>
          </div>
          {levelIdx < LEVELS.length - 1 ? (
            <button
              type="button"
              onClick={() => loadLevel(levelIdx + 1)}
              className="px-4 py-2 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold text-sm cursor-pointer"
            >
              Next Circuit
            </button>
          ) : (
            <button
              type="button"
              onClick={() => loadLevel(0, true)}
              className="px-4 py-2 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold text-sm cursor-pointer"
            >
              Replay Pack
            </button>
          )}
        </div>
      ) : (
        <p className="text-xs text-slate-400 text-center">
          Click or tap any conduit tile to rotate 90° and route power from the center core to every beacon.
        </p>
      )}
    </div>
  );
};
