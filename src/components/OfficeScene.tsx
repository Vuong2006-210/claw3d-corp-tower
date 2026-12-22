import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { AGENTS, FLOOR_HEIGHT, LightingMode, ZONES } from '../shared/officeData';
import { EXPLODED_FLOOR_GAP, liveAgentPositions, useOfficeStore, WeatherMode } from '../store/officeStore';
import { useBusinessStore } from '../store/businessStore';
import { audioManager } from '../engine/AudioManager';
import { demoDirector } from '../engine/DemoDirector';
import { OfficeEnvironment } from './OfficeEnvironment';
import { AgentCharacter } from './AgentCharacter';
import { ChairmanAvatar } from './ChairmanAvatar';
import { VisitorSystem } from './VisitorSystem';
import { MultiplayerAvatars } from './MultiplayerAvatars';

const SkyGradientDome: React.FC<{ lightingMode: LightingMode; weatherMode: WeatherMode }> = ({
  lightingMode,
  weatherMode,
}) => {
  const skyTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 256);

    if (weatherMode === 'RAIN') {
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(0.45, '#334155');
      grad.addColorStop(0.75, '#64748b');
      grad.addColorStop(1, '#475569');
    } else if (lightingMode === 'NIGHT' || weatherMode === 'NEON_NIGHT') {
      grad.addColorStop(0, '#020617');
      grad.addColorStop(0.42, '#0f172a');
      grad.addColorStop(0.72, '#1e1b4b');
      grad.addColorStop(1, '#090d16');
    } else if (lightingMode === 'SUNSET') {
      grad.addColorStop(0, '#1e1b4b');
      grad.addColorStop(0.32, '#9d174d');
      grad.addColorStop(0.62, '#ea580c');
      grad.addColorStop(0.84, '#fdba74');
      grad.addColorStop(1, '#7c2d12');
    } else {
      // Natural Sunny Architectural Daylight Sky (soft cerulean zenith -> airy bright horizon)
      grad.addColorStop(0, '#729ec8');
      grad.addColorStop(0.36, '#a5c6e3');
      grad.addColorStop(0.68, '#d4e4f2');
      grad.addColorStop(0.88, '#ebeef2');
      grad.addColorStop(1, '#dce5ec');
    }

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [lightingMode, weatherMode]);

  useEffect(() => () => skyTex.dispose(), [skyTex]);

  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[290, 24, 16]} />
      <meshBasicMaterial map={skyTex} side={THREE.BackSide} depthWrite={false} fog={false} />
    </mesh>
  );
};

const LIGHTING_PRESETS: Record<
  LightingMode,
  {
    bg: string;
    fog: string;
    ambient: number;
    hemiSky: string;
    hemiGround: string;
    hemiInt: number;
    sunPos: [number, number, number];
    sunColor: string;
    sunInt: number;
  }
> = {
  DAY: {
    bg: '#b7cfe4',
    fog: '#cfdce8',
    ambient: 0.78,
    hemiSky: '#eef5fc',
    hemiGround: '#889184',
    hemiInt: 1.02,
    sunPos: [38, 48, 28],
    sunColor: '#fff7e8',
    sunInt: 1.72,
  },
  SUNSET: {
    bg: '#ea580c',
    fog: '#9a3412',
    ambient: 0.65,
    hemiSky: '#fb923c',
    hemiGround: '#334155',
    hemiInt: 0.88,
    sunPos: [-36, 16, 18],
    sunColor: '#fdba74',
    sunInt: 1.4,
  },
  NIGHT: {
    bg: '#020617',
    fog: '#020617',
    ambient: 0.48,
    hemiSky: '#334155',
    hemiGround: '#0f172a',
    hemiInt: 0.65,
    sunPos: [20, 32, -18],
    sunColor: '#93c5fd',
    sunInt: 0.78,
  },
};

