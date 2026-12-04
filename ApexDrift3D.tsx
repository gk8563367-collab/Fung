import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GameSessionProps } from '../types/game';
import { soundFX } from '../utils/audio';
import {
  applyRoomEnvironment,
  createAsphaltTexture,
  createContactShadowTexture,
  createLoopScheduler,
  createStudioRenderer,
} from './threeHelpers';

type Phase = 'TITLE' | 'PLAYING' | 'GAME_OVER';

function buildSportsCar(bodyColor: number, accentColor: number, isPlayer: boolean): {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  flames: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  const flames: THREE.Mesh[] = [];

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    metalness: 0.55,
    roughness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    metalness: 0.4,
    roughness: 0.72,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    metalness: 0.5,
    roughness: 0.3,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.85,
    roughness: 0.12,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x12141a,
    metalness: 0.1,
    roughness: 0.88,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    metalness: 0.92,
    roughness: 0.18,
  });

  // 1. Main sculpted lower chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.48, 4.1), paintMat);
  chassis.position.set(0, 0.44, 0);
  chassis.castShadow = true;
  group.add(chassis);

  // 2. Front splitter
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.1, 0.45), trimMat);
  splitter.position.set(0, 0.22, -1.96);
  group.add(splitter);

  // 3. Cabin greenhouse
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.44, 2.0), glassMat);
  cabin.position.set(0, 0.85, 0.15);
  cabin.castShadow = true;
  group.add(cabin);

  // 4. Hood racing stripe / roof accent
  const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.03, 1.45), accentMat);
  hoodStripe.position.set(0, 0.69, -1.15);
  group.add(hoodStripe);

  // 5. Rear GT wing + twin struts
  if (isPlayer) {
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.08, 0.34), accentMat);
    wingBlade.position.set(0, 1.04, 1.82);
    wingBlade.castShadow = true;
    group.add(wingBlade);

    for (const sx of [-0.55, 0.55]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.16), trimMat);
      strut.position.set(sx, 0.84, 1.82);
      group.add(strut);
    }
  }

  // 6. Headlights & Taillights
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  for (const lx of [-0.66, 0.66]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.08), headMat);
    head.position.set(lx, 0.48, -2.05);
    group.add(head);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.08), tailMat);
    tail.position.set(lx, 0.52, 2.05);
    group.add(tail);
  }

  // 7. 4 Wheels + Rims
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.28, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 12);
  rimGeo.rotateZ(Math.PI / 2);

  const wheelCoords: [number, number, number][] = [
    [-0.95, 0.34, -1.25],
    [0.95, 0.34, -1.25],
    [-0.95, 0.34, 1.25],
    [0.95, 0.34, 1.25],
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.position.set(wx, wy, wz);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    tire.add(rim);
    group.add(tire);
    wheels.push(tire);
  }

  // 8. Exhaust + Nitro flame cones (player)
  if (isPlayer) {
    const flameGeo = new THREE.ConeGeometry(0.14, 0.65, 10);
    flameGeo.rotateX(Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (const fx of [-0.45, 0.45]) {
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 10), rimMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(fx, 0.25, 2.06);
      group.add(exhaust);

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(fx, 0.25, 2.38);
      flame.visible = false;
      group.add(flame);
      flames.push(flame);
    }
  }

  return { group, wheels, flames };
}

