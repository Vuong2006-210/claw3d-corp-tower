import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LightingMode } from '../shared/officeData';
import { liveAgentPositions, useOfficeStore } from '../store/officeStore';
import { liveVisitorPositions } from './VisitorSystem';
import { OfficeTextures } from '../utils/textures';
import { OutdoorHighTech } from './OutdoorHighTech';
import { OutdoorLivingWorld } from './OutdoorLivingWorld';
import { LandscapeUpgrades } from './LandscapeUpgrades';

// Motion-Sensor Automatic Double Sliding Glass Lobby Entrance Doors (opens smoothly for Visitors, Staff & Chairman!)
const GrandLobbyAutoDoor: React.FC = () => {
  const leftDoorRef = useRef<THREE.Group>(null);
  const rightDoorRef = useRef<THREE.Group>(null);
  const sensorMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const openAmtRef = useRef(0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const doorZ = 20.2;
    let someoneNear = false;

    // 1. Check 3D Visitors (VIP Customers & Shippers entering/exiting Main Lobby)
    for (const v of liveVisitorPositions.values()) {
      if (Math.abs(v.x) < 4.6 && Math.abs(v.z - doorZ) < 4.6) {
        someoneNear = true;
        break;
      }
    }
    // 2. Check Floor-1 AI Staff walking near/through the Lobby Entrance
    if (!someoneNear) {
      for (const ag of liveAgentPositions.values()) {
        if (Math.abs(ag.position.y ?? 0) < 1.6 && Math.abs(ag.position.x) < 4.6 && Math.abs(ag.position.z - doorZ) < 4.4) {
          someoneNear = true;
          break;
        }
      }
    }
    // 3. Check Chairman walking in 1st/3rd person mode
    if (!someoneNear) {
      const st = useOfficeStore.getState();
      if (st.cameraMode === 'CHAIRMAN' && Math.abs(st.chairmanPos.x) < 4.6 && Math.abs(st.chairmanPos.z - doorZ) < 4.4) {
        someoneNear = true;
      }
    }

    const targetOpen = someoneNear ? 1 : 0;
    openAmtRef.current = THREE.MathUtils.lerp(openAmtRef.current, targetOpen, 1 - Math.exp(-7.2 * dt));
    const slideOffset = 1.62 + openAmtRef.current * 1.48;
    if (leftDoorRef.current) leftDoorRef.current.position.x = -slideOffset;
    if (rightDoorRef.current) rightDoorRef.current.position.x = slideOffset;
    if (sensorMatRef.current) {
      sensorMatRef.current.color.set(openAmtRef.current > 0.12 ? '#22c55e' : '#f59e0b');
    }
  });

  return (
    <group position={[0, 0, 0.18]}>
      {/* Dark Titanium Architectural Outer Portal Frame (Left, Right, Top Header — Open Pass-Through Center!) */}
      <mesh position={[-3.55, 1.75, 0]}>
        <boxGeometry args={[0.32, 3.5, 0.28]} />
        <meshStandardMaterial color="#0f172a" metalness={0.78} roughness={0.22} />
      </mesh>
      <mesh position={[3.55, 1.75, 0]}>
        <boxGeometry args={[0.32, 3.5, 0.28]} />
        <meshStandardMaterial color="#0f172a" metalness={0.78} roughness={0.22} />
      </mesh>
      <mesh position={[0, 3.36, 0]}>
        <boxGeometry args={[7.42, 0.34, 0.3]} />
        <meshStandardMaterial color="#0f172a" metalness={0.78} roughness={0.22} />
      </mesh>
      {/* Glowing Gold Framing Strip + Active Motion Sensor Indicator Light */}
      <mesh position={[0, 3.52, 0.14]}>
        <boxGeometry args={[7.1, 0.08, 0.06]} />
        <meshBasicMaterial color="#fbbf24" toneMapped={false} />
      </mesh>
      <mesh position={[0, 3.24, 0.17]}>
        <boxGeometry args={[0.85, 0.09, 0.07]} />
        <meshBasicMaterial ref={sensorMatRef} color="#f59e0b" toneMapped={false} />
      </mesh>

      {/* Left Automatic Sliding Glass Leaf */}
      <group ref={leftDoorRef} position={[-1.62, 1.58, 0.04]}>
        <mesh>
          <boxGeometry args={[3.18, 3.12, 0.08]} />
          <meshStandardMaterial color="#7dd3fc" transparent opacity={0.34} depthWrite={false} roughness={0.08} metalness={0.2} />
        </mesh>
        {/* Top/Bottom/Inner Brushed Aluminum Frame Trim */}
        <mesh position={[0, 1.54, 0]}>
          <boxGeometry args={[3.2, 0.08, 0.1]} />
          <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.22} />
        </mesh>
        <mesh position={[0, -1.54, 0]}>
          <boxGeometry args={[3.2, 0.1, 0.1]} />
          <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.22} />
        </mesh>
        <mesh position={[1.56, 0, 0]}>
          <boxGeometry args={[0.07, 3.12, 0.1]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.18} />
        </mesh>
        {/* Safety Frosted Decals + Vertical Chrome Push Handle */}
        <mesh position={[0, 0.05, 0.05]}>
          <boxGeometry args={[2.9, 0.06, 0.01]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.75} />
        </mesh>
        <mesh position={[1.32, -0.05, 0.09]}>
          <cylinderGeometry args={[0.025, 0.025, 0.92, 8]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.92} roughness={0.14} />
        </mesh>
      </group>

      {/* Right Automatic Sliding Glass Leaf */}
      <group ref={rightDoorRef} position={[1.62, 1.58, 0.04]}>
        <mesh>
          <boxGeometry args={[3.18, 3.12, 0.08]} />
          <meshStandardMaterial color="#7dd3fc" transparent opacity={0.34} depthWrite={false} roughness={0.08} metalness={0.2} />
        </mesh>
        <mesh position={[0, 1.54, 0]}>
          <boxGeometry args={[3.2, 0.08, 0.1]} />
          <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.22} />
        </mesh>
        <mesh position={[0, -1.54, 0]}>
          <boxGeometry args={[3.2, 0.1, 0.1]} />
          <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.22} />
        </mesh>
        <mesh position={[-1.56, 0, 0]}>
          <boxGeometry args={[0.07, 3.12, 0.1]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.18} />
        </mesh>
        <mesh position={[0, 0.05, 0.05]}>
          <boxGeometry args={[2.9, 0.06, 0.01]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.75} />
        </mesh>
        <mesh position={[-1.32, -0.05, 0.09]}>
          <cylinderGeometry args={[0.025, 0.025, 0.92, 8]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.92} roughness={0.14} />
        </mesh>
      </group>
    </group>
  );
};