const CameraRig: React.FC = () => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const cameraMode = useOfficeStore((s) => s.cameraMode);
  const followAgent = useOfficeStore((s) => s.followAgent);
  const focusZone = useOfficeStore((s) => s.focusZone);
  const focusPoint = useOfficeStore((s) => s.focusPoint);
  const setCameraOrbit = useOfficeStore((s) => s.setCameraOrbit);

  const desiredPos = useRef(new THREE.Vector3());
  const desiredTarget = useRef(new THREE.Vector3());
  const forwardVec = useRef(new THREE.Vector3());
  const rightVec = useRef(new THREE.Vector3());
  const upVec = useRef(new THREE.Vector3(0, 1, 0));
  const moveVec = useRef(new THREE.Vector3());
  const keysPressed = useRef<Set<string>>(new Set());

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        const mode = useOfficeStore.getState().cameraMode;
        if (mode === 'CHAIRMAN') return; // Handled directly by ChairmanAvatar
        keysPressed.current.add(k);
        if (mode !== 'ORBIT') {
          setCameraOrbit();
        }
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysPressed.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [setCameraOrbit]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const controls = controlsRef.current;
    if (!controls || cameraMode === 'CHAIRMAN') return;

    // Smooth WASD / Arrow camera pan in ORBIT mode (zero per-frame Vector3 allocations)
    if (keysPressed.current.size > 0 && cameraMode === 'ORBIT') {
      const speed = 18 * dt;
      const forward = forwardVec.current;
      camera.getWorldDirection(forward);
      forward.y = 0;
      forward.normalize();
      const right = rightVec.current.crossVectors(forward, upVec.current).normalize();

      const move = moveVec.current.set(0, 0, 0);
      if (keysPressed.current.has('w') || keysPressed.current.has('arrowup')) move.add(forward);
      if (keysPressed.current.has('s') || keysPressed.current.has('arrowdown')) move.sub(forward);
      if (keysPressed.current.has('d') || keysPressed.current.has('arrowright')) move.add(right);
      if (keysPressed.current.has('a') || keysPressed.current.has('arrowleft')) move.sub(right);

      if (move.lengthSq() > 0) {
        move.normalize().multiplyScalar(speed);
        camera.position.add(move);
        controls.target.add(move);
      }
    }

    const smoothK = 1 - Math.exp(-5.8 * dt);

    if (cameraMode === 'FOLLOW' && followAgent) {
      const st = useOfficeStore.getState();
      const ag = liveAgentPositions.get(followAgent) ?? st.agents[followAgent];
      if (ag) {
        const rawY = ag.position.y ?? 0;
        const floorIdx = Math.max(0, Math.round(rawY / FLOOR_HEIGHT));
        const ay = rawY + (st.explodedView ? floorIdx * EXPLODED_FLOOR_GAP : 0);
        desiredTarget.current.set(ag.position.x, ay + 1.15, ag.position.z);
        desiredPos.current.set(ag.position.x + 4.8, ay + 4.2, ag.position.z + 6.4);
        camera.position.lerp(desiredPos.current, smoothK);
        controls.target.lerp(desiredTarget.current, Math.min(1, smoothK * 1.35));
      }
    } else if (cameraMode === 'TOUR') {
      const t = state.clock.elapsedTime * 0.16;
      const rx = Math.cos(t) * 44;
      const rz = Math.sin(t) * 32;
      desiredPos.current.set(rx, 24, rz);
      desiredTarget.current.set(Math.cos(t + 0.6) * 9, 6.5, Math.sin(t + 0.6) * 6);
      camera.position.lerp(desiredPos.current, 1 - Math.exp(-2.8 * dt));
      controls.target.lerp(desiredTarget.current, 1 - Math.exp(-2.8 * dt));
    } else if (cameraMode === 'ZONE' && focusZone) {
      const z = ZONES[focusZone];
      if (z) {
        const extraY = useOfficeStore.getState().explodedView ? ((z.floor ?? 1) - 1) * EXPLODED_FLOOR_GAP : 0;
        const baseY = (z.center.y ?? 0) + extraY;
        if (demoDirector.getState().active) {
          // Cinematic close-up inside the presented room with gentle panoramic sweep
          const sweep = Math.sin(state.clock.elapsedTime * 0.28) * 0.42;
          const dist = z.floor && z.floor >= 2 ? 12.2 : 9.4;
          const elev = z.floor && z.floor >= 2 ? 7.6 : 6.4;
          desiredPos.current.set(
            z.center.x + Math.sin(sweep) * dist,
            baseY + elev,
            z.center.z + Math.cos(sweep) * dist
          );
          desiredTarget.current.set(z.center.x, baseY + 1.1, z.center.z);
        } else {
          desiredPos.current.set(z.cameraPos.x, z.cameraPos.y + extraY, z.cameraPos.z);
          desiredTarget.current.set(z.center.x, baseY + 0.8, z.center.z);
        }
        camera.position.lerp(desiredPos.current, smoothK);
        controls.target.lerp(desiredTarget.current, smoothK);
      }
    } else if (cameraMode === 'POINT' && focusPoint) {
      if (demoDirector.getState().active && focusPoint.y >= 16) {
        // Cinematic rooftop sky-deck showcase orbit
        const t = state.clock.elapsedTime * 0.24;
        desiredPos.current.set(
          focusPoint.x + Math.sin(t) * 26,
          focusPoint.y + 11.5,
          focusPoint.z + Math.cos(t) * 24
        );
        desiredTarget.current.set(focusPoint.x, focusPoint.y + 1.6, focusPoint.z);
      } else {
        desiredPos.current.set(focusPoint.x, focusPoint.y + 18, focusPoint.z + 28);
        desiredTarget.current.set(focusPoint.x, focusPoint.y + 0.8, focusPoint.z);
      }
      camera.position.lerp(desiredPos.current, smoothK);
      controls.target.lerp(desiredTarget.current, smoothK);
    }

    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={cameraMode !== 'CHAIRMAN'}
      enableDamping
      dampingFactor={0.075}
      rotateSpeed={0.85}
      zoomSpeed={0.95}
      panSpeed={0.9}
      maxPolarAngle={Math.PI / 2.1}
      minDistance={4.5}
      maxDistance={180}
    />
  );
};