export const ApexDrift3D: React.FC<GameSessionProps> = ({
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
  const [nitroPct, setNitroPct] = useState(100);
  const [shieldCount, setShieldCount] = useState(3);
  const [contextLost, setContextLost] = useState(false);

  const stateRef = useRef({
    phase: 'TITLE' as Phase,
    isPaused: false,
    keys: { left: false, right: false, nitro: false, brake: false },
    touch: { left: false, right: false, nitro: false },
    playerX: 0,
    playerVelX: 0,
    speed: 36,
    nitro: 100,
    score: 0,
    distance: 0,
    shields: 3,
    invulnTimer: 0,
    hitFlash: 0,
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
    s.playerX = 0;
    s.playerVelX = 0;
    s.speed = 40;
    s.nitro = 100;
    s.score = 0;
    s.distance = 0;
    s.shields = 3;
    s.invulnTimer = 0;
    s.hitFlash = 0;
    s.resetRequested = true;
    setPhase('PLAYING');
    setScore(0);
    setNitroPct(100);
    setShieldCount(3);
  };

  useEffect(() => {
    if (restartSignal > 0) {
      startGame();
    }
  }, [restartSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const { renderer, isSoftwareGl, dispose: disposeRenderer } = createStudioRenderer(
      container,
      setContextLost
    );

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1020);
    scene.fog = new THREE.FogExp2(0x0b1020, 0.0115);
    const envTex = applyRoomEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      62,
      Math.max(container.clientWidth, 320) / Math.max(container.clientHeight, 200),
      0.1,
      260
    );
    camera.position.set(0, 3.8, 7.6);
    camera.lookAt(0, 0.8, -12);

    // 3-point dusk highway lighting
    const hemi = new THREE.HemisphereLight(0x60a5fa, 0x1e1b24, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffedd5, 1.9);
    keyLight.position.set(16, 28, 12);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -22;
    keyLight.shadow.camera.right = 22;
    keyLight.shadow.camera.top = 30;
    keyLight.shadow.camera.bottom = -30;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rimLight.position.set(-14, 10, -24);
    scene.add(rimLight);

    // Road & surrounding desert/coastal shoulder terrain
    const asphaltTex = createAsphaltTexture(renderer, 3);
    asphaltTex.repeat.set(1, 22);
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.42,
      metalness: 0.15,
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 240), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -90);
    road.receiveShadow = true;
    scene.add(road);

    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0f1522,
      roughness: 0.92,
      metalness: 0.05,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 260), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.05, -90);
    scene.add(ground);

    // Guardrails
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.75,
      roughness: 0.35,
    });
    for (const rx of [-6.0, 6.0]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.75, 240), railMat);
      rail.position.set(rx, 0.38, -90);
      scene.add(rail);
    }

    // Highway streetlamps (recycled along Z)
    const lampPosts: THREE.Group[] = [];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    for (let i = 0; i < 12; i++) {
      const post = new THREE.Group();
      const side = i % 2 === 0 ? -6.5 : 6.5;
      const dir = i % 2 === 0 ? 1 : -1;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 6.2, 8), poleMat);
      pole.position.y = 3.1;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.12), poleMat);
      arm.position.set(dir * 1.1, 6.1, 0);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.28), bulbMat);
      bulb.position.set(dir * 2.0, 5.98, 0);
      post.add(pole, arm, bulb);
      post.position.set(side, 0, -i * 18);
      scene.add(post);
      lampPosts.push(post);
    }

    // Distant skyline silhouettes
    const buildingGeo = new THREE.BoxGeometry(1, 1, 1);
    const buildingMat = new THREE.MeshStandardMaterial({
      color: 0x161d2e,
      roughness: 0.7,
      metalness: 0.2,
    });
    const skylineCount = 36;
    const skyline = new THREE.InstancedMesh(buildingGeo, buildingMat, skylineCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < skylineCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const bx = side * (16 + Math.random() * 28);
      const bz = -10 - Math.random() * 170;
      const bh = 8 + Math.random() * 26;
      const bw = 5 + Math.random() * 7;
      dummy.position.set(bx, bh / 2 - 0.1, bz);
      dummy.scale.set(bw, bh, bw);
      dummy.updateMatrix();
      skyline.setMatrixAt(i, dummy.matrix);
    }
    skyline.instanceMatrix.needsUpdate = true;
    skyline.computeBoundingSphere();
    scene.add(skyline);

    // Player sports coupe + contact shadow
    const playerCar = buildSportsCar(0xf97316, 0x0f172a, true);
    scene.add(playerCar.group);

    const shadowTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 4.8),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.02;
    playerCar.group.add(contactShadow);

    // Traffic pool
    interface TrafficItem {
      car: ReturnType<typeof buildSportsCar>;
      laneX: number;
      z: number;
      speedOffset: number;
    }
    const lanes = [-3.4, 0, 3.4];
    const trafficColors = [0x38bdf8, 0xe2e8f0, 0xef4444, 0xa855f7, 0x10b981];
    const traffic: TrafficItem[] = [];
    for (let i = 0; i < 6; i++) {
      const car = buildSportsCar(trafficColors[i % trafficColors.length], 0x1e293b, false);
      const laneX = lanes[i % lanes.length];
      const z = -45 - i * 28;
      car.group.position.set(laneX, 0, z);
      scene.add(car.group);
      traffic.push({ car, laneX, z, speedOffset: 12 + (i % 3) * 4 });
    }

    // Collectible Apex Coins & Nitro Pads
    interface Pickup {
      mesh: THREE.Mesh;
      kind: 'coin' | 'nitro';
      laneX: number;
      z: number;
      active: boolean;
    }
    const pickups: Pickup[] = [];
    const coinGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.14, 16);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.85,
      roughness: 0.2,
      emissive: 0x92400e,
      emissiveIntensity: 0.4,
    });
    const padGeo = new THREE.BoxGeometry(1.4, 0.12, 2.2);
    const padMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });

    for (let i = 0; i < 8; i++) {
      const isNitro = i % 3 === 0;
      const mesh = new THREE.Mesh(isNitro ? padGeo : coinGeo, isNitro ? padMat : coinMat);
      const laneX = lanes[(i + 1) % lanes.length];
      const z = -30 - i * 22;
      mesh.position.set(laneX, isNitro ? 0.08 : 0.75, z);
      scene.add(mesh);
      pickups.push({ mesh, kind: isNitro ? 'nitro' : 'coin', laneX, z, active: true });
    }

    const resetEntities = () => {
      traffic.forEach((t, i) => {
        t.laneX = lanes[(i * 2) % lanes.length];
        t.z = -48 - i * 29;
        t.car.group.position.set(t.laneX, 0, t.z);
      });
      pickups.forEach((p, i) => {
        p.laneX = lanes[(i + 1) % lanes.length];
        p.z = -28 - i * 22;
        p.active = true;
        p.mesh.visible = true;
        p.mesh.position.set(p.laneX, p.kind === 'nitro' ? 0.08 : 0.75, p.z);
      });
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') stateRef.current.keys.left = true;
      if (k === 'arrowright' || k === 'd') stateRef.current.keys.right = true;
      if (k === ' ' || k === 'arrowup' || k === 'w') stateRef.current.keys.nitro = true;
      if (k === 'arrowdown' || k === 's') stateRef.current.keys.brake = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') stateRef.current.keys.left = false;
      if (k === 'arrowright' || k === 'd') stateRef.current.keys.right = false;
      if (k === ' ' || k === 'arrowup' || k === 'w') stateRef.current.keys.nitro = false;
      if (k === 'arrowdown' || k === 's') stateRef.current.keys.brake = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    let hudAccum = 0;
    const scheduler = createLoopScheduler(renderer, scene, camera, isSoftwareGl, (delta, elapsed) => {
      const s = stateRef.current;

      if (s.resetRequested) {
        s.resetRequested = false;
        resetEntities();
      }

      if (s.phase === 'TITLE') {
        asphaltTex.offset.y -= delta * 1.4;
        playerCar.group.position.x = Math.sin(elapsed * 0.8) * 1.6;
        playerCar.group.rotation.y = -Math.cos(elapsed * 0.8) * 0.08;
        playerCar.wheels.forEach((w) => (w.rotation.x -= delta * 14));
        camera.position.x = THREE.MathUtils.damp(camera.position.x, playerCar.group.position.x * 0.4, 4, delta);
        camera.lookAt(playerCar.group.position.x * 0.5, 0.8, -12);
        return;
      }

      if (s.phase !== 'PLAYING' || s.isPaused) return;

      const steerLeft = s.keys.left || s.touch.left;
      const steerRight = s.keys.right || s.touch.right;
      const usingNitro = (s.keys.nitro || s.touch.nitro) && s.nitro > 2;

      if (usingNitro) {
        s.nitro = Math.max(0, s.nitro - delta * 28);
        s.speed = THREE.MathUtils.damp(s.speed, 76, 4.5, delta);
      } else {
        s.nitro = Math.min(100, s.nitro + delta * 6);
        const targetCruise = s.keys.brake ? 26 : 46 + Math.min(20, s.distance * 0.008);
        s.speed = THREE.MathUtils.damp(s.speed, targetCruise, 2.8, delta);
      }

      playerCar.flames.forEach((f) => {
        f.visible = usingNitro;
        if (usingNitro) f.scale.setScalar(0.85 + Math.sin(elapsed * 45) * 0.22);
      });

      const steerInput = (steerRight ? 1 : 0) - (steerLeft ? 1 : 0);
      const targetVelX = steerInput * 10.5;
      s.playerVelX = THREE.MathUtils.damp(s.playerVelX, targetVelX, 11, delta);
      s.playerX = THREE.MathUtils.clamp(s.playerX + s.playerVelX * delta, -4.3, 4.3);

      playerCar.group.position.x = s.playerX;
      playerCar.group.rotation.y = THREE.MathUtils.damp(playerCar.group.rotation.y, -s.playerVelX * 0.032, 10, delta);
      playerCar.group.rotation.z = THREE.MathUtils.damp(playerCar.group.rotation.z, -s.playerVelX * 0.014, 10, delta);
      playerCar.wheels.forEach((w) => (w.rotation.x -= delta * s.speed * 0.45));

      if (s.invulnTimer > 0) {
        s.invulnTimer -= delta;
        playerCar.group.visible = Math.floor(elapsed * 16) % 2 === 0;
      } else {
        playerCar.group.visible = true;
      }

      // Scroll road & lamp posts
      asphaltTex.offset.y -= delta * s.speed * 0.092;
      lampPosts.forEach((post) => {
        post.position.z += delta * s.speed;
        if (post.position.z > 16) post.position.z -= 12 * 18;
      });

      // Move traffic & detect collisions
      traffic.forEach((t) => {
        t.z += delta * (s.speed - t.speedOffset);
        t.car.wheels.forEach((w) => (w.rotation.x -= delta * t.speedOffset * 0.5));
        if (t.z > 14) {
          t.z = -155 - Math.random() * 45;
          t.laneX = lanes[Math.floor(Math.random() * lanes.length)];
        }
        t.car.group.position.set(t.laneX, 0, t.z);

        if (s.invulnTimer <= 0 && Math.abs(t.z) < 3.4 && Math.abs(t.laneX - s.playerX) < 1.65) {
          soundFX.hit();
          s.shields -= 1;
          s.invulnTimer = 1.6;
          s.speed = Math.max(24, s.speed * 0.58);
          setShieldCount(s.shields);
          t.z = -165;
          if (s.shields <= 0) {
            s.phase = 'GAME_OVER';
            const finalScore = Math.floor(s.score);
            setPhase('GAME_OVER');
            setScore(finalScore);
            callbacksRef.current.onGameOver?.(finalScore);
          }
        }
      });

      // Move pickups
      pickups.forEach((p) => {
        p.z += delta * s.speed;
        if (p.kind === 'coin') p.mesh.rotation.y += delta * 3.5;
        if (p.z > 12) {
          p.z = -150 - Math.random() * 40;
          p.laneX = lanes[Math.floor(Math.random() * lanes.length)];
          p.active = true;
          p.mesh.visible = true;
        }
        p.mesh.position.set(p.laneX, p.kind === 'nitro' ? 0.08 : 0.75, p.z);

        if (p.active && Math.abs(p.z) < 2.3 && Math.abs(p.laneX - s.playerX) < 1.6) {
          p.active = false;
          p.mesh.visible = false;
          if (p.kind === 'coin') {
            soundFX.coin();
            s.score += 150;
          } else {
            soundFX.boost();
            s.nitro = Math.min(100, s.nitro + 42);
            s.score += 75;
          }
        }
      });

      s.distance += s.speed * delta;
      s.score += s.speed * delta * 0.9;

      // Dynamic camera follow + FOV speed widening
      const targetFov = usingNitro ? 74 : 62 + Math.min(8, (s.speed - 36) * 0.25);
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5, delta);
      camera.updateProjectionMatrix();
      camera.position.x = THREE.MathUtils.damp(camera.position.x, s.playerX * 0.65, 7, delta);
      camera.rotation.z = THREE.MathUtils.damp(camera.rotation.z, -s.playerVelX * 0.008, 7, delta);
      camera.lookAt(s.playerX * 0.55, 0.9, -14);

      hudAccum += delta;
      if (hudAccum >= 0.08) {
        hudAccum = 0;
        const rounded = Math.floor(s.score);
        setScore(rounded);
        setSpeedKmh(Math.round(s.speed * 3.2));
        setNitroPct(Math.round(s.nitro));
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
      asphaltTex.dispose();
      shadowTex.dispose();
      disposeRenderer();
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#0b1020] overflow-hidden select-none touch-game-surface">
      <div ref={mountRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0b1020] text-slate-200 p-6 text-center z-30">
          <div>
            <p className="font-display text-xl font-bold mb-2">WebGL Context Paused</p>
            <p className="text-sm text-slate-400">Restoring 3D graphics pipeline...</p>
          </div>
        </div>
      )}

      {/* Playing HUD */}
      {phase === 'PLAYING' && (
        <div className="pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-4 flex items-start justify-between gap-4 z-10">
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

          <div className="bg-[#0E1016]/85 border border-white/10 rounded-lg px-3.5 py-2 flex items-center gap-4">
            <div>
              <div className="text-[11px] text-slate-400">Armor</div>
              <div className="font-mono-nums text-sm font-bold text-white">{shieldCount} / 3</div>
            </div>
            <div className="w-24">
              <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                <span>Nitro</span>
                <span className="font-mono-nums text-cyan-400">{nitroPct}%</span>
              </div>
              <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-cyan-400 transition-all duration-100" style={{ width: `${nitroPct}%` }} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Touch Controls */}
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
            onPointerDown={() => (stateRef.current.touch.nitro = true)}
            onPointerUp={() => (stateRef.current.touch.nitro = false)}
            onPointerLeave={() => (stateRef.current.touch.nitro = false)}
            className="pointer-events-auto px-5 h-16 rounded-xl bg-cyan-500/90 border border-cyan-300/40 text-slate-950 font-display font-bold text-base active:scale-95"
          >
            NITRO
          </button>
        </div>
      )}

      {/* Title Overlay */}
      {phase === 'TITLE' && (
        <div className="absolute inset-0 bg-[#0b1020]/75 flex items-center justify-center p-6 z-20">
          <div className="max-w-md w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center shadow-2xl">
            <p className="text-xs font-medium text-[#F97316] mb-1">Three.js 3D Racing</p>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">
              Apex Street Drift 3D
            </h3>
            <p className="text-sm text-slate-300 mb-5">
              Weave through night highway traffic, grab gold coins, and hit cyan pads to charge your nitro boost.
            </p>
            <div className="text-xs text-slate-400 mb-5">
              Steer with A/D or Arrow Keys · Hold Space or W for Nitro
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold text-base transition-colors cursor-pointer"
            >
              Start Race
            </button>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {phase === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0b1020]/80 flex items-center justify-center p-6 z-20">
          <div className="max-w-sm w-full bg-[#161A23] border border-white/10 rounded-xl p-6 text-center shadow-2xl">
            <p className="text-xs font-medium text-rose-400 mb-1">Run Complete</p>
            <h3 className="font-display text-2xl font-bold text-white mb-3">Wrecked Out</h3>
            <div className="bg-[#0E1016] border border-white/10 rounded-lg py-3 px-4 mb-5">
              <div className="text-xs text-slate-400">Final Score</div>
              <div className="font-mono-nums text-3xl font-bold text-[#F97316]">{score.toLocaleString()}</div>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 px-6 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold text-base transition-colors cursor-pointer"
            >
              Play Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