// Expanded 360-degree Metropolis Skyline Ring pushed further back (±82..135) so HQ sits in a vast open Tech Park
const SKYSCRAPERS = [
  // North Horizon Towers
  { x: -110, z: -96, w: 16, h: 48, d: 15, antenna: true, trim: '#38bdf8' },
  { x: -82, z: -102, w: 18, h: 62, d: 16, antenna: true, trim: '#06b6d4' },
  { x: -50, z: -98, w: 16, h: 54, d: 14, antenna: true, trim: '#f59e0b' },
  { x: -20, z: -106, w: 20, h: 74, d: 16, antenna: true, trim: '#a855f7' },
  { x: 14, z: -102, w: 17, h: 58, d: 15, antenna: false, trim: '#10b981' },
  { x: 46, z: -98, w: 18, h: 66, d: 16, antenna: true, trim: '#ec4899' },
  { x: 80, z: -100, w: 16, h: 52, d: 15, antenna: true, trim: '#38bdf8' },
  { x: 112, z: -92, w: 15, h: 44, d: 14, antenna: false, trim: '#f59e0b' },
  // West Horizon Towers
  { x: -96, z: -60, w: 15, h: 46, d: 16, antenna: false, trim: '#f97316' },
  { x: -104, z: -26, w: 18, h: 64, d: 18, antenna: true, trim: '#38bdf8' },
  { x: -98, z: 10, w: 16, h: 52, d: 16, antenna: false, trim: '#8b5cf6' },
  { x: -102, z: 46, w: 18, h: 58, d: 16, antenna: true, trim: '#06b6d4' },
  { x: -94, z: 82, w: 16, h: 44, d: 15, antenna: false, trim: '#10b981' },
  // East Horizon Towers
  { x: 96, z: -60, w: 16, h: 50, d: 16, antenna: true, trim: '#ec4899' },
  { x: 104, z: -22, w: 18, h: 68, d: 18, antenna: true, trim: '#8b5cf6' },
  { x: 98, z: 16, w: 16, h: 54, d: 16, antenna: false, trim: '#38bdf8' },
  { x: 102, z: 52, w: 18, h: 60, d: 16, antenna: true, trim: '#f59e0b' },
  { x: 94, z: 84, w: 15, h: 42, d: 15, antenna: false, trim: '#14b8a6' },
  // South Horizon Towers
  { x: -64, z: 98, w: 17, h: 50, d: 15, antenna: false, trim: '#3b82f6' },
  { x: -30, z: 104, w: 18, h: 62, d: 16, antenna: true, trim: '#06b6d4' },
  { x: 6, z: 106, w: 20, h: 70, d: 16, antenna: true, trim: '#ec4899' },
  { x: 40, z: 100, w: 17, h: 54, d: 15, antenna: false, trim: '#10b981' },
  { x: 72, z: 96, w: 16, h: 48, d: 14, antenna: true, trim: '#f59e0b' },
  // Outer Distant Depth Silhouette Towers
  { x: -132, z: -76, w: 18, h: 72, d: 18, antenna: true, trim: '#38bdf8' },
  { x: -130, z: 30, w: 18, h: 68, d: 18, antenna: false, trim: '#a855f7' },
  { x: 132, z: -68, w: 18, h: 76, d: 18, antenna: true, trim: '#06b6d4' },
  { x: 130, z: 34, w: 18, h: 64, d: 18, antenna: false, trim: '#ec4899' },
  { x: -42, z: -130, w: 20, h: 78, d: 18, antenna: true, trim: '#f59e0b' },
  { x: 34, z: -132, w: 20, h: 72, d: 18, antenna: true, trim: '#38bdf8' },
  { x: 0, z: 132, w: 20, h: 66, d: 18, antenna: true, trim: '#8b5cf6' },
];

// 32 Instanced Streetlamps lining North, South, East & West Boulevards (2 draw calls total!)
const STREETLAMPS: [number, number][] = [
  // North & South Inner Avenues (Z = ±26.8)
  [-50, -26.8],
  [-36, -26.8],
  [-22, -26.8],
  [-8, -26.8],
  [8, -26.8],
  [22, -26.8],
  [36, -26.8],
  [50, -26.8],
  [-50, 35.8],
  [-36, 35.8],
  [-22, 35.8],
  [-8, 35.8],
  [8, 35.8],
  [22, 35.8],
  [36, 35.8],
  [50, 35.8],
  // West & East Grand Boulevards (X = ±56.2)
  [-56.2, -58],
  [-56.2, -42],
  [-56.2, -16],
  [-56.2, 0],
  [-56.2, 16],
  [-56.2, 42],
  [-56.2, 58],
  [-56.2, 72],
  [56.2, -58],
  [56.2, -42],
  [56.2, -16],
  [56.2, 0],
  [56.2, 16],
  [56.2, 42],
  [56.2, 58],
  [56.2, 72],
];

// 42 Instanced Multi-Shade Bush Clusters framing walkways, gardens & outer parks (1 draw call!)
const BUSH_CLUSTERS: { x: number; z: number; scale: number; color: string }[] = [
  { x: -37, z: -21, scale: 1.3, color: '#15803d' },
  { x: -35.8, z: -22, scale: 0.9, color: '#22c55e' },
  { x: -28, z: -23.5, scale: 1.15, color: '#16a34a' },
  { x: -16, z: -24, scale: 1.25, color: '#15803d' },
  { x: -14.8, z: -23.2, scale: 0.85, color: '#4ade80' },
  { x: -4, z: -23.8, scale: 1.2, color: '#16a34a' },
  { x: 12, z: -24, scale: 1.3, color: '#15803d' },
  { x: 13.5, z: -23.4, scale: 0.9, color: '#22c55e' },
  { x: 28, z: -23.6, scale: 1.25, color: '#16a34a' },
  { x: 37, z: -18, scale: 1.35, color: '#15803d' },
  { x: 37.5, z: -6, scale: 1.1, color: '#22c55e' },
  { x: 37.5, z: 8, scale: 1.25, color: '#16a34a' },
  { x: 37, z: 20, scale: 1.3, color: '#15803d' },
  { x: -37.5, z: -8, scale: 1.15, color: '#22c55e' },
  { x: -37.5, z: 10, scale: 1.25, color: '#16a34a' },
  { x: -36.8, z: 21, scale: 1.2, color: '#3f6629' },
  { x: -34.0, z: 34.0, scale: 1.15, color: '#4d7732' },
  { x: -12, z: 21.8, scale: 1.05, color: '#3f6629' },
  { x: 12, z: 21.8, scale: 1.05, color: '#4d7732' },
  { x: 35.5, z: 34.0, scale: 1.15, color: '#3f6629' },
  // Outer Tech Park Hedges (South, North, East & West)
  { x: -26, z: 42, scale: 1.4, color: '#15803d' },
  { x: -14, z: 43, scale: 1.2, color: '#22c55e' },
  { x: 14, z: 43, scale: 1.35, color: '#16a34a' },
  { x: 26, z: 42, scale: 1.25, color: '#15803d' },
  { x: 36, z: 66, scale: 1.45, color: '#16a34a' },
  { x: 54, z: 64, scale: 1.3, color: '#22c55e' },
  { x: -36, z: 66, scale: 1.4, color: '#15803d' },
  { x: -54, z: 64, scale: 1.2, color: '#4ade80' },
  { x: -26, z: -48, scale: 1.35, color: '#16a34a' },
  { x: 26, z: -48, scale: 1.4, color: '#15803d' },
  { x: 38, z: -64, scale: 1.35, color: '#22c55e' },
  { x: 56, z: -64, scale: 1.25, color: '#16a34a' },
  { x: -38, z: -64, scale: 1.3, color: '#15803d' },
  { x: -72, z: -18, scale: 1.5, color: '#16a34a' },
  { x: -72, z: 18, scale: 1.45, color: '#15803d' },
  { x: -72, z: 48, scale: 1.4, color: '#22c55e' },
  { x: 72, z: -18, scale: 1.5, color: '#15803d' },
  { x: 72, z: 18, scale: 1.45, color: '#16a34a' },
  { x: 72, z: 48, scale: 1.4, color: '#22c55e' },
  { x: 72, z: -48, scale: 1.4, color: '#4ade80' },
  { x: -72, z: -48, scale: 1.35, color: '#16a34a' },
];

