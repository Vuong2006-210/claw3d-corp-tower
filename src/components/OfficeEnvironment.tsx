import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { AGENTS, OFFICE_WALLS, ZONES } from '../shared/officeData';
import { liveAgentPositions, useOfficeStore } from '../store/officeStore';
import { useBusinessStore } from '../store/businessStore';
import { getOfficeTextures } from '../utils/textures';
import { liveVisitorPositions } from './VisitorSystem';
import { InstancedWorkstations } from './InstancedWorkstations';
import { IndoorHighTech } from './IndoorHighTech';

const OutdoorScenery = lazy(() =>
  import('./OutdoorScenery').then((m) => ({ default: m.OutdoorScenery }))
);
const MultiFloorTower = lazy(() =>
  import('./MultiFloorTower').then((m) => ({ default: m.MultiFloorTower }))
);

const StudioPreviewScreen: React.FC<{ videoUrl: string | null; fallbackMap: THREE.Texture }> = ({
  videoUrl,
  fallbackMap,
}) => {
  const [videoTex, setVideoTex] = useState<THREE.VideoTexture | null>(null);

  useEffect(() => {
    if (!videoUrl) {
      setVideoTex(null);
      return;
    }
    const vid = document.createElement('video');
    vid.src = videoUrl;
    vid.crossOrigin = 'anonymous';
    vid.loop = true;
    vid.muted = true;
    vid.playsInline = true;
    vid.play().catch(() => {});

    const tex = new THREE.VideoTexture(vid);
    tex.colorSpace = THREE.SRGBColorSpace;
    setVideoTex(tex);

    return () => {
      vid.pause();
      vid.src = '';
      tex.dispose();
    };
  }, [videoUrl]);

  return (
    <mesh position={[0, 0, 0.08]}>
      <planeGeometry args={[4.4, 2.2]} />
      <meshBasicMaterial map={videoTex ?? fallbackMap} toneMapped={false} />
    </mesh>
  );
};

const LushTree: React.FC<{ position: [number, number, number]; scale?: number; potColor?: string }> = ({
  position,
  scale = 1,
  potColor = '#cbd5e1',
}) => (
  <group position={position} scale={scale}>
    {/* Ceramic Planter Pot */}
    <mesh position={[0, 0.32, 0]} castShadow>
      <cylinderGeometry args={[0.38, 0.28, 0.64, 14]} />
      <meshStandardMaterial color={potColor} roughness={0.35} metalness={0.08} />
    </mesh>
    <mesh position={[0, 0.95, 0]} castShadow>
      <cylinderGeometry args={[0.09, 0.14, 1.0, 8]} />
      <meshStandardMaterial color="#5c3a21" roughness={0.9} />
    </mesh>
    {/* Multi-layered lush canopy */}
    <mesh position={[0, 1.6, 0]} castShadow>
      <dodecahedronGeometry args={[0.68, 1]} />
      <meshStandardMaterial color="#15803d" roughness={0.8} />
    </mesh>
    <mesh position={[0.35, 1.38, 0.22]} castShadow>
      <dodecahedronGeometry args={[0.45, 1]} />
      <meshStandardMaterial color="#16a34a" roughness={0.8} />
    </mesh>
    <mesh position={[-0.32, 1.44, -0.2]} castShadow>
      <dodecahedronGeometry args={[0.48, 1]} />
      <meshStandardMaterial color="#22c55e" roughness={0.8} />
    </mesh>
  </group>
);

const OfficeCabinet: React.FC<{ position: [number, number, number]; rotY?: number; accent: string }> = ({
  position,
  rotY = 0,
  accent,
}) => (
  <group position={position} rotation={[0, rotY, 0]}>
    <mesh position={[0, 0.95, 0]} castShadow receiveShadow>
      <boxGeometry args={[1.6, 1.9, 0.48]} />
      <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.2} />
    </mesh>
    {/* Shelves & Colorful Binders */}
    {[0.45, 0.95, 1.45].map((sy, si) => (
      <group key={si} position={[0, sy, 0.08]}>
        <mesh position={[0, -0.15, 0]}>
          <boxGeometry args={[1.46, 0.04, 0.4]} />
          <meshStandardMaterial color="#475569" />
        </mesh>
        {[-0.5, -0.25, 0, 0.28, 0.52].map((bx, bi) => (
          <mesh key={bi} position={[bx, 0.02, 0.05]}>
            <boxGeometry args={[0.14, 0.28, 0.26]} />
            <meshStandardMaterial
              color={bi === 2 ? accent : ['#38bdf8', '#f59e0b', '#10b981', '#ec4899', '#e2e8f0'][(si + bi) % 5]}
              roughness={0.55}
            />
          </mesh>
        ))}
      </group>
    ))}
  </group>
);

const MEETING_CHAIR_SPOTS: [number, number, number][] = [
  [-2.65, -2.5, Math.PI / 2],
  [-2.65, -1.25, Math.PI / 2],
  [-2.65, 0, Math.PI / 2],
  [-2.65, 1.25, Math.PI / 2],
  [-2.65, 2.5, Math.PI / 2],
  [2.65, -2.5, -Math.PI / 2],
  [2.65, -1.25, -Math.PI / 2],
  [2.65, 0, -Math.PI / 2],
  [2.65, 1.25, -Math.PI / 2],
  [2.65, 2.5, -Math.PI / 2],
  [0, 4.05, Math.PI],
  [0, -4.05, 0],
];

const InstancedMeetingChairs: React.FC = () => {
  const seatRef = useRef<THREE.InstancedMesh>(null);
  const backRef = useRef<THREE.InstancedMesh>(null);
  const baseRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    if (!seatRef.current || !backRef.current || !baseRef.current) return;
    MEETING_CHAIR_SPOTS.forEach(([x, z, rot], i) => {
      dummy.position.set(x, 0.46, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      seatRef.current!.setMatrixAt(i, dummy.matrix);

      const bx = x - Math.sin(rot) * 0.24;
      const bz = z - Math.cos(rot) * 0.24;
      dummy.position.set(bx, 0.82, bz);
      dummy.updateMatrix();
      backRef.current!.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, 0.22, z);
      dummy.updateMatrix();
      baseRef.current!.setMatrixAt(i, dummy.matrix);
    });
    seatRef.current.instanceMatrix.needsUpdate = true;
    backRef.current.instanceMatrix.needsUpdate = true;
    baseRef.current.instanceMatrix.needsUpdate = true;
  }, [dummy]);

  return (
    <group>
      <instancedMesh ref={seatRef} args={[undefined, undefined, MEETING_CHAIR_SPOTS.length]} castShadow>
        <boxGeometry args={[0.5, 0.08, 0.48]} />
        <meshStandardMaterial color="#1e293b" roughness={0.55} />
      </instancedMesh>
      <instancedMesh ref={backRef} args={[undefined, undefined, MEETING_CHAIR_SPOTS.length]} castShadow>
        <boxGeometry args={[0.46, 0.62, 0.07]} />
        <meshStandardMaterial color="#6366F1" roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={baseRef} args={[undefined, undefined, MEETING_CHAIR_SPOTS.length]}>
        <cylinderGeometry args={[0.04, 0.24, 0.42, 8]} />
        <meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.3} />
      </instancedMesh>
    </group>
  );
};

