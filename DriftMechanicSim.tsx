import React, { useEffect, useState } from 'react';
import { Gauge, Play, Wrench } from 'lucide-react';
import { GameSessionProps } from '../types/game';
import { soundFX } from '../utils/audio';

interface ClientContract {
  id: string;
  client: string;
  title: string;
  targetHp: number;
  targetHandling: number;
  targetGrip: number;
  reward: number;
}

const CONTRACTS: ClientContract[] = [
  {
    id: 'c1',
    client: 'Maya V.',
    title: 'Midnight Highway Build',
    targetHp: 340,
    targetHandling: 65,
    targetGrip: 60,
    reward: 650,
  },
  {
    id: 'c2',
    client: 'Kieran R.',
    title: 'Canyon Switchback Spec',
    targetHp: 420,
    targetHandling: 85,
    targetGrip: 82,
    reward: 1100,
  },
  {
    id: 'c3',
    client: 'Sora K.',
    title: 'Street King Pro Drift',
    targetHp: 560,
    targetHandling: 92,
    targetGrip: 88,
    reward: 1750,
  },
];

export const DriftMechanicSim: React.FC<GameSessionProps> = ({
  muted,
  restartSignal,
  onScoreUpdate,
  onGameOver,
}) => {
  const [cash, setCash] = useState(400);
  const [repScore, setRepScore] = useState(0);
  const [contractIdx, setContractIdx] = useState(0);
  const [engineLvl, setEngineLvl] = useState(1);
  const [turboLvl, setTurboLvl] = useState(1);
  const [suspensionLvl, setSuspensionLvl] = useState(1);
  const [tireLvl, setTireLvl] = useState(1);
  const [dynoRunning, setDynoRunning] = useState(false);
  const [dynoRpm, setDynoRpm] = useState(1200);
  const [statusMsg, setStatusMsg] = useState('Upgrade parts to match the client spec, then run a Dyno Test!');

  useEffect(() => {
    soundFX.setMuted(muted);
  }, [muted]);

  const resetSim = () => {
    setCash(400);
    setRepScore(0);
    setContractIdx(0);
    setEngineLvl(1);
    setTurboLvl(1);
    setSuspensionLvl(1);
    setTireLvl(1);
    setDynoRunning(false);
    setDynoRpm(1200);
    setStatusMsg('Upgrade parts to match the client spec, then run a Dyno Test!');
  };

  useEffect(() => {
    if (restartSignal > 0) resetSim();
  }, [restartSignal]);

  const hp = 210 + engineLvl * 55 + turboLvl * 65;
  const handling = Math.min(100, 35 + suspensionLvl * 14);
  const grip = Math.min(100, 30 + tireLvl * 15);
  const contract = CONTRACTS[contractIdx % CONTRACTS.length];

  const specMet =
    hp >= contract.targetHp && handling >= contract.targetHandling && grip >= contract.targetGrip;

  const upgradePart = (
    current: number,
    setter: React.Dispatch<React.SetStateAction<number>>,
    baseCost: number
  ) => {
    const cost = baseCost * current;
    if (cash < cost) return;
    soundFX.click();
    setCash((c) => c - cost);
    setter((lvl) => lvl + 1);
    setStatusMsg('Part installed! Check specs or run Dyno Test.');
  };

  const runDynoTest = () => {
    if (dynoRunning) return;
    soundFX.boost();
    setDynoRunning(true);
    let rpm = 1400;
    const interval = window.setInterval(() => {
      rpm += 850;
      setDynoRpm(Math.min(8200, rpm));
      if (rpm >= 8200) {
        window.clearInterval(interval);
        setDynoRunning(false);
        setDynoRpm(1200);
        if (specMet) {
          soundFX.win();
          const nextScore = repScore + contract.reward;
          setRepScore(nextScore);
          setCash((c) => c + contract.reward);
          onScoreUpdate?.(nextScore);
          if (contractIdx >= CONTRACTS.length - 1) {
            onGameOver?.(nextScore);
            setStatusMsg(`Build delivered for ${contract.client}! Master Tuner score banked.`);
          } else {
            setStatusMsg(`Build passed dyno! +$${contract.reward} earned. Next client contract unlocked.`);
            setContractIdx((i) => i + 1);
          }
        } else {
          soundFX.hit();
          const practiceCash = 120;
          setCash((c) => c + practiceCash);
          setStatusMsg(`Dyno test complete (+$${practiceCash} tuning fee). Push specs higher to fulfill ${contract.client}'s order!`);
        }
      }
    }, 110);
  };

  return (
    <div className="w-full h-full bg-[#0E1016] p-4 sm:p-6 overflow-y-auto flex flex-col gap-4">
      {/* Header Stats */}
      <div className="bg-[#161A23] border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-5">
          <div>
            <div className="text-[11px] text-slate-400">Garage Budget</div>
            <div className="font-mono-nums text-xl font-bold text-emerald-400">${cash.toLocaleString()}</div>
          </div>
          <div className="h-7 w-px bg-white/10" />
          <div>
            <div className="text-[11px] text-slate-400">Reputation Score</div>
            <div className="font-mono-nums text-xl font-bold text-[#F97316]">{repScore.toLocaleString()}</div>
          </div>
        </div>
        <div className="text-xs text-slate-300">
          Active Client: <strong className="text-white">{contract.client}</strong> — {contract.title}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1">
        {/* Spec & Dyno Panel */}
        <div className="lg:col-span-5 bg-[#161A23] border border-white/10 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Gauge className="w-5 h-5 text-[#F97316]" />
                Dyno Telemetry
              </h3>
              <span className="font-mono-nums text-sm font-bold text-cyan-400">{dynoRpm} RPM</span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-300">Horsepower (Target {contract.targetHp} HP)</span>
                  <span className={`font-mono-nums font-bold ${hp >= contract.targetHp ? 'text-emerald-400' : 'text-white'}`}>
                    {hp} HP
                  </span>
                </div>
                <div className="h-2 bg-[#0E1016] rounded-full overflow-hidden">
                  <div className="h-full bg-[#F97316] transition-all" style={{ width: `${Math.min(100, (hp / 700) * 100)}%` }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-300">Handling (Target {contract.targetHandling})</span>
                  <span className={`font-mono-nums font-bold ${handling >= contract.targetHandling ? 'text-emerald-400' : 'text-white'}`}>
                    {handling}/100
                  </span>
                </div>
                <div className="h-2 bg-[#0E1016] rounded-full overflow-hidden">
                  <div className="h-full bg-cyan-400 transition-all" style={{ width: `${handling}%` }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-300">Tire Grip (Target {contract.targetGrip})</span>
                  <span className={`font-mono-nums font-bold ${grip >= contract.targetGrip ? 'text-emerald-400' : 'text-white'}`}>
                    {grip}/100
                  </span>
                </div>
                <div className="h-2 bg-[#0E1016] rounded-full overflow-hidden">
                  <div className="h-full bg-amber-400 transition-all" style={{ width: `${grip}%` }} />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-white/10">
            <p className="text-xs text-slate-300">{statusMsg}</p>
            <button
              type="button"
              disabled={dynoRunning}
              onClick={runDynoTest}
              className="w-full py-3 px-4 rounded-lg bg-[#F97316] hover:bg-[#ea580c] disabled:opacity-60 text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {dynoRunning ? 'Testing on Dyno...' : specMet ? `Deliver Build (+$${contract.reward})` : 'Run Dyno Test (+$120)'}
            </button>
          </div>
        </div>

        {/* Parts Bay */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {[
            { name: 'Forged Pistons & Cam', stat: '+55 HP', lvl: engineLvl, cost: 140 * engineLvl, onBuy: () => upgradePart(engineLvl, setEngineLvl, 140) },
            { name: 'Twin-Scroll Turbo Kit', stat: '+65 HP', lvl: turboLvl, cost: 175 * turboLvl, onBuy: () => upgradePart(turboLvl, setTurboLvl, 175) },
            { name: 'Track Coilovers', stat: '+14 Handling', lvl: suspensionLvl, cost: 120 * suspensionLvl, onBuy: () => upgradePart(suspensionLvl, setSuspensionLvl, 120) },
            { name: 'Semi-Slick Tires', stat: '+15 Grip', lvl: tireLvl, cost: 110 * tireLvl, onBuy: () => upgradePart(tireLvl, setTireLvl, 110) },
          ].map((part) => (
            <div key={part.name} className="bg-[#161A23] border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                  <Wrench className="w-3.5 h-3.5 text-[#F97316]" />
                  <span>Stage {part.lvl}</span>
                  <span>· {part.stat}</span>
                </div>
                <h4 className="font-display text-base font-bold text-white">{part.name}</h4>
              </div>
              <button
                type="button"
                disabled={cash < part.cost || dynoRunning}
                onClick={part.onBuy}
                className="w-full py-2.5 px-3 rounded-lg bg-[#0E1016] border border-white/10 hover:border-[#F97316] disabled:opacity-40 text-xs font-semibold text-white cursor-pointer"
              >
                Install Upgrade (${part.cost})
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
