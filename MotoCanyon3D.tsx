import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GameSessionProps } from '../types/game';
import { soundFX } from '../utils/audio';
import {
  applyRoomEnvironment,
  createContactShadowTexture,
  createLoopScheduler,
  createSandstoneRoadTexture,
  createStudioRenderer,
} from './threeHelpers';

type Phase = 'TITLE' | 'PLAYING' | 'GAME_OVER';

function buildSportBike(): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];

  const fairingMat = new THREE.MeshPhysicalMaterial({
    color: 0xdc2626,
    metalness: 0.48,
    roughness: 0.25,
    clearcoat: 1.0,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    metalness: 0.65,
    roughness: 0.45,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x111317,
    metalness: 0.1,
    roughness: 0.88,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    metalness: 0.9,
    roughness: 0.2,
  });
  const riderSuitMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.15,
    roughness: 0.72,
  });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: 0xf97316,
    metalness: 0.35,
    roughness: 0.2,
    clearcoat: 1.0,
  });

  // 1. Frame core
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 1.55), frameMat);
  core.position.set(0, 0.56, 0);
  core.castShadow = true;
  group.add(core);

  // 2. Sculpted fairing & fuel tank
  const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 0.95), fairingMat);
  fairing.position.set(0, 0.74, -0.35);
  fairing.rotation.x = 0.18;
  fairing.castShadow = true;
  group.add(fairing);

  // 3. Front fork & handlebars
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.92, 10), metalMat);
  fork.position.set(0, 0.74, -0.78);
  fork.rotation.x = 0.35;
  group.add(fork);

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.86, 8), frameMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.08, -0.58);
  group.add(handlebar);

  // 4. Headlight
  const headlight = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.14, 0.1),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  headlight.position.set(0, 0.84, -0.88);
  group.add(headlight);

  // 5. Dual wheels
  const wheelGeo = new THREE.TorusGeometry(0.36, 0.1, 10, 22);
  wheelGeo.rotateY(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.14, 12);
  hubGeo.rotateZ(Math.PI / 2);

  for (const wz of [-0.95, 0.92]) {
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.position.set(0, 0.46, wz);
    wheel.castShadow = true;
    wheel.add(new THREE.Mesh(hubGeo, metalMat));
    group.add(wheel);
    wheels.push(wheel);
  }

  // 6. Exhaust pipe
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.85, 10), metalMat);
  exhaust.rotation.x = Math.PI / 2 - 0.15;
  exhaust.position.set(0.28, 0.44, 0.68);
  group.add(exhaust);

  // 7. Rider torso + tucked helmet
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.32), riderSuitMat);
  torso.position.set(0, 1.12, 0.12);
  torso.rotation.x = -0.55;
  torso.castShadow = true;
  group.add(torso);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 14), helmetMat);
  helmet.position.set(0, 1.44, -0.14);
  helmet.castShadow = true;
  group.add(helmet);

  return { group, wheels };
}