const LiveLedTickerBoard: React.FC<{
  companyName: string;
  totalRevenue: number;
  revenueTarget: number;
  orderCount: number;
  skuCount: number;
  crisisActive: boolean;
  onOpenFinance?: () => void;
}> = ({ companyName, totalRevenue, revenueTarget, orderCount, skuCount, crisisActive, onOpenFinance }) => {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 180;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, 1024, 180);

    ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
    for (let y = 0; y < 180; y += 6) {
      ctx.fillRect(0, y, 1024, 2);
    }

    ctx.strokeStyle = crisisActive ? '#ef4444' : '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 1012, 168);

    const pct = Math.min(999, Math.round((totalRevenue / Math.max(1, revenueTarget)) * 100));
    const targetLabel =
      revenueTarget >= 1_000_000_000
        ? `${(revenueTarget / 1_000_000_000).toFixed(1).replace('.0', '')} TỶ`
        : `${Math.round(revenueTarget / 1_000_000)}TR`;

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 23px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`● LIVE ENTERPRISE TICKER — ${companyName}  |  MỐC: ${targetLabel} (${pct}%)`, 32, 46);

    const revStr = `${Math.round(totalRevenue).toLocaleString('vi-VN')} đ`;
    ctx.fillStyle = '#34d399';
    ctx.font = '900 36px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`DOANH THU: ${revStr}`, 32, 112);

    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 30px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`|  ĐƠN: ${orderCount}  |  KHO: ${skuCount} SKU`, 545, 110);

    ctx.fillStyle = crisisActive ? '#f87171' : '#38bdf8';
    ctx.font = 'bold 21px monospace';
    ctx.fillText(
      crisisActive
        ? '⚠ SERVER ALERT P0 — @DEVOPS & @CTO ĐANG XỬ LÝ KHẨN'
        : `✓ UPTIME: 99.99%  ·  60 AI AGENTS  ·  MỤC TIÊU ${targetLabel} (${pct}%)`,
      32,
      154
    );

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, [companyName, totalRevenue, revenueTarget, orderCount, skuCount, crisisActive]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <group
      position={[0, 3.35, -3.28]}
      rotation={[0.14, 0, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onOpenFinance?.();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      <mesh castShadow>
        <boxGeometry args={[9.4, 1.65, 0.22]} />
        <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0, 0.12]}>
        <planeGeometry args={[9.0, 1.45]} />
        <meshBasicMaterial map={texture} />
      </mesh>
      <mesh position={[0, 0, -0.12]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[9.0, 1.45]} />
        <meshBasicMaterial map={texture} />
      </mesh>
      <mesh position={[-3.6, 0.95, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.5, 6]} />
        <meshStandardMaterial color="#64748b" metalness={0.8} />
      </mesh>
      <mesh position={[3.6, 0.95, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.5, 6]} />
        <meshStandardMaterial color="#64748b" metalness={0.8} />
      </mesh>
    </group>
  );
};

const Confetti3D: React.FC<{ active: boolean }> = ({ active }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const count = 140;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const particles = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: ((i * 73) % 28) - 14,
        y: 1.5 + ((i * 37) % 10),
        z: ((i * 53) % 16) - 8,
        vy: 1.8 + (i % 5) * 0.45,
        spin: 2 + (i % 6) * 0.9,
        phase: i * 0.7,
        color: ['#fbbf24', '#34d399', '#38bdf8', '#f43f5e', '#a855f7', '#fb923c'][i % 6],
      })),
    []
  );

  useEffect(() => {
    if (!meshRef.current) return;
    const c = new THREE.Color();
    particles.forEach((p, idx) => {
      c.set(p.color);
      meshRef.current!.setColorAt(idx, c);
    });
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
  }, [particles]);

  useFrame((state) => {
    if (!active || !meshRef.current) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const p = particles[i];
      const y = 11 - ((t * p.vy + p.y) % 10.5);
      const x = p.x + Math.sin(t * 2.2 + p.phase) * 0.85;
      const z = p.z + Math.cos(t * 1.9 + p.phase) * 0.85;
      dummy.position.set(x, Math.max(0.3, y), z);
      dummy.rotation.set(t * p.spin, t * p.spin * 0.7, p.phase);
      dummy.scale.set(0.24, 0.14, 0.04);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  if (!active) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
};

const RainWeather3D: React.FC<{ active: boolean }> = ({ active }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const count = 280;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const drops = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        // Place raindrops outside the 66x42 glass perimeter (ring around the HQ!)
        const side = i % 4;
        let x = 0;
        let z = 0;
        if (side === 0) {
          x = ((i * 29) % 90) - 45;
          z = -24 - (i % 14);
        } else if (side === 1) {
          x = ((i * 31) % 90) - 45;
          z = 24 + (i % 14);
        } else if (side === 2) {
          x = -36 - (i % 14);
          z = ((i * 23) % 60) - 30;
        } else {
          x = 36 + (i % 14);
          z = ((i * 23) % 60) - 30;
        }
        return {
          x,
          z,
          y0: (i * 1.7) % 24,
          speed: 17 + (i % 6) * 2.5,
        };
      }),
    []
  );

  useFrame((state) => {
    if (!active || !meshRef.current) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const d = drops[i];
      const y = 24 - ((t * d.speed + d.y0) % 24);
      dummy.position.set(d.x, y, d.z);
      dummy.rotation.set(0, 0, 0.08);
      dummy.scale.set(0.035, 0.72, 0.035);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  if (!active) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color="#93c5fd" transparent opacity={0.55} />
    </instancedMesh>
  );
};

const SlidingGlassDoor: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const leftPanelRef = useRef<THREE.Group>(null);
  const rightPanelRef = useRef<THREE.Group>(null);
  const sensorMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const openAmtRef = useRef(0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const [dx, dy, dz] = position;
    let someoneNear = false;

    // 1. Check real-time frame positions of all 60 agents on the SAME floor
    for (const a of liveAgentPositions.values()) {
      if (Math.abs((a.position.y ?? 0) - dy) < 1.6 && Math.hypot(a.position.x - dx, a.position.z - dz) < 3.4) {
        someoneNear = true;
        break;
      }
    }
    // 2. Check Chairman walking on Floor 1
    if (!someoneNear && dy < 1.5) {
      const st = useOfficeStore.getState();
      if (st.cameraMode === 'CHAIRMAN' && Math.hypot(st.chairmanPos.x - dx, st.chairmanPos.z - dz) < 3.4) {
        someoneNear = true;
      }
    }
    // 3. Check 3D Visitors (Customers & Shippers) on Floor 1
    if (!someoneNear && dy < 1.5) {
      for (const v of liveVisitorPositions.values()) {
        if (Math.hypot(v.x - dx, v.z - dz) < 3.4) {
          someoneNear = true;
          break;
        }
      }
    }

    const targetOpen = someoneNear ? 1 : 0;
    openAmtRef.current = THREE.MathUtils.lerp(openAmtRef.current, targetOpen, 1 - Math.exp(-7.5 * dt));
    // Closes tightly at 0.54 (meeting cleanly at center), glides wide open to 1.48 when triggered
    const offset = 0.54 + openAmtRef.current * 0.94;
    if (leftPanelRef.current) leftPanelRef.current.position.x = -offset;
    if (rightPanelRef.current) rightPanelRef.current.position.x = offset;
    if (sensorMatRef.current) {
      sensorMatRef.current.color.set(openAmtRef.current > 0.15 ? '#22c55e' : '#f59e0b');
    }
  });

  return (
    <group position={position}>
      <mesh position={[0, 2.55, 0]}>
        <boxGeometry args={[3.6, 0.12, 0.16]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.2} />
      </mesh>
      {/* Active Motion Sensor LED */}
      <mesh position={[0, 2.55, 0.095]}>
        <boxGeometry args={[0.42, 0.045, 0.03]} />
        <meshBasicMaterial ref={sensorMatRef} color="#f59e0b" toneMapped={false} />
      </mesh>
      <group ref={leftPanelRef} position={[-0.54, 1.25, 0]}>
        <mesh>
          <boxGeometry args={[1.05, 2.46, 0.06]} />
          <meshStandardMaterial
            color="#bae6fd"
            transparent
            opacity={0.34}
            depthWrite={false}
            roughness={0.12}
            metalness={0.15}
          />
        </mesh>
        <mesh position={[0.38, -0.05, 0.05]}>
          <cylinderGeometry args={[0.02, 0.02, 0.55, 6]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.15} />
        </mesh>
      </group>
      <group ref={rightPanelRef} position={[0.85, 1.25, 0]}>
        <mesh>
          <boxGeometry args={[1.05, 2.46, 0.06]} />
          <meshStandardMaterial
            color="#bae6fd"
            transparent
            opacity={0.34}
            depthWrite={false}
            roughness={0.12}
            metalness={0.15}
          />
        </mesh>
        <mesh position={[-0.38, -0.05, 0.05]}>
          <cylinderGeometry args={[0.02, 0.02, 0.55, 6]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.15} />
        </mesh>
      </group>
    </group>
  );
};

