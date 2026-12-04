import React, { useEffect, useRef, useState } from 'react';
import { Building2, CheckCircle2, Coins, TrendingUp, Users } from 'lucide-react';
import { GameSessionProps } from '../types/game';
import { soundFX } from '../utils/audio';

interface BusinessNode {
  id: string;
  name: string;
  baseCost: number;
  baseIncome: number;
  level: number;
  hasManager: boolean;
  managerCost: number;
}

const INITIAL_BUSINESSES: BusinessNode[] = [
  { id: 'cart', name: 'Street Taco Cart', baseCost: 15, baseIncome: 4, level: 1, hasManager: false, managerCost: 85 },
  { id: 'skate', name: 'Skate & Bike Shop', baseCost: 90, baseIncome: 18, level: 0, hasManager: false, managerCost: 340 },
  { id: 'arcade', name: 'Neon Arcade Hall', baseCost: 420, baseIncome: 75, level: 0, hasManager: false, managerCost: 1200 },
  { id: 'garage', name: 'Tuner Drift Garage', baseCost: 1800, baseIncome: 290, level: 0, hasManager: false, managerCost: 4800 },
  { id: 'lounge', name: 'Skyline VIP Lounge', baseCost: 7500, baseIncome: 1150, level: 0, hasManager: false, managerCost: 16000 },
];