export const MotoCanyon3D: React.FC<GameSessionProps> = ({
  muted,
  touchControlsVisible,
  restartSignal,
  isPaused,
  onScoreUpdate,
  onGameOver,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('TITLE');
  const [score, setScore] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [airBonusText, setAirBonusText] = useState('');

  const stateRef = useRef({
    phase: 'TITLE' as Phase,
    isPaused: false,
    keys: { left: false, right: false, boost: false },
    touch: { left: false, right: false, boost: false },
    x: 0,
    y: 0,
    vy: 0,
    velX: 0,
    speed: 42,
    score: 0,
    boostTimer: 0,
    resetRequested: false,
  });

  const callbacksRef = useRef({ onScoreUpdate, onGameOver });
  callbacksRef.current = { onScoreUpdate, onGameOver };

  useEffect(() => {
    soundFX.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    stateRef.current.isPaused = isPaused;
  }, [isPaused]);

  const startGame = () => {
    soundFX.click();
    const s = stateRef.current;
    s.phase = 'PLAYING';
    s.x = 0;
    s.y = 0;
    s.vy = 0;
    s.velX = 0;
    s.speed = 44;
    s.score = 0;
    s.boostTimer = 0;
    s.resetRequested = true;
    setPhase('PLAYING');
    setScore(0);
    setAirBonusText('');
  };

  useEffect(() => {
    if (restartSignal > 0) startGame();
  }, [restartSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const { renderer, isSoftwareGl, dispose: disposeRenderer } = createStudioRenderer(container);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfb923c);
    scene.fog = new THREE.FogExp2(0xfb923c, 0.0095);
    const envTex = applyRoomEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      64,
      Math.max(container.clientWidth, 320) / Math.max(container.clientHeight, 200),
      0.1,
      260
    );
    camera.position.set(0, 3.1, 6.2);

    const hemi = new THREE.HemisphereLight(0xfed7aa, 0x7c2d12, 0.9);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff7ed, 2.0);
    sun.position.set(-22, 32, 16);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -22;
    sun.shadow.camera.right = 22;
    sun.shadow.camera.top = 30;
    sun.shadow.camera.bottom = -30;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    const roadTex = createSandstoneRoadTexture(renderer);
    roadTex.repeat.set(1, 20);
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(10.5, 240),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.65, metalness: 0.08 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -90);
    road.receiveShadow = true;
    scene.add(road);

    const desert = new THREE.Mesh(
      new THREE.PlaneGeometry(280, 260),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.94, metalness: 0.02 })
    );
    desert.rotation.x = -Math.PI / 2;
    desert.position.set(0, -0.04, -90);
    scene.add(desert);

    // Canyon mesa cliffs flanking road
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.9, metalness: 0.05 });
    const rocks: THREE.Mesh[] = [];
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(rockGeo, rockMat);
      const side = i % 2 === 0 ? -1 : 1;
      const sx = 6 + (i % 4) * 2.5;
      const sy = 5 + (i % 5) * 3.2;
      m.scale.set(sx, sy, 8 + (i % 3) * 3);
      m.position.set(side * (12 + sx * 0.6), sy * 0.4, -i * 10);
      scene.add(m);
      rocks.push(m);
    }

    // Player Bike
    const bike = buildSportBike();
    scene.add(bike.group);
    const shadowTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 3.2),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.5 })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.02;
    bike.group.add(contactShadow);

    // Obstacles, Ramps, and Turbo Cells
    const lanes = [-3.2, 0, 3.2];
    interface CanyonObj {
      mesh: THREE.Mesh;
      kind: 'barrier' | 'ramp' | 'turbo';
      laneX: number;
      z: number;
      active: boolean;
    }
    const items: CanyonObj[] = [];
    const barrierMat = new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.5, metalness: 0.2 });
    const rampMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.35 });
    const turboMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.6,
      roughness: 0.2,
      metalness: 0.7,
    });

    for (let i = 0; i < 12; i++) {
      const kind: CanyonObj['kind'] = i % 4 === 0 ? 'ramp' : i % 3 === 0 ? 'turbo' : 'barrier';
      const geo =
        kind === 'ramp'
          ? new THREE.BoxGeometry(2.4, 0.7, 3.6)
          : kind === 'turbo'
            ? new THREE.OctahedronGeometry(0.65, 0)
            : new THREE.BoxGeometry(2.1, 1.0, 0.9);
      const mat = kind === 'ramp' ? rampMat : kind === 'turbo' ? turboMat : barrierMat;
      const mesh = new THREE.Mesh(geo, mat);
      if (kind === 'ramp') mesh.rotation.x = -0.2;
      mesh.castShadow = true;
      const laneX = lanes[(i * 2) % lanes.length];
      const z = -36 - i * 18;
      mesh.position.set(laneX, kind === 'turbo' ? 0.9 : kind === 'ramp' ? 0.2 : 0.5, z);
      scene.add(mesh);
      items.push({ mesh, kind, laneX, z, active: true });
    }

    const resetItems = () => {
      items.forEach((it, i) => {
        it.laneX = lanes[(i * 2) % lanes.length];
        it.z = -38 - i * 19;
        it.active = true;
        it.mesh.visible = true;
        it.mesh.position.set(it.laneX, it.kind === 'turbo' ? 0.9 : it.kind === 'ramp' ? 0.2 : 0.5, it.z);
      });
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'arrowleft') stateRef.current.keys.left = true;
      if (k === 'd' || k === 'arrowright') stateRef.current.keys.right = true;
      if (k === 'w' || k === 'arrowup' || k === ' ') stateRef.current.keys.boost = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'arrowleft') stateRef.current.keys.left = false;
      if (k === 'd' || k === 'arrowright') stateRef.current.keys.right = false;
      if (k === 'w' || k === 'arrowup' || k === ' ') stateRef.current.keys.boost = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    let hudAccum = 0;
    const scheduler = createLoopScheduler(renderer, scene, camera, isSoftwareGl, (delta, elapsed) => {
      const s = stateRef.current;
      if (s.resetRequested) {
        s.resetRequested = false;
        resetItems();
      }

      if (s.phase === 'TITLE') {
        roadTex.offset.y -= delta * 1.4;
        bike.group.position.x = Math.sin(elapsed * 1.1) * 1.5;
        bike.group.rotation.z = -Math.cos(elapsed * 1.1) * 0.22;
        bike.wheels.forEach((w) => (w.rotation.x -= delta * 16));
        camera.lookAt(bike.group.position.x * 0.4, 1.0, -8);
        return;
      }

      if (s.phase !== 'PLAYING' || s.isPaused) return;

      const left = s.keys.left || s.touch.left;
      const right = s.keys.right || s.touch.right;
      const steer = (right ? 1 : 0) - (left ? 1 : 0);

      if (s.boostTimer > 0) {
        s.boostTimer -= delta;
        s.speed = THREE.MathUtils.damp(s.speed, 74, 4.5, delta);
      } else {
        const base = s.keys.boost || s.touch.boost ? 58 : 46;
        s.speed = THREE.MathUtils.damp(s.speed, base + Math.min(14, s.score * 0.002), 3, delta);
      }

      s.velX = THREE.MathUtils.damp(s.velX, steer * 11.2, 10, delta);
      s.x = THREE.MathUtils.clamp(s.x + s.velX * delta, -4.1, 4.1);

      // Jump gravity
      if (s.y > 0 || s.vy > 0) {
        s.vy -= 24 * delta;
        s.y = Math.max(0, s.y + s.vy * delta);
        if (s.y === 0) s.vy = 0;
      }

      // Lean bike into turns + wheelie pitch during boost/air
      bike.group.position.set(s.x, s.y, 0);
      bike.group.rotation.z = THREE.MathUtils.damp(bike.group.rotation.z, -s.velX * 0.042, 11, delta);
      bike.group.rotation.x = s.y > 0.2 ? THREE.MathUtils.clamp(s.vy * 0.035, -0.35, 0.35) : s.boostTimer > 0 ? 0.14 : 0;
      bike.wheels.forEach((w) => (w.rotation.x -= delta * s.speed * 0.52));

      roadTex.offset.y -= delta * s.speed * 0.095;
      rocks.forEach((r) => {
        r.position.z += delta * s.speed;
        if (r.position.z > 18) r.position.z -= 240;
      });

      items.forEach((it) => {
        it.z += delta * s.speed;
        if (it.kind === 'turbo') it.mesh.rotation.y += delta * 4;
        if (it.z > 14) {
          it.z = -185 - Math.random() * 45;
          it.laneX = lanes[Math.floor(Math.random() * lanes.length)];
          it.active = true;
          it.mesh.visible = true;
        }
        it.mesh.position.set(it.laneX, it.kind === 'turbo' ? 0.9 : it.kind === 'ramp' ? 0.2 : 0.5, it.z);

        if (it.active && Math.abs(it.z) < 2.2 && Math.abs(it.laneX - s.x) < 1.5) {
          if (it.kind === 'ramp' && s.y < 0.8) {
            it.active = false;
            s.vy = 11.5;
            s.score += 200;
            soundFX.jump();
            setAirBonusText('CANYON AIR +200');
            setTimeout(() => setAirBonusText(''), 1200);
          } else if (it.kind === 'turbo') {
            it.active = false;
            it.mesh.visible = false;
            s.boostTimer = 2.4;
            s.score += 150;
            soundFX.boost();
          } else if (it.kind === 'barrier' && s.y < 1.1) {
            soundFX.hit();
            s.phase = 'GAME_OVER';
            const finalScore = Math.floor(s.score);
            setPhase('GAME_OVER');
            setScore(finalScore);
            callbacksRef.current.onGameOver?.(finalScore);
          }
        }
      });

      s.score += s.speed * delta * 1.1;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, s.x * 0.72, 7, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 3.1 + s.y * 0.5, 7, delta);
      camera.fov = THREE.MathUtils.damp(camera.fov, s.boostTimer > 0 ? 76 : 64, 5, delta);
      camera.updateProjectionMatrix();
      camera.lookAt(s.x * 0.5, 1.0 + s.y * 0.4, -12);

      hudAccum += delta;
      if (hudAccum >= 0.08) {
        hudAccum = 0;
        const rounded = Math.floor(s.score);
        setScore(rounded);
        setSpeedKmh(Math.round(s.speed * 3.4));
        callbacksRef.current.onScoreUpdate?.(rounded);
      }
    });

    scheduler.start();
    const observer = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 200);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      scheduler.stop();
      envTex.dispose();
      roadTex.dispose();
      shadowTex.dispose();
      disposeRenderer();
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#fb923c] overflow-hidden select-none touch-game-surface">
      <div ref={mountRef} className="w-full h-full" />

      {phase === 'PLAYING' && (
        <div className="pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-4 flex items-start justify-between z-10">
          <div className="bg-[#0E1016]/85 border border-white/10 rounded-lg px-3.5 py-2 flex items-center gap-4">
            <div>
              <div className="text-[11px] text-slate-400">Score</div>
              <div className="font-mono-nums text-lg font-bold text-white">{score.toLocaleString()}</div>
            </div>
            <div className="h-7 w-px bg-white/10" />
            <div>
              <div className="text-[11px] text-slate-400">Speed</div>
              <div className="font-mono-nums text-lg font-bold text-[#F97316]">{speedKmh} km/h</div>
            </div>
          </div>

          {airBonusText && (
            <div className="bg-amber-500 text-slate-950 font-display font-bold text-sm px-3 py-1.5 rounded-lg">
              {airBonusText}
            </div>
          )}
        </div>
      )}

      {phase === 'PLAYING' && touchControlsVisible && (
        <div className="absolute inset-x-0 bottom-3 px-4 flex items-end justify-between z-20 pointer-events-none">
          <div className="flex gap-3 pointer-events-auto">
            <button
              type="button"
              onPointerDown={() => (stateRef.current.touch.left = true)}
              onPointerUp={() => (stateRef.current.touch.left = false)}
              onPointerLeave={() => (stateRef.current.touch.left = false)}
              className="w-16 h-16 rounded-xl bg-[#0E1016]/85 border border-white/20 text-white font-display font-bold text-lg active:bg-[#F97316]"
            >
              LEFT
            </button>
            <button
              type="button"
              onPointerDown={() => (stateRef.current.touch.right = true)}
              onPointerUp={() => (stateRef.current.touch.right = false)}
              onPointerLeave={() => (stateRef.current.touch.right = false)}
              className="w-16 h-16 rounded-xl bg-[#0E1016]/85 border border-white/20 text-white font-display font-bold text-lg active:bg-[#F97316]"
            >
              RIGHT
            </button>
          </div>
          <button
            type="button"
            onPointerDown={() => (stateRef.current.touch.boost = true)}
            onPointerUp={() => (stateRef.current.touch.boost = false)}
            onPointerLeave={() => (stateRef.current.touch.boost = false)}
            className="pointer-events-auto px-5 h-16 rounded-xl bg-[#F97316] text-white font-display font-bold text-base active:scale-95"
          >
            THROTTLE
          </button>
        </div>
      )}

      {phase === 'TITLE' && (
        <div className="absolute inset-0 bg-[#0E1016]/75 flex items-center justify-center p-6 z-20">
          <div className="max-w-md w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center shadow-2xl">
            <p className="text-xs font-medium text-[#F97316] mb-1">Three.js 3D Bike</p>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">Moto Canyon Rush 3D</h3>
            <p className="text-sm text-slate-300 mb-5">
              Carve through sandstone canyons at breakneck speed. Hit yellow ramps to clear roadblocks and collect cyan turbo cells.
            </p>
            <div className="text-xs text-slate-400 mb-5">
              Lean Left/Right with A/D or Arrow Keys · Hold W or Space for Full Throttle
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold text-base transition-colors cursor-pointer"
            >
              Rev Engine
            </button>
          </div>
        </div>
      )}

      {phase === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0E1016]/80 flex items-center justify-center p-6 z-20">
          <div className="max-w-sm w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center shadow-2xl">
            <p className="text-xs font-medium text-rose-400 mb-1">Crashed Out</p>
            <h3 className="font-display text-2xl font-bold text-white mb-3">End of the Line</h3>
            <div className="bg-[#0E1016] border border-white/10 rounded-lg py-3 px-4 mb-5">
              <div className="text-xs text-slate-400">Final Score</div>
              <div className="font-mono-nums text-3xl font-bold text-[#F97316]">{score.toLocaleString()}</div>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold text-base transition-colors cursor-pointer"
            >
              Ride Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