const TalkingBeams: React.FC = React.memo(() => {
  const agentsState = useOfficeStore((s) => s.agents);
  const activeBeams = useMemo(() => {
    const beams: { from: [number, number, number]; to: [number, number, number]; key: string }[] = [];
    const seen = new Set<string>();
    for (const a of Object.values(agentsState)) {
      if (a.talkingTo && agentsState[a.talkingTo]) {
        const b = agentsState[a.talkingTo];
        const pairKey = [a.agent, b.agent].sort().join('-');
        if (!seen.has(pairKey)) {
          seen.add(pairKey);
          beams.push({
            key: pairKey,
            from: [a.position.x, 1.4, a.position.z],
            to: [b.position.x, 1.4, b.position.z],
          });
        }
      }
    }
    return beams;
  }, [agentsState]);

  if (activeBeams.length === 0) return null;
  return (
    <>
      {activeBeams.map((b) => (
        <Line
          key={b.key}
          points={[b.from, b.to]}
          color="#38bdf8"
          lineWidth={3}
          dashed
          dashSize={0.35}
          gapSize={0.2}
        />
      ))}
    </>
  );
});

export const OfficeEnvironment: React.FC = React.memo(() => {
  const crisisActive = useOfficeStore((s) => s.crisisActive);
  const lightingMode = useOfficeStore((s) => s.lightingMode);
  const weatherMode = useOfficeStore((s) => s.weatherMode);
  const activeFloor = useOfficeStore((s) => s.activeFloor);
  const focusZone = useOfficeStore((s) => s.focusZone);
  const heatmapMode = useOfficeStore((s) => s.heatmapMode);
  const studioRecording = useOfficeStore((s) => s.studioRecording);
  const studioStatusText = useOfficeStore((s) => s.studioStatusText);
  const activeStudioVideoUrl = useOfficeStore((s) => s.activeStudioVideoUrl);
  const celebrationUntil = useOfficeStore((s) => s.celebrationUntil);
  const hide3DLabels = useOfficeStore(
    (s) => s.showBusinessOS || s.showKanban || s.showApprovals || s.showDailyReport || s.cleanMode
  );
  const showFloor1Labels = !hide3DLabels && activeFloor === 1;
  const selectAgent = useOfficeStore((s) => s.selectAgent);
  const openBusinessOS = useOfficeStore((s) => s.openBusinessOS);

  const products = useBusinessStore((s) => s.products);
  const orders = useBusinessStore((s) => s.orders);
  const cashbook = useBusinessStore((s) => s.cashbook);
  const techTickets = useBusinessStore((s) => s.techTickets);
  const customZones = useBusinessStore((s) => s.customZones);
  const companyProfile = useBusinessStore((s) => s.companyProfile);
  const lowStockCount = useMemo(() => products.filter((p) => p.stock <= 5).length, [products]);
  const openP0Tech = useMemo(
    () => techTickets.filter((t) => t.status !== 'Hoàn thành' && t.severity === 'P0').length,
    [techTickets]
  );
  const heatmapAlertMatsRef = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const totalRevenue = useMemo(
    () => cashbook.filter((c) => c.type === 'THU').reduce((sum, c) => sum + c.amount, 0),
    [cashbook]
  );
  const isCelebrating = celebrationUntil > Date.now();

  const textures = useMemo(() => getOfficeTextures(), []);
  const cloudsRef = useRef<THREE.Group>(null);
  const koi1Ref = useRef<THREE.Group>(null);
  const koi2Ref = useRef<THREE.Group>(null);
  const serverLedRef = useRef<THREE.MeshBasicMaterial>(null);
  const [hoveredShelf, setHoveredShelf] = useState<number | null>(null);

  const isNight = lightingMode === 'NIGHT';
  const isNightOrSunset = lightingMode !== 'DAY';

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (cloudsRef.current) {
      cloudsRef.current.position.x = Math.sin(t * 0.04) * 18;
    }
    // Animated Koi Fish swimming in Sky Garden Koi Pond (28.5, -7.0)
    if (koi1Ref.current) {
      const a1 = t * 0.9;
      koi1Ref.current.position.set(28.5 + Math.cos(a1) * 0.85, 0.21, -7.0 + Math.sin(a1) * 0.85);
      koi1Ref.current.rotation.y = -a1;
    }
    if (koi2Ref.current) {
      const a2 = -t * 0.75 + 2.2;
      koi2Ref.current.position.set(28.5 + Math.cos(a2) * 0.55, 0.21, -7.0 + Math.sin(a2) * 0.55);
      koi2Ref.current.rotation.y = -a2 + Math.PI;
    }
    if (serverLedRef.current) {
      const pulse = Math.sin(t * (crisisActive ? 14 : 3.5)) > 0;
      serverLedRef.current.color.set(
        crisisActive ? (pulse ? '#ef4444' : '#7f1d1d') : pulse ? '#06b6d4' : '#a855f7'
      );
    }
    if (heatmapMode) {
      const op = 0.24 + (Math.sin(t * 5.2) + 1) * 0.14;
      heatmapAlertMatsRef.current.forEach((mat) => {
        if (mat) mat.opacity = op;
      });
    }
  });

  const floorTint = lightingMode === 'DAY' ? '#ffffff' : lightingMode === 'SUNSET' ? '#fed7aa' : '#94a3b8';

  return (
    <group>
      {/* Rich Instanced Outdoor Park, Sidewalks, Dashed Asphalt Avenues, Streetlamps & Multi-Color Skyline */}
      <Suspense fallback={null}>
        <OutdoorScenery textures={textures} lightingMode={lightingMode} />
      </Suspense>

      {/* Layered Drifting Clouds */}
      <group ref={cloudsRef} position={[0, 28, -32]}>
        {[-32, -8, 16, 40].map((cx, idx) => (
          <group key={idx} position={[cx, idx % 2 === 0 ? 3 : -1, idx * 5 - 10]}>
            <mesh>
              <sphereGeometry args={[3.2, 12, 12]} />
              <meshStandardMaterial
                color={lightingMode === 'SUNSET' ? '#fdba74' : isNight ? '#1e293b' : '#ffffff'}
                transparent
                opacity={0.78}
              />
            </mesh>
            <mesh position={[2.6, -0.5, 0.4]}>
              <sphereGeometry args={[2.4, 12, 12]} />
              <meshStandardMaterial
                color={lightingMode === 'SUNSET' ? '#fdba74' : isNight ? '#1e293b' : '#ffffff'}
                transparent
                opacity={0.78}
              />
            </mesh>
            <mesh position={[-2.4, -0.6, -0.3]}>
              <sphereGeometry args={[2.1, 12, 12]} />
              <meshStandardMaterial
                color={lightingMode === 'SUNSET' ? '#fdba74' : isNight ? '#1e293b' : '#ffffff'}
                transparent
                opacity={0.78}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Main HQ Architectural Base Plinth (lowered cleanly 6cm below Floor 1 planes -> ZERO Z-fighting!) */}
      <mesh position={[0, -0.31, 0]} receiveShadow>
        <boxGeometry args={[67, 0.5, 43]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} />
      </mesh>

      {/* Polished Marble Central Corridor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
        <planeGeometry args={[64, 6.8]} />
        <meshStandardMaterial map={textures.corridorFloor} color={floorTint} roughness={0.32} metalness={0.14} />
      </mesh>
      {/* Corridor Glowing Guide Strips */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.026, 0]}>
        <planeGeometry args={[61, 0.14]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={isNightOrSunset ? 0.85 : 0.45} depthWrite={false} />
      </mesh>

      {/* Overhead Architectural Ceiling LED Light Beams along Corridor */}
      {[-24, -12, 0, 12, 24].map((lx, idx) => (
        <group key={`beam-${idx}`} position={[lx, 3.65, 0]}>
          <mesh>
            <boxGeometry args={[0.32, 0.18, 6.8]} />
            <meshStandardMaterial color="#1e293b" metalness={0.5} />
          </mesh>
          <mesh position={[0, -0.1, 0]}>
            <boxGeometry args={[0.18, 0.05, 6.3]} />
            <meshStandardMaterial
              color={isNightOrSunset ? '#fef08a' : '#e0f2fe'}
              emissive={isNightOrSunset ? '#fbbf24' : '#38bdf8'}
              emissiveIntensity={isNight ? 2.4 : isNightOrSunset ? 1.7 : 0.6}
            />
          </mesh>
          {isNightOrSunset && idx % 2 === 0 && (
            <pointLight position={[0, -0.35, 0]} color="#fde68a" intensity={6} distance={14} decay={2} />
          )}
        </group>
      ))}

      {/* 3D Live LED Revenue Ticker Board in Central Atrium (Click -> Tab 4 Tài Chính) */}
      <LiveLedTickerBoard
        companyName={companyProfile.name}
        totalRevenue={totalRevenue}
        revenueTarget={companyProfile.revenueTarget}
        orderCount={orders.length}
        skuCount={products.length}
        crisisActive={crisisActive}
        onOpenFinance={() => openBusinessOS('FINANCE')}
      />

      {/* Sliding Glass Doors at Major Department Corridor Entrances */}
      {[
        [-23, 0, -3.5],
        [-7.5, 0, -3.5],
        [8, 0, -3.5],
        [-22, 0, 3.5],
        [-8, 0, 3.5],
        [5.5, 0, 3.5],
        [17, 0, 3.5],
        [27.5, 0, 3.5],
      ].map(([dx, dy, dz], i) => (
        <SlidingGlassDoor key={`door-${i}`} position={[dx, dy, dz]} />
      ))}

      {/* 3D Celebration Fireworks / Confetti when hitting Revenue Target or VIP Order */}
      <Confetti3D active={isCelebrating} />

      {/* 3D Rain Weather Particle System around HQ exterior */}
      <RainWeather3D active={weatherMode === 'RAIN'} />

      {/* Main Lobby Company Brand Sign at Central Entrance */}
      <group position={[-31.8, 2.2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh>
          <boxGeometry args={[5.8, 1.5, 0.15]} />
          <meshStandardMaterial color="#0f172a" roughness={0.3} metalness={0.5} />
        </mesh>
        {showFloor1Labels && (
          <Html position={[0, 0, 0.12]} center transform distanceFactor={14} zIndexRange={[1, 10]}>
            <div className="px-4 py-1.5 rounded-lg bg-slate-950/90 border border-cyan-400/70 text-center shadow-2xl whitespace-nowrap">
              <div className="text-sm font-black tracking-widest text-cyan-300">
                {companyProfile.name}
              </div>
              <div className="text-[9px] text-slate-300 tracking-wide">{companyProfile.industry}</div>
            </div>
          </Html>
        )}
      </group>

      {/* 9 Enterprise Textured Zones (Floor 1) */}
      {Object.values(ZONES)
        .filter((z) => (z.floor ?? 1) === 1)
        .map((zone, zIdx) => {
        const w = zone.bounds.maxX - zone.bounds.minX;
        const d = zone.bounds.maxZ - zone.bounds.minZ;
        const cx = (zone.bounds.minX + zone.bounds.maxX) / 2;
        const cz = (zone.bounds.minZ + zone.bounds.maxZ) / 2;
        const heatAlert =
          (zone.id === 'ZONE_TECH' && (crisisActive || openP0Tech > 0)) ||
          (zone.id === 'ZONE_SALES' && lowStockCount >= 3);
        const heatBusy =
          !heatAlert &&
          ((zone.id === 'ZONE_SALES' && orders.length >= 4) ||
            (zone.id === 'ZONE_MARKETING' && studioRecording) ||
            zone.id === 'ZONE_CRM' ||
            zone.id === 'ZONE_FINANCE');
        const heatColor = heatAlert ? '#ef4444' : heatBusy ? '#f59e0b' : '#10b981';
        const floorMap =
          zone.floorStyle === 'wood'
            ? textures.woodFloor
            : zone.floorStyle === 'carpet'
            ? textures.carpetFloor
            : zone.floorStyle === 'tile'
            ? textures.tileFloor
            : zone.floorStyle === 'deck'
            ? textures.deckFloor
            : textures.techFloor;

        const floorRough =
          zone.floorStyle === 'tile' ? 0.34 : zone.floorStyle === 'wood' ? 0.52 : zone.floorStyle === 'tech' ? 0.42 : 0.78;
        const floorMetal = zone.floorStyle === 'tech' ? 0.22 : zone.floorStyle === 'tile' ? 0.12 : 0.05;

        return (
          <group key={zone.id}>
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[cx, 0.002, cz]}
              receiveShadow
              onClick={(e) => {
                e.stopPropagation();
                if (zone.moduleKey) openBusinessOS(zone.moduleKey);
              }}
            >
              <planeGeometry args={[w - 0.25, d - 0.25]} />
              <meshStandardMaterial map={floorMap} color={floorTint} roughness={floorRough} metalness={floorMetal} />
            </mesh>

            {/* Vibrant Department Accent LED Baseboard Strips (North & South edges) */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.028, zone.bounds.minZ + 0.18]}>
              <planeGeometry args={[w - 0.6, 0.16]} />
              <meshStandardMaterial color={zone.color} emissive={zone.color} emissiveIntensity={1.35} toneMapped={false} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.028, zone.bounds.maxZ - 0.18]}>
              <planeGeometry args={[w - 0.6, 0.16]} />
              <meshStandardMaterial color={zone.color} emissive={zone.color} emissiveIntensity={1.15} toneMapped={false} />
            </mesh>

            {/* Workload Heatmap Floor Glow Overlay */}
            {heatmapMode && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.032, cz]}>
                <planeGeometry args={[w - 0.55, d - 0.55]} />
                <meshBasicMaterial
                  ref={(el) => {
                    heatmapAlertMatsRef.current[zIdx] = heatAlert ? el : null;
                  }}
                  color={heatColor}
                  transparent
                  opacity={heatAlert ? 0.36 : heatBusy ? 0.24 : 0.18}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
            )}

            {/* Interactive Zone Header Pill (perched near North wall so conference table & agents stay unobstructed) */}
            {(showFloor1Labels || (!hide3DLabels && focusZone === zone.id)) && (
              <Html
                position={[cx, 3.2, zone.id === 'ZONE_MEETING' ? zone.bounds.minZ + 1.0 : cz]}
                center
                distanceFactor={26}
                zIndexRange={[1, 10]}
              >
                <button
                  onClick={() => zone.moduleKey && openBusinessOS(zone.moduleKey)}
                  style={{ borderColor: `${zone.color}99` }}
                  className="px-2.5 py-0.5 rounded-full bg-slate-950/82 hover:bg-slate-800 border backdrop-blur-md shadow-lg whitespace-nowrap flex items-center gap-1.5 transition cursor-pointer"
                >
                  <span
                    className="w-2 h-2 rounded-full shadow-sm"
                    style={{ backgroundColor: zone.color, boxShadow: `0 0 8px ${zone.color}` }}
                  />
                  <span className="text-[11px] font-bold tracking-wide text-white">{zone.name}</span>
                  {zone.moduleKey && (
                    <span
                      className="text-[9px] px-1.5 py-0.5 rounded font-bold"
                      style={{ backgroundColor: `${zone.color}30`, color: '#ffffff' }}
                    >
                      OS
                    </span>
                  )}
                </button>
              </Html>
            )}
          </group>
        );
      })}

      {/* Glass Elevator Shaft & Floor 2 Bridge when any Floor 2 department exists */}
      {customZones.some((z) => z.placement === 'FLOOR_2') && (
        <group position={[0, 0, -2]}>
          {/* Glass Elevator Shaft */}
          <mesh position={[0, 3.6, 0]}>
            <boxGeometry args={[3.2, 7.2, 3.2]} />
            <meshStandardMaterial color="#38bdf8" transparent opacity={0.22} roughness={0.1} metalness={0.2} />
          </mesh>
          {/* Steel Corner Columns */}
          {[
            [-1.55, 3.6, -1.55],
            [1.55, 3.6, -1.55],
            [-1.55, 3.6, 1.55],
            [1.55, 3.6, 1.55],
          ].map(([cx, cy, cz], idx) => (
            <mesh key={idx} position={[cx, cy, cz]}>
              <boxGeometry args={[0.14, 7.4, 0.14]} />
              <meshStandardMaterial color="#0f172a" metalness={0.7} />
            </mesh>
          ))}
          {/* Glowing Elevator Cabin */}
          <mesh position={[0, 4.8, 0]}>
            <boxGeometry args={[2.6, 2.2, 2.6]} />
            <meshStandardMaterial color="#0ea5e9" emissive="#38bdf8" emissiveIntensity={0.35} transparent opacity={0.55} />
          </mesh>
          {/* Floor 2 Connecting Skywalk Deck */}
          <mesh position={[0, 4.1, -4.5]} receiveShadow>
            <boxGeometry args={[52, 0.2, 4.2]} />
            <meshStandardMaterial color="#bae6fd" transparent opacity={0.45} roughness={0.15} />
          </mesh>
        </group>
      )}

      {/* Dynamically Added Custom Departments (Floor 2 / Wing East / Wing West / North) + Full Desk & 3D Avatar */}
      {customZones.map((cz) => (
        <group key={cz.id} position={[cz.center.x, cz.center.y, cz.center.z]}>
          {/* Floor Slab */}
          <mesh position={[0, -0.06, 0]} receiveShadow>
            <boxGeometry args={[12.4, 0.16, 11.4]} />
            <meshStandardMaterial map={textures.woodFloor} color={floorTint} roughness={0.65} />
          </mesh>
          {/* Neon Floor Perimeter Strip */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 5.4]}>
            <planeGeometry args={[11.6, 0.14]} />
            <meshBasicMaterial color={cz.color} />
          </mesh>
          {/* Glass Walls (Back + Sides) */}
          <mesh position={[0, 1.55, -5.5]}>
            <boxGeometry args={[12.2, 3.1, 0.22]} />
            <meshStandardMaterial color="#7dd3fc" transparent opacity={0.24} />
          </mesh>
          <mesh position={[-6.0, 1.55, 0]}>
            <boxGeometry args={[0.22, 3.1, 11.2]} />
            <meshStandardMaterial color="#7dd3fc" transparent opacity={0.2} />
          </mesh>
          <mesh position={[6.0, 1.55, 0]}>
            <boxGeometry args={[0.22, 3.1, 11.2]} />
            <meshStandardMaterial color="#7dd3fc" transparent opacity={0.2} />
          </mesh>
          {/* Executive Desk + Dual Glowing Monitors */}
          <mesh position={[0, 0.74, 0]} castShadow>
            <boxGeometry args={[2.4, 0.08, 1.05]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
          <mesh position={[-0.36, 1.06, 0.25]} castShadow>
            <boxGeometry args={[0.64, 0.4, 0.05]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[-0.36, 1.06, 0.22]}>
            <planeGeometry args={[0.58, 0.34]} />
            <meshBasicMaterial map={textures.monitorDash} />
          </mesh>
          <mesh position={[0.36, 1.06, 0.25]} castShadow>
            <boxGeometry args={[0.64, 0.4, 0.05]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0.36, 1.06, 0.22]}>
            <planeGeometry args={[0.58, 0.34]} />
            <meshBasicMaterial map={textures.monitorCode} />
          </mesh>
          {/* Swivel Chair */}
          <mesh position={[0, 0.45, -1.1]} castShadow>
            <boxGeometry args={[0.54, 0.08, 0.52]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          {/* Live 3D Specialist Avatar seated inside Custom Room */}
          <group position={[0, 0, -1.1]}>
            <mesh position={[0, 0.85, 0]} castShadow>
              <capsuleGeometry args={[0.18, 0.38, 8, 12]} />
              <meshStandardMaterial color={cz.color} />
            </mesh>
            <mesh position={[0, 1.38, 0]} castShadow>
              <sphereGeometry args={[0.16, 14, 14]} />
              <meshStandardMaterial color="#f1c27d" />
            </mesh>
            <mesh position={[0, 1.44, -0.02]}>
              <sphereGeometry args={[0.165, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
          </group>
          {!hide3DLabels && (
            <Html position={[0, 3.6, 0]} center distanceFactor={36} zIndexRange={[1, 10]}>
              <div className="px-3 py-1 rounded-full bg-slate-950/90 border border-cyan-400/70 text-white text-[11px] font-bold whitespace-nowrap flex items-center gap-1.5 shadow-xl">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cz.color }} />
                {cz.placement === 'FLOOR_2' ? '[Tầng 2] ' : cz.placement === 'WING_EAST' ? '[Cánh Đông] ' : cz.placement === 'WING_WEST' ? '[Cánh Tây] ' : ''}
                {cz.name} · {cz.agentName}
              </div>
            </Html>
          )}
        </group>
      ))}

      {/* Floor-to-ceiling Glass Walls with Aluminum Top/Bottom Frames */}
      {OFFICE_WALLS.map((w, idx) => (
        <group key={idx} position={[w.x, 0, w.z]}>
          <mesh position={[0, w.h / 2, 0]} castShadow={!w.isGlass} receiveShadow>
            <boxGeometry args={[w.w, w.h, w.d]} />
            {w.isGlass ? (
              <meshStandardMaterial
                color="#bae6fd"
                transparent
                opacity={lightingMode === 'DAY' ? 0.22 : 0.16}
                depthWrite={false}
                roughness={0.12}
                metalness={0.18}
              />
            ) : (
              <meshStandardMaterial color={lightingMode === 'DAY' ? '#e2e8f0' : '#334155'} roughness={0.65} />
            )}
          </mesh>
          {/* Architectural Aluminum Baseboard & Top Frame */}
          <mesh position={[0, 0.06, 0]}>
            <boxGeometry args={[w.w + 0.04, 0.12, w.d + 0.06]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, w.h, 0]}>
            <boxGeometry args={[w.w + 0.04, 0.1, w.d + 0.06]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
          </mesh>
        </group>
      ))}

      {/* 28 Instanced Agent Workstations (Cluster Desks, Props, Dual Monitors & Dept-Colored Chairs — 60 FPS) */}
      <InstancedWorkstations isNightOrSunset={isNightOrSunset} />

      {/* Wall Bookshelves & Filing Cabinets across Departments */}
      <OfficeCabinet position={[-31.2, 0, -14.5]} rotY={Math.PI / 2} accent="#F59E0B" />
      <OfficeCabinet position={[-31.2, 0, 10.5]} rotY={Math.PI / 2} accent="#06B6D4" />
      <OfficeCabinet position={[11.2, 0, 19.3]} rotY={Math.PI} accent="#3B82F6" />
      <OfficeCabinet position={[18.5, 0, 19.3]} rotY={Math.PI} accent="#8B5CF6" />
      <OfficeCabinet position={[29.5, 0, 19.3]} rotY={Math.PI} accent="#F97316" />

      {/* ZONE_EXEC: Balanced Executive Suite (Glass Divider, Carpet, VIP Tea Lounge, Mini-Huddle Table & Trophy Credenza) */}
      <group>
        {/* Warm Charcoal-Gold Executive Carpet under CEO & COO Desks */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-24.5, 0.036, -15.8]} receiveShadow>
          <planeGeometry args={[11.2, 4.9]} />
          <meshStandardMaterial color="#1e293b" roughness={0.85} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-24.5, 0.046, -13.38]}>
          <planeGeometry args={[11.2, 0.08]} />
          <meshBasicMaterial color="#f59e0b" />
        </mesh>

        {/* Internal Glass Privacy Partition separating Executive Desk Zone & Reception Lounge */}
        {[-29.2, -19.8].map((px, pi) => (
          <group key={`exec-div-${pi}`} position={[px, 0, -12.1]}>
            <mesh position={[0, 1.35, 0]}>
              <boxGeometry args={[5.0, 2.7, 0.12]} />
              <meshStandardMaterial color="#bae6fd" transparent opacity={0.2} depthWrite={false} roughness={0.12} />
            </mesh>
            <mesh position={[0, 0.06, 0]}>
              <boxGeometry args={[5.04, 0.12, 0.16]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} />
            </mesh>
            <mesh position={[0, 2.72, 0]}>
              <boxGeometry args={[5.04, 0.08, 0.16]} />
              <meshStandardMaterial color="#334155" metalness={0.7} />
            </mesh>
          </group>
        ))}

        {/* Front-Left Executive VIP Reception Lounge */}
        <group position={[-29.0, 0, -7.2]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.4, 0.036, 0.4]}>
            <planeGeometry args={[4.4, 4.2]} />
            <meshStandardMaterial color="#334155" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.34, -0.8]} castShadow>
            <boxGeometry args={[2.9, 0.52, 0.95]} />
            <meshStandardMaterial color="#0f172a" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.68, -1.18]} castShadow>
            <boxGeometry args={[2.9, 0.45, 0.22]} />
            <meshStandardMaterial color="#1e293b" roughness={0.55} />
          </mesh>
          {/* Side Armchair */}
          <mesh position={[-1.4, 0.34, 0.85]} castShadow>
            <boxGeometry args={[0.92, 0.52, 0.95]} />
            <meshStandardMaterial color="#b45309" roughness={0.6} />
          </mesh>
          {/* Walnut & Glass Tea Table */}
          <mesh position={[0.35, 0.36, 0.65]} castShadow>
            <boxGeometry args={[1.55, 0.08, 0.88]} />
            <meshStandardMaterial color="#bae6fd" transparent opacity={0.48} roughness={0.1} />
          </mesh>
          <mesh position={[0.35, 0.18, 0.65]}>
            <boxGeometry args={[1.15, 0.32, 0.58]} />
            <meshStandardMaterial color="#78350f" roughness={0.5} />
          </mesh>
          {/* Warm Brass Corner Floor Lamp */}
          <mesh position={[2.0, 0.95, -1.1]}>
            <cylinderGeometry args={[0.03, 0.04, 1.9, 8]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.8} />
          </mesh>
          <mesh position={[2.0, 1.9, -1.1]}>
            <cylinderGeometry args={[0.22, 0.3, 0.34, 12]} />
            <meshStandardMaterial color="#fef3c7" emissive="#fbbf24" emissiveIntensity={isNightOrSunset ? 1.8 : 0.45} />
          </mesh>
        </group>

        {/* Front-Right Executive Mini-Huddle Round Table + 3 Accent Chairs + Trophy Credenza */}
        <group position={[-19.6, 0, -7.2]}>
          <mesh position={[0, 0.72, 0]} castShadow>
            <cylinderGeometry args={[0.95, 0.95, 0.08, 20]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.36, 0]}>
            <cylinderGeometry args={[0.12, 0.35, 0.72, 12]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} />
          </mesh>
          {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, ci) => (
            <mesh key={`ex-ch-${ci}`} position={[Math.cos(ang) * 1.35, 0.44, Math.sin(ang) * 1.35]} castShadow>
              <boxGeometry args={[0.5, 0.52, 0.5]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.55} />
            </mesh>
          ))}
        </group>
        {/* Executive Trophy & Book Credenza along East Partition */}
        <OfficeCabinet position={[-17.7, 0, -15.8]} rotY={-Math.PI / 2} accent="#F59E0B" />
      </group>

      {/* Cozy Collaboration Pods & Accent Rugs in CRM, Finance & HR so Floor 1 rooms feel balanced & complete */}
      <group>
        {/* ZONE_CRM Client Consultation Corner */}
        <group position={[6.0, 0, 16.6]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.036, 0]}>
            <planeGeometry args={[5.4, 3.2]} />
            <meshStandardMaterial color="#1e3a5f" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.72, 0]} castShadow>
            <boxGeometry args={[2.6, 0.08, 1.15]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.36, 0]}>
            <boxGeometry args={[1.6, 0.72, 0.55]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
        </group>
        {/* ZONE_FINANCE Audit Table & Safe */}
        <group position={[18.0, 0, 16.5]}>
          <mesh position={[0, 0.72, 0]} castShadow>
            <boxGeometry args={[2.4, 0.08, 1.1]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.36, 0]}>
            <boxGeometry args={[1.4, 0.72, 0.55]} />
            <meshStandardMaterial color="#312e81" />
          </mesh>
          <mesh position={[3.6, 0.65, 1.8]} castShadow>
            <boxGeometry args={[0.9, 1.3, 0.85]} />
            <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.3} />
          </mesh>
        </group>
        {/* ZONE_HR Interview Pod */}
        <group position={[28.0, 0, 16.5]}>
          <mesh position={[0, 0.72, 0]} castShadow>
            <cylinderGeometry args={[0.85, 0.85, 0.08, 18]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.36, 0]}>
            <cylinderGeometry args={[0.1, 0.28, 0.72, 10]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
        </group>
      </group>
      {/* Executive Wall Live Revenue TV */}
      <group position={[-24.5, 2.0, -19.8]}>
        <mesh>
          <boxGeometry args={[4.6, 2.2, 0.12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0, 0, 0.08]}>
          <planeGeometry args={[4.3, 1.95]} />
          <meshBasicMaterial map={textures.revenueTV} />
        </mesh>
      </group>

      {/* ZONE_MEETING: 12-Chair Conference Table, Ceiling Projector, Colorful Presentation Screen, Laptops & Water Glasses */}
      <group position={[-8.0, 0, -11.2]}>
        <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.1, 0.1, 6.8]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.28} metalness={0.05} />
        </mesh>
        <mesh position={[0, 0.37, 0]} castShadow>
          <boxGeometry args={[1.6, 0.74, 5.2]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
        {/* Instanced Conference Swivel Chairs */}
        <InstancedMeetingChairs />
        {/* Laptops & Water Glasses on Conference Table */}
        {[
          [-1.25, -1.8],
          [1.25, -0.6],
          [-1.25, 1.2],
          [1.25, 2.0],
        ].map(([lx, lz], i) => (
          <group key={i} position={[lx, 0.81, lz]} rotation={[0, lx < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
            <mesh>
              <boxGeometry args={[0.38, 0.02, 0.26]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.6} />
            </mesh>
            <mesh position={[0, 0.13, -0.12]} rotation={[-0.25, 0, 0]}>
              <boxGeometry args={[0.38, 0.24, 0.015]} />
              <meshStandardMaterial color="#0f172a" emissive="#38bdf8" emissiveIntensity={0.4} />
            </mesh>
            <mesh position={[0.28, 0.05, 0.05]}>
              <cylinderGeometry args={[0.032, 0.028, 0.1, 8]} />
              <meshStandardMaterial color="#bae6fd" transparent opacity={0.7} />
            </mesh>
          </group>
        ))}
        {/* Ceiling Projector */}
        <group position={[0, 3.2, -3.0]}>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.6, 6]} />
            <meshStandardMaterial color="#475569" />
          </mesh>
          <mesh>
            <boxGeometry args={[0.55, 0.18, 0.42]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, -0.22]}>
            <cylinderGeometry args={[0.06, 0.06, 0.05, 10]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
        </group>
        {/* Colorful Large Presentation Screen */}
        <mesh position={[0, 1.95, -8.5]}>
          <boxGeometry args={[7.0, 2.5, 0.12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0, 1.95, -8.42]}>
          <planeGeometry args={[6.6, 2.2]} />
          <meshBasicMaterial map={textures.meetingScreen} toneMapped={false} />
        </mesh>
        {/* Side Sticky-Note Whiteboard */}
        <mesh position={[-7.6, 1.85, 0]} rotation={[0, Math.PI / 2, 0]}>
          <boxGeometry args={[4.4, 1.9, 0.1]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <mesh position={[-7.53, 1.85, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[4.1, 1.65]} />
          <meshBasicMaterial map={textures.whiteboard} />
        </mesh>
      </group>

      {/* ZONE_MARKETING: Full AI Video Production Studio (Backdrop, Ring Light, Softbox, Moodboard, 3D Camera) */}
      <group position={[13.8, 0, -18.2]}>
        {/* Green Screen Backdrop */}
        <mesh position={[0, 1.55, 0]} castShadow>
          <boxGeometry args={[3.6, 3.1, 0.14]} />
          <meshStandardMaterial color="#10b981" roughness={0.85} />
        </mesh>
        {/* Studio Backdrop Frame */}
        <mesh position={[0, 3.12, 0]}>
          <boxGeometry args={[3.75, 0.1, 0.2]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        {/* Studio Ring Light */}
        <mesh position={[-0.95, 1.0, 2.5]}>
          <cylinderGeometry args={[0.04, 0.04, 2.0, 8]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[-0.95, 2.05, 2.5]}>
          <torusGeometry args={[0.34, 0.045, 8, 20]} />
          <meshStandardMaterial
            color="#fef9c3"
            emissive={studioRecording ? '#fef08a' : '#ec4899'}
            emissiveIntensity={studioRecording ? 2.4 : 0.9}
            toneMapped={false}
          />
        </mesh>
        {/* Studio Softbox Light on Right */}
        <group position={[1.45, 0, 2.4]} rotation={[0, -0.45, 0]}>
          <mesh position={[0, 1.0, 0]}>
            <cylinderGeometry args={[0.035, 0.045, 2.0, 8]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, 2.05, 0]}>
            <boxGeometry args={[0.72, 0.56, 0.24]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[0, 2.05, -0.13]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.64, 0.48]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive="#fff7ed"
              emissiveIntensity={studioRecording ? 2.2 : 0.8}
              toneMapped={false}
            />
          </mesh>
        </group>
        {/* Colorful Marketing Moodboard on Side Wall */}
        <group position={[2.0, 1.85, 6.2]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh>
            <boxGeometry args={[3.6, 1.8, 0.08]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, 0, 0.05]}>
            <planeGeometry args={[3.35, 1.58]} />
            <meshBasicMaterial map={textures.moodboard} />
          </mesh>
        </group>
        {studioRecording && (
          <pointLight position={[0, 2.4, 2.0]} color="#fff7ed" intensity={18} distance={10} />
        )}
        {/* 3D Cinema Camera on Tripod */}
        <group position={[0.4, 0, 4.4]}>
          <mesh position={[0, 0.65, 0]}>
            <cylinderGeometry args={[0.04, 0.25, 1.3, 6]} />
            <meshStandardMaterial color="#1e293b" metalness={0.5} />
          </mesh>
          <mesh position={[0, 1.42, 0]} castShadow>
            <boxGeometry args={[0.32, 0.24, 0.45]} />
            <meshStandardMaterial color="#0f172a" roughness={0.35} />
          </mesh>
          <mesh position={[0, 1.42, -0.28]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.09, 0.11, 0.22, 12]} />
            <meshStandardMaterial color="#334155" metalness={0.7} />
          </mesh>
          {/* Red REC LED on Camera */}
          <mesh position={[0.14, 1.56, 0]}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshBasicMaterial color={studioRecording ? '#ef4444' : '#475569'} />
          </mesh>
        </group>

        {/* Floating REC Indicator Badge */}
        {studioRecording && showFloor1Labels && (
          <Html position={[0, 3.45, 1.2]} center distanceFactor={24} zIndexRange={[1, 10]}>
            <div className="px-2.5 py-1 rounded-full bg-red-600/95 border border-red-300 text-white text-[10px] font-black tracking-wider shadow-2xl animate-pulse whitespace-nowrap">
              🔴 REC · {studioStatusText}
            </div>
          </Html>
        )}
      </group>

      {/* ZONE_MARKETING: Live Studio Preview TV (plays real generated .webm VideoTexture; Click -> Tab 3 Marketing) */}
      <group
        position={[7.5, 2.1, -19.8]}
        onClick={(e) => {
          e.stopPropagation();
          openBusinessOS('MARKETING');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh>
          <boxGeometry args={[4.7, 2.5, 0.14]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <StudioPreviewScreen videoUrl={activeStudioVideoUrl} fallbackMap={textures.revenueTV} />
        {showFloor1Labels && (
          <Html position={[0, 1.55, 0.1]} center distanceFactor={28} zIndexRange={[1, 10]}>
            <div className="px-2 py-0.5 rounded bg-rose-600/90 text-white text-[9px] font-bold whitespace-nowrap">
              🎬 {activeStudioVideoUrl ? 'ĐANG PHÁT VIDEO AI STUDIO' : 'TV STUDIO MARKETING'}
            </div>
          </Html>
        )}
      </group>

      {/* ZONE_SALES: Live 3D Warehouse Shelves + Realtime Revenue TV (Click -> Tab 1 Bán Hàng & Kho) */}
      <group
        position={[-8.0, 2.1, 19.8]}
        onClick={(e) => {
          e.stopPropagation();
          openBusinessOS('SALES');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh>
          <boxGeometry args={[4.2, 2.0, 0.12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0, 0, -0.08]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[3.9, 1.75]} />
          <meshBasicMaterial map={textures.revenueTV} />
        </mesh>
      </group>
      {/* ZONE_SALES: Multi-Color Warehouse Shelves + Consolidated Anti-Overlap Summary Pill + Hover Details */}
      <group>
        {(() => {
          const totalLow = products.filter((p) => p.stock <= 5).length;
          const totalOk = products.length - totalLow;
          const cratePalette = ['#10b981', '#f59e0b', '#f97316', '#38bdf8', '#a855f7', '#22c55e'];

          return (
            <>
              {/* Single Clean Consolidated Warehouse Status Pill (Smart LOD: only on T1) */}
              {showFloor1Labels && (
                <Html position={[-8.5, 2.85, 17.5]} center distanceFactor={32} zIndexRange={[1, 10]}>
                  <div
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap border shadow-xl backdrop-blur-md ${
                      totalLow > 0
                        ? 'bg-slate-950/90 border-amber-400/80 text-amber-200'
                        : 'bg-emerald-950/90 border-emerald-400/80 text-emerald-200'
                    }`}
                  >
                    📦 Kho 3D: {totalOk} mã đủ · {totalLow > 0 ? `⚠️ ${totalLow} sắp hết` : '100% ổn định'}
                  </div>
                </Html>
              )}

              {[-12.2, -8.5, -4.8].map((sx, idx) => {
                const sliceSize = Math.ceil(products.length / 3);
                const groupProds = products.slice(idx * sliceSize, (idx + 1) * sliceSize);
                const lowestProd = [...groupProds].sort((a, b) => a.stock - b.stock)[0] ?? products[idx];
                const lowCount = groupProds.filter((p) => p.stock <= 5).length;
                const isLow = lowCount > 0;
                const isHovered = hoveredShelf === idx;

                return (
                  <group
                    key={idx}
                    position={[sx, 0, 17.5]}
                    onClick={(e) => {
                      e.stopPropagation();
                      openBusinessOS('SALES');
                    }}
                    onPointerOver={(e) => {
                      e.stopPropagation();
                      setHoveredShelf(idx);
                      document.body.style.cursor = 'pointer';
                    }}
                    onPointerOut={() => {
                      setHoveredShelf((prev) => (prev === idx ? null : prev));
                      document.body.style.cursor = 'auto';
                    }}
                  >
                    {/* Steel Rack Frame */}
                    <mesh position={[0, 1.1, 0]} castShadow>
                      <boxGeometry args={[2.5, 2.2, 0.9]} />
                      <meshStandardMaterial color="#334155" wireframe />
                    </mesh>
                    {/* Shelf Status LED Strip */}
                    <mesh position={[0, 2.22, -0.45]}>
                      <boxGeometry args={[2.3, 0.06, 0.04]} />
                      <meshStandardMaterial
                        color={isLow ? '#ef4444' : '#10b981'}
                        emissive={isLow ? '#ef4444' : '#10b981'}
                        emissiveIntensity={1.6}
                        toneMapped={false}
                      />
                    </mesh>
                    {/* Vibrant Multi-Color Cargo Crates */}
                    {[0.55, 1.25, 1.85].map((by, bIdx) => (
                      <group key={bIdx}>
                        <mesh position={[-0.55, by, 0]} castShadow>
                          <boxGeometry args={[0.76, 0.44, 0.64]} />
                          <meshStandardMaterial
                            color={isLow && bIdx === 2 ? '#ef4444' : cratePalette[(idx * 3 + bIdx) % cratePalette.length]}
                            roughness={0.45}
                          />
                        </mesh>
                        <mesh position={[0.55, by, 0]} castShadow>
                          <boxGeometry args={[0.76, 0.44, 0.64]} />
                          <meshStandardMaterial
                            color={cratePalette[(idx * 3 + bIdx + 2) % cratePalette.length]}
                            roughness={0.45}
                          />
                        </mesh>
                      </group>
                    ))}
                    {/* Per-Shelf Detail Popup ONLY on Hover (zero clutter!) */}
                    {isHovered && lowestProd && !hide3DLabels && (
                      <Html position={[0, 2.65, 0]} center distanceFactor={24} zIndexRange={[1, 10]}>
                        <div className="px-2.5 py-1 rounded-lg bg-slate-950/95 border border-emerald-400 text-white text-[10px] font-bold whitespace-nowrap shadow-2xl">
                          Kệ #{idx + 1}: {groupProds.length} mã · Thấp nhất {lowestProd.sku} ({lowestProd.stock} tồn)
                        </div>
                      </Html>
                    )}
                  </group>
                );
              })}
            </>
          );
        })()}
      </group>

      {/* ZONE_TECH: Carbon Server Rack with Cyan/Purple Pulsing LEDs (Click -> Tab 6 Kỹ Thuật & LabOps) */}
      <group
        position={[-30.5, 0, 18.2]}
        onClick={(e) => {
          e.stopPropagation();
          openBusinessOS('TECH');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh position={[0, 1.3, 0]} castShadow>
          <boxGeometry args={[2.6, 2.6, 1.0]} />
          <meshStandardMaterial color="#09090b" metalness={0.75} roughness={0.28} />
        </mesh>
        <mesh position={[0, 1.4, -0.52]}>
          <planeGeometry args={[2.2, 2.0]} />
          <meshBasicMaterial ref={serverLedRef} color="#06b6d4" toneMapped={false} />
        </mesh>
      </group>

      {/* ZONE_GARDEN: Espresso Bar, Bistro Tables & Stools, L-Sofa with Colorful Pillows, Koi Pond & Warm Fairy String Lights */}
      <group>
        {/* Espresso Counter Bar */}
        <mesh position={[18.5, 0.5, -15.0]} castShadow receiveShadow>
          <boxGeometry args={[1.4, 1.0, 3.8]} />
          <meshStandardMaterial color="#78350f" roughness={0.45} />
        </mesh>
        <mesh position={[18.5, 1.03, -15.0]}>
          <boxGeometry args={[1.5, 0.06, 3.9]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.25} />
        </mesh>
        {/* Detailed Espresso Machine */}
        <mesh position={[18.5, 1.3, -15.6]} castShadow>
          <boxGeometry args={[0.55, 0.52, 0.72]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.18} />
        </mesh>
        <mesh position={[18.5, 1.18, -14.3]} castShadow>
          <cylinderGeometry args={[0.14, 0.16, 0.24, 12]} />
          <meshStandardMaterial color="#ef4444" roughness={0.35} />
        </mesh>

        {/* Bistro Round Tables & Stools */}
        {[
          [22.4, -14.2],
          [22.4, -10.5],
        ].map(([tx, tz], ti) => (
          <group key={ti} position={[tx, 0, tz]}>
            <mesh position={[0, 0.72, 0]} castShadow>
              <cylinderGeometry args={[0.62, 0.62, 0.06, 18]} />
              <meshStandardMaterial color="#fef3c7" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.36, 0]}>
              <cylinderGeometry args={[0.06, 0.08, 0.72, 8]} />
              <meshStandardMaterial color="#1e293b" metalness={0.6} />
            </mesh>
            {[-0.85, 0.85].map((sx, si) => (
              <group key={si} position={[sx, 0, 0]}>
                <mesh position={[0, 0.48, 0]} castShadow>
                  <cylinderGeometry args={[0.22, 0.22, 0.06, 12]} />
                  <meshStandardMaterial color={ti === 0 ? '#22c55e' : '#f59e0b'} roughness={0.5} />
                </mesh>
                <mesh position={[0, 0.24, 0]}>
                  <cylinderGeometry args={[0.04, 0.05, 0.48, 6]} />
                  <meshStandardMaterial color="#334155" />
                </mesh>
              </group>
            ))}
          </group>
        ))}

        {/* Koi Pond */}
        <mesh position={[28.5, 0.1, -7.0]} receiveShadow>
          <boxGeometry args={[3.4, 0.2, 3.4]} />
          <meshStandardMaterial color="#475569" roughness={0.6} />
        </mesh>
        <mesh position={[28.5, 0.205, -7.0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.95, 2.95]} />
          <meshStandardMaterial color="#0284c7" roughness={0.08} metalness={0.2} transparent opacity={0.88} />
        </mesh>
        <group ref={koi1Ref}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.06, 0.22, 4, 8]} />
            <meshBasicMaterial color="#f97316" />
          </mesh>
        </group>
        <group ref={koi2Ref}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.055, 0.18, 4, 8]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
        </group>

        {/* L-Shaped Lounge Sofa with Colorful Throw Pillows */}
        <group position={[21.5, 0, -4.5]}>
          <mesh position={[0, 0.32, 0]} castShadow>
            <boxGeometry args={[3.4, 0.52, 1.2]} />
            <meshStandardMaterial color="#1e293b" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.68, 0.48]} castShadow>
            <boxGeometry args={[3.4, 0.56, 0.24]} />
            <meshStandardMaterial color="#334155" roughness={0.75} />
          </mesh>
          {/* L-Section Wing */}
          <mesh position={[-1.2, 0.32, -1.45]} castShadow>
            <boxGeometry args={[1.05, 0.52, 1.8]} />
            <meshStandardMaterial color="#1e293b" roughness={0.75} />
          </mesh>
          {/* Colorful Throw Pillows */}
          {[
            [-1.1, 0.66, 0.2, '#f43f5e'],
            [-0.2, 0.66, 0.2, '#fbbf24'],
            [0.7, 0.66, 0.2, '#38bdf8'],
            [1.35, 0.66, 0.2, '#22c55e'],
          ].map(([px, py, pz, col], pi) => (
            <mesh key={pi} position={[px as number, py as number, pz as number]} rotation={[0.15, 0.2 * pi, 0.08]}>
              <boxGeometry args={[0.42, 0.34, 0.16]} />
              <meshStandardMaterial color={col as string} roughness={0.85} />
            </mesh>
          ))}
        </group>

        {/* Warm Hanging Fairy String Lights over Sky Garden */}
        {[0, 1, 2, 3, 4, 5, 6].map((bi) => {
          const bx = 18.5 + bi * 1.9;
          const by = 3.25 - Math.sin((bi / 6) * Math.PI) * 0.42;
          return (
            <mesh key={`fairy-${bi}`} position={[bx, by, -10.5]}>
              <sphereGeometry args={[0.09, 8, 8]} />
              <meshStandardMaterial
                color="#fef08a"
                emissive="#fbbf24"
                emissiveIntensity={isNight ? 3.0 : isNightOrSunset ? 2.0 : 0.8}
                toneMapped={false}
              />
            </mesh>
          );
        })}
      </group>

      {/* Lush Ceramic-Potted Indoor Trees */}
      {[
        [-30.5, -18.5, '#f59e0b'],
        [14.5, -18.5, '#ec4899'],
        [29.8, -18.0, '#f8fafc'],
        [29.8, -12.2, '#e2e8f0'],
        [24.5, -16.8, '#fef3c7'],
        [-30.5, 18.5, '#06b6d4'],
        [30.5, 18.5, '#f97316'],
        [-14.5, 18.5, '#10b981'],
      ].map(([px, pz, pot], idx) => (
        <LushTree
          key={`in-tree-${idx}`}
          position={[px as number, 0, pz as number]}
          scale={1.15}
          potColor={pot as string}
        />
      ))}

      {/* Isolated Communication Beams so OfficeEnvironment never re-renders on agent movement ticks */}
      <TalkingBeams />

      {/* Indoor High-Tech 3D Upgrades: Meeting Hologram, Tech Robotics/Server LEDs, Warehouse AGV/Arm, Studio Gimbal & Neon Guides */}
      <IndoorHighTech crisisActive={crisisActive} studioRecording={studioRecording} />

      {/* 4-Story Enterprise Glass Tower (Floors 2, 3, 4 + Panoramic Elevator + Rooftop Helipad) */}
      <Suspense fallback={null}>
        <MultiFloorTower lightingMode={lightingMode} activeFloor={activeFloor} hide3DLabels={hide3DLabels} />
      </Suspense>
    </group>
  );
});