const FpsTracker: React.FC = () => {
  const framesRef = useRef(0);
  const lastTimeRef = useRef(performance.now());
  const lowStreakRef = useRef(0);

  useFrame(() => {
    framesRef.current += 1;
    const now = performance.now();
    const elapsed = now - lastTimeRef.current;
    if (elapsed >= 1000) {
      const fps = Math.min(120, Math.round((framesRef.current * 1000) / elapsed));
      framesRef.current = 0;
      lastTimeRef.current = now;
      const el = document.getElementById('claw3d-fps-badge');
      if (el) {
        el.textContent = `${fps} FPS`;
        el.style.color = fps >= 48 ? '#34d399' : fps >= 28 ? '#fbbf24' : '#fb7185';
      }

      // Adaptive Auto-FPS Guard: automatically step down graphics quality if FPS stays < 22 for 4s
      if (typeof document !== 'undefined' && !document.hidden) {
        const st = useOfficeStore.getState();
        const modalActive = st.showBusinessOS || st.showDailyReport || st.showKanban || st.showApprovals;
        if (!modalActive && fps > 0 && fps < 22 && st.graphicsQuality !== 'ECO') {
          lowStreakRef.current += 1;
          if (lowStreakRef.current >= 4) {
            lowStreakRef.current = 0;
            useOfficeStore.setState({ graphicsQuality: 'ECO' });
            st.addNotification('info', '⚡ Tự động chuyển sang chế độ Siêu Mượt (ECO) để chống giật lag & đơ màn!');
          }
        } else {
          lowStreakRef.current = 0;
        }
      }
    }
  });

  return null;
};

