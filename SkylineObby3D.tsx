import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GameSessionProps } from '../types/game';
import { soundFX } from '../utils/audio';
import {
  applyRoomEnvironment,
  createContactShadowTexture,
  createLoopScheduler,
  createStudioRenderer,
} from './threeHelpers';

type Phase = 'TITLE' | 'PLAYING' | 'VICTORY';

interface PlatformDef {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  kind: 'normal' | 'checkpoint' | 'moving' | 'bounce' | 'finish';
  moveAmp?: number;
  moveSpeed?: number;
  hasSweeper?: boolean;
}

const PLATFORMS: PlatformDef[] = [
  { x: 0, y: 0, z: 0, w: 6, d: 6, kind: 'checkpoint' },
  { x: 0, y: 0.4, z: -8, w: 4.5, d: 4.5, kind: 'normal' },
  { x: 0, y: 0.9, z: -15.5, w: 4.5, d: 4.5, kind: 'normal', hasSweeper: true },
  { x: 0, y: 1.4, z: -23.5, w: 5, d: 5, kind: 'moving', moveAmp: 3.4, moveSpeed: 1.6 },
  { x: 0, y: 1.8, z: -32, w: 5.5, d: 5.5, kind: 'checkpoint' },
  { x: -3.5, y: 2.3, z: -39.5, w: 4, d: 4, kind: 'normal' },
  { x: 3.5, y: 2.8, z: -46.5, w: 4, d: 4, kind: 'normal' },
  { x: 0, y: 3.1, z: -54, w: 4.5, d: 4.5, kind: 'bounce' },
  { x: 0, y: 5.8, z: -64, w: 5.5, d: 5.5, kind: 'checkpoint' },
  { x: 0, y: 6.1, z: -72.5, w: 4.5, d: 4.5, kind: 'moving', moveAmp: 4.2, moveSpeed: 2.0 },
  { x: 0, y: 6.4, z: -81, w: 5, d: 5.5, kind: 'normal', hasSweeper: true },
  { x: 0, y: 6.9, z: -90, w: 7, d: 7, kind: 'finish' },
];

function buildObbyRunner(): {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
} {
  const group = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45, metalness: 0.2 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.15 });
  const visorMat = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.8 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.78, 0.38), suitMat);
  torso.position.y = 1.15;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), darkMat);
  head.position.y = 1.82;
  head.castShadow = true;
  group.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.08), visorMat);
  visor.position.set(0, 1.84, -0.23);
  group.add(visor);

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.26), darkMat);
  leftLeg.position.set(-0.18, 0.36, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.26), darkMat);
  rightLeg.position.set(0.18, 0.36, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  return { group, leftLeg, rightLeg };
}