// 48 Instanced Multi-Layer Urban Park Trees (3 draw calls total!)
const OUTDOOR_TREES: [number, number, number, boolean?][] = [
  // Inner Campus Perimeter Trees
  [-41, -24, 1.85],
  [-24, -25.5, 1.65],
  [2, -25.5, 1.75],
  [24, -25.5, 1.7],
  [41, -22, 1.85],
  [-41, 34, 1.8],
  [41, 34, 1.85],
  [-34, 34.5, 1.7],
  [-41, 0, 1.6],
  [41, 2, 1.65],
  // South Boulevard & Sports/Amphitheater Park Grove (shifted cleanly South of expanded Z=41 Avenue)
  [-54, 48, 2.05],
  [-28, 52, 1.95],
  [-18, 62, 2.1],
  [-10, 50, 1.8],
  [10, 50, 1.85],
  [18, 62, 2.05],
  [28, 52, 1.95],
  [54, 48, 2.1],
  [-42, 71, 2.2],
  [-18, 71, 2.0],
  [18, 71, 2.05],
  [42, 71, 2.15],
  // North Botanical Arboretum & Cherry Blossom Grove (pink accent!)
  [32, -46, 1.9, true],
  [36, -60, 2.0, true],
  [56, -44, 1.95, true],
  [58, -62, 2.1, true],
  [24, -64, 1.85, true],
  [-26, -54, 1.95],
  [-36, -68, 2.15],
  [-54, -68, 2.05],
  [-6, -62, 2.1],
  [12, -62, 2.0],
  // Outer West & East Green Belt Boulevards (X = ±72..82)
  [-72, -66, 2.3],
  [-74, -38, 2.15],
  [-72, -10, 2.2],
  [-74, 14, 2.1],
  [-72, 38, 2.25],
  [-74, 66, 2.2],
  [72, -66, 2.25, true],
  [74, -38, 2.15],
  [72, -10, 2.2],
  [74, 14, 2.15],
  [72, 38, 2.25],
  [74, 66, 2.2],
  // Far North & South Park Border Trees
  [-36, 86, 2.35],
  [0, 86, 2.4],
  [36, 86, 2.35],
  [0, -86, 2.4],
];

interface OutdoorSceneryProps {
  textures: OfficeTextures;
  lightingMode: LightingMode;
}