const ScreenshotBridge: React.FC = () => {
  const { gl, scene, camera } = useThree();
  const screenshotNonce = useOfficeStore((s) => s.screenshotNonce);
  const addNotification = useOfficeStore((s) => s.addNotification);
  const lastNonceRef = useRef(screenshotNonce);

  useEffect(() => {
    if (screenshotNonce === lastNonceRef.current) return;
    lastNonceRef.current = screenshotNonce;
    try {
      gl.render(scene, camera);
      const dataUrl = gl.domElement.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `claw3d-tower-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      addNotification('success', '📸 Đã chụp & tải ảnh Tòa nhà 3D (.PNG) sắc nét!');
    } catch {
      addNotification('crisis', 'Không thể chụp ảnh Canvas 3D trên trình duyệt này.');
    }
  }, [screenshotNonce, gl, scene, camera, addNotification]);

  return null;
};

export const OfficeScene: React.FC = () => {
  const crisisActive = useOfficeStore((s) => s.crisisActive);
  const lightingMode = useOfficeStore((s) => s.lightingMode);
  const weatherMode = useOfficeStore((s) => s.weatherMode);
  const lofiEnabled = useOfficeStore((s) => s.lofiEnabled);

  useEffect(() => {
    audioManager.syncEnvironmentSoundscape(lightingMode, weatherMode);
  }, [lightingMode, weatherMode, lofiEnabled]);
  const graphicsQuality = useOfficeStore((s) => s.graphicsQuality);
  const activeFloor = useOfficeStore((s) => s.activeFloor);
  const modalOpen = useOfficeStore(
    (s) => s.showBusinessOS || s.showDailyReport || s.showKanban || s.showApprovals
  );
  const selectAgent = useOfficeStore((s) => s.selectAgent);
  const dismissedRoles = useBusinessStore((s) => s.dismissedRoles);
  const [contextLost, setContextLost] = React.useState(false);

  // Sync lightweight CSS compositor class on <html> when in ECO (Siêu Mượt) mode
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('claw-perf-eco', graphicsQuality === 'ECO');
  }, [graphicsQuality]);

  const basePreset = LIGHTING_PRESETS[lightingMode];
  const preset =
    weatherMode === 'RAIN'
      ? {
          ...basePreset,
          bg: '#334155',
          fog: '#475569',
          ambient: 0.62,
          hemiSky: '#cbd5e1',
          hemiGround: '#1e293b',
          sunColor: '#bae6fd',
          sunInt: 0.85,
        }
      : basePreset;
  // Strict Floor Culling: when inspecting a single floor (T1-T4), ONLY mount agents on that floor (4x fewer draw calls!)
  const activeAgents = useMemo(
    () =>
      AGENTS.filter((a) => {
        if (dismissedRoles.includes(a.id)) return false;
        if (activeFloor > 0 && (a.floor ?? 1) !== activeFloor) return false;
        return true;
      }),
    [dismissedRoles, activeFloor]
  );

  // Adaptive GPU-friendly DPR: 0.85x in ECO (ultra smooth on laptops), 1x in BALANCED, up to 1.5x in ULTRA
  const effectiveDpr: number | [number, number] = modalOpen
    ? 0.75
    : graphicsQuality === 'ULTRA'
    ? [1, 1.5]
    : graphicsQuality === 'BALANCED'
    ? 1
    : 0.85;

  return (
    <div className="w-full h-full relative">
      {contextLost && (
        <div className="absolute inset-0 z-50 bg-[#0B1120]/95 flex flex-col items-center justify-center gap-3 text-center p-6">
          <div className="text-sm font-black text-cyan-300">⚡ Đang tự động khôi phục đồ họa 3D...</div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs"
          >
            🔄 Tải lại ngay
          </button>
        </div>
      )}
      <Canvas
        frameloop={modalOpen ? 'demand' : 'always'}
        shadows={graphicsQuality !== 'ECO'}
        dpr={effectiveDpr}
        gl={{
          alpha: false,
          powerPreference: 'high-performance',
          antialias: true,
          preserveDrawingBuffer: false,
          failIfMajorPerformanceCaveat: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: lightingMode === 'NIGHT' ? 1.15 : 1.06,
        }}
        onCreated={({ gl }) => {
          gl.shadowMap.enabled = graphicsQuality !== 'ECO';
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
          const canvasEl = gl.domElement;
          canvasEl.addEventListener(
            'webglcontextlost',
            (ev) => {
              ev.preventDefault();
              setContextLost(true);
              useOfficeStore.setState({ graphicsQuality: 'ECO' });
              useOfficeStore.getState().addNotification('info', '⚡ Đang tự động khôi phục đồ họa 3D ở chế độ Siêu Mượt...');
            },
            false
          );
          canvasEl.addEventListener(
            'webglcontextrestored',
            () => {
              setContextLost(false);
              useOfficeStore.getState().addNotification('success', '✅ Đã khôi phục mượt mà khung hình 3D!');
            },
            false
          );
        }}
        camera={{ position: [0, 32, 72], fov: 42, near: 0.6, far: 520 }}
        onPointerMissed={() => selectAgent(null)}
      >
        <color attach="background" args={[preset.bg]} />
        <fog attach="fog" args={[preset.fog, 140, 330]} />
        <SkyGradientDome lightingMode={lightingMode} weatherMode={weatherMode} />

        {lightingMode === 'NIGHT' && <Stars radius={100} depth={45} count={graphicsQuality === 'ECO' ? 500 : 1400} factor={3.2} fade />}

        <ambientLight intensity={preset.ambient} />
        <hemisphereLight args={[preset.hemiSky, preset.hemiGround, preset.hemiInt]} />
        <directionalLight
          position={preset.sunPos}
          color={preset.sunColor}
          intensity={preset.sunInt}
          castShadow={graphicsQuality !== 'ECO'}
          shadow-mapSize={graphicsQuality === 'ULTRA' ? [1024, 1024] : [512, 512]}
          shadow-bias={-0.001}
          shadow-normalBias={0.05}
          shadow-camera-left={-44}
          shadow-camera-right={44}
          shadow-camera-top={34}
          shadow-camera-bottom={-34}
        />

        {/* Lightweight GPU-friendly interior fill lights: 0 in ECO, 2 wide lights in BALANCED (butter-smooth on MX250), 6 in ULTRA */}
        {graphicsQuality === 'BALANCED' && (
          <>
            <pointLight position={[0, 4.0, 0]} color="#fef3c7" intensity={lightingMode === 'DAY' ? 3.2 : 10} distance={48} decay={1.6} />
            <pointLight position={[0, 12.2, 0]} color="#e0f2fe" intensity={lightingMode === 'DAY' ? 4.4 : 12} distance={54} decay={1.6} />
          </>
        )}
        {graphicsQuality === 'ULTRA' && (
          <>
            <pointLight position={[-16, 3.6, -11]} color="#fde68a" intensity={lightingMode === 'DAY' ? 2.6 : 8} distance={28} decay={1.8} />
            <pointLight position={[16, 3.6, 11]} color="#a5f3fc" intensity={lightingMode === 'DAY' ? 2.6 : 8} distance={28} decay={1.8} />
            <pointLight position={[0, 7.6, 0]} color="#bae6fd" intensity={lightingMode === 'DAY' ? 4.2 : 11} distance={48} decay={1.7} />
            <pointLight position={[0, 12.0, 0]} color="#c7d2fe" intensity={lightingMode === 'DAY' ? 4.2 : 11} distance={48} decay={1.7} />
            <pointLight position={[0, 16.4, 0]} color="#fde68a" intensity={lightingMode === 'DAY' ? 4.5 : 12} distance={48} decay={1.7} />
          </>
        )}

        {crisisActive && (
          <pointLight position={[-20.5, 4, 15.0]} color="#ef4444" intensity={32} distance={22} />
        )}

        <OfficeEnvironment />

        {activeAgents.map((def) => (
          <AgentCharacter key={def.id} def={def} />
        ))}

        <ChairmanAvatar />

        <MultiplayerAvatars />

        <VisitorSystem />

        <CameraRig />
        <ScreenshotBridge />
        <FpsTracker />
      </Canvas>
    </div>
  );
};
