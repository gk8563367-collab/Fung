import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GameSessionProps } from '../types/game';
import { soundFX } from '../utils/audio';
import {
  applyRoomEnvironment,
  createCityGridTexture,
  createContactShadowTexture,
  createLoopScheduler,
  createStudioRenderer,
} from './threeHelpers';

type Phase = 'TITLE' | 'PLAYING' | 'VICTORY';

interface BuildingBox {
  x: number;
  z: number;
  w: number;
  d: number;
}

interface RampBox {
  x: number;
  z: number;
  w: number;
  d: number;
}

function buildCruiser(): { group: THREE.Group; frontWheels: THREE.Mesh[]; allWheels: THREE.Mesh[] } {
  const group = new THREE.Group();
  const frontWheels: THREE.Mesh[] = [];
  const allWheels: THREE.Mesh[] = [];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xea580c,
    metalness: 0.45,
    roughness: 0.28,
    clearcoat: 0.9,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.65,
    roughness: 0.2,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    metalness: 0.3,
    roughness: 0.78,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    metalness: 0.9,
    roughness: 0.2,
  });

  // 1. Lower cruiser body
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.56, 4.0), bodyMat);
  base.position.y = 0.52;
  base.castShadow = true;
  group.add(base);

  // 2. Cabin top
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.52, 2.2), cabinMat);
  cabin.position.set(0, 1.02, 0.2);
  cabin.castShadow = true;
  group.add(cabin);

  // 3. Roof rack rails
  for (const rx of [-0.62, 0.62]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.7), trimMat);
    rail.position.set(rx, 1.32, 0.22);
    group.add(rail);
  }

  // 4. Front bumper & grille
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.22, 0.28), trimMat);
  bumper.position.set(0, 0.34, -1.96);
  group.add(bumper);

  // 5. Headlights & taillights
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  for (const lx of [-0.68, 0.68]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.06), headMat);
    h.position.set(lx, 0.56, -2.01);
    group.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.06), tailMat);
    t.position.set(lx, 0.56, 2.01);
    group.add(t);
  }

  // 6. 4 Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.32, 10);
  rimGeo.rotateZ(Math.PI / 2);

  const coords: [number, number, number, boolean][] = [
    [-0.98, 0.38, -1.25, true],
    [0.98, 0.38, -1.25, true],
    [-0.98, 0.38, 1.25, false],
    [0.98, 0.38, 1.25, false],
  ];
  for (const [wx, wy, wz, isFront] of coords) {
    const wheel = new THREE.Mesh(wheelGeo, trimMat);
    wheel.position.set(wx, wy, wz);
    wheel.castShadow = true;
    wheel.add(new THREE.Mesh(rimGeo, rimMat));
    group.add(wheel);
    allWheels.push(wheel);
    if (isFront) frontWheels.push(wheel);
  }

  return { group, frontWheels, allWheels };
}