export const SkylineObby3D: React.FC<GameSessionProps> = ({
  muted,
  touchControlsVisible,
  restartSignal,
  isPaused,
  onScoreUpdate,
  onGameOver,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('TITLE');
  const [checkpointIdx, setCheckpointIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [falls, setFalls] = useState(0);

  const callbacksRef = useRef({ onScoreUpdate, onGameOver });
  callbacksRef.current = { onScoreUpdate, onGameOver };

  const sRef = useRef({
    phase: 'TITLE' as Phase,
    isPaused: false,
    x: 0,
    y: 0.4,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    checkpointIdx: 0,
    score: 0,
    falls: 0,
    elapsedRun: 0,
    keys: { w: false, s: false, a: false, d: false, jump: false },
    touch: { w: false, s: false, a: false, d: false, jump: false },
  });

  useEffect(() => {
    soundFX.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    sRef.current.isPaused = isPaused;
  }, [isPaused]);

  const startGame = () => {
    soundFX.click();
    const s = sRef.current;
    s.phase = 'PLAYING';
    s.x = 0;
    s.y = 0.5;
    s.z = 0;
    s.vx = 0;
    s.vy = 0;
    s.vz = 0;
    s.grounded = true;
    s.checkpointIdx = 0;
    s.score = 0;
    s.falls = 0;
    s.elapsedRun = 0;
    setPhase('PLAYING');
    setCheckpointIdx(0);
    setScore(0);
    setFalls(0);
  };

  useEffect(() => {
    if (restartSignal > 0) startGame();
  }, [restartSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const { renderer, isSoftwareGl, dispose: disposeRenderer } = createStudioRenderer(container);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f172a);
    scene.fog = new THREE.FogExp2(0x0f172a, 0.009);
    const envTex = applyRoomEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      62,
      Math.max(container.clientWidth, 320) / Math.max(container.clientHeight, 200),
      0.1,
      260
    );

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.95);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffedd5, 1.9);
    sun.position.set(22, 42, 18);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    // Distant skyline towers below the sky course
    const towerGeo = new THREE.BoxGeometry(1, 1, 1);
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    const towers = new THREE.InstancedMesh(towerGeo, towerMat, 30);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 30; i++) {
      const x = (i % 2 === 0 ? -1 : 1) * (16 + Math.random() * 45);
      const z = 10 - i * 4.5;
      const h = 25 + Math.random() * 45;
      dummy.position.set(x, -35 + h / 2, z);
      dummy.scale.set(6 + Math.random() * 6, h, 6 + Math.random() * 6);
      dummy.updateMatrix();
      towers.setMatrixAt(i, dummy.matrix);
    }
    towers.instanceMatrix.needsUpdate = true;
    towers.computeBoundingSphere();
    scene.add(towers);

    // Build platforms & sweepers
    const platMeshes: { mesh: THREE.Mesh; def: PlatformDef; idx: number; sweeper?: THREE.Mesh }[] = [];
    const mats = {
      normal: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.2 }),
      checkpoint: new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.35, metalness: 0.3 }),
      moving: new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.35, metalness: 0.35 }),
      bounce: new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.4 }),
      finish: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.65 }),
    };
    const sweeperMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.5,
      roughness: 0.3,
    });

    PLATFORMS.forEach((def, idx) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(def.w, 0.7, def.d), mats[def.kind]);
      mesh.position.set(def.x, def.y - 0.35, def.z);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      scene.add(mesh);

      let sweeper: THREE.Mesh | undefined;
      if (def.hasSweeper) {
        sweeper = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, def.w + 0.8, 10), sweeperMat);
        sweeper.rotation.z = Math.PI / 2;
        sweeper.position.set(def.x, def.y + 0.55, def.z);
        scene.add(sweeper);
      }
      platMeshes.push({ mesh, def, idx, sweeper });
    });

    const runner = buildObbyRunner();
    scene.add(runner.group);
    const shadowTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 1.2),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.5 })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.03;
    runner.group.add(contactShadow);

    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') sRef.current.keys.w = true;
      if (k === 's' || k === 'arrowdown') sRef.current.keys.s = true;
      if (k === 'a' || k === 'arrowleft') sRef.current.keys.a = true;
      if (k === 'd' || k === 'arrowright') sRef.current.keys.d = true;
      if (k === ' ') {
        e.preventDefault();
        sRef.current.keys.jump = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') sRef.current.keys.w = false;
      if (k === 's' || k === 'arrowdown') sRef.current.keys.s = false;
      if (k === 'a' || k === 'arrowleft') sRef.current.keys.a = false;
      if (k === 'd' || k === 'arrowright') sRef.current.keys.d = false;
      if (k === ' ') sRef.current.keys.jump = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    let hudTick = 0;
    const _look = new THREE.Vector3();
    const scheduler = createLoopScheduler(renderer, scene, camera, isSoftwareGl, (delta, elapsed) => {
      const s = sRef.current;

      // Animate moving platforms & rotating sweepers
      platMeshes.forEach((p) => {
        if (p.def.kind === 'moving' && p.def.moveAmp) {
          p.mesh.position.x = p.def.x + Math.sin(elapsed * (p.def.moveSpeed ?? 1.5)) * p.def.moveAmp;
        }
        if (p.sweeper) {
          p.sweeper.rotation.y = elapsed * 2.1;
        }
      });

      if (s.phase === 'TITLE') {
        camera.position.set(Math.sin(elapsed * 0.4) * 12, 8, 10);
        camera.lookAt(0, 2, -25);
        return;
      }

      if (s.phase !== 'PLAYING' || s.isPaused) return;

      s.elapsedRun += delta;
      const moveZ = (s.keys.s || s.touch.s ? 1 : 0) - (s.keys.w || s.touch.w ? 1 : 0);
      const moveX = (s.keys.d || s.touch.d ? 1 : 0) - (s.keys.a || s.touch.a ? 1 : 0);

      s.vx = THREE.MathUtils.damp(s.vx, moveX * 9.5, 12, delta);
      s.vz = THREE.MathUtils.damp(s.vz, moveZ * 9.5, 12, delta);

      if ((s.keys.jump || s.touch.jump) && s.grounded) {
        s.vy = 11.4;
        s.grounded = false;
        soundFX.jump();
      }

      const prevY = s.y;
      s.vy -= 26 * delta;
      s.x += s.vx * delta;
      s.z += s.vz * delta;
      s.y += s.vy * delta;
      s.grounded = false;

      // Platform landing & hazard check
      for (const p of platMeshes) {
        const px = p.mesh.position.x;
        const pyTop = p.def.y;
        const pz = p.def.z;
        const insideX = Math.abs(s.x - px) <= p.def.w / 2 + 0.28;
        const insideZ = Math.abs(s.z - pz) <= p.def.d / 2 + 0.28;

        if (insideX && insideZ && prevY >= pyTop - 0.15 && s.y <= pyTop && s.vy <= 0) {
          s.y = pyTop;
          s.vy = 0;
          s.grounded = true;

          if (p.def.kind === 'bounce') {
            s.vy = 16.5;
            s.grounded = false;
            soundFX.boost();
          } else if (p.def.kind === 'checkpoint' && p.idx > s.checkpointIdx) {
            s.checkpointIdx = p.idx;
            s.score += 350;
            soundFX.coin();
            setCheckpointIdx(p.idx);
          } else if (p.def.kind === 'finish') {
            soundFX.win();
            const speedBonus = Math.max(200, Math.round(2500 - s.elapsedRun * 25));
            const finalScore = Math.max(100, s.score + speedBonus - s.falls * 50);
            s.score = finalScore;
            s.phase = 'VICTORY';
            setScore(finalScore);
            setPhase('VICTORY');
            callbacksRef.current.onGameOver?.(finalScore);
          }
        }

        // Sweeper collision
        if (p.sweeper && Math.abs(s.y - pyTop) < 0.9) {
          const distZ = Math.abs(s.z - pz);
          const distX = Math.abs(s.x - px);
          if (distX < p.def.w / 2 && distZ < 0.7) {
            const ang = p.sweeper.rotation.y;
            const sx = Math.cos(ang);
            const sz = Math.sin(ang);
            const perp = Math.abs((s.x - px) * sz - (s.z - pz) * sx);
            if (perp < 0.45) {
              s.vy = 7;
              s.vz = 8;
              soundFX.hit();
            }
          }
        }
      }

      // Respawn at last checkpoint if fallen
      if (s.y < -12) {
        soundFX.hit();
        const cp = PLATFORMS[s.checkpointIdx] ?? PLATFORMS[0];
        s.x = cp.x;
        s.y = cp.y + 1.2;
        s.z = cp.z;
        s.vx = 0;
        s.vy = 0;
        s.vz = 0;
        s.falls += 1;
        setFalls(s.falls);
      }

      runner.group.position.set(s.x, s.y, s.z);
      const speedHoriz = Math.hypot(s.vx, s.vz);
      if (speedHoriz > 0.6) {
        runner.group.rotation.y = Math.atan2(-s.vx, -s.vz);
        runner.leftLeg.rotation.x = Math.sin(elapsed * 12) * 0.55;
        runner.rightLeg.rotation.x = -Math.sin(elapsed * 12) * 0.55;
      } else {
        runner.leftLeg.rotation.x = 0;
        runner.rightLeg.rotation.x = 0;
      }

      // Dynamic chase camera
      camera.position.x = THREE.MathUtils.damp(camera.position.x, s.x, 7, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, s.y + 4.8, 7, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, s.z + 8.4, 7, delta);
      _look.set(s.x, s.y + 1.1, s.z - 4);
      camera.lookAt(_look);

      hudTick += delta;
      if (hudTick >= 0.1) {
        hudTick = 0;
        const progressScore = Math.max(0, Math.round(Math.abs(s.z) * 18) + s.checkpointIdx * 200);
        s.score = Math.max(s.score, progressScore);
        setScore(s.score);
        callbacksRef.current.onScoreUpdate?.(s.score);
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
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      scheduler.stop();
      envTex.dispose();
      shadowTex.dispose();
      disposeRenderer();
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#0f172a] overflow-hidden select-none touch-game-surface">
      <div ref={mountRef} className="w-full h-full" />

      {phase === 'PLAYING' && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-4 flex items-center justify-between z-10">
            <div className="bg-[#0E1016]/85 border border-white/10 rounded-lg px-3.5 py-2 flex items-center gap-4 text-xs sm:text-sm">
              <span>
                Score: <strong className="font-mono-nums text-white">{score.toLocaleString()}</strong>
              </span>
              <span>
                Checkpoint: <strong className="font-mono-nums text-emerald-400">{checkpointIdx > 0 ? 'Active' : 'Start'}</strong>
              </span>
              <span>
                Falls: <strong className="font-mono-nums text-rose-400">{falls}</strong>
              </span>
            </div>
          </div>

          {touchControlsVisible && (
            <div className="absolute inset-x-0 bottom-3 px-4 flex items-end justify-between z-20 pointer-events-none">
              <div className="grid grid-cols-3 gap-1.5 pointer-events-auto">
                <div />
                <button
                  type="button"
                  onPointerDown={() => (sRef.current.touch.w = true)}
                  onPointerUp={() => (sRef.current.touch.w = false)}
                  className="w-12 h-12 rounded-lg bg-[#0E1016]/85 border border-white/20 text-white font-bold"
                >
                  U
                </button>
                <div />
                <button
                  type="button"
                  onPointerDown={() => (sRef.current.touch.a = true)}
                  onPointerUp={() => (sRef.current.touch.a = false)}
                  className="w-12 h-12 rounded-lg bg-[#0E1016]/85 border border-white/20 text-white font-bold"
                >
                  L
                </button>
                <button
                  type="button"
                  onPointerDown={() => (sRef.current.touch.s = true)}
                  onPointerUp={() => (sRef.current.touch.s = false)}
                  className="w-12 h-12 rounded-lg bg-[#0E1016]/85 border border-white/20 text-white font-bold"
                >
                  D
                </button>
                <button
                  type="button"
                  onPointerDown={() => (sRef.current.touch.d = true)}
                  onPointerUp={() => (sRef.current.touch.d = false)}
                  className="w-12 h-12 rounded-lg bg-[#0E1016]/85 border border-white/20 text-white font-bold"
                >
                  R
                </button>
              </div>
              <button
                type="button"
                onPointerDown={() => (sRef.current.touch.jump = true)}
                onPointerUp={() => (sRef.current.touch.jump = false)}
                className="pointer-events-auto px-6 h-16 rounded-xl bg-[#F97316] text-white font-display font-bold active:scale-95"
              >
                JUMP
              </button>
            </div>
          )}
        </>
      )}

      {phase === 'TITLE' && (
        <div className="absolute inset-0 bg-[#0E1016]/80 flex items-center justify-center p-6 z-20">
          <div className="max-w-md w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center">
            <p className="text-xs font-medium text-[#F97316] mb-1">Three.js 3D Obby</p>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">Skyline Obby 3D</h3>
            <p className="text-sm text-slate-300 mb-5">
              Leap across floating skyline platforms, dodge red rotating sweepers, ride moving cyan bridges, and reach the golden summit!
            </p>
            <div className="text-xs text-slate-400 mb-5">
              Move with WASD or Arrow Keys · Spacebar to Jump
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold transition-colors cursor-pointer"
            >
              Start Obby
            </button>
          </div>
        </div>
      )}

      {phase === 'VICTORY' && (
        <div className="absolute inset-0 bg-[#0E1016]/85 flex items-center justify-center p-6 z-20">
          <div className="max-w-sm w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center">
            <p className="text-xs font-medium text-emerald-400 mb-1">Summit Reached</p>
            <h3 className="font-display text-2xl font-bold text-white mb-3">Obby Cleared!</h3>
            <div className="bg-[#0E1016] border border-white/10 rounded-lg py-3 px-4 mb-5">
              <div className="text-xs text-slate-400">Final Score ({falls} Falls)</div>
              <div className="font-mono-nums text-3xl font-bold text-amber-400">{score.toLocaleString()}</div>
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