export const StreetEmpireTycoon: React.FC<GameSessionProps> = ({
  muted,
  restartSignal,
  isPaused,
  onScoreUpdate,
  onGameOver,
}) => {
  const [cash, setCash] = useState(50);
  const [totalEarned, setTotalEarned] = useState(50);
  const [multiplier, setMultiplier] = useState(1);
  const [businesses, setBusinesses] = useState<BusinessNode[]>(INITIAL_BUSINESSES);
  const [bankedNotice, setBankedNotice] = useState(false);

  const stateRef = useRef({ cash, totalEarned, multiplier, businesses, isPaused });
  stateRef.current = { cash, totalEarned, multiplier, businesses, isPaused };
  const callbacksRef = useRef({ onScoreUpdate, onGameOver });
  callbacksRef.current = { onScoreUpdate, onGameOver };

  useEffect(() => {
    soundFX.setMuted(muted);
  }, [muted]);

  const resetTycoon = () => {
    setCash(50);
    setTotalEarned(50);
    setMultiplier(1);
    setBusinesses(INITIAL_BUSINESSES.map((b) => ({ ...b })));
    setBankedNotice(false);
  };

  useEffect(() => {
    if (restartSignal > 0) resetTycoon();
  }, [restartSignal]);

  useEffect(() => {
    if (totalEarned > 50) {
      callbacksRef.current.onScoreUpdate?.(totalEarned);
    }
  }, [totalEarned]);

  // Passive manager income tick
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = stateRef.current;
      if (s.isPaused) return;
      let perSec = 0;
      for (const b of s.businesses) {
        if (b.level > 0 && b.hasManager) {
          perSec += b.baseIncome * b.level * s.multiplier;
        }
      }
      if (perSec > 0) {
        const gain = Math.round(perSec * 0.5);
        setCash((c) => c + gain);
        setTotalEarned((t) => t + gain);
      }
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  const incomePerSec = businesses.reduce(
    (sum, b) => sum + (b.level > 0 && b.hasManager ? b.baseIncome * b.level * multiplier : 0),
    0
  );

  const upgradeCost = (b: BusinessNode) => Math.round(b.baseCost * Math.pow(1.38, b.level));

  const handleManualCollect = (b: BusinessNode) => {
    if (b.level <= 0 || isPaused) return;
    soundFX.coin();
    const gain = b.baseIncome * b.level * multiplier;
    setCash((c) => c + gain);
    setTotalEarned((t) => t + gain);
  };

  const handleUpgrade = (idx: number) => {
    const b = businesses[idx];
    const cost = upgradeCost(b);
    if (cash < cost || isPaused) return;
    soundFX.click();
    setCash((c) => c - cost);
    setBusinesses((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, level: item.level + 1 } : item))
    );
  };

  const handleHireManager = (idx: number) => {
    const b = businesses[idx];
    if (b.hasManager || b.level === 0 || cash < b.managerCost || isPaused) return;
    soundFX.win();
    setCash((c) => c - b.managerCost);
    setBusinesses((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, hasManager: true } : item))
    );
  };

  const handleBoostMultiplier = () => {
    const cost = 500 * multiplier * multiplier;
    if (cash < cost || isPaused) return;
    soundFX.boost();
    setCash((c) => c - cost);
    setMultiplier((m) => m + 1);
  };

  const handleSubmitEmpireScore = () => {
    soundFX.win();
    setBankedNotice(true);
    callbacksRef.current.onGameOver?.(totalEarned);
    setTimeout(() => setBankedNotice(false), 2200);
  };

  const multCost = 500 * multiplier * multiplier;

  return (
    <div className="w-full h-full bg-[#0E1016] p-4 sm:p-6 overflow-y-auto flex flex-col gap-4">
      {/* Top Tycoon Bar */}
      <div className="bg-[#161A23] border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5">
          <div>
            <div className="text-[11px] text-slate-400">Street Cash</div>
            <div className="font-mono-nums text-2xl font-bold text-emerald-400">
              ${cash.toLocaleString()}
            </div>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <div>
            <div className="text-[11px] text-slate-400">Auto Income</div>
            <div className="font-mono-nums text-lg font-bold text-[#F97316]">
              ${incomePerSec.toLocaleString()}/s
            </div>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <div>
            <div className="text-[11px] text-slate-400">Empire Valuation</div>
            <div className="font-mono-nums text-lg font-bold text-white">
              ${totalEarned.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleBoostMultiplier}
            disabled={cash < multCost}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0E1016] border border-white/10 text-xs font-semibold text-amber-300 hover:border-amber-400/40 disabled:opacity-40 cursor-pointer"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            {multiplier}x → {multiplier + 1}x (${multCost.toLocaleString()})
          </button>

          <button
            type="button"
            onClick={handleSubmitEmpireScore}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white text-xs font-semibold cursor-pointer"
          >
            {bankedNotice ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Coins className="w-3.5 h-3.5" />}
            {bankedNotice ? 'Score Banked!' : 'Bank Empire Score'}
          </button>
        </div>
      </div>

      {/* Business Slots Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {businesses.map((b, idx) => {
          const cost = upgradeCost(b);
          const curIncome = b.baseIncome * Math.max(1, b.level) * multiplier;
          return (
            <div
              key={b.id}
              className="bg-[#161A23] border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400 mb-0.5">
                    <Building2 className="w-3.5 h-3.5 text-[#F97316]" />
                    <span>Level {b.level}</span>
                    {b.hasManager && <span>· Automated</span>}
                  </div>
                  <h3 className="font-display text-base font-bold text-white">{b.name}</h3>
                </div>
                <span className="font-mono-nums text-xs font-bold text-emerald-400">
                  +${curIncome.toLocaleString()}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={b.level === 0}
                  onClick={() => handleManualCollect(b)}
                  className="w-full py-2.5 px-3 rounded-lg bg-[#F97316] hover:bg-[#ea580c] disabled:bg-slate-800 disabled:text-slate-500 text-white font-display font-bold text-xs transition-colors cursor-pointer"
                >
                  {b.level > 0 ? `Collect +$${curIncome.toLocaleString()}` : 'Locked — Buy Level 1'}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={cash < cost}
                    onClick={() => handleUpgrade(idx)}
                    className="py-2 px-2.5 rounded-lg bg-[#0E1016] border border-white/10 text-[11px] font-semibold text-slate-200 hover:border-white/25 disabled:opacity-40 cursor-pointer"
                  >
                    {b.level === 0 ? 'Unlock' : 'Upgrade'} (${cost.toLocaleString()})
                  </button>

                  <button
                    type="button"
                    disabled={b.hasManager || b.level === 0 || cash < b.managerCost}
                    onClick={() => handleHireManager(idx)}
                    className="inline-flex items-center justify-center gap-1 py-2 px-2.5 rounded-lg bg-[#0E1016] border border-white/10 text-[11px] font-semibold text-cyan-300 hover:border-cyan-400/40 disabled:opacity-40 cursor-pointer"
                  >
                    <Users className="w-3 h-3" />
                    {b.hasManager ? 'Managed' : `Hire ($${b.managerCost.toLocaleString()})`}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