export const MetroRoam3D: React.FC<GameSessionProps> = ({
  muted,
  touchControlsVisible,
  restartSignal,
  isPaused,
  onScoreUpdate,
  onGameOver,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const radarCanvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>('TITLE');
  const [crownsFound, setCrownsFound] = useState(0);
  const [totalCrowns] = useState(12);
  const [score, setScore] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(0);

  const stateRef = useRef({
    phase: 'TITLE' as Phase,
    isPaused: false,
    keys: { up: false, down: false, left: false, right: false, jump: false },
    touch: { up: false, down: false, left: false, right: false, jump: false },
    x: 0,
    y: 0,
    z: 18,
    vy: 0,
    heading: 0,
    speed: 0,
    score: 0,
    crowns: 0,
    stuntTimer: 0,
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
    s.z = 18;
    s.vy = 0;
    s.heading = 0;
    s.speed = 0;
    s.score = 0;
    s.crowns = 0;
    s.stuntTimer = 0;
    s.resetRequested = true;
    setPhase('PLAYING');
    setCrownsFound(0);
    setScore(0);
  };

  useEffect(() => {
    if (restartSignal > 0) startGame();
  }, [restartSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const { renderer, isSoftwareGl, dispose: disposeRenderer } = createStudioRenderer(container);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x93c5fd);
    scene.fog = new THREE.FogExp2(0x93c5fd, 0.0062);
    const envTex = applyRoomEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      60,
      Math.max(container.clientWidth, 320) / Math.max(container.clientHeight, 200),
      0.1,
      320
    );
    camera.position.set(0, 7, 30);

    // Golden-hour sunlit city rig
    const hemi = new THREE.HemisphereLight(0xbae6fd, 0x475569, 0.9);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 2.0);
    sun.position.set(45, 70, 35);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -65;
    sun.shadow.camera.right = 65;
    sun.shadow.camera.top = 65;
    sun.shadow.camera.bottom = -65;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    // Extended open ground + central city plaza grid
    const cityTex = createCityGridTexture(renderer);
    const groundMat = new THREE.MeshStandardMaterial({
      map: cityTex,
      roughness: 0.85,
      metalness: 0.08,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Asphalt avenue cross-roads
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.6, metalness: 0.1 });
    const aveEW = new THREE.Mesh(new THREE.PlaneGeometry(200, 14), roadMat);
    aveEW.rotation.x = -Math.PI / 2;
    aveEW.position.y = 0.02;
    scene.add(aveEW);

    const aveNS = new THREE.Mesh(new THREE.PlaneGeometry(14, 200), roadMat);
    aveNS.rotation.x = -Math.PI / 2;
    aveNS.position.y = 0.03;
    scene.add(aveNS);

    // Architectural city towers with collision boxes
    const buildings: BuildingBox[] = [];
    const towerPalette = [0x334155, 0x475569, 0x1e293b, 0x64748b, 0x273549];
    const towerSpots: [number, number, number, number, number][] = [
      [-28, -28, 14, 26, 14],
      [28, -28, 16, 34, 14],
      [-28, 28, 14, 22, 16],
      [28, 28, 15, 30, 15],
      [-58, -18, 16, 38, 18],
      [58, -20, 18, 28, 16],
      [-58, 32, 16, 24, 16],
      [58, 34, 14, 42, 18],
      [-20, -64, 18, 32, 14],
      [22, -64, 16, 25, 16],
      [-22, 64, 16, 29, 14],
      [24, 64, 18, 36, 16],
    ];

    towerSpots.forEach(([x, z, w, h, d], idx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: towerPalette[idx % towerPalette.length],
        roughness: 0.45,
        metalness: 0.3,
      });
      const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      tower.position.set(x, h / 2, z);
      tower.castShadow = true;
      tower.receiveShadow = true;
      scene.add(tower);

      // Rooftop cap trim
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.6, 0.7, d + 0.6),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4, metalness: 0.4 })
      );
      cap.position.set(x, h + 0.35, z);
      scene.add(cap);

      buildings.push({ x, z, w, d });
    });

    // Natural outer mountain/hill perimeter so world never ends in an indoor box
    const hillGeo = new THREE.ConeGeometry(22, 28, 6);
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x3f4e63, roughness: 0.92, metalness: 0.05 });
    const hills = new THREE.InstancedMesh(hillGeo, hillMat, 28);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * Math.PI * 2;
      const dist = 128 + (i % 3) * 14;
      dummy.position.set(Math.cos(angle) * dist, 12, Math.sin(angle) * dist);
      dummy.scale.set(1.1 + (i % 3) * 0.3, 0.8 + (i % 4) * 0.25, 1.1);
      dummy.rotation.y = i * 0.7;
      dummy.updateMatrix();
      hills.setMatrixAt(i, dummy.matrix);
    }
    hills.instanceMatrix.needsUpdate = true;
    hills.computeBoundingSphere();
    scene.add(hills);

    // Instanced park trees along avenues
    const trunkGeo = new THREE.CylinderGeometry(0.3, 0.4, 2.2, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const leafGeo = new THREE.DodecahedronGeometry(1.4, 0);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 });
    const treePositions: [number, number][] = [
      [-11, -14], [11, -14], [-11, 14], [11, 14],
      [-42, -11], [42, -11], [-42, 11], [42, 11],
      [-11, -44], [11, -44], [-11, 44], [11, 44],
    ];
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, treePositions.length);
    treePositions.forEach(([tx, tz], i) => {
      dummy.position.set(tx, 1.1, tz);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, 3.0, tz);
      dummy.scale.setScalar(0.9 + (i % 3) * 0.12);
      dummy.updateMatrix();
      leaves.setMatrixAt(i, dummy.matrix);
    });
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    leaves.computeBoundingSphere();
    scene.add(trunks, leaves);

    // 4 Stunt Jump Ramps
    const ramps: RampBox[] = [
      { x: 0, z: -26, w: 6, d: 8 },
      { x: 0, z: 42, w: 6, d: 8 },
      { x: -36, z: 0, w: 6, d: 8 },
      { x: 36, z: 0, w: 6, d: 8 },
    ];
    const rampMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.35 });
    ramps.forEach((r) => {
      const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(r.w, 1.4, r.d), rampMat);
      rampMesh.position.set(r.x, 0.3, r.z);
      rampMesh.rotation.x = -0.22;
      rampMesh.castShadow = true;
      scene.add(rampMesh);
    });

    // 12 Collectible Street Crowns
    interface CrownItem {
      mesh: THREE.Group;
      x: number;
      y: number;
      z: number;
      collected: boolean;
    }
    const crownCoords: [number, number, number][] = [
      [0, 1.3, 0],
      [0, 3.2, -26],
      [0, 3.2, 42],
      [-36, 3.2, 0],
      [36, 3.2, 0],
      [-44, 1.3, -44],
      [44, 1.3, -44],
      [-44, 1.3, 46],
      [44, 1.3, 46],
      [0, 1.3, -72],
      [-72, 1.3, 0],
      [72, 1.3, 0],
    ];
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.9,
      roughness: 0.18,
      emissive: 0xa16207,
      emissiveIntensity: 0.45,
    });
    const crowns: CrownItem[] = crownCoords.map(([cx, cy, cz]) => {
      const grp = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.16, 10, 24), crownMat);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), crownMat);
      grp.add(ring, gem);
      grp.position.set(cx, cy, cz);
      scene.add(grp);
      return { mesh: grp, x: cx, y: cy, z: cz, collected: false };
    });

    // Player Street Cruiser
    const cruiser = buildCruiser();
    scene.add(cruiser.group);
    const shadowTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 4.8),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.5 })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.04;
    cruiser.group.add(contactShadow);

    const resetWorld = () => {
      crowns.forEach((c) => {
        c.collected = false;
        c.mesh.visible = true;
      });
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') stateRef.current.keys.up = true;
      if (k === 's' || k === 'arrowdown') stateRef.current.keys.down = true;
      if (k === 'a' || k === 'arrowleft') stateRef.current.keys.left = true;
      if (k === 'd' || k === 'arrowright') stateRef.current.keys.right = true;
      if (k === ' ') stateRef.current.keys.jump = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') stateRef.current.keys.up = false;
      if (k === 's' || k === 'arrowdown') stateRef.current.keys.down = false;
      if (k === 'a' || k === 'arrowleft') stateRef.current.keys.left = false;
      if (k === 'd' || k === 'arrowright') stateRef.current.keys.right = false;
      if (k === ' ') stateRef.current.keys.jump = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    let hudTimer = 0;
    const _camTarget = new THREE.Vector3();
    const scheduler = createLoopScheduler(renderer, scene, camera, isSoftwareGl, (delta, elapsed) => {
      const s = stateRef.current;
      if (s.resetRequested) {
        s.resetRequested = false;
        resetWorld();
      }

      // Spin crowns
      crowns.forEach((c) => {
        if (!c.collected) {
          c.mesh.rotation.y += delta * 2.2;
          c.mesh.position.y = c.y + Math.sin(elapsed * 3 + c.x) * 0.22;
        }
      });

      if (s.phase === 'TITLE') {
        const orbitAngle = elapsed * 0.35;
        cruiser.group.position.set(0, 0, 18);
        camera.position.set(Math.sin(orbitAngle) * 14, 6.5, 18 + Math.cos(orbitAngle) * 14);
        camera.lookAt(0, 1.2, 18);
        return;
      }

      if (s.phase !== 'PLAYING' || s.isPaused) return;

      const accel = s.keys.up || s.touch.up ? 1 : s.keys.down || s.touch.down ? -0.75 : 0;
      const steer = (s.keys.left || s.touch.left ? 1 : 0) - (s.keys.right || s.touch.right ? 1 : 0);

      if (accel !== 0) {
        s.speed = THREE.MathUtils.clamp(s.speed + accel * 28 * delta, -14, 34);
      } else {
        s.speed = THREE.MathUtils.damp(s.speed, 0, 2.8, delta);
      }

      const steerFactor = Math.abs(s.speed) > 1 ? Math.sign(s.speed) : 0;
      s.heading += steer * 2.2 * delta * steerFactor;

      const nextX = s.x - Math.sin(s.heading) * s.speed * delta;
      const nextZ = s.z - Math.cos(s.heading) * s.speed * delta;

      // Perimeter clamp inside mountain ring
      let blocked = Math.abs(nextX) > 94 || Math.abs(nextZ) > 94;
      for (const b of buildings) {
        if (Math.abs(nextX - b.x) < b.w / 2 + 1.3 && Math.abs(nextZ - b.z) < b.d / 2 + 1.3) {
          blocked = true;
          break;
        }
      }

      if (!blocked) {
        s.x = nextX;
        s.z = nextZ;
      } else {
        s.speed *= -0.35;
        soundFX.bounce();
      }

      // Ramp boost / jump physics
      let onRamp = false;
      for (const r of ramps) {
        if (Math.abs(s.x - r.x) < r.w / 2 + 0.6 && Math.abs(s.z - r.z) < r.d / 2 + 0.6) {
          onRamp = true;
          if (s.y <= 0.6 && Math.abs(s.speed) > 12) {
            s.vy = 10.5;
            soundFX.boost();
            s.score += 100;
          }
        }
      }
      if ((s.keys.jump || s.touch.jump) && s.y <= 0.05) {
        s.vy = 8.5;
        soundFX.jump();
      }

      if (s.y > 0 || s.vy > 0 || onRamp) {
        s.vy -= 22 * delta;
        s.y = Math.max(0, s.y + s.vy * delta);
        if (s.y === 0) s.vy = 0;
      }

      cruiser.group.position.set(s.x, s.y, s.z);
      cruiser.group.rotation.y = s.heading;
      cruiser.group.rotation.x = s.y > 0.2 ? THREE.MathUtils.clamp(s.vy * 0.04, -0.25, 0.25) : 0;
      cruiser.allWheels.forEach((w) => (w.rotation.x -= s.speed * delta * 0.8));

      // Collect crowns
      for (const c of crowns) {
        if (!c.collected) {
          const dx = s.x - c.x;
          const dy = s.y + 0.8 - c.y;
          const dz = s.z - c.z;
          if (dx * dx + dy * dy + dz * dz < 9.5) {
            c.collected = true;
            c.mesh.visible = false;
            s.crowns += 1;
            s.score += 250;
            soundFX.coin();
            setCrownsFound(s.crowns);
            if (s.crowns >= totalCrowns) {
              soundFX.win();
              s.phase = 'VICTORY';
              const finalScore = Math.floor(s.score + 500);
              setPhase('VICTORY');
              setScore(finalScore);
              callbacksRef.current.onGameOver?.(finalScore);
            }
          }
        }
      }

      // Smooth chase camera
      const camDist = 9.2;
      const desiredCamX = s.x + Math.sin(s.heading) * camDist;
      const desiredCamZ = s.z + Math.cos(s.heading) * camDist;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamX, 6.5, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 4.4 + s.y * 0.65, 6.5, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamZ, 6.5, delta);
      _camTarget.set(s.x - Math.sin(s.heading) * 6, 1.1 + s.y * 0.5, s.z - Math.cos(s.heading) * 6);
      camera.lookAt(_camTarget);

      // Update radar minimap + HUD
      hudTimer += delta;
      if (hudTimer >= 0.06) {
        hudTimer = 0;
        const rounded = Math.floor(s.score);
        setScore(rounded);
        setSpeedKmh(Math.round(Math.abs(s.speed) * 4.2));
        callbacksRef.current.onScoreUpdate?.(rounded);

        const rCanvas = radarCanvasRef.current;
        if (rCanvas) {
          const rCtx = rCanvas.getContext('2d');
          if (rCtx) {
            rCtx.fillStyle = '#0e1016';
            rCtx.fillRect(0, 0, 108, 108);
            rCtx.strokeStyle = 'rgba(255,255,255,0.14)';
            rCtx.strokeRect(0, 0, 108, 108);
            // Buildings
            rCtx.fillStyle = '#334155';
            buildings.forEach((b) => {
              const rx = 54 + (b.x / 100) * 50;
              const rz = 54 + (b.z / 100) * 50;
              const rw = (b.w / 100) * 50;
              const rd = (b.d / 100) * 50;
              rCtx.fillRect(rx - rw / 2, rz - rd / 2, rw, rd);
            });
            // Uncollected crowns
            rCtx.fillStyle = '#facc15';
            crowns.forEach((c) => {
              if (c.collected) return;
              const rx = 54 + (c.x / 100) * 50;
              const rz = 54 + (c.z / 100) * 50;
              rCtx.beginPath();
              rCtx.arc(rx, rz, 2.6, 0, Math.PI * 2);
              rCtx.fill();
            });
            // Player dot
            rCtx.fillStyle = '#f97316';
            const px = 54 + (s.x / 100) * 50;
            const pz = 54 + (s.z / 100) * 50;
            rCtx.beginPath();
            rCtx.arc(px, pz, 3.8, 0, Math.PI * 2);
            rCtx.fill();
          }
        }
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
      cityTex.dispose();
      shadowTex.dispose();
      disposeRenderer();
    };
  }, [totalCrowns]);

  return (
    <div className="relative w-full h-full bg-[#93c5fd] overflow-hidden select-none touch-game-surface">
      <div ref={mountRef} className="w-full h-full" />

      {phase === 'PLAYING' && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-4 flex items-start justify-between gap-4 z-10">
            <div className="bg-[#0E1016]/85 border border-white/10 rounded-lg px-3.5 py-2 flex items-center gap-4">
              <div>
                <div className="text-[11px] text-slate-400">Crowns</div>
                <div className="font-mono-nums text-lg font-bold text-amber-400">
                  {crownsFound} / {totalCrowns}
                </div>
              </div>
              <div className="h-7 w-px bg-white/10" />
              <div>
                <div className="text-[11px] text-slate-400">Score</div>
                <div className="font-mono-nums text-lg font-bold text-white">{score.toLocaleString()}</div>
              </div>
              <div className="h-7 w-px bg-white/10 hidden sm:block" />
              <div className="hidden sm:block">
                <div className="text-[11px] text-slate-400">Speed</div>
                <div className="font-mono-nums text-lg font-bold text-[#F97316]">{speedKmh} km/h</div>
              </div>
            </div>

            <div className="bg-[#0E1016]/85 border border-white/10 rounded-lg p-1.5">
              <canvas ref={radarCanvasRef} width={108} height={108} className="rounded block" />
            </div>
          </div>

          {touchControlsVisible && (
            <div className="absolute inset-x-0 bottom-3 px-4 flex items-end justify-between z-20 pointer-events-none">
              <div className="flex gap-2 pointer-events-auto">
                <button
                  type="button"
                  onPointerDown={() => (stateRef.current.touch.left = true)}
                  onPointerUp={() => (stateRef.current.touch.left = false)}
                  onPointerLeave={() => (stateRef.current.touch.left = false)}
                  className="w-14 h-14 rounded-xl bg-[#0E1016]/85 border border-white/20 text-white font-display font-bold active:bg-[#F97316]"
                >
                  L
                </button>
                <button
                  type="button"
                  onPointerDown={() => (stateRef.current.touch.right = true)}
                  onPointerUp={() => (stateRef.current.touch.right = false)}
                  onPointerLeave={() => (stateRef.current.touch.right = false)}
                  className="w-14 h-14 rounded-xl bg-[#0E1016]/85 border border-white/20 text-white font-display font-bold active:bg-[#F97316]"
                >
                  R
                </button>
              </div>
              <div className="flex gap-2 pointer-events-auto">
                <button
                  type="button"
                  onPointerDown={() => (stateRef.current.touch.jump = true)}
                  onPointerUp={() => (stateRef.current.touch.jump = false)}
                  onPointerLeave={() => (stateRef.current.touch.jump = false)}
                  className="px-4 h-14 rounded-xl bg-amber-500 text-slate-950 font-display font-bold active:scale-95"
                >
                  HOP
                </button>
                <button
                  type="button"
                  onPointerDown={() => (stateRef.current.touch.down = true)}
                  onPointerUp={() => (stateRef.current.touch.down = false)}
                  onPointerLeave={() => (stateRef.current.touch.down = false)}
                  className="px-4 h-14 rounded-xl bg-[#0E1016]/85 border border-white/20 text-white font-display font-bold"
                >
                  REV
                </button>
                <button
                  type="button"
                  onPointerDown={() => (stateRef.current.touch.up = true)}
                  onPointerUp={() => (stateRef.current.touch.up = false)}
                  onPointerLeave={() => (stateRef.current.touch.up = false)}
                  className="px-5 h-14 rounded-xl bg-[#F97316] text-white font-display font-bold active:scale-95"
                >
                  GAS
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {phase === 'TITLE' && (
        <div className="absolute inset-0 bg-[#0E1016]/70 flex items-center justify-center p-6 z-20">
          <div className="max-w-md w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center shadow-2xl">
            <p className="text-xs font-medium text-[#F97316] mb-1">Three.js 3D Open World</p>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">Metro Roam 3D</h3>
            <p className="text-sm text-slate-300 mb-5">
              Cruise a sunlit 3D city district, launch off stunt ramps, and track down all 12 Golden Street Crowns using your radar.
            </p>
            <div className="text-xs text-slate-400 mb-5">
              Drive with WASD or Arrow Keys · Spacebar to Hop
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold text-base transition-colors cursor-pointer"
            >
              Enter City
            </button>
          </div>
        </div>
      )}

      {phase === 'VICTORY' && (
        <div className="absolute inset-0 bg-[#0E1016]/80 flex items-center justify-center p-6 z-20">
          <div className="max-w-sm w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center shadow-2xl">
            <p className="text-xs font-medium text-emerald-400 mb-1">District Cleared</p>
            <h3 className="font-display text-2xl font-bold text-white mb-3">Street King Crowned</h3>
            <div className="bg-[#0E1016] border border-white/10 rounded-lg py-3 px-4 mb-5">
              <div className="text-xs text-slate-400">Final Score</div>
              <div className="font-mono-nums text-3xl font-bold text-amber-400">{score.toLocaleString()}</div>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold text-base transition-colors cursor-pointer"
            >
              Roam Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