export const OutdoorScenery: React.FC<OutdoorSceneryProps> = React.memo(({ textures, lightingMode }) => {
  const weatherMode = useOfficeStore((s) => s.weatherMode);
  const graphicsQuality = useOfficeStore((s) => s.graphicsQuality);
  const activeFloor = useOfficeStore((s) => s.activeFloor);
  const isNight = lightingMode === 'NIGHT' || weatherMode === 'NEON_NIGHT';
  const isNightOrSunset = lightingMode !== 'DAY' || weatherMode === 'NEON_NIGHT';
  const isRain = weatherMode === 'RAIN';
  const roadRoughness = isRain ? 0.24 : 0.85;
  const roadMetalness = isRain ? 0.22 : 0.04;
  const beaconMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ff2a4b', toneMapped: false }),
    []
  );

  useEffect(() => () => beaconMat.dispose(), [beaconMat]);

  useFrame((state) => {
    const pulse = Math.sin(state.clock.elapsedTime * 3.4) > 0.15;
    beaconMat.color.set(pulse ? '#ff2a4b' : '#450a0a');
  });

  const lampPoleRef = useRef<THREE.InstancedMesh>(null);
  const lampHeadRef = useRef<THREE.InstancedMesh>(null);
  const bushRef = useRef<THREE.InstancedMesh>(null);
  const treeTrunkRef = useRef<THREE.InstancedMesh>(null);
  const treeCanopy1Ref = useRef<THREE.InstancedMesh>(null);
  const treeCanopy2Ref = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    // 1. Instanced Streetlamps (32 lamps in 2 draw calls)
    if (lampPoleRef.current && lampHeadRef.current) {
      STREETLAMPS.forEach(([x, z], i) => {
        dummy.position.set(x, 1.9, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampPoleRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, 4.45, z);
        dummy.updateMatrix();
        lampHeadRef.current!.setMatrixAt(i, dummy.matrix);
      });
      lampPoleRef.current.instanceMatrix.needsUpdate = true;
      lampHeadRef.current.instanceMatrix.needsUpdate = true;
    }

    // 2. Instanced Multi-Shade Bush Clusters (42 bushes in 1 draw call)
    if (bushRef.current) {
      const c = new THREE.Color();
      BUSH_CLUSTERS.forEach((b, i) => {
        dummy.position.set(b.x, -0.1 + b.scale * 0.35, b.z);
        dummy.rotation.set(0, i * 0.8, 0);
        dummy.scale.set(b.scale * 1.15, b.scale * 0.78, b.scale);
        dummy.updateMatrix();
        bushRef.current!.setMatrixAt(i, dummy.matrix);
        c.set(isNight ? '#064e3b' : b.color);
        bushRef.current!.setColorAt(i, c);
      });
      bushRef.current.instanceMatrix.needsUpdate = true;
      if (bushRef.current.instanceColor) bushRef.current.instanceColor.needsUpdate = true;
    }

    // 3. Instanced Multi-Layer Realistic Oak/Maple Park Trees (48 trees in 3 draw calls — natural daylight olive/forest greens!)
    if (treeTrunkRef.current && treeCanopy1Ref.current && treeCanopy2Ref.current) {
      const c1 = new THREE.Color();
      const c2 = new THREE.Color();
      const shades1 = ['#3d6328', '#487030', '#375923'];
      const shades2 = ['#568238', '#638f44', '#4a7330'];
      OUTDOOR_TREES.forEach(([x, z, sc, isBlossom], i) => {
        dummy.position.set(x, -0.5 + sc * 0.75, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        treeTrunkRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, -0.5 + sc * 1.65, z);
        dummy.scale.set(sc * 1.1, sc * 0.95, sc * 1.1);
        dummy.updateMatrix();
        treeCanopy1Ref.current!.setMatrixAt(i, dummy.matrix);
        c1.set(
          isBlossom
            ? isNight
              ? '#831843'
              : '#f472b6'
            : isNight
            ? '#064e3b'
            : shades1[i % shades1.length]
        );
        treeCanopy1Ref.current!.setColorAt(i, c1);

        dummy.position.set(x + sc * 0.32, -0.5 + sc * 2.15, z + sc * 0.18);
        dummy.scale.set(sc * 0.72, sc * 0.72, sc * 0.72);
        dummy.updateMatrix();
        treeCanopy2Ref.current!.setMatrixAt(i, dummy.matrix);
        c2.set(
          isBlossom
            ? isNight
              ? '#9d174d'
              : '#fbcfe8'
            : isNight
            ? '#065f46'
            : shades2[i % shades2.length]
        );
        treeCanopy2Ref.current!.setColorAt(i, c2);
      });
      treeTrunkRef.current.instanceMatrix.needsUpdate = true;
      treeCanopy1Ref.current.instanceMatrix.needsUpdate = true;
      treeCanopy2Ref.current.instanceMatrix.needsUpdate = true;
      if (treeCanopy1Ref.current.instanceColor) treeCanopy1Ref.current.instanceColor.needsUpdate = true;
      if (treeCanopy2Ref.current.instanceColor) treeCanopy2Ref.current.instanceColor.needsUpdate = true;
    }
  }, [dummy, isNight]);

  return (
    <group>
      {/* Massive Natural Olive-Meadow Tech Park Campus Lawn Base (480 x 480) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 0]} receiveShadow>
        <planeGeometry args={[480, 480]} />
        <meshStandardMaterial color={isNight ? '#0a1c14' : lightingMode === 'SUNSET' ? '#495e28' : '#5e7d3c'} roughness={0.96} />
      </mesh>

      {/* Subtle Darker Outer Urban Park Ring for Spatial Depth */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.58, 0]}>
        <ringGeometry args={[84, 165, 48]} />
        <meshStandardMaterial color={isNight ? '#081710' : lightingMode === 'SUNSET' ? '#3d5021' : '#526e34'} roughness={0.96} />
      </mesh>

      {/* Massive Expanded Grand Granite Forecourt & Lobby Plaza (94m wide x 65m deep) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.54, 4.5]} receiveShadow>
        <planeGeometry args={[94, 65]} />
        <meshStandardMaterial
          map={textures.sidewalkTile}
          color={isNight ? '#475569' : '#e6e8eb'}
          roughness={0.78}
        />
      </mesh>
      {/* Clean Architectural Slate Arrival Promenade from Monument Plinth straight into Main Canopy */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.528, 28.0]} receiveShadow>
        <planeGeometry args={[11.2, 16.5]} />
        <meshStandardMaterial color="#cfd5dc" roughness={0.55} metalness={0.08} />
      </mesh>
      {/* Subtle Dark Granite Coping Lines framing the Grand Arrival Promenade (glowing softly at Night only) */}
      {[-5.7, 5.7].map((lx, li) => (
        <mesh key={`arr-led-${li}`} rotation={[-Math.PI / 2, 0, 0]} position={[lx, -0.522, 28.0]}>
          <planeGeometry args={[0.24, 16.2]} />
          <meshStandardMaterial
            color={isNightOrSunset ? '#fde68a' : '#64748b'}
            emissive={isNightOrSunset ? '#fbbf24' : '#000000'}
            emissiveIntensity={isNight ? 1.4 : 0}
            roughness={0.6}
          />
        </mesh>
      ))}

      {/* ================= GRAND ARCHITECTURAL FRONT LOBBY CANOPY (PORTE-COCHÈRE: X=-9.5..+9.5, Z=20.2..24.8) ================= */}
      <group position={[0, 0, 20.2]}>
        {/* Raised Granite Arrival Step Platform right outside Front Glass Entrance */}
        <mesh position={[0, -0.44, 2.2]} receiveShadow>
          <boxGeometry args={[21.5, 0.22, 4.8]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.35} metalness={0.12} />
        </mesh>
        <mesh position={[0, -0.32, 2.2]}>
          <boxGeometry args={[14.2, 0.04, 4.6]} />
          <meshStandardMaterial color="#0f172a" roughness={0.25} metalness={0.35} />
        </mesh>
        {/* Cantilevered Titanium & Glass Porte-Cochère Roof Deck */}
        <mesh position={[0, 3.85, 2.45]} castShadow>
          <boxGeometry args={[19.6, 0.28, 5.1]} />
          <meshStandardMaterial color="#0f172a" metalness={0.78} roughness={0.22} />
        </mesh>
        {/* Translucent Skylight Glass Inlays in Canopy Roof */}
        {[-5.4, 0, 5.4].map((gx, gi) => (
          <mesh key={`canopy-sky-${gi}`} position={[gx, 3.92, 2.45]}>
            <boxGeometry args={[4.2, 0.16, 3.4]} />
            <meshStandardMaterial color="#bae6fd" transparent opacity={0.45} depthWrite={false} roughness={0.1} />
          </mesh>
        ))}
        {/* Clean Dark-Steel Front Fascia Edge (subtle warm glow at Night only) */}
        <mesh position={[0, 3.85, 5.04]}>
          <boxGeometry args={[19.6, 0.14, 0.08]} />
          <meshStandardMaterial
            color="#262d36"
            emissive={isNightOrSunset ? '#fde68a' : '#000000'}
            emissiveIntensity={isNight ? 0.9 : 0}
            metalness={0.7}
          />
        </mesh>
        {isNightOrSunset &&
          [-6.5, 0, 6.5].map((ux, ui) => (
            <mesh key={`canopy-uled-${ui}`} position={[ux, 3.69, 2.45]}>
              <boxGeometry args={[4.4, 0.04, 0.14]} />
              <meshBasicMaterial color="#fef08a" toneMapped={false} />
            </mesh>
          ))}
        {/* 4 Sculpted V-Shaped Brushed-Chrome Architectural Columns supporting Canopy */}
        {[-8.4, -3.6, 3.6, 8.4].map((cx, ci) => (
          <group key={`canopy-col-${ci}`} position={[cx, 0, 4.35]}>
            <mesh position={[0, -0.18, 0]}>
              <cylinderGeometry args={[0.32, 0.38, 0.36, 12]} />
              <meshStandardMaterial color="#1e293b" metalness={0.65} />
            </mesh>
            <mesh position={[-0.22, 1.85, 0]} rotation={[0, 0, 0.1]}>
              <cylinderGeometry args={[0.11, 0.13, 3.8, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.18} />
            </mesh>
            <mesh position={[0.22, 1.85, 0]} rotation={[0, 0, -0.1]}>
              <cylinderGeometry args={[0.11, 0.13, 3.8, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.18} />
            </mesh>
          </group>
        ))}
        {/* Grand Double Automatic Motion-Sensor Sliding Glass Lobby Doors */}
        <GrandLobbyAutoDoor />
        {/* 2 Sculpted Granite Entrance Planter Boxes flanking the Lobby Doors */}
        {[-5.4, 5.4].map((px, pi) => (
          <group key={`ent-planter-${pi}`} position={[px, -0.1, 1.0]}>
            <mesh position={[0, 0.26, 0]}>
              <boxGeometry args={[1.6, 0.52, 1.1]} />
              <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.3} />
            </mesh>
            <mesh position={[0, 0.72, 0]}>
              <dodecahedronGeometry args={[0.55, 1]} />
              <meshStandardMaterial color="#15803d" roughness={0.8} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ================= TWIN SYMMETRICAL MIRROR REFLECTING POOLS WITH WATER JETS (X = ±16.8, Z = 29.2) ================= */}
      {[-16.8, 16.8].map((rx, ri) => (
        <group key={`reflect-pool-${ri}`} position={[rx, -0.52, 29.2]}>
          {/* Light Architectural Granite Coping Rim */}
          <mesh position={[0, 0.14, 0]}>
            <boxGeometry args={[11.6, 0.28, 4.9]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.42} metalness={0.12} />
          </mesh>
          {/* Clear Reflective Pool Water Surface */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.29, 0]}>
            <planeGeometry args={[10.6, 4.0]} />
            <meshStandardMaterial
              color="#3b8ea5"
              emissive="#0ea5e9"
              emissiveIntensity={isNight ? 0.55 : 0.08}
              roughness={0.1}
              metalness={0.45}
            />
          </mesh>
          {/* Center Miniature Vertical Water Spray Jet (matches reference!) */}
          <mesh position={[0, 0.68, 0]}>
            <coneGeometry args={[0.35, 0.85, 10]} />
            <meshStandardMaterial color="#e0f2fe" transparent opacity={0.72} depthWrite={false} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.34, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.25, 0.62, 16]} />
            <meshBasicMaterial color="#f0f9ff" transparent opacity={0.65} depthWrite={false} />
          </mesh>
        </group>
      ))}

      {/* ================= 3 TALL CORPORATE FLAGPOLES (WEST FORECOURT: X = -27.5..-22.1, Z = 33.4) ================= */}
      {[
        { x: -27.5, color: '#06b6d4' },
        { x: -24.8, color: '#ef4444' },
        { x: -22.1, color: '#f59e0b' },
      ].map((fp, fi) => (
        <group key={`flag-${fi}`} position={[fp.x, -0.52, 33.4]}>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.35, 0.42, 0.44, 12]} />
            <meshStandardMaterial color="#1e293b" metalness={0.5} />
          </mesh>
          <mesh position={[0, 4.6, 0]}>
            <cylinderGeometry args={[0.05, 0.08, 8.8, 8]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.18} />
          </mesh>
          <mesh position={[0, 9.05, 0]}>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.15} />
          </mesh>
          {/* Sculpted Corporate Flag */}
          <mesh position={[1.05, 8.15, 0]}>
            <boxGeometry args={[2.0, 1.15, 0.04]} />
            <meshStandardMaterial color={fp.color} roughness={0.55} />
          </mesh>
        </group>
      ))}

      {/* ================= OUTDOOR EXECUTIVE CAFÉ TERRACE & WOOD PERGOLA (EAST FORECOURT: X = +28.5, Z = 29.0) ================= */}
      <group position={[28.5, -0.52, 29.0]}>
        {/* Warm Timber Terrace Deck */}
        <mesh position={[0, 0.06, 0]} receiveShadow>
          <boxGeometry args={[9.6, 0.12, 6.8]} />
          <meshStandardMaterial map={textures.lightOakFloor} roughness={0.62} />
        </mesh>
        {/* 4 Modern Charcoal Steel Pergola Posts */}
        {[[-4.4, -3.0], [4.4, -3.0], [-4.4, 3.0], [4.4, 3.0]].map(([px, pz], pi) => (
          <mesh key={`perg-p-${pi}`} position={[px, 1.7, pz]}>
            <boxGeometry args={[0.18, 3.4, 0.18]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} />
          </mesh>
        ))}
        {/* Slatted Timber Pergola Roof Beams + Warm Ambient String-Light Bar */}
        {[-2.4, -1.2, 0, 1.2, 2.4].map((bz, bi) => (
          <mesh key={`perg-b-${bi}`} position={[0, 3.42, bz]}>
            <boxGeometry args={[9.2, 0.14, 0.18]} />
            <meshStandardMaterial color="#92400e" roughness={0.65} />
          </mesh>
        ))}
        <mesh position={[0, 3.3, 0]}>
          <boxGeometry args={[8.4, 0.05, 0.08]} />
          <meshBasicMaterial color="#fef08a" toneMapped={false} />
        </mesh>
        {/* 3 Bistro Tables & Patio Chairs under Pergola */}
        {[-2.8, 0, 2.8].map((tx, ti) => (
          <group key={`cafe-t-${ti}`} position={[tx, 0.12, 0]}>
            <mesh position={[0, 0.72, 0]}>
              <cylinderGeometry args={[0.68, 0.68, 0.06, 16]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.36, 0]}>
              <cylinderGeometry args={[0.06, 0.28, 0.72, 10]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} />
            </mesh>
            {[-0.95, 0.95].map((cz, ci) => (
              <mesh key={`ch-${ci}`} position={[0, 0.42, cz]}>
                <boxGeometry args={[0.48, 0.46, 0.48]} />
                <meshStandardMaterial color={ti % 2 === 0 ? '#0ea5e9' : '#f59e0b'} roughness={0.5} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Radial Stone Promenade Walkways connecting HQ to North, South, East & West Campus Parks */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.53, 59]} receiveShadow>
        <planeGeometry args={[10, 36]} />
        <meshStandardMaterial map={textures.sidewalkTile} color={isNight ? '#475569' : '#e2e8f0'} roughness={0.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.53, -55]} receiveShadow>
        <planeGeometry args={[10, 42]} />
        <meshStandardMaterial map={textures.sidewalkTile} color={isNight ? '#475569' : '#e2e8f0'} roughness={0.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.53, 60]} receiveShadow>
        <planeGeometry args={[104, 4.4]} />
        <meshStandardMaterial map={textures.sidewalkTile} color={isNight ? '#475569' : '#e2e8f0'} roughness={0.8} />
      </mesh>

      {/* 4-Way Grand City Boulevard Network (North Z=-32.5, Expanded South Z=+41.0, West/East X=±62 + Outer Ring Z=±82) */}
      {/* Inner North & South Avenues (360m wide — wet glossy reflection in RAIN) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.51, -32.5]} receiveShadow>
        <planeGeometry args={[360, 9.5]} />
        <meshStandardMaterial map={textures.asphaltRoad} roughness={roadRoughness} metalness={roadMetalness} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.51, 41.0]} receiveShadow>
        <planeGeometry args={[360, 9.5]} />
        <meshStandardMaterial map={textures.asphaltRoad} roughness={roadRoughness} metalness={roadMetalness} />
      </mesh>
      {/* Outer North & South Ring Avenues */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.51, -78]} receiveShadow>
        <planeGeometry args={[360, 9.0]} />
        <meshStandardMaterial map={textures.asphaltRoad} roughness={roadRoughness} metalness={roadMetalness} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.51, 82]} receiveShadow>
        <planeGeometry args={[360, 9.0]} />
        <meshStandardMaterial map={textures.asphaltRoad} roughness={roadRoughness} metalness={roadMetalness} />
      </mesh>
      {/* NEW West & East North-South Grand Boulevards (X = ±62, rotated 90 deg) */}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-62, -0.505, 0]} receiveShadow>
        <planeGeometry args={[320, 9.5]} />
        <meshStandardMaterial map={textures.asphaltRoad} roughness={roadRoughness} metalness={roadMetalness} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[62, -0.505, 0]} receiveShadow>
        <planeGeometry args={[320, 9.5]} />
        <meshStandardMaterial map={textures.asphaltRoad} roughness={roadRoughness} metalness={roadMetalness} />
      </mesh>

      {/* ================= 4 NEW EXPANDED SURROUNDING CAMPUS ZONES ================= */}

      {/* 1. SOUTH-WEST SPORTS & WELLNESS COMPLEX WITH PERIMETER FENCE (X = -40, Z = 60) */}
      <group position={[-40, -0.52, 60]}>
        {/* Dark Architectural Chain-Link Fence Enclosure around Sports Courts */}
        <mesh position={[0, 1.35, -8.55]}>
          <boxGeometry args={[28.4, 2.7, 0.08]} />
          <meshStandardMaterial color="#1e293b" transparent opacity={0.28} depthWrite={false} roughness={0.8} />
        </mesh>
        <mesh position={[-14.2, 1.35, 0]}>
          <boxGeometry args={[0.08, 2.7, 17.2]} />
          <meshStandardMaterial color="#1e293b" transparent opacity={0.28} depthWrite={false} roughness={0.8} />
        </mesh>
        <mesh position={[14.2, 1.35, 0]}>
          <boxGeometry args={[0.08, 2.7, 17.2]} />
          <meshStandardMaterial color="#1e293b" transparent opacity={0.28} depthWrite={false} roughness={0.8} />
        </mesh>
        {[-14.2, -7.1, 0, 7.1, 14.2].map((fx, fi) => (
          <mesh key={`fpost-${fi}`} position={[fx, 1.35, -8.55]}>
            <cylinderGeometry args={[0.06, 0.06, 2.75, 6]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} />
          </mesh>
        ))}
        {/* Paved Sports Court Base */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
          <planeGeometry args={[28, 17]} />
          <meshStandardMaterial color="#1e293b" roughness={0.85} />
        </mesh>
        {/* Left: Pro Blue-Emerald Tennis / Pickleball Court */}
        <group position={[-6.2, 0.02, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[12.4, 14.4]} />
            <meshStandardMaterial color="#0284c7" roughness={0.75} />
          </mesh>
          {/* Crisp White Court Border & Center Line */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -6.6]}>
            <planeGeometry args={[11.2, 0.16]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 6.6]}>
            <planeGeometry args={[11.2, 0.16]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-5.6, 0.01, 0]}>
            <planeGeometry args={[0.16, 13.2]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[5.6, 0.01, 0]}>
            <planeGeometry args={[0.16, 13.2]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          {/* Tennis Net & Posts */}
          <mesh position={[0, 0.55, 0]}>
            <boxGeometry args={[11.4, 0.85, 0.06]} />
            <meshStandardMaterial color="#f8fafc" transparent opacity={0.55} depthWrite={false} />
          </mesh>
          <mesh position={[-5.75, 0.55, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 1.1, 8]} />
            <meshStandardMaterial color="#0f172a" metalness={0.7} />
          </mesh>
          <mesh position={[5.75, 0.55, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 1.1, 8]} />
            <meshStandardMaterial color="#0f172a" metalness={0.7} />
          </mesh>
        </group>

        {/* Right: Outdoor Basketball Half-Court */}
        <group position={[7.4, 0.02, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[11.2, 14.4]} />
            <meshStandardMaterial color="#ea580c" roughness={0.78} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -3.5]}>
            <ringGeometry args={[1.6, 1.78, 24]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          {/* Backboard & Hoop */}
          <group position={[0, 0, -6.2]}>
            <mesh position={[0, 1.65, 0]}>
              <cylinderGeometry args={[0.12, 0.14, 3.3, 8]} />
              <meshStandardMaterial color="#334155" metalness={0.7} />
            </mesh>
            <mesh position={[0, 3.1, 0.35]}>
              <boxGeometry args={[1.9, 1.15, 0.08]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.25} />
            </mesh>
            <mesh position={[0, 2.82, 0.72]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.3, 0.04, 8, 18]} />
              <meshBasicMaterial color="#f97316" toneMapped={false} />
            </mesh>
          </group>
        </group>
      </group>

      {/* 2. SOUTH-EAST AMPHITHEATER & KINETIC MONUMENT PARK (X = 40, Z = 60) */}
      <group position={[40, -0.52, 60]}>
        {/* Granite Circular Plaza */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
          <circleGeometry args={[12.5, 32]} />
          <meshStandardMaterial map={textures.sidewalkTile} color={isNight ? '#334155' : '#e2e8f0'} roughness={0.72} />
        </mesh>
        {/* 3-Tier Semi-Circular Stone Amphitheater Seating */}
        {[6.8, 8.6, 10.4].map((rad, ti) => (
          <mesh key={`amph-${ti}`} position={[0, 0.25 + ti * 0.35, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[rad, 0.45, 8, 24, Math.PI]} />
            <meshStandardMaterial color={ti % 2 === 0 ? '#cbd5e1' : '#94a3b8'} roughness={0.75} />
          </mesh>
        ))}
        {/* Center Illuminated Golden Kinetic Enterprise Sculpture */}
        <group position={[0, 0, -1.5]}>
          <mesh position={[0, 0.45, 0]}>
            <cylinderGeometry args={[2.2, 2.6, 0.9, 20]} />
            <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.25} />
          </mesh>
          <mesh position={[0, 2.4, 0]} rotation={[0.4, 0.6, 0.3]}>
            <torusGeometry args={[1.65, 0.12, 10, 28]} />
            <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={isNightOrSunset ? 1.4 : 0.45} metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, 2.4, 0]} rotation={[-0.5, 0.2, 0.8]}>
            <torusGeometry args={[1.15, 0.09, 10, 24]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={isNightOrSunset ? 1.5 : 0.5} metalness={0.8} roughness={0.2} />
          </mesh>
          <mesh position={[0, 2.4, 0]}>
            <octahedronGeometry args={[0.45, 0]} />
            <meshBasicMaterial color="#fef08a" toneMapped={false} />
          </mesh>
        </group>
      </group>

      {/* 3. NORTH-EAST BOTANICAL ARBORETUM, LOTUS POND & ZEN PAVILION (X = 42, Z = -55) */}
      <group position={[42, -0.52, -55]}>
        {/* Tranquil Animated Ripple Lotus Pond */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <circleGeometry args={[11.2, 32]} />
          <meshStandardMaterial
            map={textures.waterRipple}
            color={isNight ? '#0369a1' : '#38bdf8'}
            emissive="#0369a1"
            emissiveIntensity={isNight ? 0.45 : 0.14}
            roughness={0.14}
            metalness={0.34}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[11.1, 12.1, 32]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.85} />
        </mesh>
        {/* Elevated Wooden Zen Pavilion Gazebo in Pond Center */}
        <group position={[0, 0.05, 0]}>
          <mesh position={[0, 0.28, 0]}>
            <cylinderGeometry args={[3.8, 4.1, 0.55, 8]} />
            <meshStandardMaterial color="#78350f" roughness={0.75} />
          </mesh>
          {/* 4 Wooden Pillars */}
          {[
            [-2.2, -2.2],
            [2.2, -2.2],
            [-2.2, 2.2],
            [2.2, 2.2],
          ].map(([px, pz], pi) => (
            <mesh key={`zen-p-${pi}`} position={[px, 1.85, pz]}>
              <cylinderGeometry args={[0.14, 0.16, 2.9, 8]} />
              <meshStandardMaterial color="#92400e" roughness={0.7} />
            </mesh>
          ))}
          {/* Pagoda Sloped Roof + Warm Lantern */}
          <mesh position={[0, 3.85, 0]}>
            <coneGeometry args={[4.8, 1.6, 8]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.35} />
          </mesh>
          <mesh position={[0, 2.9, 0]}>
            <sphereGeometry args={[0.35, 10, 10]} />
            <meshBasicMaterial color="#fef08a" toneMapped={false} />
          </mesh>
        </group>
        {/* Wooden Bridge leading South to Campus Path */}
        <mesh position={[0, 0.22, 7.6]}>
          <boxGeometry args={[2.6, 0.18, 8.6]} />
          <meshStandardMaterial color="#92400e" roughness={0.8} />
        </mesh>
      </group>

      {/* 4. NORTH-WEST INNOVATION GLASS DOME & EXECUTIVE EV PARKING PLAZA (X = -40, Z = -56) */}
      <group position={[-40, -0.52, -56]}>
        {/* Geodesic Eco-Innovation Glass Dome / Greenhouse */}
        <group position={[-5, 0, 0]}>
          <mesh position={[0, 0.35, 0]}>
            <cylinderGeometry args={[7.4, 7.8, 0.7, 20]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.7, 0]}>
            <sphereGeometry args={[7.2, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#bae6fd" transparent opacity={0.34} depthWrite={false} roughness={0.14} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.7, 0]}>
            <sphereGeometry args={[7.26, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshBasicMaterial color="#38bdf8" wireframe transparent opacity={0.45} depthWrite={false} />
          </mesh>
          {/* Indoor Botanical Palm Core inside Dome */}
          <mesh position={[0, 2.2, 0]}>
            <cylinderGeometry args={[0.35, 0.55, 3.6, 8]} />
            <meshStandardMaterial color="#78350f" roughness={0.9} />
          </mesh>
          <mesh position={[0, 4.1, 0]}>
            <dodecahedronGeometry args={[2.2, 1]} />
            <meshStandardMaterial color="#16a34a" roughness={0.8} />
          </mesh>
        </group>

        {/* Paved Executive Parking Lot with 5 Painted Bays & Parked Modern EVs */}
        <group position={[11.5, 0.02, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[15.5, 13.5]} />
            <meshStandardMaterial color="#334155" roughness={0.85} />
          </mesh>
          {[-5.2, -2.6, 0, 2.6, 5.2].map((bx, bi) => (
            <group key={`park-${bi}`} position={[bx, 0, -2.2]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.25, 0.02, 0]}>
                <planeGeometry args={[0.1, 5.2]} />
                <meshBasicMaterial color="#e2e8f0" />
              </mesh>
              {bi !== 2 && (
                <group position={[0, 0.45, 0]}>
                  <mesh>
                    <boxGeometry args={[1.65, 0.65, 3.4]} />
                    <meshStandardMaterial
                      color={['#f8fafc', '#0ea5e9', '#10b981', '#f59e0b', '#e11d48'][bi]}
                      roughness={0.32}
                      metalness={0.38}
                    />
                  </mesh>
                  <mesh position={[0, 0.48, -0.15]}>
                    <boxGeometry args={[1.4, 0.42, 1.8]} />
                    <meshStandardMaterial color="#1e293b" roughness={0.2} metalness={0.5} />
                  </mesh>
                </group>
              )}
            </group>
          ))}
        </group>
      </group>

      {/* ================= FOREGROUND MANICURED PARK GARDENS, FLOWERBEDS & BENCHES (FLANKING CENTRAL PROMENADE Z=47..72) ================= */}
      {[-15.5, 15.5].map((gx, gi) => (
        <group key={`fg-garden-${gi}`} position={[gx, -0.52, 57.5]}>
          {/* Crisp Light Granite Garden Frame Curb */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow>
            <planeGeometry args={[19.5, 19.5]} />
            <meshStandardMaterial color="#d4d8de" roughness={0.75} />
          </mesh>
          {/* Manicured Rich Olive-Green Park Lawn Bed */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
            <planeGeometry args={[17.6, 17.6]} />
            <meshStandardMaterial color={isNight ? '#132a1a' : '#557536'} roughness={0.94} />
          </mesh>
          {/* Natural Flowering Garden Border Strips along Promenade Side */}
          {[-6.2, -2.2, 2.2, 6.2].map((fz, fi) => (
            <group key={`flw-${fi}`} position={[gi === 0 ? 7.6 : -7.6, 0.22, fz]}>
              <mesh>
                <dodecahedronGeometry args={[0.62, 1]} />
                <meshStandardMaterial color="#3f6629" roughness={0.85} />
              </mesh>
              <mesh position={[0.18, 0.28, 0.14]}>
                <sphereGeometry args={[0.24, 8, 8]} />
                <meshStandardMaterial color={['#f472b6', '#fef08a', '#c084fc', '#fb923c'][fi % 4]} roughness={0.75} />
              </mesh>
            </group>
          ))}
          {/* 2 Classic Timber & Steel Park Benches facing Central Promenade */}
          {[-4.2, 4.2].map((bz, bi) => (
            <group key={`pbench-${bi}`} position={[gi === 0 ? 9.5 : -9.5, 0, bz]} rotation={[0, gi === 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
              <mesh position={[0, 0.42, 0]}>
                <boxGeometry args={[2.1, 0.1, 0.56]} />
                <meshStandardMaterial color="#854d0e" roughness={0.72} />
              </mesh>
              <mesh position={[0, 0.72, -0.24]}>
                <boxGeometry args={[2.1, 0.34, 0.08]} />
                <meshStandardMaterial color="#854d0e" roughness={0.72} />
              </mesh>
              <mesh position={[-0.85, 0.22, 0]}>
                <boxGeometry args={[0.1, 0.44, 0.46]} />
                <meshStandardMaterial color="#1e293b" metalness={0.6} />
              </mesh>
              <mesh position={[0.85, 0.22, 0]}>
                <boxGeometry args={[0.1, 0.44, 0.46]} />
                <meshStandardMaterial color="#1e293b" metalness={0.6} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Instanced Streetlamps (32 — zero redundant far shadow casters for 60 FPS!) */}
      <instancedMesh ref={lampPoleRef} args={[undefined, undefined, STREETLAMPS.length]}>
        <cylinderGeometry args={[0.07, 0.11, 5.0, 8]} />
        <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.35} />
      </instancedMesh>
      <instancedMesh ref={lampHeadRef} args={[undefined, undefined, STREETLAMPS.length]}>
        <sphereGeometry args={[0.28, 10, 10]} />
        <meshStandardMaterial
          color="#fef3c7"
          emissive="#fbbf24"
          emissiveIntensity={isNight ? 3.2 : isNightOrSunset ? 2.0 : 0.4}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Instanced Bush Clusters (optimized 1 draw call) */}
      <instancedMesh ref={bushRef} args={[undefined, undefined, BUSH_CLUSTERS.length]}>
        <dodecahedronGeometry args={[0.9, 1]} />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>

      {/* Instanced Outdoor Park Trees (48 — 3 draw calls total) */}
      <instancedMesh ref={treeTrunkRef} args={[undefined, undefined, OUTDOOR_TREES.length]}>
        <cylinderGeometry args={[0.14, 0.22, 1.5, 8]} />
        <meshStandardMaterial color="#5c3a21" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={treeCanopy1Ref} args={[undefined, undefined, OUTDOOR_TREES.length]}>
        <dodecahedronGeometry args={[0.95, 1]} />
        <meshStandardMaterial roughness={0.82} />
      </instancedMesh>
      <instancedMesh ref={treeCanopy2Ref} args={[undefined, undefined, OUTDOOR_TREES.length]}>
        <dodecahedronGeometry args={[0.8, 1]} />
        <meshStandardMaterial roughness={0.78} />
      </instancedMesh>

      {/* Sun / Moon Orb */}
      <mesh position={lightingMode === 'DAY' ? [85, 82, -105] : lightingMode === 'SUNSET' ? [-105, 32, -88] : [75, 76, -98]}>
        <sphereGeometry args={[7.5, 24, 24]} />
        <meshBasicMaterial
          color={lightingMode === 'DAY' ? '#fef08a' : lightingMode === 'SUNSET' ? '#fb923c' : '#e2e8f0'}
        />
      </mesh>

      {/* Expanded 30-Tower Multi-Color Illuminated City Skyline Ring */}
      {SKYSCRAPERS.map((b, i) => (
        <group key={i} position={[b.x, b.h / 2 - 0.6, b.z]}>
          <mesh>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial
              map={isNightOrSunset ? textures.buildingNight : textures.buildingDay}
              roughness={0.48}
              metalness={0.32}
              emissive={isNightOrSunset ? '#ffffff' : '#000000'}
              emissiveMap={isNightOrSunset ? textures.buildingNight : undefined}
              emissiveIntensity={isNight ? 0.95 : isNightOrSunset ? 0.4 : 0}
            />
          </mesh>
          {/* Realistic Architectural Roof Cap (sleek steel in Daylight, warm neon trim at Night) */}
          <mesh position={[0, b.h / 2 + 0.12, 0]}>
            <boxGeometry args={[b.w * 0.96, 0.32, b.d * 0.96]} />
            <meshStandardMaterial
              color={isNightOrSunset ? b.trim : '#252c36'}
              emissive={isNightOrSunset ? b.trim : '#000000'}
              emissiveIntensity={isNight ? 1.8 : isNightOrSunset ? 0.85 : 0}
              roughness={0.42}
              metalness={0.55}
            />
          </mesh>
          {/* L3: Varied Architectural Stepped Setbacks & Sloped Roof Crowns */}
          {i % 3 === 0 ? (
            <mesh position={[0, b.h / 2 + 2.1, 0]}>
              <boxGeometry args={[b.w * 0.68, 3.8, b.d * 0.68]} />
              <meshStandardMaterial
                map={isNightOrSunset ? textures.buildingNight : textures.buildingDay}
                roughness={0.42}
                metalness={0.38}
                emissive={isNightOrSunset ? '#ffffff' : '#000000'}
                emissiveMap={isNightOrSunset ? textures.buildingNight : undefined}
                emissiveIntensity={isNight ? 0.85 : isNightOrSunset ? 0.35 : 0}
              />
            </mesh>
          ) : i % 3 === 1 ? (
            <mesh position={[0, b.h / 2 + 1.5, 0]} rotation={[0, 0, 0.14]}>
              <boxGeometry args={[b.w * 0.82, 2.4, b.d * 0.82]} />
              <meshStandardMaterial color="#1e293b" roughness={0.3} metalness={0.6} />
            </mesh>
          ) : (
            <mesh position={[0, b.h / 2 + 0.55, 0]}>
              <boxGeometry args={[b.w * 0.84, 0.7, b.d * 0.84]} />
              <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.35} />
            </mesh>
          )}
          {b.antenna && (
            <group position={[0, b.h / 2 + (i % 3 === 0 ? 6.8 : 4.2), 0]}>
              <mesh>
                <cylinderGeometry args={[0.08, 0.16, 6.2, 6]} />
                <meshStandardMaterial color="#64748b" />
              </mesh>
              <mesh position={[0, 3.2, 0]} material={beaconMat}>
                <sphereGeometry args={[0.3, 8, 8]} />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* High-Tech Outdoor Extensions + Living World + Landscape: Culled when zoomed into interior floors in ECO mode */}
      {!(graphicsQuality === 'ECO' && activeFloor > 0) && (
        <>
          <OutdoorHighTech lightingMode={lightingMode} />
          <OutdoorLivingWorld lightingMode={lightingMode} textures={textures} />
          <LandscapeUpgrades lightingMode={lightingMode} weatherMode={weatherMode} textures={textures} />
        </>
      )}
    </group>
  );
});
