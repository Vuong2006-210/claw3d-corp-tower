import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { FLOOR_HEIGHT, LightingMode, ZONES, ZoneId } from '../shared/officeData';
import { EXPLODED_FLOOR_GAP, liveAgentPositions, useOfficeStore } from '../store/officeStore';
import { useBusinessStore } from '../store/businessStore';
import { getOfficeTextures } from '../utils/textures';
import {
  ChairInstanceSpec,
  InstancedModernChairs,
  InstancedPlantPots,
  InstancedServerRacks,
  LabRoboticArm,
  LinearCeilingLights,
  MonitorDesk,
  MultiTierCabinet,
  ServerRackSpec,
  SkyTelescope,
  SofaSet,
} from './TowerFurnitureKit';
import { LuxuryHelicopterModel } from './SleekVehiclesKit';

interface MultiFloorTowerProps {
  lightingMode: LightingMode;
  activeFloor: 0 | 1 | 2 | 3 | 4;
  hide3DLabels: boolean;
}

const UPPER_FLOORS: {
  floor: 2 | 3 | 4;
  y: number;
  shortLabel: string;
  accent: string;
  leftZone: ZoneId;
  rightZone: ZoneId;
}[] = [
  {
    floor: 2,
    y: FLOOR_HEIGHT * 1,
    shortLabel: 'T2 · R&D AI Lab & Học viện',
    accent: '#06b6d4',
    leftZone: 'ZONE_AI_LAB',
    rightZone: 'ZONE_ACADEMY',
  },
  {
    floor: 3,
    y: FLOOR_HEIGHT * 2,
    shortLabel: 'T3 · Cloud NOC & Media Hub',
    accent: '#6366f1',
    leftZone: 'ZONE_CLOUD_NOC',
    rightZone: 'ZONE_MEDIA_HUB',
  },
  {
    floor: 4,
    y: FLOOR_HEIGHT * 3,
    shortLabel: 'T4 · HĐQT & Sky VIP',
    accent: '#f59e0b',
    leftZone: 'ZONE_BOARDROOM',
    rightZone: 'ZONE_SKY_VIP',
  },
];

// Floor 1-style floor-to-ceiling framed glass room partitions for Floors 2, 3 & 4
// Cleanly encloses 4 spacious suites (NW, SW, NE, SE) along the Central Corridor (Z = -3.5..+3.5) & Elevator Atrium (X = -3.2..+3.2)
const UPPER_FLOOR_WALLS: { x: number; z: number; w: number; d: number; h: number }[] = [
  // North Corridor Glass Walls (Z = -3.5) with 3.6m doorway openings at X = -17.4 and X = +17.4
  { x: -25.5, z: -3.5, w: 12.6, d: 0.22, h: 3.0 },
  { x: -9.4, z: -3.5, w: 12.4, d: 0.22, h: 3.0 },
  { x: 9.4, z: -3.5, w: 12.4, d: 0.22, h: 3.0 },
  { x: 25.5, z: -3.5, w: 12.6, d: 0.22, h: 3.0 },
  // South Corridor Glass Walls (Z = +3.5) with 3.6m doorway openings at X = -17.4 and X = +17.4
  { x: -25.5, z: 3.5, w: 12.6, d: 0.22, h: 3.0 },
  { x: -9.4, z: 3.5, w: 12.4, d: 0.22, h: 3.0 },
  { x: 9.4, z: 3.5, w: 12.4, d: 0.22, h: 3.0 },
  { x: 25.5, z: 3.5, w: 12.6, d: 0.22, h: 3.0 },
  // Elevator Atrium Side Glass Partitions (X = -3.2 and X = +3.2) separating lobby from NW/SW/NE/SE rooms
  { x: -3.2, z: -11.35, w: 0.22, d: 15.7, h: 3.0 },
  { x: 3.2, z: -11.35, w: 0.22, d: 15.7, h: 3.0 },
  { x: -3.2, z: 11.35, w: 0.22, d: 15.7, h: 3.0 },
  { x: 3.2, z: 11.35, w: 0.22, d: 15.7, h: 3.0 },
];

// Motion-Sensor Automatic Sliding Glass Door for Upper Floors (T2, T3, T4)
const UpperFloorSlidingDoor: React.FC<{ x: number; z: number; floorY: number }> = React.memo(({ x, z, floorY }) => {
  const leftRef = useRef<THREE.Group>(null);
  const rightRef = useRef<THREE.Group>(null);
  const ledRef = useRef<THREE.MeshBasicMaterial>(null);
  const openAmtRef = useRef(0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    let someoneNear = false;
    for (const a of liveAgentPositions.values()) {
      if (Math.abs((a.position.y ?? 0) - floorY) < 1.6 && Math.hypot(a.position.x - x, a.position.z - z) < 3.4) {
        someoneNear = true;
        break;
      }
    }
    const targetOpen = someoneNear ? 1 : 0;
    openAmtRef.current = THREE.MathUtils.lerp(openAmtRef.current, targetOpen, 1 - Math.exp(-7.5 * dt));
    const offset = 0.48 + openAmtRef.current * 0.94;
    if (leftRef.current) leftRef.current.position.x = -offset;
    if (rightRef.current) rightRef.current.position.x = offset;
    if (ledRef.current) {
      ledRef.current.color.set(openAmtRef.current > 0.15 ? '#22c55e' : '#f59e0b');
    }
  });

  return (
    <group position={[x, 0, z]}>
      {/* Brushed Metal Sliding Track Header + Sensor LED */}
      <mesh position={[0, 2.58, 0]}>
        <boxGeometry args={[3.6, 0.12, 0.18]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.2} />
      </mesh>
      <mesh position={[0, 2.58, 0.1]}>
        <boxGeometry args={[0.42, 0.045, 0.03]} />
        <meshBasicMaterial ref={ledRef} color="#f59e0b" toneMapped={false} />
      </mesh>
      {/* Top Transom Glass above Doorway */}
      <mesh position={[0, 2.82, 0]}>
        <boxGeometry args={[3.5, 0.36, 0.12]} />
        <meshStandardMaterial color="#bae6fd" transparent opacity={0.22} depthWrite={false} roughness={0.12} />
      </mesh>
      {/* Left Automatic Sliding Leaf */}
      <group ref={leftRef} position={[-0.48, 1.26, 0]}>
        <mesh>
          <boxGeometry args={[0.92, 2.48, 0.06]} />
          <meshStandardMaterial color="#bae6fd" transparent opacity={0.34} depthWrite={false} roughness={0.12} metalness={0.15} />
        </mesh>
        <mesh position={[0.34, -0.05, 0.05]}>
          <cylinderGeometry args={[0.02, 0.02, 0.55, 6]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.15} />
        </mesh>
      </group>
      {/* Right Automatic Sliding Leaf */}
      <group ref={rightRef} position={[0.48, 1.26, 0]}>
        <mesh>
          <boxGeometry args={[0.92, 2.48, 0.06]} />
          <meshStandardMaterial color="#bae6fd" transparent opacity={0.34} depthWrite={false} roughness={0.12} metalness={0.15} />
        </mesh>
        <mesh position={[-0.34, -0.05, 0.05]}>
          <cylinderGeometry args={[0.02, 0.02, 0.55, 6]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.15} />
        </mesh>
      </group>
    </group>
  );
});

const UPPER_FLOOR_DOORS: [number, number][] = [
  [-17.4, -3.5],
  [17.4, -3.5],
  [-17.4, 3.5],
  [17.4, 3.5],
];

const UPPER_FLOOR_MULLIONS: [number, number][] = [
  [-19.2, -3.5],
  [-15.6, -3.5],
  [-3.2, -3.5],
  [3.2, -3.5],
  [15.6, -3.5],
  [19.2, -3.5],
  [-19.2, 3.5],
  [-15.6, 3.5],
  [-3.2, 3.5],
  [3.2, 3.5],
  [15.6, 3.5],
  [19.2, 3.5],
];

// Perimeter dark-steel corner pillars + crisp architectural curtain-wall vertical mullions (matching reference HQ facade)
const TOWER_CORNER_PILLARS: [number, number, boolean][] = [
  [-32.1, -20.1, true],
  [32.1, -20.1, true],
  [-32.1, 20.1, true],
  [32.1, 20.1, true],
  // West & East Side Wall Mullions
  [-32.1, -10.0, false],
  [-32.1, 0, false],
  [-32.1, 10.0, false],
  [32.1, -10.0, false],
  [32.1, 0, false],
  [32.1, 10.0, false],
  // South Front Curtain-Wall Regular Architectural Steel Mullions
  [-25.6, 20.15, false],
  [-19.2, 20.15, false],
  [-12.8, 20.15, false],
  [-6.4, 20.15, false],
  [-3.2, 20.15, false],
  [3.2, 20.15, false],
  [6.4, 20.15, false],
  [12.8, 20.15, false],
  [19.2, 20.15, false],
  [25.6, 20.15, false],
  // North Rear Curtain-Wall Steel Mullions
  [-21.2, -20.15, false],
  [-10.6, -20.15, false],
  [10.6, -20.15, false],
  [21.2, -20.15, false],
];

// Precomputed static furniture instance arrays (zero re-allocation per render!)
const FLOOR2_GPU_RACKS: ServerRackSpec[] = [
  { pos: [-29.8, 0, -16.6], rotY: Math.PI / 2 },
  { pos: [-29.8, 0, -10.0], rotY: Math.PI / 2 },
  { pos: [-29.8, 0, -7.2], rotY: Math.PI / 2 },
];

const FLOOR2_CHAIRS: ChairInstanceSpec[] = [
  // Left Wing Lab Desk Chairs (facing monitors)
  { pos: [-24.5, 0, -12.6], rotY: Math.PI, color: '#0ea5e9' },
  { pos: [-22.5, 0, 12.2], rotY: Math.PI, color: '#06b6d4' },
  // NW AI Lab Huddle Table Chairs (4 cyan chairs around [-24.5, -6.5])
  { pos: [-26.2, 0, -6.5], rotY: Math.PI / 2, color: '#22d3ee' },
  { pos: [-22.8, 0, -6.5], rotY: -Math.PI / 2, color: '#22d3ee' },
  { pos: [-24.5, 0, -8.2], rotY: 0, color: '#0ea5e9' },
  { pos: [-24.5, 0, -4.8], rotY: Math.PI, color: '#0ea5e9' },
  // Right Wing Academy 3x3 Classroom Chairs (9 chairs facing East Presentation Wall)
  ...[-14.2, -9.8, -5.4].flatMap((z) =>
    [17.8, 21.3, 24.8].map((x) => ({
      pos: [x, 0, z] as [number, number, number],
      rotY: Math.PI / 2,
      color: '#10b981',
    }))
  ),
  // SE Partner Deal-Signing Round Table Chairs (4 emerald chairs around [23.5, 13.0])
  { pos: [21.8, 0, 13.0], rotY: Math.PI / 2, color: '#10b981' },
  { pos: [25.2, 0, 13.0], rotY: -Math.PI / 2, color: '#10b981' },
  { pos: [23.5, 0, 11.3], rotY: 0, color: '#34d399' },
  { pos: [23.5, 0, 14.7], rotY: Math.PI, color: '#34d399' },
];

const FLOOR2_PLANTS: [number, number, number][] = [
  [-29.8, 0, -17.6],
  [-5.2, 0, -17.6],
  [-29.8, 0, 17.6],
  [-4.6, 0, -5.0],
  [-4.6, 0, 5.0],
  [4.6, 0, -5.0],
  [4.6, 0, 5.0],
  [5.2, 0, -17.6],
  [29.8, 0, -17.6],
  [5.2, 0, 17.6],
  [29.8, 0, 17.6],
  [16.2, 0, 17.6],
];

const FLOOR3_RACKS: ServerRackSpec[] = [
  // 2 Neat Rows x 4 Glass-Door Server Racks in SW Cloud Server Farm
  ...[-27.8, -24.8, -21.8, -18.8].map((x) => ({ pos: [x, 0, 5.2] as [number, number, number], rotY: 0 })),
  ...[-27.8, -24.8, -21.8, -18.8].map((x) => ({ pos: [x, 0, 14.2] as [number, number, number], rotY: Math.PI })),
];

const FLOOR3_CHAIRS: ChairInstanceSpec[] = [
  // 2 NOC Operator Console Chairs facing West Curved Video Wall
  { pos: [-23.2, 0, -12.2], rotY: -Math.PI / 2, color: '#6366f1', highBack: true },
  { pos: [-23.2, 0, -6.8], rotY: -Math.PI / 2, color: '#6366f1', highBack: true },
  // 4 Sculpted Swivel Chairs around Round Creative Table in SE Media Hub
  { pos: [10.5, 0, 8.2], rotY: 0, color: '#f43f5e' },
  { pos: [10.5, 0, 12.8], rotY: Math.PI, color: '#f43f5e' },
  { pos: [8.2, 0, 10.5], rotY: Math.PI / 2, color: '#ec4899' },
  { pos: [12.8, 0, 10.5], rotY: -Math.PI / 2, color: '#ec4899' },
  // Video Editing Desk Chair + Director Monitor Cart Chair
  { pos: [24.2, 0, 12.8], rotY: Math.PI, color: '#fb7185', highBack: true },
  { pos: [14.0, 0, -9.5], rotY: Math.PI / 2, color: '#f43f5e', highBack: true },
  // Acoustic Podcast Booth Twin Chairs ([6.4, 15.6])
  { pos: [5.2, 0, 15.6], rotY: Math.PI / 2, color: '#e11d48' },
  { pos: [7.6, 0, 15.6], rotY: -Math.PI / 2, color: '#e11d48' },
];

const FLOOR3_PLANTS: [number, number, number][] = [
  [-5.2, 0, -17.6],
  [-5.2, 0, 17.6],
  [-4.6, 0, -5.0],
  [-4.6, 0, 5.0],
  [4.6, 0, -5.0],
  [4.6, 0, 5.0],
  [5.2, 0, -17.6],
  [29.8, 0, -17.6],
  [5.2, 0, 17.6],
  [29.8, 0, 17.6],
  [17.2, 0, -17.6],
];

const FLOOR4_CHAIRS: ChairInstanceSpec[] = [
  // 10 High-Back Executive Leather Boardroom Chairs around Long Walnut Table (center -10.6, -10.5)
  ...[-14.2, -12.4, -10.6, -8.8, -7.0].map((x) => ({
    pos: [x, 0, -12.85] as [number, number, number],
    rotY: 0,
    color: '#78350f',
    highBack: true,
  })),
  ...[-14.2, -12.4, -10.6, -8.8, -7.0].map((x) => ({
    pos: [x, 0, -8.15] as [number, number, number],
    rotY: Math.PI,
    color: '#78350f',
    highBack: true,
  })),
  // 4 Private Investor Deal-Closing Table Cognac Leather Chairs (around [-14.8, 14.5])
  { pos: [-16.6, 0, 14.5], rotY: Math.PI / 2, color: '#b45309', highBack: true },
  { pos: [-13.0, 0, 14.5], rotY: -Math.PI / 2, color: '#b45309', highBack: true },
  { pos: [-14.8, 0, 12.7], rotY: 0, color: '#b45309', highBack: true },
  { pos: [-14.8, 0, 16.3], rotY: Math.PI, color: '#b45309', highBack: true },
];

const FLOOR4_PLANTS: [number, number, number][] = [
  [-29.8, 0, -17.4],
  [-5.2, 0, -17.4],
  [-29.8, 0, 17.4],
  [-4.6, 0, -5.0],
  [-4.6, 0, 5.0],
  [4.6, 0, -5.0],
  [4.6, 0, 5.0],
  [5.2, 0, -17.4],
  [29.8, 0, -17.4],
  [5.2, 0, 17.4],
  [29.8, 0, 17.4],
  [29.8, 0, 3.2],
  [16.2, 0, -17.4],
];

/**
 * 4-Story Enterprise Glass Tower with High-Craft Architectural Interiors (Floors 2, 3, 4):
 * - Procedural textured floors (Light Oak, Veined Marble, Modern Carpet, Tech Grid, Dark Walnut)
 * - Bright linear LED ceiling bars + frosted glass aluminum-framed partitions
 * - Reusable sculpted 60 FPS furniture kit (InstancedModernChairs, SofaSet, ServerRacks, PlantPots)
 * - Dual working panoramic glass elevators + smooth Exploded View + Smart LOD + Workload Heatmap
 */
export const MultiFloorTower: React.FC<MultiFloorTowerProps> = React.memo(
  ({ lightingMode, activeFloor, hide3DLabels }) => {
    const openBusinessOS = useOfficeStore((s) => s.openBusinessOS);
    const setFocusZone = useOfficeStore((s) => s.setFocusZone);
    const setActiveFloor = useOfficeStore((s) => s.setActiveFloor);
    const explodedView = useOfficeStore((s) => s.explodedView);
    const heatmapMode = useOfficeStore((s) => s.heatmapMode);
    const crisisActive = useOfficeStore((s) => s.crisisActive);
    const studioRecording = useOfficeStore((s) => s.studioRecording);
    const companyName = useBusinessStore((s) => s.companyProfile.name);
    const techTickets = useBusinessStore((s) => s.techTickets);
    const orders = useBusinessStore((s) => s.orders);

    const textures = useMemo(() => getOfficeTextures(), []);

    const floorGroupRefs = useRef<(THREE.Group | null)[]>([null, null, null]);
    const rooftopGroupRef = useRef<THREE.Group>(null);
    const shaftGlassRef = useRef<THREE.Mesh>(null);
    const shaftColRefs = useRef<(THREE.Mesh | null)[]>([]);
    const pillarRefs = useRef<(THREE.Mesh | null)[]>([]);
    const elevatorCabinARef = useRef<THREE.Group>(null);
    const elevatorCabinBRef = useRef<THREE.Group>(null);
    const aiCoreRef = useRef<THREE.Mesh>(null);
    const aiRingRef = useRef<THREE.Mesh>(null);
    const aiSatellitesRef = useRef<THREE.Group>(null);
    const dataChartBarRefs = useRef<(THREE.Mesh | null)[]>([]);
    const nocPulseRefs = useRef<(THREE.Mesh | null)[]>([]);
    const nocRadarRef = useRef<THREE.Group>(null);
    const eqBarRefs = useRef<(THREE.Mesh | null)[]>([]);
    const stageTurntableRef = useRef<THREE.Group>(null);
    const boardGlobeRef = useRef<THREE.Group>(null);
    const fireplaceFlameRefs = useRef<(THREE.Mesh | null)[]>([]);
    const roofFireRefs = useRef<(THREE.Mesh | null)[]>([]);
    const windsockRef = useRef<THREE.Group>(null);
    const roofBeaconRef = useRef<THREE.MeshBasicMaterial>(null);
    const skyBeam1Ref = useRef<THREE.Mesh>(null);
    const skyBeam2Ref = useRef<THREE.Mesh>(null);
    const parkedHeliMainRotorRef = useRef<THREE.Group>(null);
    const parkedHeliTailRotorRef = useRef<THREE.Group>(null);
    const rooftopGlobeRef = useRef<THREE.Group>(null);
    const rooftopOrbitRef = useRef<THREE.Mesh>(null);
    const heatmapPulseRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
    const explodeProgressRef = useRef(0);

    const isNight = lightingMode === 'NIGHT';
    const isNightOrSunset = lightingMode !== 'DAY';
    const floorTint = lightingMode === 'DAY' ? '#fff4e4' : lightingMode === 'SUNSET' ? '#fed7aa' : '#cbd5e1';

    // Minimalist Luxury Architectural Fascia Sign dynamically synced to companyProfile.name
    const roofCrownTex = useMemo(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 144;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#1b2027';
      ctx.fillRect(0, 0, 1024, 144);

      ctx.strokeStyle = '#333b46';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 1016, 136);

      const label = (companyName || 'CLAW3D CORP').trim().toUpperCase().slice(0, 24);
      const fontSize = label.length > 16 ? 48 : label.length > 12 ? 58 : 68;
      ctx.fillStyle = '#f8fafc';
      ctx.font = `800 ${fontSize}px "Segoe UI", system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 512, 74);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }, [companyName]);

    useEffect(() => () => roofCrownTex.dispose(), [roofCrownTex]);

    // Crisp Architectural Elevator Lobby Directory Plaques for Floors 2, 3 & 4
    const lobbySignTextures = useMemo(() => {
      const specs: { floor: 2 | 3 | 4; title: string; subtitle: string; accent: string }[] = [
        {
          floor: 2,
          title: 'TẦNG 2 · AI LAB & HỌC VIỆN',
          subtitle: '11 AI AGENTS · R&D GPU CORE & ĐÀO TẠO',
          accent: '#06b6d4',
        },
        {
          floor: 3,
          title: 'TẦNG 3 · CLOUD NOC & MEDIA HUB',
          subtitle: '11 AI AGENTS · TRỰC CHIẾN 24/7 & LIVESTREAM',
          accent: '#818cf8',
        },
        {
          floor: 4,
          title: 'TẦNG 4 · PENTHOUSE HĐQT & SKY VIP',
          subtitle: '10 AI AGENTS · CHIẾN LƯỢC & ĐỐI TÁC QUỐC TẾ',
          accent: '#f59e0b',
        },
      ];
      const map: Record<number, THREE.CanvasTexture> = {};
      for (const s of specs) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 128;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#090f1e';
        ctx.fillRect(0, 0, 512, 128);
        ctx.strokeStyle = s.accent;
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, 504, 120);
        ctx.fillStyle = s.accent;
        ctx.fillRect(4, 4, 10, 120);

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 28px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(s.title, 260, 58);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 16px system-ui, -apple-system, sans-serif';
        ctx.fillText(s.subtitle, 260, 96);

        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        map[s.floor] = tex;
      }
      return map;
    }, []);

    useEffect(
      () => () => {
        Object.values(lobbySignTextures).forEach((t) => t.dispose());
      },
      [lobbySignTextures]
    );

    const openP0Count = useMemo(
      () => techTickets.filter((t) => t.status !== 'Hoàn thành' && t.severity === 'P0').length,
      [techTickets]
    );

    const getUpperHeat = (zoneId: ZoneId): { color: string; pulse: boolean } => {
      if (zoneId === 'ZONE_CLOUD_NOC' && (crisisActive || openP0Count > 0)) {
        return { color: '#ef4444', pulse: true };
      }
      if (zoneId === 'ZONE_MEDIA_HUB' && studioRecording) {
        return { color: '#f59e0b', pulse: false };
      }
      if (zoneId === 'ZONE_AI_LAB' || (zoneId === 'ZONE_BOARDROOM' && orders.length >= 6)) {
        return { color: '#f59e0b', pulse: false };
      }
      return { color: '#10b981', pulse: false };
    };

    const maxVisibleFloor = activeFloor === 0 ? 4 : activeFloor;
    const baseShaftHeight = maxVisibleFloor * FLOOR_HEIGHT;

    useFrame((state, rawDelta) => {
      const dt = Math.min(rawDelta, 0.05);
      const t = state.clock.elapsedTime;

      // 1. Smooth Exploded View interpolation (0 <-> 1)
      const targetExplode = explodedView ? 1 : 0;
      explodeProgressRef.current = THREE.MathUtils.lerp(
        explodeProgressRef.current,
        targetExplode,
        1 - Math.exp(-6.5 * dt)
      );
      const ep = explodeProgressRef.current;
      const gapOffset = ep * EXPLODED_FLOOR_GAP;

      UPPER_FLOORS.forEach((fl, i) => {
        const g = floorGroupRefs.current[i];
        if (g) g.position.y = fl.y + (fl.floor - 1) * gapOffset;
      });
      if (rooftopGroupRef.current) {
        rooftopGroupRef.current.position.y = FLOOR_HEIGHT * 4 + 3 * gapOffset + ep * 1.4;
      }

      const dynShaftHeight = baseShaftHeight + (maxVisibleFloor - 1) * gapOffset;
      const scaleY = dynShaftHeight / Math.max(1, baseShaftHeight);
      if (shaftGlassRef.current) {
        shaftGlassRef.current.scale.y = scaleY;
        shaftGlassRef.current.position.y = dynShaftHeight / 2;
      }
      shaftColRefs.current.forEach((col) => {
        if (!col) return;
        col.scale.y = scaleY;
        col.position.y = dynShaftHeight / 2;
      });
      pillarRefs.current.forEach((pil) => {
        if (!pil) return;
        pil.scale.y = scaleY;
        pil.position.y = dynShaftHeight / 2;
      });

      // 2. Upgraded Dual Working Panoramic Glass Elevators (Cabin A = West/UP, Cabin B = East/DOWN, reaches Rooftop Y=17.6!)
      const maxTravelY =
        activeFloor === 0
          ? FLOOR_HEIGHT * 4 + 3 * gapOffset + 1.15
          : (maxVisibleFloor - 1) * (FLOOR_HEIGHT + gapOffset) + 1.15;
      const travelSpan = Math.max(0.25, maxTravelY - 1.15);

      let riderAY: number | null = null;
      let riderBY: number | null = null;
      for (const ag of liveAgentPositions.values()) {
        if (
          Math.abs(ag.position.x) < 2.5 &&
          Math.abs(ag.position.z) < 2.2 &&
          Math.abs((ag.position.y ?? 0) - (ag.targetPosition?.y ?? ag.position.y ?? 0)) > 0.5
        ) {
          const agFloorIdx = Math.max(0, Math.min(4, (ag.position.y ?? 0) / FLOOR_HEIGHT));
          const computedY = (ag.position.y ?? 0) + agFloorIdx * gapOffset + 1.15;
          if (ag.position.x < 0 && riderAY === null) riderAY = computedY;
          else if (ag.position.x >= 0 && riderBY === null) riderBY = computedY;
        }
      }

      if (elevatorCabinARef.current) {
        const rawA = (Math.sin(t * 0.38) + 1) / 2;
        const steppedA = rawA + Math.sin(rawA * Math.PI * 8) * 0.02;
        const targetA =
          riderAY !== null
            ? Math.min(maxTravelY, Math.max(1.15, riderAY))
            : 1.15 + Math.min(1, Math.max(0, steppedA)) * travelSpan;
        elevatorCabinARef.current.position.y = THREE.MathUtils.lerp(
          elevatorCabinARef.current.position.y,
          targetA,
          1 - Math.exp(-6.5 * dt)
        );
      }
      if (elevatorCabinBRef.current) {
        const rawB = (Math.sin(t * 0.34 + Math.PI) + 1) / 2;
        const steppedB = rawB + Math.sin(rawB * Math.PI * 8) * 0.02;
        const targetB =
          riderBY !== null
            ? Math.min(maxTravelY, Math.max(1.15, riderBY))
            : 1.15 + Math.min(1, Math.max(0, steppedB)) * travelSpan;
        elevatorCabinBRef.current.position.y = THREE.MathUtils.lerp(
          elevatorCabinBRef.current.position.y,
          targetB,
          1 - Math.exp(-6.5 * dt)
        );
      }

      // 3. Floor 2 AI Core Hologram, Orbiting Energy Ring & Data Satellites
      if (aiCoreRef.current) {
        aiCoreRef.current.rotation.y = t * 0.85;
        aiCoreRef.current.rotation.x = Math.sin(t * 0.6) * 0.35;
      }
      if (aiRingRef.current) {
        aiRingRef.current.rotation.z = t * 0.7;
        aiRingRef.current.rotation.x = Math.PI / 2 + Math.sin(t * 0.5) * 0.25;
      }
      if (aiSatellitesRef.current) {
        aiSatellitesRef.current.rotation.y = -t * 1.15;
      }
      // 3a. Floor 2 Holographic Data Bar Chart gentle live pulse
      dataChartBarRefs.current.forEach((bar, idx) => {
        if (!bar) return;
        const h = 0.55 + Math.abs(Math.sin(t * 1.6 + idx * 0.9)) * 0.85;
        bar.scale.y = h;
        bar.position.y = 0.72 + h * 0.36;
      });

      // 3b. Floor 3 Fiber-Optic Data Pulses + NOC Cyber Radar + Audio Equalizer + Stage Turntable
      nocPulseRefs.current.forEach((m, idx) => {
        if (!m) return;
        const cycle = ((t * 0.65 + idx * 0.28) % 1);
        m.position.x = -29.2 + cycle * 13.8;
      });
      if (nocRadarRef.current) {
        nocRadarRef.current.rotation.y = t * (crisisActive ? 2.6 : 1.1);
      }
      eqBarRefs.current.forEach((bar, idx) => {
        if (!bar) return;
        const level = 0.25 + Math.abs(Math.sin(t * (3.4 + idx * 0.45) + idx * 1.1)) * 0.95;
        bar.scale.y = level;
        bar.position.y = 0.08 + level * 0.28;
      });
      if (stageTurntableRef.current) {
        stageTurntableRef.current.rotation.y = t * 0.9;
      }

      // 3c. Floor 4 Boardroom Rotating Golden Global Expansion Hologram + Investor Suite Plasma Fireplace
      if (boardGlobeRef.current) {
        boardGlobeRef.current.rotation.y = t * 0.45;
        boardGlobeRef.current.position.y = 1.68 + Math.sin(t * 1.4) * 0.08;
      }
      fireplaceFlameRefs.current.forEach((fl, idx) => {
        if (!fl) return;
        const flicker = 0.72 + Math.sin(t * (6.2 + idx * 1.3) + idx * 1.7) * 0.28;
        fl.scale.y = flicker;
      });

      // 4. Rooftop Beacon, Aviation Windsock, Fire-Pit & Night Sky Spotlights
      if (roofBeaconRef.current) {
        const on = Math.sin(t * 4.2) > 0.2;
        roofBeaconRef.current.color.set(on ? '#ef4444' : '#450a0a');
      }
      if (windsockRef.current) {
        windsockRef.current.rotation.y = 0.6 + Math.sin(t * 1.4) * 0.28;
        windsockRef.current.rotation.z = Math.sin(t * 3.8) * 0.08;
      }
      roofFireRefs.current.forEach((rf, idx) => {
        if (!rf) return;
        rf.scale.y = 0.72 + Math.sin(t * (5.8 + idx * 1.4) + idx) * 0.3;
      });
      if (skyBeam1Ref.current) {
        skyBeam1Ref.current.rotation.z = Math.sin(t * 0.55) * 0.35;
        skyBeam1Ref.current.rotation.x = Math.cos(t * 0.42) * 0.22;
      }
      if (skyBeam2Ref.current) {
        skyBeam2Ref.current.rotation.z = -Math.sin(t * 0.48 + 1.1) * 0.35;
        skyBeam2Ref.current.rotation.x = Math.sin(t * 0.38) * 0.22;
      }
      if (parkedHeliMainRotorRef.current) {
        parkedHeliMainRotorRef.current.rotation.y += dt * 3.8;
      }
      if (parkedHeliTailRotorRef.current) {
        parkedHeliTailRotorRef.current.rotation.x += dt * 9.5;
      }
      if (rooftopGlobeRef.current) {
        rooftopGlobeRef.current.rotation.y = t * 0.55;
        rooftopGlobeRef.current.position.y = 2.05 + Math.sin(t * 1.5) * 0.1;
      }
      if (rooftopOrbitRef.current) {
        rooftopOrbitRef.current.rotation.z = t * 0.9;
      }

      // 5. Heatmap red alert pulse
      if (heatmapMode) {
        const pulseOp = 0.24 + (Math.sin(t * 5.2) + 1) * 0.14;
        heatmapPulseRefs.current.forEach((mat) => {
          if (mat) mat.opacity = pulseOp;
        });
      }
    });

    return (
      <group>
        {/* ================= CENTRAL DUAL PANORAMIC GLASS ELEVATOR SHAFT & ATRIUM CHANDELIER ================= */}
        <group position={[0, 0, 0]}>
          <mesh ref={shaftGlassRef} position={[0, baseShaftHeight / 2, 0]}>
            <boxGeometry args={[4.6, baseShaftHeight, 2.9]} />
            <meshStandardMaterial color="#7dd3fc" transparent opacity={0.14} depthWrite={false} roughness={0.12} metalness={0.22} />
          </mesh>
          {[
            [-2.25, -1.4],
            [2.25, -1.4],
            [-2.25, 1.4],
            [2.25, 1.4],
          ].map(([cx, cz], idx) => (
            <mesh
              key={`elev-col-${idx}`}
              ref={(el) => {
                shaftColRefs.current[idx] = el;
              }}
              position={[cx, baseShaftHeight / 2, cz]}
            >
              <boxGeometry args={[0.14, baseShaftHeight, 0.14]} />
              <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.22} />
            </mesh>
          ))}

          {/* Artistic Suspended Atrium LED Pendant Rings (hidden in T1 cutaway so they never intrude into rooms) */}
          {activeFloor !== 1 && [-9.8, 9.8].map((az, ai) => (
            <group key={`atrium-pendant-${ai}`} position={[0, 0, az]}>
              {[3.6, 8.0, 12.4, 16.6]
                .filter((_, fi) => fi + 1 <= maxVisibleFloor)
                .map((py, pi) => (
                  <mesh key={`ring-${pi}`} position={[0, py, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[1.45 - pi * 0.12, 0.045, 8, 28]} />
                    <meshStandardMaterial
                      color="#fef3c7"
                      emissive={pi % 2 === 0 ? '#38bdf8' : '#fbbf24'}
                      emissiveIntensity={isNightOrSunset ? 2.2 : 1.1}
                      toneMapped={false}
                    />
                  </mesh>
                ))}
            </group>
          ))}

          {/* Center Stainless-Steel Elevator Divider & Counterweight Guide Rails */}
          {[-0.04, 0.04].map((rx, ri) => (
            <mesh key={`rail-guide-${ri}`} position={[rx, baseShaftHeight / 2, -1.28]}>
              <boxGeometry args={[0.05, baseShaftHeight, 0.06]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
            </mesh>
          ))}

          {/* Per-Floor Brushed-Steel Elevator Landing Portals + Illuminated Floor Status Indicators */}
          {[0, 1, 2, 3]
            .filter((fi) => fi + 1 <= maxVisibleFloor)
            .map((fi) => (
              <group key={`elev-landing-${fi}`} position={[0, fi * FLOOR_HEIGHT, 1.45]}>
                {/* Sleek Brushed Metal Portal Arch */}
                <mesh position={[0, 2.38, 0]}>
                  <boxGeometry args={[4.4, 0.24, 0.16]} />
                  <meshStandardMaterial color="#1e252e" metalness={0.78} roughness={0.22} />
                </mesh>
                {/* Digital LED Floor Indicator Screen above Center Divider */}
                <mesh position={[0, 2.38, 0.1]}>
                  <planeGeometry args={[1.1, 0.16]} />
                  <meshBasicMaterial color={fi === 3 ? '#fbbf24' : '#38bdf8'} toneMapped={false} />
                </mesh>
                {/* Glowing Up/Down Call Button Panel */}
                <mesh position={[0, 1.15, 0.08]}>
                  <boxGeometry args={[0.16, 0.34, 0.05]} />
                  <meshStandardMaterial color="#0f172a" metalness={0.7} />
                </mesh>
                <mesh position={[0, 1.22, 0.115]}>
                  <circleGeometry args={[0.025, 8]} />
                  <meshBasicMaterial color="#38bdf8" toneMapped={false} />
                </mesh>
                <mesh position={[0, 1.09, 0.115]}>
                  <circleGeometry args={[0.025, 8]} />
                  <meshBasicMaterial color="#fbbf24" toneMapped={false} />
                </mesh>
              </group>
            ))}

          {/* Upgraded Panoramic Glass Elevator Cabin A (West — Express UP, Brushed Steel Frame + Warm Interior) */}
          <group ref={elevatorCabinARef} position={[-1.08, 1.15, 0]}>
            {/* Crystal Panoramic Glass Walls */}
            <mesh>
              <boxGeometry args={[1.88, 2.22, 2.24]} />
              <meshStandardMaterial
                color="#bae6fd"
                emissive="#38bdf8"
                emissiveIntensity={isNightOrSunset ? 0.55 : 0.16}
                transparent
                opacity={0.34}
                depthWrite={false}
                roughness={0.1}
              />
            </mesh>
            {/* Polished Dark-Oak & Steel Cabin Floor Platform */}
            <mesh position={[0, -1.08, 0]}>
              <boxGeometry args={[1.98, 0.14, 2.34]} />
              <meshStandardMaterial color="#1e252e" metalness={0.7} roughness={0.25} />
            </mesh>
            {/* Architectural Ceiling Canopy + Recessed Warm White Dome Light */}
            <mesh position={[0, 1.12, 0]}>
              <boxGeometry args={[1.98, 0.14, 2.34]} />
              <meshStandardMaterial color="#1e252e" metalness={0.75} roughness={0.22} />
            </mesh>
            <mesh position={[0, 1.03, 0]}>
              <boxGeometry args={[1.45, 0.04, 1.75]} />
              <meshBasicMaterial color="#fef9c3" toneMapped={false} />
            </mesh>
            {/* Glowing Cyan Accent Rim + Interior Control Console */}
            <mesh position={[0, 1.19, 1.16]}>
              <boxGeometry args={[1.92, 0.06, 0.05]} />
              <meshBasicMaterial color="#38bdf8" toneMapped={false} />
            </mesh>
            <mesh position={[0.88, 0.0, 0.65]}>
              <boxGeometry args={[0.08, 0.85, 0.28]} />
              <meshStandardMaterial color="#0f172a" emissive="#38bdf8" emissiveIntensity={0.4} />
            </mesh>
            {/* 4 Brushed Chrome Corner Mullions */}
            {[[-0.92, -1.1], [0.92, -1.1], [-0.92, 1.1], [0.92, 1.1]].map(([mx, mz], mi) => (
              <mesh key={`cA-m-${mi}`} position={[mx, 0, mz]}>
                <boxGeometry args={[0.07, 2.22, 0.07]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
              </mesh>
            ))}
          </group>

          {/* Upgraded Panoramic Glass Elevator Cabin B (East — Express DOWN, Warm Gold Luxury Trim) */}
          <group ref={elevatorCabinBRef} position={[1.08, 9.8, 0]}>
            <mesh>
              <boxGeometry args={[1.88, 2.22, 2.24]} />
              <meshStandardMaterial
                color="#fef3c7"
                emissive="#fbbf24"
                emissiveIntensity={isNightOrSunset ? 0.5 : 0.14}
                transparent
                opacity={0.32}
                depthWrite={false}
                roughness={0.1}
              />
            </mesh>
            <mesh position={[0, -1.08, 0]}>
              <boxGeometry args={[1.98, 0.14, 2.34]} />
              <meshStandardMaterial color="#1e252e" metalness={0.7} roughness={0.25} />
            </mesh>
            <mesh position={[0, 1.12, 0]}>
              <boxGeometry args={[1.98, 0.14, 2.34]} />
              <meshStandardMaterial color="#1e252e" metalness={0.75} roughness={0.22} />
            </mesh>
            <mesh position={[0, 1.03, 0]}>
              <boxGeometry args={[1.45, 0.04, 1.75]} />
              <meshBasicMaterial color="#fef9c3" toneMapped={false} />
            </mesh>
            <mesh position={[0, 1.19, 1.16]}>
              <boxGeometry args={[1.92, 0.06, 0.05]} />
              <meshBasicMaterial color="#fbbf24" toneMapped={false} />
            </mesh>
            <mesh position={[-0.88, 0.0, 0.65]}>
              <boxGeometry args={[0.08, 0.85, 0.28]} />
              <meshStandardMaterial color="#0f172a" emissive="#fbbf24" emissiveIntensity={0.4} />
            </mesh>
            {[[-0.92, -1.1], [0.92, -1.1], [-0.92, 1.1], [0.92, 1.1]].map(([mx, mz], mi) => (
              <mesh key={`cB-m-${mi}`} position={[mx, 0, mz]}>
                <boxGeometry args={[0.07, 2.22, 0.07]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} />
              </mesh>
            ))}
          </group>
        </group>

        {/* ================= PERIMETER CORNER PILLARS & VERTICAL ARCHITECTURAL FACADE FINS ================= */}
        {TOWER_CORNER_PILLARS.map(([px, pz, isCorner], idx) => (
          <group
            key={`tower-pillar-${idx}`}
            ref={(el) => {
              pillarRefs.current[idx] = el as unknown as THREE.Mesh;
            }}
            position={[px, baseShaftHeight / 2, pz]}
          >
            <mesh>
              <boxGeometry args={[isCorner ? 0.56 : 0.16, baseShaftHeight, isCorner ? 0.56 : 0.24]} />
              <meshStandardMaterial color="#1f252d" metalness={0.72} roughness={0.3} />
            </mesh>
            {isCorner && isNightOrSunset && (
              <mesh position={[px > 0 ? 0.3 : -0.3, 0, pz > 0 ? 0.3 : -0.3]}>
                <boxGeometry args={[0.06, baseShaftHeight, 0.06]} />
                <meshStandardMaterial
                  color="#fde68a"
                  emissive="#fbbf24"
                  emissiveIntensity={isNight ? 1.8 : 0.8}
                  toneMapped={false}
                />
              </mesh>
            )}
          </group>
        ))}

        {/* SMART LOD: Floor 1 Edge Tag (only in Full 4F view) */}
        {!hide3DLabels && activeFloor === 0 && (
          <Html position={[-33.4, 2.2, 14]} center distanceFactor={52} zIndexRange={[1, 10]}>
            <button
              onClick={() => setActiveFloor(1)}
              className="px-2.5 py-1 rounded-full bg-slate-950/82 hover:bg-cyan-400 hover:text-slate-950 border border-emerald-400/50 text-white text-[10px] font-extrabold whitespace-nowrap shadow-xl backdrop-blur-md flex items-center gap-1.5 transition cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              T1 · Điều hành & Vận hành
            </button>
          </Html>
        )}

        {/* ================= FLOORS 2, 3, 4 ARCHITECTURAL INTERIORS ================= */}
        {UPPER_FLOORS.filter((f) => f.floor <= maxVisibleFloor).map((fl, fIdx) => {
          const zL = ZONES[fl.leftZone];
          const zR = ZONES[fl.rightZone];
          const isTopShown = fl.floor === maxVisibleFloor && activeFloor > 0;
          const glassOpacity = isTopShown ? 0.12 : lightingMode === 'DAY' ? 0.18 : 0.14;
          const heatL = getUpperHeat(fl.leftZone);
          const heatR = getUpperHeat(fl.rightZone);

          // Distinct bright architectural floor textures per wing (zero dark flat slabs!)
          const leftFloorTex =
            fl.floor === 2
              ? textures.techGridFloor
              : fl.floor === 3
              ? textures.techGridFloor
              : textures.marbleFloor;
          const rightFloorTex =
            fl.floor === 2
              ? textures.lightOakFloor
              : fl.floor === 3
              ? textures.darkWoodFloor
              : textures.lightOakFloor;

          return (
            <group
              key={`floor-${fl.floor}`}
              ref={(el) => {
                floorGroupRefs.current[fIdx] = el;
              }}
              position={[0, fl.y, 0]}
            >
              {/* Single Solid Textured Floor Slabs (zero overlapping coplanar planes -> ZERO Z-fighting flicker!) */}
              <mesh position={[-17.2, -0.09, 0]} receiveShadow>
                <boxGeometry args={[28.4, 0.18, 38.4]} />
                <meshStandardMaterial
                  map={leftFloorTex}
                  color={floorTint}
                  roughness={fl.floor === 4 ? 0.25 : 0.45}
                  metalness={fl.floor === 4 ? 0.12 : 0.08}
                />
              </mesh>
              <mesh position={[17.2, -0.09, 0]} receiveShadow>
                <boxGeometry args={[28.4, 0.18, 38.4]} />
                <meshStandardMaterial
                  map={rightFloorTex}
                  color={floorTint}
                  roughness={0.46}
                  metalness={0.08}
                />
              </mesh>

              {/* Linear Architectural LED Ceiling Lights (keeps every floor luminous & modern) */}
              <LinearCeilingLights isNightOrSunset={isNightOrSunset} accent={fl.floor === 4 ? '#fef3c7' : '#e0f2fe'} />

              {/* Workload Heatmap Overlays */}
              {heatmapMode && (
                <>
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-17.2, 0.04, 0]}>
                    <planeGeometry args={[27.6, 37.2]} />
                    <meshBasicMaterial
                      ref={(el) => {
                        if (heatL.pulse) heatmapPulseRefs.current[fIdx * 2] = el;
                      }}
                      color={heatL.color}
                      transparent
                      opacity={heatL.pulse ? 0.34 : 0.22}
                      depthWrite={false}
                      toneMapped={false}
                    />
                  </mesh>
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[17.2, 0.04, 0]}>
                    <planeGeometry args={[27.6, 37.2]} />
                    <meshBasicMaterial
                      ref={(el) => {
                        if (heatR.pulse) heatmapPulseRefs.current[fIdx * 2 + 1] = el;
                      }}
                      color={heatR.color}
                      transparent
                      opacity={heatR.pulse ? 0.34 : 0.22}
                      depthWrite={false}
                      toneMapped={false}
                    />
                  </mesh>
                </>
              )}

              {/* Connecting Glass Skybridges North & South of Elevator (depthWrite=false prevents transparent Z-flicker) */}
              <mesh position={[0, -0.06, -10.5]} receiveShadow>
                <boxGeometry args={[6.2, 0.14, 15.5]} />
                <meshStandardMaterial color="#bae6fd" transparent opacity={0.38} depthWrite={false} roughness={0.12} />
              </mesh>
              <mesh position={[0, -0.06, 10.5]} receiveShadow>
                <boxGeometry args={[6.2, 0.14, 15.5]} />
                <meshStandardMaterial color="#bae6fd" transparent opacity={0.38} depthWrite={false} roughness={0.12} />
              </mesh>

              {/* Sleek Architectural Matte-Charcoal Steel Floor Spandrel Beams (4-sided realistic curtain-wall frame) */}
              <mesh position={[0, 0.02, 20.12]}>
                <boxGeometry args={[64.6, 0.34, 0.26]} />
                <meshStandardMaterial color="#1e242c" metalness={0.68} roughness={0.32} />
              </mesh>
              <mesh position={[0, 0.02, -20.12]}>
                <boxGeometry args={[64.6, 0.34, 0.26]} />
                <meshStandardMaterial color="#1e242c" metalness={0.68} roughness={0.32} />
              </mesh>
              <mesh position={[-32.12, 0.02, 0]}>
                <boxGeometry args={[0.26, 0.34, 40.4]} />
                <meshStandardMaterial color="#1e242c" metalness={0.68} roughness={0.32} />
              </mesh>
              <mesh position={[32.12, 0.02, 0]}>
                <boxGeometry args={[0.26, 0.34, 40.4]} />
                <meshStandardMaterial color="#1e242c" metalness={0.68} roughness={0.32} />
              </mesh>
              {/* Subtle Warm Architectural Accent Strip (Night/Sunset ONLY — crisp architectural steel in Daylight!) */}
              {isNightOrSunset && (
                <mesh position={[0, -0.16, 20.22]}>
                  <boxGeometry args={[63.8, 0.04, 0.05]} />
                  <meshBasicMaterial color="#fde68a" toneMapped={false} />
                </mesh>
              )}

              {/* Perimeter Glass Curtain Walls (depthWrite=false -> zero overlapping glass flicker!) */}
              <mesh position={[0, 1.9, -19.25]}>
                <boxGeometry args={[63.8, 3.6, 0.14]} />
                <meshStandardMaterial color="#bae6fd" transparent opacity={glassOpacity} depthWrite={false} roughness={0.12} />
              </mesh>
              <mesh position={[0, 1.9, 19.25]}>
                <boxGeometry args={[63.8, 3.6, 0.14]} />
                <meshStandardMaterial color="#bae6fd" transparent opacity={glassOpacity} depthWrite={false} roughness={0.12} />
              </mesh>
              <mesh position={[-31.9, 1.9, 0]}>
                <boxGeometry args={[0.14, 3.6, 38.6]} />
                <meshStandardMaterial color="#bae6fd" transparent opacity={glassOpacity} depthWrite={false} roughness={0.12} />
              </mesh>
              <mesh position={[31.9, 1.9, 0]}>
                <boxGeometry args={[0.14, 3.6, 38.6]} />
                <meshStandardMaterial color="#bae6fd" transparent opacity={glassOpacity} depthWrite={false} roughness={0.12} />
              </mesh>

              {/* Polished Marble Central Corridor (Z = -3.4..+3.4) matching Floor 1 Architecture */}
              {[-17.5, 17.5].map((cx, ci) => (
                <group key={`corridor-wing-${fl.floor}-${ci}`} position={[cx, 0, 0]}>
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow>
                    <planeGeometry args={[28.4, 6.8]} />
                    <meshStandardMaterial map={textures.corridorFloor} color={floorTint} roughness={0.32} metalness={0.14} />
                  </mesh>
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.028, 0]}>
                    <planeGeometry args={[27.2, 0.14]} />
                    <meshBasicMaterial color={fl.accent} transparent opacity={isNightOrSunset ? 0.85 : 0.48} depthWrite={false} toneMapped={false} />
                  </mesh>
                </group>
              ))}

              {/* Department Accent LED Baseboard Strips along Corridor Edges (matching Floor 1) */}
              {[
                { x: -17.5, z: -3.72, color: zL.color },
                { x: -17.5, z: 3.72, color: zL.color },
                { x: 17.5, z: -3.72, color: zR.color },
                { x: 17.5, z: 3.72, color: zR.color },
              ].map((strip, si) => (
                <mesh key={`fl-led-${fl.floor}-${si}`} rotation={[-Math.PI / 2, 0, 0]} position={[strip.x, 0.028, strip.z]}>
                  <planeGeometry args={[27.6, 0.14]} />
                  <meshStandardMaterial color={strip.color} emissive={strip.color} emissiveIntensity={1.25} toneMapped={false} />
                </mesh>
              ))}

              {/* Floor 1-Style Floor-to-Ceiling Framed Glass Room Partitions (Baseboard + Glass + Top Frame) */}
              {UPPER_FLOOR_WALLS.map((w, wi) => (
                <group key={`fl-wall-${fl.floor}-${wi}`} position={[w.x, 0, w.z]}>
                  {/* Tinted Glass Panel */}
                  <mesh position={[0, w.h / 2, 0]}>
                    <boxGeometry args={[w.w, w.h, w.d]} />
                    <meshStandardMaterial
                      color="#bae6fd"
                      transparent
                      opacity={lightingMode === 'DAY' ? 0.22 : 0.16}
                      depthWrite={false}
                      roughness={0.12}
                      metalness={0.18}
                    />
                  </mesh>
                  {/* Solid Architectural Aluminum Baseboard (matching Floor 1) */}
                  <mesh position={[0, 0.06, 0]}>
                    <boxGeometry args={[w.w + 0.04, 0.12, w.d + 0.06]} />
                    <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.32} />
                  </mesh>
                  {/* Solid Top Aluminum Header Frame */}
                  <mesh position={[0, w.h, 0]}>
                    <boxGeometry args={[w.w + 0.04, 0.1, w.d + 0.06]} />
                    <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.32} />
                  </mesh>
                </group>
              ))}

              {/* Vertical Aluminum Mullion Posts framing Doorways & Room Corners */}
              {UPPER_FLOOR_MULLIONS.map(([mx, mz], mi) => (
                <mesh key={`fl-mul-${fl.floor}-${mi}`} position={[mx, 1.52, mz]}>
                  <boxGeometry args={[0.14, 3.04, 0.28]} />
                  <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.28} />
                </mesh>
              ))}

              {/* 4 Automatic Motion-Sensor Sliding Glass Doors at Room Corridor Entrances */}
              {UPPER_FLOOR_DOORS.map(([dx, dz], di) => (
                <UpperFloorSlidingDoor key={`fl-door-${fl.floor}-${di}`} x={dx} z={dz} floorY={fl.y} />
              ))}

              {/* Architectural Elevator Lobby Welcome Desk + Illuminated Floor Directory Plaque (North Skybridge Z = -6.2) */}
              <group position={[0, 0, -6.2]}>
                <mesh position={[0, 0.48, 0]}>
                  <boxGeometry args={[3.2, 0.96, 0.85]} />
                  <meshStandardMaterial color="#f8fafc" roughness={0.24} metalness={0.1} />
                </mesh>
                <mesh position={[0, 0.06, 0.44]}>
                  <boxGeometry args={[3.1, 0.07, 0.04]} />
                  <meshBasicMaterial color={fl.accent} toneMapped={false} />
                </mesh>
                <mesh position={[0, 1.0, 0]}>
                  <boxGeometry args={[3.35, 0.07, 0.96]} />
                  <meshStandardMaterial color="#0f172a" roughness={0.22} metalness={0.5} />
                </mesh>
                {/* Floating Architectural Floor Directory Plaque above Reception Desk */}
                <group position={[0, 2.05, -0.15]}>
                  <mesh>
                    <boxGeometry args={[3.8, 0.96, 0.08]} />
                    <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.22} />
                  </mesh>
                  <mesh position={[0, 0, 0.05]}>
                    <planeGeometry args={[3.68, 0.88]} />
                    <meshBasicMaterial map={lobbySignTextures[fl.floor]} toneMapped={false} />
                  </mesh>
                </group>
              </group>

              {/* ================= FLOOR 2: R&D AI LAB (LEFT) & ENTERPRISE ACADEMY (RIGHT) ================= */}
              {fl.floor === 2 && (
                <>
                  {/* A. LEFT — AI LAB: Interactive AI Core Hologram + Rotating Ring + Orbiting Satellites */}
                  <group
                    position={[-10.2, 0, -10.2]}
                    onClick={(e) => {
                      e.stopPropagation();
                      openBusinessOS('TECH');
                    }}
                  >
                    <mesh position={[0, 0.14, 0]} receiveShadow>
                      <cylinderGeometry args={[2.5, 2.75, 0.28, 28]} />
                      <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.22} />
                    </mesh>
                    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.29, 0]}>
                      <ringGeometry args={[2.2, 2.45, 28]} />
                      <meshBasicMaterial color="#22d3ee" toneMapped={false} />
                    </mesh>
                    <mesh position={[0, 0.72, 0]}>
                      <cylinderGeometry args={[1.35, 1.55, 0.88, 24]} />
                      <meshStandardMaterial color="#38bdf8" transparent opacity={0.28} depthWrite={false} roughness={0.12} />
                    </mesh>
                    <mesh ref={aiCoreRef} position={[0, 2.1, 0]}>
                      <octahedronGeometry args={[0.78, 0]} />
                      <meshBasicMaterial color="#22d3ee" wireframe toneMapped={false} />
                    </mesh>
                    <mesh ref={aiRingRef} position={[0, 2.1, 0]}>
                      <torusGeometry args={[1.25, 0.045, 10, 32]} />
                      <meshBasicMaterial color="#38bdf8" toneMapped={false} />
                    </mesh>
                    {/* 3 Orbiting Holographic Data Satellites */}
                    <group ref={aiSatellitesRef} position={[0, 2.1, 0]}>
                      {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, si) => (
                        <mesh key={`sat-${si}`} position={[Math.cos(ang) * 1.65, Math.sin(ang * 2) * 0.28, Math.sin(ang) * 1.65]}>
                          <octahedronGeometry args={[0.16, 0]} />
                          <meshBasicMaterial color={si === 0 ? '#f59e0b' : si === 1 ? '#38bdf8' : '#34d399'} toneMapped={false} />
                        </mesh>
                      ))}
                    </group>
                  </group>

                  {/* 2 Articulated Testing Robotic Arms on Lab Benches */}
                  <LabRoboticArm position={[-28.2, 0, -14.0]} phase={0} />
                  <LabRoboticArm position={[-28.2, 0, -6.0]} phase={2.1} />

                  {/* 2 Modern Curved Triple-Monitor AI Lab Clusters + AI Chip Shelf + Glass Whiteboard */}
                  <MonitorDesk
                    position={[-24.5, 0, -14.2]}
                    rotY={0}
                    width={3.4}
                    screenTex={textures.monitorCode}
                    accent="#22d3ee"
                    triple
                  />
                  <MonitorDesk
                    position={[-22.5, 0, 10.6]}
                    rotY={0}
                    width={3.6}
                    screenTex={textures.monitorDash}
                    accent="#06b6d4"
                    triple
                  />
                  {/* Glass Architectural Whiteboard (South-West Lab) */}
                  <group position={[-30.5, 1.85, 10.5]} rotation={[0, Math.PI / 2, 0]}>
                    <mesh>
                      <boxGeometry args={[8.4, 2.4, 0.12]} />
                      <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.25} />
                    </mesh>
                    <mesh position={[0, 0, 0.08]}>
                      <planeGeometry args={[8.0, 2.15]} />
                      <meshBasicMaterial map={textures.aiLabBoardTex} />
                    </mesh>
                  </group>
                  {/* AI Chip & Hardware Component Display Shelf */}
                  <MultiTierCabinet
                    position={[-24.0, 0, 17.8]}
                    rotY={Math.PI}
                    width={5.4}
                    frameColor="#1e293b"
                    glowColor="#22d3ee"
                  />

                  {/* SW Data Science Lab: Animated 5-Bar Holographic Analytics Pedestal (Clickable -> TECH OS) */}
                  <group
                    position={[-13.5, 0, 11.4]}
                    onClick={(e) => {
                      e.stopPropagation();
                      openBusinessOS('TECH');
                    }}
                  >
                    <mesh position={[0, 0.35, 0]}>
                      <boxGeometry args={[2.6, 0.7, 1.4]} />
                      <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.25} />
                    </mesh>
                    <mesh position={[0, 0.71, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                      <planeGeometry args={[2.35, 1.15]} />
                      <meshBasicMaterial color="#06b6d4" transparent opacity={0.35} depthWrite={false} toneMapped={false} />
                    </mesh>
                    {['#22d3ee', '#38bdf8', '#818cf8', '#34d399', '#f59e0b'].map((col, bi) => (
                      <mesh
                        key={`holo-bar-${bi}`}
                        ref={(el) => {
                          dataChartBarRefs.current[bi] = el;
                        }}
                        position={[-0.84 + bi * 0.42, 1.1, 0]}
                      >
                        <boxGeometry args={[0.24, 0.72, 0.24]} />
                        <meshBasicMaterial color={col} transparent opacity={0.82} depthWrite={false} toneMapped={false} />
                      </mesh>
                    ))}
                  </group>

                  {/* Academy Achievement & Enterprise Certificate Wall (North Wall NE) */}
                  <group position={[21.5, 1.9, -18.85]}>
                    <mesh>
                      <boxGeometry args={[9.4, 2.2, 0.12]} />
                      <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.4} />
                    </mesh>
                    <mesh position={[0, 1.12, 0.08]}>
                      <boxGeometry args={[9.2, 0.05, 0.06]} />
                      <meshBasicMaterial color="#38bdf8" toneMapped={false} />
                    </mesh>
                    {[-3.3, -1.1, 1.1, 3.3].map((px, pi) => (
                      <group key={`cert-${pi}`} position={[px, 0, 0.09]}>
                        <mesh>
                          <boxGeometry args={[1.65, 1.35, 0.05]} />
                          <meshStandardMaterial color="#f59e0b" metalness={0.8} roughness={0.22} />
                        </mesh>
                        <mesh position={[0, 0, 0.035]}>
                          <planeGeometry args={[1.45, 1.15]} />
                          <meshStandardMaterial
                            color="#0f172a"
                            emissive={pi % 2 === 0 ? '#38bdf8' : '#fbbf24'}
                            emissiveIntensity={0.35}
                          />
                        </mesh>
                      </group>
                    ))}
                  </group>

                  {/* B. RIGHT — ENTERPRISE ACADEMY: Center Gray Carpet + 3-Row Classroom + LED Screen + Podium */}
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[21.5, 0.038, -9.8]} receiveShadow>
                    <planeGeometry args={[14.5, 14.5]} />
                    <meshStandardMaterial map={textures.modernCarpetFloor} roughness={0.85} />
                  </mesh>
                  {/* Giant Presentation LED Wall (East Wall) */}
                  <group position={[30.6, 1.95, -9.8]} rotation={[0, -Math.PI / 2, 0]}>
                    <mesh>
                      <boxGeometry args={[10.4, 2.6, 0.18]} />
                      <meshStandardMaterial color="#0f172a" />
                    </mesh>
                    <mesh position={[0, 0, 0.11]}>
                      <planeGeometry args={[9.8, 2.25]} />
                      <meshBasicMaterial map={textures.meetingScreen} toneMapped={false} />
                    </mesh>
                  </group>
                  {/* Speaker Podium */}
                  <group position={[28.4, 0, -9.8]}>
                    <mesh position={[0, 0.62, 0]} castShadow>
                      <boxGeometry args={[0.75, 1.24, 1.1]} />
                      <meshStandardMaterial color="#1e293b" roughness={0.35} />
                    </mesh>
                    <mesh position={[-0.08, 1.26, 0]} rotation={[0, 0, 0.18]}>
                      <boxGeometry args={[0.68, 0.06, 1.15]} />
                      <meshStandardMaterial color="#f8fafc" />
                    </mesh>
                  </group>
                  {/* 3 Rows of Workshop Training Desks with Open Silver Laptops */}
                  {[18.8, 22.3, 25.8].map((dx, ri) => (
                    <group key={`acad-row-${ri}`} position={[dx, 0, -9.8]}>
                      <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
                        <boxGeometry args={[0.92, 0.07, 11.4]} />
                        <meshStandardMaterial color="#f8fafc" roughness={0.3} />
                      </mesh>
                      <mesh position={[0, 0.37, -5.2]}>
                        <boxGeometry args={[0.8, 0.72, 0.08]} />
                        <meshStandardMaterial color="#334155" metalness={0.6} />
                      </mesh>
                      <mesh position={[0, 0.37, 5.2]}>
                        <boxGeometry args={[0.8, 0.72, 0.08]} />
                        <meshStandardMaterial color="#334155" metalness={0.6} />
                      </mesh>
                      {[-4.4, 0, 4.4].map((lz, li) => (
                        <group key={`lap-${li}`} position={[0.1, 0.79, lz]}>
                          <mesh>
                            <boxGeometry args={[0.3, 0.02, 0.4]} />
                            <meshStandardMaterial color="#94a3b8" metalness={0.7} />
                          </mesh>
                          <mesh position={[0.15, 0.14, 0]} rotation={[0, 0, -0.25]}>
                            <boxGeometry args={[0.02, 0.28, 0.4]} />
                            <meshStandardMaterial color="#0f172a" emissive="#38bdf8" emissiveIntensity={0.45} />
                          </mesh>
                        </group>
                      ))}
                    </group>
                  ))}

                  {/* SE Discussion Lounge: Pastel L-Shaped SofaSet + Carpet + Bookshelf + Self-Serve Refreshment Bar */}
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[10.5, 0.038, 11.5]} receiveShadow>
                    <planeGeometry args={[9.2, 8.2]} />
                    <meshStandardMaterial map={textures.modernCarpetFloor} color="#e2e8f0" roughness={0.85} />
                  </mesh>
                  <SofaSet
                    position={[10.2, 0, 12.2]}
                    rotY={0}
                    fabricColor="#94a3b8"
                    pillowColors={['#10b981', '#38bdf8', '#fbbf24']}
                    lShape
                    tableStyle="glass"
                  />
                  <MultiTierCabinet
                    position={[29.8, 0, 11.5]}
                    rotY={-Math.PI / 2}
                    width={6.4}
                    frameColor="#78350f"
                    glowColor="#fef08a"
                  />
                  {/* Compact Self-Serve Coffee & Water Bar */}
                  <group position={[24.8, 0, 17.5]}>
                    <mesh position={[0, 0.48, 0]} castShadow>
                      <boxGeometry args={[3.6, 0.96, 1.0]} />
                      <meshStandardMaterial color="#334155" roughness={0.4} />
                    </mesh>
                    <mesh position={[0, 0.98, 0]}>
                      <boxGeometry args={[3.72, 0.06, 1.1]} />
                      <meshStandardMaterial color="#f8fafc" roughness={0.2} />
                    </mesh>
                    <mesh position={[-1.0, 1.24, 0]}>
                      <boxGeometry args={[0.55, 0.46, 0.5]} />
                      <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} />
                    </mesh>
                    <mesh position={[0.9, 1.28, 0]}>
                      <cylinderGeometry args={[0.18, 0.2, 0.52, 12]} />
                      <meshStandardMaterial color="#7dd3fc" transparent opacity={0.65} />
                    </mesh>
                  </group>

                  {/* === EXTRA RICH FLOOR 2 ROOM FURNISHINGS === */}
                  {/* NW AI Lab: 3 Quantum GPU Supercomputer Racks + Collaborative Lab Huddle Table + North Cabinet */}
                  <InstancedServerRacks items={FLOOR2_GPU_RACKS} alertMode={false} />
                  <group position={[-24.5, 0, -6.5]}>
                    <mesh position={[0, 0.74, 0]}>
                      <cylinderGeometry args={[1.35, 1.35, 0.08, 24]} />
                      <meshStandardMaterial color="#f8fafc" roughness={0.25} />
                    </mesh>
                    <mesh position={[0, 0.79, 0]}>
                      <cylinderGeometry args={[0.92, 0.92, 0.03, 24]} />
                      <meshStandardMaterial color="#38bdf8" transparent opacity={0.35} depthWrite={false} />
                    </mesh>
                    <mesh position={[0, 0.37, 0]}>
                      <cylinderGeometry args={[0.16, 0.48, 0.72, 14]} />
                      <meshStandardMaterial color="#1e293b" metalness={0.75} />
                    </mesh>
                  </group>
                  <MultiTierCabinet position={[-9.2, 0, -18.2]} rotY={0} width={4.8} frameColor="#1e293b" glowColor="#06b6d4" />

                  {/* SW Data Lab: Modular Break Sofa Corner cleanly aligned clear of Cabinet & Whiteboard */}
                  <SofaSet
                    position={[-26.2, 0, 14.0]}
                    rotY={Math.PI / 2}
                    fabricColor="#334155"
                    pillowColors={['#22d3ee', '#38bdf8', '#a855f7']}
                    lShape={false}
                    tableStyle="glass"
                  />
                  <group position={[-4.8, 0, 17.6]}>
                    {/* Enterprise Laser Printer Console */}
                    <mesh position={[0, 0.48, 0]}>
                      <boxGeometry args={[1.1, 0.96, 0.78]} />
                      <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
                    </mesh>
                    <mesh position={[0, 1.04, 0.05]}>
                      <boxGeometry args={[0.96, 0.22, 0.62]} />
                      <meshStandardMaterial color="#1e293b" roughness={0.3} />
                    </mesh>
                    {/* Smart Water Dispenser */}
                    <mesh position={[-1.4, 0.56, 0]}>
                      <boxGeometry args={[0.45, 1.12, 0.45]} />
                      <meshStandardMaterial color="#f8fafc" roughness={0.28} />
                    </mesh>
                    <mesh position={[-1.4, 1.32, 0]}>
                      <cylinderGeometry args={[0.16, 0.16, 0.42, 12]} />
                      <meshStandardMaterial color="#38bdf8" transparent opacity={0.62} depthWrite={false} />
                    </mesh>
                  </group>

                  {/* NE Academy: Interactive Touch Kiosk at Classroom Entry */}
                  <group position={[14.5, 0, -5.2]} rotation={[0, -0.45, 0]}>
                    <mesh position={[0, 0.65, 0]}>
                      <boxGeometry args={[0.25, 1.3, 0.6]} />
                      <meshStandardMaterial color="#1e293b" metalness={0.6} />
                    </mesh>
                    <mesh position={[0.05, 1.35, 0]} rotation={[0, 0, -0.35]}>
                      <boxGeometry args={[0.08, 0.65, 1.05]} />
                      <meshStandardMaterial color="#0f172a" emissive="#10b981" emissiveIntensity={0.65} />
                    </mesh>
                  </group>

                  {/* SE Partner Lounge: Round Deal-Signing Table + Warm Standing Floor Lamps */}
                  <group position={[23.5, 0, 13.0]}>
                    <mesh position={[0, 0.74, 0]}>
                      <cylinderGeometry args={[1.38, 1.38, 0.08, 24]} />
                      <meshStandardMaterial color="#e2e8f0" roughness={0.25} />
                    </mesh>
                    <mesh position={[0, 0.37, 0]}>
                      <cylinderGeometry args={[0.16, 0.46, 0.72, 14]} />
                      <meshStandardMaterial color="#334155" metalness={0.7} />
                    </mesh>
                    <mesh position={[0, 0.92, 0]}>
                      <cylinderGeometry args={[0.14, 0.1, 0.26, 10]} />
                      <meshStandardMaterial color="#10b981" roughness={0.4} />
                    </mesh>
                  </group>
                  {[[6.2, 16.5], [28.6, 5.8]].map(([lx, lz], li) => (
                    <group key={`f2-lamp-${li}`} position={[lx, 0, lz]}>
                      <mesh position={[0, 0.95, 0]}>
                        <cylinderGeometry args={[0.03, 0.05, 1.9, 8]} />
                        <meshStandardMaterial color="#334155" metalness={0.8} />
                      </mesh>
                      <mesh position={[0, 1.95, 0]}>
                        <cylinderGeometry args={[0.22, 0.32, 0.34, 12]} />
                        <meshStandardMaterial color="#fef3c7" emissive="#fbbf24" emissiveIntensity={isNightOrSunset ? 1.5 : 0.4} />
                      </mesh>
                    </group>
                  ))}

                  <InstancedModernChairs items={FLOOR2_CHAIRS} />
                  <InstancedPlantPots positions={FLOOR2_PLANTS} scale={1.05} />
                </>
              )}

              {/* ================= FLOOR 3: CLOUD NOC 24/7 (LEFT) & MEDIA STUDIO HUB (RIGHT) ================= */}
              {fl.floor === 3 && (
                <>
                  {/* A. LEFT — CLOUD & NOC 24/7: Glowing Under-Floor Blue Cable Trenches + Animated Fiber-Optic Pulses */}
                  {[-12.2, -6.8, 9.6].map((tz, ti) => (
                    <group key={`trench-${ti}`} position={[-22.5, 0.036, tz]}>
                      <mesh rotation={[-Math.PI / 2, 0, 0]}>
                        <planeGeometry args={[14.5, 0.65]} />
                        <meshBasicMaterial color="#0284c7" transparent opacity={0.55} depthWrite={false} toneMapped={false} />
                      </mesh>
                      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
                        <planeGeometry args={[14.5, 0.14]} />
                        <meshBasicMaterial color="#7dd3fc" depthWrite={false} toneMapped={false} />
                      </mesh>
                    </group>
                  ))}
                  {/* 6 Animated Glowing Data Packets racing along the fiber trenches */}
                  {[-12.2, -6.8, 9.6, -12.2, -6.8, 9.6].map((tz, pi) => (
                    <mesh
                      key={`noc-pulse-${pi}`}
                      ref={(el) => {
                        nocPulseRefs.current[pi] = el;
                      }}
                      position={[-22, 0.08, tz]}
                    >
                      <boxGeometry args={[0.65, 0.06, 0.18]} />
                      <meshBasicMaterial color={pi % 2 === 0 ? '#38bdf8' : '#34d399'} toneMapped={false} />
                    </mesh>
                  ))}

                  {/* Curved 5-Screen Giant NOC Telemetry Video Wall (Clickable -> Opens TECH LabOps) */}
                  <group
                    position={[-30.2, 1.9, -9.5]}
                    onClick={(e) => {
                      e.stopPropagation();
                      openBusinessOS('TECH');
                    }}
                  >
                    {[-2, -1, 0, 1, 2].map((idx) => {
                      const angle = idx * 0.12;
                      const zOff = idx * 2.55;
                      const xOff = Math.abs(idx) * 0.28;
                      return (
                        <group key={`noc-sc-${idx}`} position={[xOff, 0, zOff]} rotation={[0, Math.PI / 2 - angle, 0]}>
                          <mesh castShadow>
                            <boxGeometry args={[2.45, 2.35, 0.14]} />
                            <meshStandardMaterial color="#0f172a" metalness={0.6} />
                          </mesh>
                          <mesh position={[0, 0, 0.09]}>
                            <planeGeometry args={[2.28, 2.1]} />
                            <meshBasicMaterial map={textures.nocScreenTex} toneMapped={false} />
                          </mesh>
                        </group>
                      );
                    })}
                  </group>

                  {/* 2 Multi-Monitor NOC Operator Console Desks */}
                  <MonitorDesk
                    position={[-24.4, 0, -12.2]}
                    rotY={Math.PI / 2}
                    width={3.6}
                    screenTex={textures.nocScreenTex}
                    accent="#6366f1"
                    triple
                  />
                  <MonitorDesk
                    position={[-24.4, 0, -6.8]}
                    rotY={Math.PI / 2}
                    width={3.6}
                    screenTex={textures.monitorDash}
                    accent="#38bdf8"
                    triple
                  />

                  {/* 2 Rows x 4 Glass-Door Server Racks (8 Total, Instanced with Pulsing LEDs) */}
                  <InstancedServerRacks items={FLOOR3_RACKS} alertMode={crisisActive} />

                  {/* NOC Cyber-Shield Radar Hologram Pedestal (NW NOC Center — Cyan OK / Red Crisis) */}
                  <group
                    position={[-13.5, 0, -9.5]}
                    onClick={(e) => {
                      e.stopPropagation();
                      openBusinessOS('TECH');
                    }}
                  >
                    <mesh position={[0, 0.36, 0]}>
                      <cylinderGeometry args={[1.45, 1.65, 0.72, 24]} />
                      <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.22} />
                    </mesh>
                    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.74, 0]}>
                      <ringGeometry args={[1.18, 1.38, 28]} />
                      <meshBasicMaterial color={crisisActive ? '#ef4444' : '#38bdf8'} toneMapped={false} />
                    </mesh>
                    <group ref={nocRadarRef} position={[0, 1.35, 0]}>
                      <mesh rotation={[Math.PI / 2, 0, 0]}>
                        <torusGeometry args={[1.05, 0.035, 8, 28]} />
                        <meshBasicMaterial color={crisisActive ? '#ef4444' : '#6366f1'} toneMapped={false} />
                      </mesh>
                      <mesh position={[0.48, 0, 0]}>
                        <boxGeometry args={[0.96, 0.04, 0.08]} />
                        <meshBasicMaterial color={crisisActive ? '#f87171' : '#22d3ee'} toneMapped={false} />
                      </mesh>
                      <mesh>
                        <octahedronGeometry args={[0.26, 0]} />
                        <meshBasicMaterial color={crisisActive ? '#ef4444' : '#34d399'} wireframe toneMapped={false} />
                      </mesh>
                    </group>
                  </group>

                  {/* B. RIGHT — LIVESTREAM & MEDIA HUB: Virtual Production Stage + Softboxes + Ring Light + Boom Mic */}
                  {/* Round Plush Studio Rug under Stage */}
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[22.5, 0.038, -9.5]} receiveShadow>
                    <circleGeometry args={[5.8, 32]} />
                    <meshStandardMaterial color="#312e81" roughness={0.88} />
                  </mesh>
                  <group
                    position={[22.5, 0, -9.5]}
                    onClick={(e) => {
                      e.stopPropagation();
                      openBusinessOS('MARKETING');
                    }}
                  >
                    {/* Elevated Studio Stage Platform with Pink Neon Rim */}
                    <mesh position={[0, 0.12, 0]} receiveShadow>
                      <cylinderGeometry args={[4.4, 4.6, 0.24, 32]} />
                      <meshStandardMaterial color="#1e1b4b" roughness={0.35} metalness={0.3} />
                    </mesh>
                    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.25, 0]}>
                      <ringGeometry args={[4.25, 4.45, 32]} />
                      <meshBasicMaterial color="#f43f5e" toneMapped={false} />
                    </mesh>

                    {/* Rotating 3D Product Showcase Turntable on Stage */}
                    <group position={[-0.6, 0.24, -2.0]}>
                      <mesh position={[0, 0.45, 0]}>
                        <cylinderGeometry args={[0.55, 0.62, 0.9, 16]} />
                        <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.25} />
                      </mesh>
                      <group ref={stageTurntableRef} position={[0, 1.18, 0]}>
                        <mesh>
                          <boxGeometry args={[0.45, 0.45, 0.45]} />
                          <meshStandardMaterial color="#f43f5e" emissive="#fb7185" emissiveIntensity={0.6} metalness={0.4} roughness={0.2} />
                        </mesh>
                      </group>
                    </group>

                    {/* Glowing ON AIR Neon Bar above Stage */}
                    <mesh position={[4.8, 3.45, 0]} rotation={[0, -Math.PI / 2, 0]}>
                      <boxGeometry args={[2.8, 0.26, 0.12]} />
                      <meshBasicMaterial color="#ef4444" toneMapped={false} />
                    </mesh>

                    {/* Overhead Aluminum Studio Lighting Truss + 4 Stage Spotlights */}
                    <group position={[0, 3.55, 0]}>
                      <mesh>
                        <boxGeometry args={[0.14, 0.14, 8.6]} />
                        <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.25} />
                      </mesh>
                      {[-3.2, -1.1, 1.1, 3.2].map((tz, ti) => (
                        <group key={`truss-spot-${ti}`} position={[0, -0.18, tz]}>
                          <mesh>
                            <cylinderGeometry args={[0.12, 0.16, 0.24, 10]} />
                            <meshStandardMaterial color="#0f172a" metalness={0.7} />
                          </mesh>
                          <mesh position={[0, -0.13, 0]} rotation={[Math.PI / 2, 0, 0]}>
                            <circleGeometry args={[0.13, 10]} />
                            <meshBasicMaterial color={ti % 2 === 0 ? '#fef08a' : '#f472b6'} toneMapped={false} />
                          </mesh>
                        </group>
                      ))}
                    </group>

                    {/* Curved 3-Panel Virtual Production LED Backdrop Wall */}
                    {[-1, 0, 1].map((bi) => (
                      <group
                        key={`vp-${bi}`}
                        position={[5.4 - Math.abs(bi) * 0.45, 1.75, bi * 3.1]}
                        rotation={[0, -Math.PI / 2 + bi * 0.22, 0]}
                      >
                        <mesh castShadow>
                          <boxGeometry args={[3.05, 3.0, 0.16]} />
                          <meshStandardMaterial color="#0f172a" />
                        </mesh>
                        <mesh position={[0, 0, 0.1]}>
                          <planeGeometry args={[2.9, 2.78]} />
                          <meshBasicMaterial map={textures.studioBackdropTex} toneMapped={false} />
                        </mesh>
                      </group>
                    ))}

                    {/* Host Desk + Podcast Boom-Arm Microphone */}
                    <mesh position={[1.1, 0.78, 0]} castShadow>
                      <boxGeometry args={[1.25, 0.1, 2.4]} />
                      <meshStandardMaterial color="#f8fafc" roughness={0.25} />
                    </mesh>
                    <mesh position={[1.1, 0.45, 0]}>
                      <boxGeometry args={[0.9, 0.62, 1.9]} />
                      <meshStandardMaterial color="#0f172a" />
                    </mesh>
                    {/* Boom Arm + Condenser Mic */}
                    <mesh position={[1.1, 1.1, 0.55]} rotation={[0.35, 0, 0.25]}>
                      <cylinderGeometry args={[0.025, 0.025, 0.65, 8]} />
                      <meshStandardMaterial color="#334155" metalness={0.7} />
                    </mesh>
                    <mesh position={[0.95, 1.36, 0.35]}>
                      <capsuleGeometry args={[0.06, 0.12, 6, 10]} />
                      <meshStandardMaterial color="#0f172a" metalness={0.6} />
                    </mesh>

                    {/* 2 Tripod Softbox Lights */}
                    {[-3.4, 3.4].map((sz, si) => (
                      <group key={`sbox-${si}`} position={[-2.2, 0, sz]} rotation={[0, si === 0 ? 0.55 : -0.55, 0]}>
                        <mesh position={[0, 1.05, 0]}>
                          <cylinderGeometry args={[0.035, 0.05, 2.1, 8]} />
                          <meshStandardMaterial color="#0f172a" />
                        </mesh>
                        <mesh position={[0, 2.15, 0]}>
                          <boxGeometry args={[0.32, 0.85, 0.85]} />
                          <meshStandardMaterial color="#1e293b" />
                        </mesh>
                        <mesh position={[0.18, 2.15, 0]} rotation={[0, Math.PI / 2, 0]}>
                          <planeGeometry args={[0.76, 0.76]} />
                          <meshBasicMaterial color="#fffbeb" toneMapped={false} />
                        </mesh>
                      </group>
                    ))}

                    {/* Ring Light + Phone Holder + Cinema Camera on Tripod */}
                    <group position={[-3.3, 0, -0.7]}>
                      <mesh position={[0, 1.0, 0]}>
                        <cylinderGeometry args={[0.03, 0.04, 2.0, 8]} />
                        <meshStandardMaterial color="#1e293b" />
                      </mesh>
                      <mesh position={[0, 2.05, 0]} rotation={[0, Math.PI / 2, 0]}>
                        <torusGeometry args={[0.52, 0.05, 8, 24]} />
                        <meshBasicMaterial color="#fef08a" toneMapped={false} />
                      </mesh>
                      {/* Phone Holder inside Ring */}
                      <mesh position={[0.04, 2.02, 0]}>
                        <boxGeometry args={[0.03, 0.22, 0.12]} />
                        <meshStandardMaterial color="#0f172a" emissive="#38bdf8" emissiveIntensity={0.6} />
                      </mesh>
                    </group>
                    <group position={[-3.2, 0, 1.0]}>
                      <mesh position={[0, 0.72, 0]}>
                        <cylinderGeometry args={[0.04, 0.22, 1.44, 8]} />
                        <meshStandardMaterial color="#1e293b" />
                      </mesh>
                      <mesh position={[0, 1.5, 0]} castShadow>
                        <boxGeometry args={[0.48, 0.28, 0.3]} />
                        <meshStandardMaterial color="#0f172a" />
                      </mesh>
                      <mesh position={[0.3, 1.5, 0]} rotation={[0, 0, Math.PI / 2]}>
                        <cylinderGeometry args={[0.09, 0.11, 0.24, 12]} />
                        <meshStandardMaterial color="#475569" metalness={0.75} />
                      </mesh>
                    </group>
                  </group>

                  {/* SE Creative & Editing Zone: Wood-Glass Round Table + Product Showcase Shelf + Dual-Monitor Editing Desk */}
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[10.5, 0.038, 10.5]} receiveShadow>
                    <circleGeometry args={[3.9, 28]} />
                    <meshStandardMaterial map={textures.modernCarpetFloor} color="#fbcfe8" roughness={0.85} />
                  </mesh>
                  <group position={[10.5, 0, 10.5]}>
                    {/* Round Wood-and-Glass Creative Meeting Table */}
                    <mesh position={[0, 0.74, 0]} castShadow>
                      <cylinderGeometry args={[1.62, 1.62, 0.08, 28]} />
                      <meshStandardMaterial color="#d9b99b" roughness={0.32} />
                    </mesh>
                    <mesh position={[0, 0.79, 0]}>
                      <cylinderGeometry args={[1.18, 1.18, 0.03, 28]} />
                      <meshStandardMaterial color="#bae6fd" transparent opacity={0.45} roughness={0.08} />
                    </mesh>
                    <mesh position={[0, 0.37, 0]}>
                      <cylinderGeometry args={[0.16, 0.55, 0.72, 16]} />
                      <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.25} />
                    </mesh>
                  </group>

                  {/* Product Review Showcase Shelf (East Wall SE) */}
                  <MultiTierCabinet
                    position={[29.8, 0, 11.2]}
                    rotY={-Math.PI / 2}
                    width={5.6}
                    frameColor="#1e293b"
                    glowColor="#f43f5e"
                  />

                  {/* Dual-Monitor Video Editing Desk + Studio Monitor Speakers */}
                  <MonitorDesk
                    position={[24.2, 0, 11.2]}
                    rotY={0}
                    width={3.2}
                    screenTex={textures.moodboard}
                    accent="#f43f5e"
                    triple={false}
                  />
                  {/* Studio Monitor Speakers Left & Right + Live 8-Bar Neon Audio Equalizer Wall */}
                  {[-1.35, 1.35].map((sx, si) => (
                    <group key={`spk-${si}`} position={[24.2 + sx, 0.96, 11.0]}>
                      <mesh castShadow>
                        <boxGeometry args={[0.26, 0.38, 0.28]} />
                        <meshStandardMaterial color="#0f172a" roughness={0.4} />
                      </mesh>
                      <mesh position={[0, -0.05, 0.15]}>
                        <circleGeometry args={[0.08, 12]} />
                        <meshStandardMaterial color="#fbbf24" metalness={0.4} />
                      </mesh>
                    </group>
                  ))}
                  <group position={[24.2, 1.52, 10.6]}>
                    <mesh position={[0, 0.36, -0.06]}>
                      <boxGeometry args={[2.5, 0.82, 0.06]} />
                      <meshStandardMaterial color="#0f172a" roughness={0.3} />
                    </mesh>
                    {['#ec4899', '#f43f5e', '#fb7185', '#f59e0b', '#38bdf8', '#818cf8', '#a855f7', '#ec4899'].map(
                      (col, ei) => (
                        <mesh
                          key={`eq-${ei}`}
                          ref={(el) => {
                            eqBarRefs.current[ei] = el;
                          }}
                          position={[-0.98 + ei * 0.28, 0.28, 0]}
                        >
                          <boxGeometry args={[0.16, 0.56, 0.05]} />
                          <meshBasicMaterial color={col} toneMapped={false} />
                        </mesh>
                      )
                    )}
                  </group>

                  <InstancedModernChairs items={FLOOR3_CHAIRS} />
                  <InstancedPlantPots positions={FLOOR3_PLANTS} scale={1.0} />

                  {/* === EXTRA RICH FLOOR 3 ROOM FURNISHINGS === */}
                  {/* NW Cloud NOC: North Telemetry Patch Cabinets + 24/7 Ops Espresso Bar */}
                  <MultiTierCabinet position={[-24.0, 0, -18.2]} rotY={0} width={5.2} frameColor="#1e293b" glowColor="#6366f1" />
                  <MultiTierCabinet position={[-6.4, 0, -18.2]} rotY={0} width={4.2} frameColor="#1e293b" glowColor="#38bdf8" />
                  <group position={[-6.0, 0, -6.2]}>
                    <mesh position={[0, 0.48, 0]}>
                      <boxGeometry args={[2.6, 0.96, 0.9]} />
                      <meshStandardMaterial color="#1e293b" roughness={0.35} />
                    </mesh>
                    <mesh position={[0, 0.98, 0]}>
                      <boxGeometry args={[2.72, 0.06, 0.98]} />
                      <meshStandardMaterial color="#e2e8f0" roughness={0.2} />
                    </mesh>
                    <mesh position={[-0.6, 1.24, 0]}>
                      <boxGeometry args={[0.52, 0.45, 0.46]} />
                      <meshStandardMaterial color="#94a3b8" metalness={0.8} />
                    </mesh>
                  </group>

                  {/* SW Server Farm: 2 Industrial CRAC Precision Cooling Units + Diagnostic Cart + Battery UPS */}
                  {[7.2, 13.2].map((cz, ci) => (
                    <group key={`crac-${ci}`} position={[-30.2, 0, cz]}>
                      <mesh position={[0, 1.15, 0]}>
                        <boxGeometry args={[1.25, 2.3, 2.6]} />
                        <meshStandardMaterial color="#e2e8f0" roughness={0.32} metalness={0.35} />
                      </mesh>
                      <mesh position={[0.64, 1.65, 0]}>
                        <boxGeometry args={[0.04, 0.55, 1.8]} />
                        <meshStandardMaterial color="#0f172a" />
                      </mesh>
                      <mesh position={[0.66, 0.72, 0]}>
                        <boxGeometry args={[0.04, 0.14, 1.2]} />
                        <meshBasicMaterial color={crisisActive ? '#ef4444' : '#38bdf8'} toneMapped={false} />
                      </mesh>
                    </group>
                  ))}
                  {/* Diagnostic Rolling Crash-Cart */}
                  <group position={[-14.2, 0, 12.2]}>
                    <mesh position={[0, 0.52, 0]}>
                      <boxGeometry args={[0.85, 0.95, 0.65]} />
                      <meshStandardMaterial color="#334155" metalness={0.6} />
                    </mesh>
                    <mesh position={[0, 1.06, 0]}>
                      <boxGeometry args={[0.55, 0.04, 0.4]} />
                      <meshStandardMaterial color="#cbd5e1" metalness={0.8} />
                    </mesh>
                    <mesh position={[0, 1.22, -0.18]} rotation={[0.25, 0, 0]}>
                      <boxGeometry args={[0.52, 0.34, 0.03]} />
                      <meshStandardMaterial color="#0f172a" emissive="#6366f1" emissiveIntensity={0.65} />
                    </mesh>
                  </group>
                  <MultiTierCabinet position={[-14.5, 0, 18.0]} rotY={Math.PI} width={5.0} frameColor="#0f172a" glowColor="#6366f1" />

                  {/* NE Virtual Stage: Director's Monitor Cart + Hollywood Makeup Vanity & Wardrobe Rack */}
                  <group position={[15.4, 0, -9.5]}>
                    <mesh position={[0, 0.54, 0]}>
                      <boxGeometry args={[0.9, 1.02, 1.8]} />
                      <meshStandardMaterial color="#1e293b" metalness={0.5} />
                    </mesh>
                    <mesh position={[0.1, 1.28, -0.42]}>
                      <boxGeometry args={[0.06, 0.42, 0.72]} />
                      <meshStandardMaterial color="#0f172a" emissive="#f43f5e" emissiveIntensity={0.55} />
                    </mesh>
                    <mesh position={[0.1, 1.28, 0.42]}>
                      <boxGeometry args={[0.06, 0.42, 0.72]} />
                      <meshStandardMaterial color="#0f172a" emissive="#38bdf8" emissiveIntensity={0.55} />
                    </mesh>
                  </group>
                  {/* Hollywood Vanity Mirror Desk (NE Wall) */}
                  <group position={[29.8, 0, -15.6]} rotation={[0, -Math.PI / 2, 0]}>
                    <mesh position={[0, 0.74, 0]}>
                      <boxGeometry args={[3.0, 0.08, 0.85]} />
                      <meshStandardMaterial color="#f8fafc" roughness={0.25} />
                    </mesh>
                    <mesh position={[0, 1.48, -0.36]}>
                      <boxGeometry args={[2.4, 1.3, 0.08]} />
                      <meshStandardMaterial color="#bae6fd" metalness={0.85} roughness={0.12} />
                    </mesh>
                    {[-1.0, -0.5, 0, 0.5, 1.0].map((bx, bi) => (
                      <mesh key={`vanity-b-${bi}`} position={[bx, 2.08, -0.28]}>
                        <sphereGeometry args={[0.06, 8, 8]} />
                        <meshBasicMaterial color="#fef08a" toneMapped={false} />
                      </mesh>
                    ))}
                  </group>

                  {/* SE Media Hub: Acoustic Glass Podcast Booth Corner + Flight Cases & Mini Studio Fridge */}
                  <group position={[6.4, 0, 15.6]}>
                    {/* Acoustic Charcoal Soundproof Booth Base & Foam Wall */}
                    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
                      <planeGeometry args={[4.8, 4.2]} />
                      <meshStandardMaterial color="#1e1b4b" roughness={0.9} />
                    </mesh>
                    <mesh position={[0, 1.45, 2.05]}>
                      <boxGeometry args={[4.8, 2.9, 0.14]} />
                      <meshStandardMaterial color="#1e293b" roughness={0.85} />
                    </mesh>
                    {/* Podcast Broadcast Desk & Dual Mic Arms */}
                    <mesh position={[0, 0.76, 0]}>
                      <boxGeometry args={[1.45, 0.08, 2.1]} />
                      <meshStandardMaterial color="#0f172a" roughness={0.35} />
                    </mesh>
                    <mesh position={[0, 0.38, 0]}>
                      <boxGeometry args={[1.1, 0.74, 1.6]} />
                      <meshStandardMaterial color="#312e81" />
                    </mesh>
                    {[-0.45, 0.45].map((mz, mi) => (
                      <mesh key={`pmic-${mi}`} position={[0, 1.02, mz]}>
                        <cylinderGeometry args={[0.04, 0.05, 0.42, 8]} />
                        <meshStandardMaterial color="#f43f5e" metalness={0.6} />
                      </mesh>
                    ))}
                  </group>
                  {/* Pelican Equipment Cases & Studio Beverage Cooler */}
                  <group position={[28.4, 0, 16.8]}>
                    <mesh position={[0, 0.32, 0]}>
                      <boxGeometry args={[1.2, 0.64, 0.85]} />
                      <meshStandardMaterial color="#0f172a" roughness={0.5} />
                    </mesh>
                    <mesh position={[-1.4, 0.62, 0.2]}>
                      <boxGeometry args={[0.72, 1.24, 0.72]} />
                      <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.25} />
                    </mesh>
                    <mesh position={[-1.4, 0.64, -0.17]}>
                      <planeGeometry args={[0.56, 0.96]} />
                      <meshStandardMaterial color="#38bdf8" transparent opacity={0.35} depthWrite={false} />
                    </mesh>
                  </group>
                </>
              )}

              {/* ================= FLOOR 4: EXECUTIVE BOARDROOM (LEFT) & SKY VIP OBSERVATORY (RIGHT) ================= */}
              {fl.floor === 4 && (
                <>
                  {/* A. LEFT — BOARDROOM: Large Navy-Gold Woven Carpet + Glossy Walnut Long Table + 10 Microphones */}
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-10.6, 0.036, -10.5]} receiveShadow>
                    <planeGeometry args={[12.8, 8.6]} />
                    <meshStandardMaterial color="#1e293b" roughness={0.86} />
                  </mesh>
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-10.6, 0.048, -6.28]}>
                    <planeGeometry args={[12.8, 0.14]} />
                    <meshBasicMaterial color="#f59e0b" />
                  </mesh>
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-10.6, 0.048, -14.72]}>
                    <planeGeometry args={[12.8, 0.14]} />
                    <meshBasicMaterial color="#f59e0b" />
                  </mesh>

                  {/* Glossy Walnut Executive Boardroom Table with Marble Center Inlay & Mini Conference Microphones */}
                  <group position={[-10.6, 0, -10.5]}>
                    <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
                      <boxGeometry args={[9.4, 0.12, 3.1]} />
                      <meshStandardMaterial color="#451a03" roughness={0.18} metalness={0.22} />
                    </mesh>
                    {/* Marble & Gold Center Inlay */}
                    <mesh position={[0, 0.848, 0]}>
                      <boxGeometry args={[8.4, 0.02, 0.72]} />
                      <meshStandardMaterial map={textures.marbleFloor} roughness={0.15} />
                    </mesh>
                    <mesh position={[0, 0.855, 0]}>
                      <boxGeometry args={[8.5, 0.015, 0.06]} />
                      <meshBasicMaterial color="#fbbf24" toneMapped={false} />
                    </mesh>
                    {/* Sculpted Pedestal Bases */}
                    {[-3.0, 0, 3.0].map((bx, bi) => (
                      <mesh key={`bped-${bi}`} position={[bx, 0.39, 0]} castShadow>
                        <boxGeometry args={[1.1, 0.74, 1.5]} />
                        <meshStandardMaterial color="#1c1917" metalness={0.5} roughness={0.3} />
                      </mesh>
                    ))}
                    {/* 10 Mini Gooseneck Conference Microphones */}
                    {[-3.6, -1.8, 0, 1.8, 3.6].map((mx, mi) => (
                      <React.Fragment key={`mic-${mi}`}>
                        <mesh position={[mx, 0.92, -1.05]} rotation={[0.3, 0, 0]}>
                          <cylinderGeometry args={[0.015, 0.02, 0.22, 6]} />
                          <meshStandardMaterial color="#0f172a" metalness={0.8} />
                        </mesh>
                        <mesh position={[mx, 0.92, 1.05]} rotation={[-0.3, 0, 0]}>
                          <cylinderGeometry args={[0.015, 0.02, 0.22, 6]} />
                          <meshStandardMaterial color="#0f172a" metalness={0.8} />
                        </mesh>
                      </React.Fragment>
                    ))}

                    {/* Floating Rotating Golden Global Expansion Hologram Globe above Boardroom Table */}
                    <group ref={boardGlobeRef} position={[0, 1.68, 0]}>
                      <mesh>
                        <sphereGeometry args={[0.58, 16, 12]} />
                        <meshBasicMaterial color="#fbbf24" wireframe toneMapped={false} />
                      </mesh>
                      <mesh rotation={[Math.PI / 2.4, 0, 0]}>
                        <torusGeometry args={[0.85, 0.025, 8, 28]} />
                        <meshBasicMaterial color="#38bdf8" toneMapped={false} />
                      </mesh>
                    </group>

                    {/* Luxury Gold Halo Chandelier suspended above Boardroom Table */}
                    <mesh position={[0, 3.35, 0]} rotation={[Math.PI / 2, 0, 0]}>
                      <torusGeometry args={[2.3, 0.055, 8, 32]} />
                      <meshStandardMaterial color="#fef3c7" emissive="#fbbf24" emissiveIntensity={1.8} toneMapped={false} />
                    </mesh>
                  </group>

                  {/* Giant Executive Shareholder KPI Screen (Clickable -> Opens FINANCE OS) */}
                  <group
                    position={[-30.5, 1.95, -10.2]}
                    rotation={[0, Math.PI / 2, 0]}
                    onClick={(e) => {
                      e.stopPropagation();
                      openBusinessOS('FINANCE');
                    }}
                  >
                    <mesh>
                      <boxGeometry args={[9.8, 2.55, 0.16]} />
                      <meshStandardMaterial color="#0f172a" />
                    </mesh>
                    <mesh position={[0, 0, 0.1]}>
                      <planeGeometry args={[9.3, 2.2]} />
                      <meshBasicMaterial map={textures.boardroomKpiTex} toneMapped={false} />
                    </mesh>
                  </group>

                  {/* SW Investor Suite: LED-Lit Wine & Trophy Cabinet + Luxury Sofa + Sculpted Bonsai Tree */}
                  <MultiTierCabinet
                    position={[-29.8, 0, 10.5]}
                    rotY={Math.PI / 2}
                    width={6.8}
                    frameColor="#451a03"
                    glowColor="#fbbf24"
                  />
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-22.2, 0.038, 10.8]} receiveShadow>
                    <planeGeometry args={[8.5, 7.6]} />
                    <meshStandardMaterial color="#334155" roughness={0.86} />
                  </mesh>
                  <SofaSet
                    position={[-22.2, 0, 10.5]}
                    rotY={Math.PI / 2}
                    fabricColor="#d6d3d1"
                    pillowColors={['#f59e0b', '#1e293b', '#b45309']}
                    lShape={false}
                    tableStyle="marble"
                  />
                  {/* SW Investor Suite: Warm Amber Plasma Executive Fireplace (South Wall) */}
                  <group position={[-22.2, 0, 17.85]}>
                    <mesh position={[0, 0.55, 0]}>
                      <boxGeometry args={[4.4, 1.1, 0.72]} />
                      <meshStandardMaterial color="#1c1917" roughness={0.28} metalness={0.35} />
                    </mesh>
                    <mesh position={[0, 1.12, 0]}>
                      <boxGeometry args={[4.6, 0.08, 0.84]} />
                      <meshStandardMaterial color="#f59e0b" metalness={0.85} roughness={0.2} />
                    </mesh>
                    <mesh position={[0, 0.58, -0.32]}>
                      <boxGeometry args={[3.4, 0.52, 0.14]} />
                      <meshStandardMaterial color="#09090b" />
                    </mesh>
                    {[-1.1, -0.55, 0, 0.55, 1.1].map((fx, fi) => (
                      <mesh
                        key={`flame-${fi}`}
                        ref={(el) => {
                          fireplaceFlameRefs.current[fi] = el;
                        }}
                        position={[fx, 0.54, -0.37]}
                      >
                        <coneGeometry args={[0.16, 0.42, 6]} />
                        <meshBasicMaterial color={fi % 2 === 0 ? '#f59e0b' : '#fb923c'} toneMapped={false} />
                      </mesh>
                    ))}
                  </group>

                  {/* Sculpted Indoor Bonsai Centerpiece neatly positioned in NW Corner */}
                  <group position={[-27.6, 0, -16.6]}>
                    <mesh position={[0, 0.45, 0]} castShadow>
                      <cylinderGeometry args={[0.68, 0.78, 0.9, 16]} />
                      <meshStandardMaterial color="#f8fafc" roughness={0.25} />
                    </mesh>
                    <mesh position={[0, 1.05, 0]} rotation={[0, 0, 0.25]}>
                      <cylinderGeometry args={[0.1, 0.18, 0.85, 8]} />
                      <meshStandardMaterial color="#78350f" roughness={0.85} />
                    </mesh>
                    <mesh position={[-0.25, 1.55, 0]} castShadow>
                      <sphereGeometry args={[0.58, 12, 10]} />
                      <meshStandardMaterial color="#15803d" roughness={0.8} />
                    </mesh>
                    <mesh position={[0.35, 1.38, 0.15]} castShadow>
                      <sphereGeometry args={[0.42, 12, 10]} />
                      <meshStandardMaterial color="#22c55e" roughness={0.8} />
                    </mesh>
                  </group>

                  {/* B. RIGHT — SKY OBSERVATORY & VIP LOUNGE: Curved Marble Sky Bar + 4 Barstools + Warm Backlit Shelves */}
                  <group position={[23.2, 0, -10.5]}>
                    {/* Curved-Segment White Marble Sky Bar Counter */}
                    <mesh position={[0, 0.56, -3.4]} castShadow>
                      <boxGeometry args={[6.8, 1.12, 1.15]} />
                      <meshStandardMaterial map={textures.marbleFloor} roughness={0.18} metalness={0.1} />
                    </mesh>
                    <mesh position={[-3.7, 0.56, -2.6]} rotation={[0, 0.55, 0]} castShadow>
                      <boxGeometry args={[2.1, 1.12, 1.15]} />
                      <meshStandardMaterial map={textures.marbleFloor} roughness={0.18} />
                    </mesh>
                    <mesh position={[3.7, 0.56, -2.6]} rotation={[0, -0.55, 0]} castShadow>
                      <boxGeometry args={[2.1, 1.12, 1.15]} />
                      <meshStandardMaterial map={textures.marbleFloor} roughness={0.18} />
                    </mesh>
                    {/* Warm Under-Counter Architectural LED Glow */}
                    <mesh position={[0, 0.08, -2.78]}>
                      <boxGeometry args={[6.6, 0.08, 0.06]} />
                      <meshBasicMaterial color="#fbbf24" toneMapped={false} />
                    </mesh>
                    {/* Gold Counter Trim */}
                    <mesh position={[0, 1.14, -3.4]}>
                      <boxGeometry args={[6.9, 0.05, 1.24]} />
                      <meshStandardMaterial color="#f59e0b" metalness={0.85} roughness={0.2} />
                    </mesh>
                    {/* Illuminated Sky Bar Champagne & Golden Trophy Display */}
                    <group position={[0, 1.18, -3.4]}>
                      {[-1.8, -1.45, 1.45, 1.8].map((gx, gi) => (
                        <mesh key={`champ-${gi}`} position={[gx, 0.18, 0]}>
                          <cylinderGeometry args={[0.055, 0.07, 0.34, 10]} />
                          <meshStandardMaterial
                            color={gi % 2 === 0 ? '#fbbf24' : '#38bdf8'}
                            emissive={gi % 2 === 0 ? '#f59e0b' : '#0ea5e9'}
                            emissiveIntensity={0.65}
                            metalness={0.5}
                            roughness={0.18}
                          />
                        </mesh>
                      ))}
                      {/* Centerpiece Golden Enterprise Award Cup */}
                      <mesh position={[0, 0.24, 0]}>
                        <cylinderGeometry args={[0.16, 0.08, 0.36, 12]} />
                        <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.55} metalness={0.9} roughness={0.15} />
                      </mesh>
                    </group>
                    {/* 4 Sleek High Barstools (Chrome Footrest + Leather Cushion) */}
                    {[-2.4, -0.8, 0.8, 2.4].map((bx, bi) => (
                      <group key={`barstool-${bi}`} position={[bx, 0, -1.85]}>
                        <mesh position={[0, 0.38, 0]}>
                          <cylinderGeometry args={[0.04, 0.24, 0.76, 12]} />
                          <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.18} />
                        </mesh>
                        <mesh position={[0, 0.78, 0]} castShadow>
                          <cylinderGeometry args={[0.25, 0.23, 0.1, 16]} />
                          <meshStandardMaterial color="#d97706" roughness={0.45} />
                        </mesh>
                        <mesh position={[0, 0.94, 0.2]}>
                          <boxGeometry args={[0.42, 0.24, 0.06]} />
                          <meshStandardMaterial color="#d97706" roughness={0.45} />
                        </mesh>
                      </group>
                    ))}
                    {/* Warm Backlit Bar Display Cabinet behind Bar */}
                    <MultiTierCabinet
                      position={[0, 0, -6.2]}
                      rotY={0}
                      width={6.4}
                      frameColor="#1e1b4b"
                      glowColor="#fef08a"
                    />
                  </group>

                  {/* SE Sky VIP Sofa Lounge (Cream-Warm Carpet + Luxury Cream SofaSet + Marble Coffee Table + Sky Telescope) */}
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[10.8, 0.038, 11.2]} receiveShadow>
                    <planeGeometry args={[10.4, 9.2]} />
                    <meshStandardMaterial color="#fef3c7" roughness={0.88} />
                  </mesh>
                  <SofaSet
                    position={[10.5, 0, 11.2]}
                    rotY={0}
                    fabricColor="#e7e5e4"
                    pillowColors={['#f59e0b', '#ec4899', '#38bdf8']}
                    lShape
                    tableStyle="marble"
                  />
                  {/* Sky Observatory Astronomical Telescope pointed out panoramic skyline glass */}
                  <SkyTelescope position={[26.5, 0, 15.2]} rotY={0.65} />

                  {/* Indoor Zen Waterfall Feature Wall along East Panoramic Corner (X = 30.8, Z = 10.5) */}
                  <group
                    position={[30.7, 0, 10.5]}
                    rotation={[0, -Math.PI / 2, 0]}
                    onClick={(e) => {
                      e.stopPropagation();
                      openBusinessOS('SALES');
                    }}
                  >
                    <mesh position={[0, 1.5, -0.18]}>
                      <boxGeometry args={[5.2, 3.0, 0.22]} />
                      <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.4} />
                    </mesh>
                    <mesh position={[0, 1.5, -0.04]}>
                      <planeGeometry args={[4.7, 2.65]} />
                      <meshStandardMaterial
                        color="#0ea5e9"
                        emissive="#38bdf8"
                        emissiveIntensity={isNightOrSunset ? 0.95 : 0.45}
                        roughness={0.12}
                        metalness={0.35}
                      />
                    </mesh>
                    <mesh position={[0, 0.16, 0.28]}>
                      <boxGeometry args={[5.3, 0.32, 0.85]} />
                      <meshStandardMaterial color="#334155" roughness={0.5} />
                    </mesh>
                  </group>

                  <InstancedModernChairs items={FLOOR4_CHAIRS} />
                  <InstancedPlantPots positions={FLOOR4_PLANTS} scale={1.15} />

                  {/* === EXTRA RICH FLOOR 4 PENTHOUSE & SKY VIP FURNISHINGS === */}
                  {/* NW Boardroom: Luxury Walnut Refreshment Sideboard + Framed Modern Art + Brass Floor Lamps */}
                  <group position={[-10.6, 0, -18.0]}>
                    <mesh position={[0, 0.48, 0]}>
                      <boxGeometry args={[7.4, 0.96, 0.92]} />
                      <meshStandardMaterial color="#451a03" roughness={0.25} metalness={0.2} />
                    </mesh>
                    <mesh position={[0, 0.99, 0]}>
                      <boxGeometry args={[7.55, 0.06, 1.02]} />
                      <meshStandardMaterial map={textures.marbleFloor} roughness={0.18} />
                    </mesh>
                    {/* Silver Espresso Urn & Crystal Decanters */}
                    <mesh position={[-2.2, 1.28, 0]}>
                      <cylinderGeometry args={[0.2, 0.22, 0.52, 12]} />
                      <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.15} />
                    </mesh>
                    <mesh position={[2.2, 1.24, 0]}>
                      <cylinderGeometry args={[0.16, 0.2, 0.44, 12]} />
                      <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.18} />
                    </mesh>
                  </group>
                  {/* Warm Brass Executive Standing Floor Lamps (NW & SE) */}
                  {[[-16.4, -17.4], [-4.8, -17.4], [6.4, 16.8], [28.4, 16.8]].map(([lx, lz], li) => (
                    <group key={`f4-lamp-${li}`} position={[lx, 0, lz]}>
                      <mesh position={[0, 1.0, 0]}>
                        <cylinderGeometry args={[0.03, 0.05, 2.0, 8]} />
                        <meshStandardMaterial color="#f59e0b" metalness={0.85} roughness={0.2} />
                      </mesh>
                      <mesh position={[0, 2.05, 0]}>
                        <cylinderGeometry args={[0.24, 0.34, 0.38, 12]} />
                        <meshStandardMaterial color="#fef3c7" emissive="#fbbf24" emissiveIntensity={isNightOrSunset ? 1.65 : 0.45} />
                      </mesh>
                    </group>
                  ))}

                  {/* SW Investor Suite: Private 4-Seat Marble Deal-Closing Table + Golden Sculpture Pedestal + Wine Cart */}
                  <group position={[-14.8, 0, 14.5]}>
                    <mesh position={[0, 0.76, 0]}>
                      <cylinderGeometry args={[1.45, 1.45, 0.09, 26]} />
                      <meshStandardMaterial map={textures.marbleFloor} roughness={0.16} metalness={0.15} />
                    </mesh>
                    <mesh position={[0, 0.38, 0]}>
                      <cylinderGeometry args={[0.22, 0.56, 0.74, 16]} />
                      <meshStandardMaterial color="#78350f" metalness={0.35} roughness={0.28} />
                    </mesh>
                    {/* Glowing Gold Table Lantern */}
                    <mesh position={[0, 0.96, 0]}>
                      <cylinderGeometry args={[0.12, 0.14, 0.32, 12]} />
                      <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={1.2} />
                    </mesh>
                  </group>
                  {/* Golden Sculpture Pedestal */}
                  <group position={[-5.2, 0, 6.2]}>
                    <mesh position={[0, 0.58, 0]}>
                      <boxGeometry args={[0.85, 1.16, 0.85]} />
                      <meshStandardMaterial color="#0f172a" roughness={0.25} metalness={0.45} />
                    </mesh>
                    <mesh position={[0, 1.52, 0]} rotation={[0.4, 0.6, 0.2]}>
                      <torusGeometry args={[0.32, 0.06, 10, 20]} />
                      <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.15} />
                    </mesh>
                  </group>

                  {/* NE Sky Observatory: Luxury Glossy Black Baby Grand Piano + 3 Cocktail Bistro Tables */}
                  <group position={[27.8, 0, -15.6]} rotation={[0, -0.55, 0]}>
                    {/* Piano Body */}
                    <mesh position={[0, 0.82, 0]}>
                      <boxGeometry args={[2.1, 0.28, 2.4]} />
                      <meshStandardMaterial color="#09090b" roughness={0.12} metalness={0.6} />
                    </mesh>
                    {/* Angled Open Piano Lid */}
                    <mesh position={[0.18, 1.24, -0.15]} rotation={[0, 0, -0.35]}>
                      <boxGeometry args={[1.9, 0.06, 2.2]} />
                      <meshStandardMaterial color="#09090b" roughness={0.1} metalness={0.65} />
                    </mesh>
                    {/* Ivory Keyboard Strip */}
                    <mesh position={[0, 0.78, 1.18]}>
                      <boxGeometry args={[1.85, 0.08, 0.32]} />
                      <meshStandardMaterial color="#f8fafc" roughness={0.2} />
                    </mesh>
                    {/* 3 Tapered Legs + Piano Bench */}
                    {[[-0.85, 0.9], [0.85, 0.9], [0, -1.0]].map(([px, pz], pi) => (
                      <mesh key={`pleg-${pi}`} position={[px, 0.38, pz]}>
                        <cylinderGeometry args={[0.06, 0.04, 0.76, 8]} />
                        <meshStandardMaterial color="#09090b" metalness={0.6} />
                      </mesh>
                    ))}
                    <mesh position={[0, 0.48, 1.85]}>
                      <boxGeometry args={[1.05, 0.14, 0.45]} />
                      <meshStandardMaterial color="#451a03" roughness={0.4} />
                    </mesh>
                    <mesh position={[0, 0.24, 1.85]}>
                      <boxGeometry args={[0.92, 0.46, 0.36]} />
                      <meshStandardMaterial color="#09090b" />
                    </mesh>
                  </group>
                  {/* 3 Illuminated High Cocktail Bistro Tables */}
                  {[[15.2, -12.2], [15.2, -6.2], [24.5, -5.8]].map(([tx, tz], ti) => (
                    <group key={`bistro-${ti}`} position={[tx, 0, tz]}>
                      <mesh position={[0, 0.52, 0]}>
                        <cylinderGeometry args={[0.05, 0.32, 1.04, 12]} />
                        <meshStandardMaterial color="#f59e0b" metalness={0.85} roughness={0.2} />
                      </mesh>
                      <mesh position={[0, 1.06, 0]}>
                        <cylinderGeometry args={[0.62, 0.62, 0.06, 20]} />
                        <meshStandardMaterial map={textures.marbleFloor} roughness={0.18} />
                      </mesh>
                      <mesh position={[0, 1.2, 0]}>
                        <cylinderGeometry args={[0.08, 0.1, 0.22, 10]} />
                        <meshBasicMaterial color="#fef08a" toneMapped={false} />
                      </mesh>
                    </group>
                  ))}

                  {/* SE Sky VIP Lounge: 2 Panoramic Window Chaise Loungers + Corporate Awards Vitrine */}
                  {[16.8, 21.8].map((cx, ci) => (
                    <group key={`chaise-${ci}`} position={[cx, 0, 16.8]}>
                      <mesh position={[0, 0.34, 0]}>
                        <boxGeometry args={[1.05, 0.26, 2.1]} />
                        <meshStandardMaterial color="#f5f5f4" roughness={0.5} />
                      </mesh>
                      <mesh position={[0, 0.62, -0.78]} rotation={[0.45, 0, 0]}>
                        <boxGeometry args={[1.02, 0.56, 0.2]} />
                        <meshStandardMaterial color="#f5f5f4" roughness={0.5} />
                      </mesh>
                      <mesh position={[0, 0.52, -0.58]}>
                        <boxGeometry args={[0.72, 0.18, 0.26]} />
                        <meshStandardMaterial color={ci === 0 ? '#f59e0b' : '#ec4899'} roughness={0.6} />
                      </mesh>
                    </group>
                  ))}
                  {/* Illuminated Corporate Awards Glass Vitrine */}
                  <group position={[28.5, 0, 5.8]}>
                    <mesh position={[0, 0.45, 0]}>
                      <boxGeometry args={[1.6, 0.9, 0.85]} />
                      <meshStandardMaterial color="#1e1b4b" roughness={0.3} />
                    </mesh>
                    <mesh position={[0, 1.45, 0]}>
                      <boxGeometry args={[1.55, 1.1, 0.8]} />
                      <meshStandardMaterial color="#bae6fd" transparent opacity={0.28} depthWrite={false} roughness={0.12} />
                    </mesh>
                    <mesh position={[0, 1.25, 0]}>
                      <cylinderGeometry args={[0.18, 0.1, 0.45, 12]} />
                      <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.7} metalness={0.9} />
                    </mesh>
                  </group>
                </>
              )}

              {/* SMART LOD LABELS */}
              {!hide3DLabels && activeFloor === 0 && (
                <Html position={[-33.4, 2.1, 14]} center distanceFactor={52} zIndexRange={[1, 10]}>
                  <button
                    onClick={() => setActiveFloor(fl.floor)}
                    style={{ borderColor: `${fl.accent}88` }}
                    className="px-2.5 py-1 rounded-full bg-slate-950/82 hover:bg-cyan-400 hover:text-slate-950 border text-white text-[10px] font-extrabold whitespace-nowrap shadow-xl backdrop-blur-md flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: fl.accent }} />
                    {fl.shortLabel}
                  </button>
                </Html>
              )}

              {!hide3DLabels && activeFloor === fl.floor && (
                <>
                  <Html position={[zL.center.x, 3.2, zL.center.z]} center distanceFactor={38} zIndexRange={[1, 10]}>
                    <button
                      onClick={() => (zL.moduleKey ? openBusinessOS(zL.moduleKey) : setFocusZone(zL.id))}
                      className="px-3 py-1 rounded-full bg-slate-950/88 hover:bg-slate-900 border border-white/25 text-white text-[10px] font-extrabold whitespace-nowrap shadow-xl flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: zL.color }} />
                      {zL.name}
                    </button>
                  </Html>
                  <Html position={[zR.center.x, 3.2, zR.center.z]} center distanceFactor={38} zIndexRange={[1, 10]}>
                    <button
                      onClick={() => (zR.moduleKey ? openBusinessOS(zR.moduleKey) : setFocusZone(zR.id))}
                      className="px-3 py-1 rounded-full bg-slate-950/88 hover:bg-slate-900 border border-white/25 text-white text-[10px] font-extrabold whitespace-nowrap shadow-xl flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: zR.color }} />
                      {zR.name}
                    </button>
                  </Html>
                </>
              )}
            </group>
          );
        })}

        {/* ================= ROOFTOP SKY-DECK (Y = 17.6): ULTRA-LUXURY HELIPAD, INFINITY POOL CABANA, OBSERVATORY DOME & SKY BAR ================= */}
        {activeFloor === 0 && (
          <group ref={rooftopGroupRef} position={[0, FLOOR_HEIGHT * 4, 0]}>
            {/* Clean Matte Architectural Concrete Roof Slab */}
            <mesh position={[0, -0.04, 0]} receiveShadow>
              <boxGeometry args={[64.6, 0.34, 40.5]} />
              <meshStandardMaterial color="#37404c" roughness={0.78} metalness={0.16} />
            </mesh>
            {/* Dark Charcoal Steel Roof Parapet Perimeter Wall + Frameless Glass Sky-Guardrail + Glowing Cyan/Gold Crown Trim */}
            <mesh position={[0, 0.42, 20.12]}>
              <boxGeometry args={[64.8, 0.68, 0.32]} />
              <meshStandardMaterial color="#181f29" metalness={0.65} roughness={0.32} />
            </mesh>
            <mesh position={[0, 0.42, -20.12]}>
              <boxGeometry args={[64.8, 0.68, 0.32]} />
              <meshStandardMaterial color="#181f29" metalness={0.65} roughness={0.32} />
            </mesh>
            <mesh position={[-32.18, 0.42, 0]}>
              <boxGeometry args={[0.32, 0.68, 40.5]} />
              <meshStandardMaterial color="#181f29" metalness={0.65} roughness={0.32} />
            </mesh>
            <mesh position={[32.18, 0.42, 0]}>
              <boxGeometry args={[0.32, 0.68, 40.5]} />
              <meshStandardMaterial color="#181f29" metalness={0.65} roughness={0.32} />
            </mesh>
            {/* Sleek Panoramic Glass Sky-Guardrail above Parapet */}
            <mesh position={[0, 1.12, 20.12]}>
              <boxGeometry args={[64.4, 0.72, 0.08]} />
              <meshStandardMaterial color="#bae6fd" transparent opacity={0.22} depthWrite={false} roughness={0.1} />
            </mesh>
            <mesh position={[0, 1.12, -20.12]}>
              <boxGeometry args={[64.4, 0.72, 0.08]} />
              <meshStandardMaterial color="#bae6fd" transparent opacity={0.22} depthWrite={false} roughness={0.1} />
            </mesh>
            <mesh position={[-32.18, 1.12, 0]}>
              <boxGeometry args={[0.08, 0.72, 40.1]} />
              <meshStandardMaterial color="#bae6fd" transparent opacity={0.22} depthWrite={false} roughness={0.1} />
            </mesh>
            <mesh position={[32.18, 1.12, 0]}>
              <boxGeometry args={[0.08, 0.72, 40.1]} />
              <meshStandardMaterial color="#bae6fd" transparent opacity={0.22} depthWrite={false} roughness={0.1} />
            </mesh>
            {/* Glowing Cyan/Gold Perimeter Architectural Crown LED Strips */}
            <mesh position={[0, 0.78, 20.24]}>
              <boxGeometry args={[64.6, 0.07, 0.08]} />
              <meshBasicMaterial color="#38bdf8" toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.78, -20.24]}>
              <boxGeometry args={[64.6, 0.07, 0.08]} />
              <meshBasicMaterial color="#38bdf8" toneMapped={false} />
            </mesh>
            <mesh position={[-32.28, 0.78, 0]}>
              <boxGeometry args={[0.08, 0.07, 40.3]} />
              <meshBasicMaterial color="#fbbf24" toneMapped={false} />
            </mesh>
            <mesh position={[32.28, 0.78, 0]}>
              <boxGeometry args={[0.08, 0.07, 40.3]} />
              <meshBasicMaterial color="#fbbf24" toneMapped={false} />
            </mesh>

            {/* Illuminated Granite Sky-Deck Cross Walkways connecting Penthouse, Observatory, Pool, Helipad & Sky Bar */}
            <group position={[0, 0.15, 0]}>
              <mesh position={[0, 0, -5.8]}>
                <boxGeometry args={[3.4, 0.06, 9.2]} />
                <meshStandardMaterial map={textures.sidewalkTile} roughness={0.58} />
              </mesh>
              <mesh position={[0, 0, 2.5]}>
                <boxGeometry args={[38, 0.05, 2.6]} />
                <meshStandardMaterial map={textures.sidewalkTile} roughness={0.6} />
              </mesh>
              {/* Warm Gold LED Walkway Trim Borders */}
              <mesh position={[0, 0.035, 1.22]}>
                <boxGeometry args={[37.8, 0.025, 0.08]} />
                <meshBasicMaterial color="#fbbf24" toneMapped={false} />
              </mesh>
              <mesh position={[0, 0.035, 3.78]}>
                <boxGeometry args={[37.8, 0.025, 0.08]} />
                <meshBasicMaterial color="#fbbf24" toneMapped={false} />
              </mesh>
            </group>

            {/* Flush Minimalist Architectural Fascia Sign "CLAW3D CORP" integrated into Roof Parapet */}
            <group position={[0, 0.22, 20.32]}>
              <mesh position={[0, 0, -0.05]}>
                <boxGeometry args={[14.2, 1.55, 0.14]} />
                <meshStandardMaterial color="#1b2027" metalness={0.65} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0, 0.04]}>
                <planeGeometry args={[13.6, 1.42]} />
                <meshBasicMaterial map={roofCrownTex} toneMapped={false} />
              </mesh>
            </group>

            {/* Central Glass Elevator Penthouse Arrival Pavilion (X=0, Z=0 — connects Dual Elevators directly to Rooftop!) */}
            <group position={[0, 0.14, 0]}>
              <mesh position={[0, 1.55, 0]}>
                <boxGeometry args={[5.6, 3.05, 4.0]} />
                <meshStandardMaterial color="#bae6fd" transparent opacity={0.28} depthWrite={false} roughness={0.12} />
              </mesh>
              <mesh position={[0, 3.12, 0]}>
                <boxGeometry args={[6.2, 0.24, 4.6]} />
                <meshStandardMaterial color="#151b24" metalness={0.75} roughness={0.22} />
              </mesh>
              {/* Glowing Cyan Skylight Crown Trim on Penthouse Roof */}
              <mesh position={[0, 3.25, 2.28]}>
                <boxGeometry args={[6.1, 0.07, 0.07]} />
                <meshBasicMaterial color="#38bdf8" toneMapped={false} />
              </mesh>
              <mesh position={[0, 3.25, -2.28]}>
                <boxGeometry args={[6.1, 0.07, 0.07]} />
                <meshBasicMaterial color="#38bdf8" toneMapped={false} />
              </mesh>
              {[[-2.75, -1.95], [2.75, -1.95], [-2.75, 1.95], [2.75, 1.95]].map(([px, pz], pi) => (
                <mesh key={`pent-p-${pi}`} position={[px, 1.55, pz]}>
                  <boxGeometry args={[0.18, 3.1, 0.18]} />
                  <meshStandardMaterial color="#1d232b" metalness={0.78} />
                </mesh>
              ))}
              {/* Twin Sculpted Designer Planter Trees flanking Penthouse Exit */}
              {[-3.4, 3.4].map((tx, ti) => (
                <group key={`pent-tree-${ti}`} position={[tx, 0, 2.4]}>
                  <mesh position={[0, 0.36, 0]}>
                    <cylinderGeometry args={[0.42, 0.34, 0.72, 12]} />
                    <meshStandardMaterial color="#f8fafc" roughness={0.35} />
                  </mesh>
                  <mesh position={[0, 1.05, 0]}>
                    <cylinderGeometry args={[0.08, 0.1, 0.8, 8]} />
                    <meshStandardMaterial color="#78350f" roughness={0.8} />
                  </mesh>
                  <mesh position={[0, 1.65, 0]}>
                    <sphereGeometry args={[0.68, 12, 10]} />
                    <meshStandardMaterial color="#22c55e" roughness={0.75} />
                  </mesh>
                </group>
              ))}
              {/* Rooftop Elevator Exit Canopy Walkway */}
              <mesh position={[0, 0.04, 4.4]}>
                <boxGeometry args={[5.2, 0.08, 5.2]} />
                <meshStandardMaterial map={textures.sidewalkTile} roughness={0.62} />
              </mesh>
            </group>

            {/* NEW HERO CENTERPIECE: NORTH-CENTER GLASS SKY OBSERVATORY & ROTATING HOLOGRAM GLOBE (X=0, Z=-12.2) */}
            <group position={[0, 0.14, -12.2]}>
              {/* Stepped White Marble & Obsidian Circular Plinth */}
              <mesh position={[0, 0.16, 0]}>
                <cylinderGeometry args={[5.4, 5.7, 0.32, 32]} />
                <meshStandardMaterial map={textures.marbleFloor} roughness={0.24} metalness={0.18} />
              </mesh>
              <mesh position={[0, 0.35, 0]}>
                <cylinderGeometry args={[4.4, 4.6, 0.14, 28]} />
                <meshStandardMaterial color="#0f172a" roughness={0.3} metalness={0.45} />
              </mesh>
              {/* Glowing Cyan Plinth Perimeter Halo */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.34, 0]}>
                <ringGeometry args={[5.12, 5.38, 36]} />
                <meshBasicMaterial color="#38bdf8" toneMapped={false} />
              </mesh>
              {/* 4 Curved Glass/Chrome Geodesic Arch Ribs & Crown Halo */}
              {[0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].map((ang, ai) => (
                <group key={`obs-arch-${ai}`} rotation={[0, ang, 0]}>
                  <mesh position={[4.1, 1.9, 0]} rotation={[0, 0, 0.24]}>
                    <boxGeometry args={[0.16, 3.6, 0.16]} />
                    <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.18} />
                  </mesh>
                  <mesh position={[2.2, 3.9, 0]} rotation={[0, 0, 1.05]}>
                    <boxGeometry args={[0.14, 3.2, 0.14]} />
                    <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.18} />
                  </mesh>
                </group>
              ))}
              {/* Overhead Illuminated Observatory Crown Ring */}
              <mesh position={[0, 4.65, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[1.65, 0.08, 10, 32]} />
                <meshBasicMaterial color="#fbbf24" toneMapped={false} />
              </mesh>
              {/* Central Hologram Pedestal + Rotating Golden/Cyan Corporate Globe */}
              <mesh position={[0, 0.72, 0]}>
                <cylinderGeometry args={[0.85, 1.05, 0.65, 18]} />
                <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.24} />
              </mesh>
              <group ref={rooftopGlobeRef} position={[0, 2.05, 0]}>
                <mesh>
                  <sphereGeometry args={[1.05, 18, 14]} />
                  <meshStandardMaterial
                    color="#0284c7"
                    emissive="#0ea5e9"
                    emissiveIntensity={0.65}
                    roughness={0.18}
                    metalness={0.55}
                    wireframe
                  />
                </mesh>
                <mesh>
                  <sphereGeometry args={[0.72, 16, 12]} />
                  <meshBasicMaterial color="#38bdf8" transparent opacity={0.45} toneMapped={false} />
                </mesh>
                <mesh ref={rooftopOrbitRef} rotation={[Math.PI / 3, 0.4, 0]}>
                  <torusGeometry args={[1.48, 0.045, 8, 36]} />
                  <meshBasicMaterial color="#fbbf24" toneMapped={false} />
                </mesh>
                <mesh rotation={[-Math.PI / 3, -0.5, 0]}>
                  <torusGeometry args={[1.32, 0.035, 8, 32]} />
                  <meshBasicMaterial color="#34d399" toneMapped={false} />
                </mesh>
              </group>
              {/* 2 Curved White Marble Sky-Gazing Benches */}
              {[-3.2, 3.2].map((bx, bi) => (
                <mesh key={`obs-bench-${bi}`} position={[bx, 0.56, 2.4]} rotation={[0, bi === 0 ? 0.55 : -0.55, 0]}>
                  <boxGeometry args={[2.2, 0.36, 0.68]} />
                  <meshStandardMaterial color="#f1f5f9" roughness={0.35} />
                </mesh>
              ))}
            </group>

            {/* Crisp White Geometric Corporate Emblem painted cleanly in front of Elevator Penthouse */}
            <group position={[0, 0.16, 11.4]} rotation={[-Math.PI / 2, 0, 0]}>
              <mesh position={[0, 0.55, 0]}>
                <boxGeometry args={[3.4, 0.48, 0.02]} />
                <meshBasicMaterial color="#e2e8f0" />
              </mesh>
              <mesh position={[0.45, 0, 0]}>
                <boxGeometry args={[3.4, 0.48, 0.02]} />
                <meshBasicMaterial color="#38bdf8" toneMapped={false} />
              </mesh>
              <mesh position={[-0.45, -0.55, 0]}>
                <boxGeometry args={[3.4, 0.48, 0.02]} />
                <meshBasicMaterial color="#fbbf24" toneMapped={false} />
              </mesh>
            </group>

            {/* UPGRADED LUXURY HELIPAD + PARKED EXECUTIVE HELICOPTER + AVIATION WINDSOCK (North-West Roof) */}
            <group position={[-17.5, 0.14, -4.8]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[7.6, 36]} />
                <meshStandardMaterial color="#262d37" roughness={0.74} />
              </mesh>
              {/* Glowing Cyan Outer Aviation Ring */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]}>
                <ringGeometry args={[7.25, 7.55, 36]} />
                <meshBasicMaterial color="#38bdf8" toneMapped={false} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0]}>
                <ringGeometry args={[5.6, 5.9, 36]} />
                <meshBasicMaterial color="#f8fafc" />
              </mesh>
              {/* Crisp Gold-White Landing "H" */}
              <mesh position={[-1.4, 0.025, 0]}>
                <boxGeometry args={[0.55, 0.02, 4.4]} />
                <meshBasicMaterial color="#fbbf24" toneMapped={false} />
              </mesh>
              <mesh position={[1.4, 0.025, 0]}>
                <boxGeometry args={[0.55, 0.02, 4.4]} />
                <meshBasicMaterial color="#fbbf24" toneMapped={false} />
              </mesh>
              <mesh position={[0, 0.025, 0]}>
                <boxGeometry args={[2.9, 0.02, 0.55]} />
                <meshBasicMaterial color="#fbbf24" toneMapped={false} />
              </mesh>
              {/* PARKED EXECUTIVE CLAW3D HELICOPTER WITH SMOOTH IDLE ROTOR! */}
              <group position={[0, 0.96, 0]} rotation={[0, 0.65, 0]} scale={0.82}>
                <LuxuryHelicopterModel
                  mainRotorRef={parkedHeliMainRotorRef}
                  tailRotorRef={parkedHeliTailRotorRef}
                />
              </group>
              {/* Aviation Windsock Mast (Animated Swaying Orange/White Cone) */}
              <group position={[-8.8, 0, -6.2]}>
                <mesh position={[0, 1.9, 0]}>
                  <cylinderGeometry args={[0.05, 0.07, 3.8, 8]} />
                  <meshStandardMaterial color="#cbd5e1" metalness={0.8} />
                </mesh>
                <group ref={windsockRef} position={[0, 3.65, 0]}>
                  <mesh position={[0.75, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
                    <coneGeometry args={[0.26, 1.45, 10, 1, true]} />
                    <meshStandardMaterial color="#f97316" side={THREE.DoubleSide} roughness={0.65} />
                  </mesh>
                  <mesh position={[0.55, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
                    <cylinderGeometry args={[0.21, 0.23, 0.35, 10, 1, true]} />
                    <meshStandardMaterial color="#f8fafc" side={THREE.DoubleSide} />
                  </mesh>
                </group>
              </group>
              {/* Always-On Helipad Perimeter Aviation Guide Beacons */}
              {Array.from({ length: 12 }).map((_, li) => {
                const a = (li / 12) * Math.PI * 2;
                return (
                  <mesh key={`hlight-${li}`} position={[Math.cos(a) * 7.4, 0.12, Math.sin(a) * 7.4]}>
                    <sphereGeometry args={[0.13, 8, 8]} />
                    <meshBasicMaterial color={li % 2 === 0 ? '#fef08a' : '#38bdf8'} toneMapped={false} />
                  </mesh>
                );
              })}
            </group>

            {/* ULTRA-LUXURY INFINITY SKY POOL, VIP CABANA PAVILION & TROPICAL PALMS (South-West Roof: X=-17.5, Z=11.6) */}
            <group position={[-17.5, 0.14, 11.6]}>
              {/* Warm Oak Resort Sun Deck */}
              <mesh position={[0, 0.06, 0]} receiveShadow>
                <boxGeometry args={[18.0, 0.14, 10.6]} />
                <meshStandardMaterial map={textures.lightOakFloor} roughness={0.6} />
              </mesh>
              {/* Raised Infinity Pool Basin with Turquoise Glowing LED Rim & Glass Edge */}
              <mesh position={[-2.6, 0.42, 0.4]}>
                <boxGeometry args={[9.8, 0.68, 6.0]} />
                <meshStandardMaterial color="#1e293b" roughness={0.28} metalness={0.38} />
              </mesh>
              <mesh position={[-2.6, 0.72, 0.4]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[9.0, 5.2]} />
                <meshStandardMaterial
                  color="#06b6d4"
                  emissive="#0284c7"
                  emissiveIntensity={isNight ? 0.95 : 0.35}
                  roughness={0.08}
                  metalness={0.45}
                />
              </mesh>
              {/* Glowing Underwater Turquoise Pool Rim */}
              <mesh position={[-2.6, 0.76, 3.06]}>
                <boxGeometry args={[9.2, 0.06, 0.08]} />
                <meshBasicMaterial color="#67e8f9" toneMapped={false} />
              </mesh>
              <mesh position={[-2.6, 0.76, -2.26]}>
                <boxGeometry args={[9.2, 0.06, 0.08]} />
                <meshBasicMaterial color="#67e8f9" toneMapped={false} />
              </mesh>
              {/* Floating Luxury Pool Ring */}
              <mesh position={[-4.2, 0.77, 0.9]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.58, 0.18, 10, 22]} />
                <meshStandardMaterial color="#f472b6" roughness={0.3} />
              </mesh>
              <mesh position={[-2.6, 0.48, 3.42]}>
                <boxGeometry args={[9.2, 0.56, 0.08]} />
                <meshStandardMaterial color="#7dd3fc" transparent opacity={0.42} depthWrite={false} roughness={0.08} />
              </mesh>
              {/* WHITE LUXURY VIP CABANA PAVILION (East Side of Pool) */}
              <group position={[5.6, 0.14, -1.9]}>
                {/* 4 Teak Wood Posts */}
                {[[-1.9, -1.6], [1.9, -1.6], [-1.9, 1.6], [1.9, 1.6]].map(([cx, cz], ci) => (
                  <mesh key={`cab-post-${ci}`} position={[cx, 1.35, cz]}>
                    <boxGeometry args={[0.14, 2.7, 0.14]} />
                    <meshStandardMaterial color="#78350f" roughness={0.55} />
                  </mesh>
                ))}
                {/* Billowing White Resort Canopy Roof + Warm Gold Trim */}
                <mesh position={[0, 2.75, 0]}>
                  <boxGeometry args={[4.2, 0.18, 3.6]} />
                  <meshStandardMaterial color="#f8fafc" roughness={0.45} />
                </mesh>
                <mesh position={[0, 2.64, 1.82]}>
                  <boxGeometry args={[4.1, 0.06, 0.06]} />
                  <meshBasicMaterial color="#fbbf24" toneMapped={false} />
                </mesh>
                {/* Plush VIP Daybed + Accent Pillows */}
                <mesh position={[0, 0.34, 0]}>
                  <boxGeometry args={[3.1, 0.42, 2.3]} />
                  <meshStandardMaterial color="#f8fafc" roughness={0.55} />
                </mesh>
                {[-0.9, 0, 0.9].map((px, pi) => (
                  <mesh key={`cab-pil-${pi}`} position={[px, 0.64, -0.78]}>
                    <boxGeometry args={[0.68, 0.34, 0.32]} />
                    <meshStandardMaterial color={pi === 1 ? '#0ea5e9' : '#f59e0b'} roughness={0.65} />
                  </mesh>
                ))}
              </group>
              {/* 3 Luxury Poolside Sun Loungers */}
              {[3.6, 5.2, 6.8].map((lx, li) => (
                <group key={`rlounger-${li}`} position={[lx, 0.14, 2.3]}>
                  <mesh position={[0, 0.24, 0]}>
                    <boxGeometry args={[0.92, 0.18, 2.1]} />
                    <meshStandardMaterial color="#f8fafc" roughness={0.5} />
                  </mesh>
                  <mesh position={[0, 0.45, -0.78]} rotation={[0.45, 0, 0]}>
                    <boxGeometry args={[0.88, 0.48, 0.16]} />
                    <meshStandardMaterial color="#f8fafc" roughness={0.5} />
                  </mesh>
                  <mesh position={[0, 0.36, 0.35]}>
                    <boxGeometry args={[0.78, 0.06, 0.65]} />
                    <meshStandardMaterial color={li === 1 ? '#0ea5e9' : '#f59e0b'} roughness={0.7} />
                  </mesh>
                </group>
              ))}
              {/* 4 Tropical Rooftop Palm Trees in Ceramic Planters */}
              {[[-8.2, -4.4], [-8.2, 4.4], [8.2, -4.4], [8.2, 4.4]].map(([px, pz], pi) => (
                <group key={`pool-palm-${pi}`} position={[px, 0.14, pz]}>
                  <mesh position={[0, 0.36, 0]}>
                    <cylinderGeometry args={[0.45, 0.36, 0.72, 10]} />
                    <meshStandardMaterial color="#f8fafc" roughness={0.35} />
                  </mesh>
                  <mesh position={[0, 1.5, 0]} rotation={[0.06, 0, pi % 2 === 0 ? 0.08 : -0.08]}>
                    <cylinderGeometry args={[0.1, 0.16, 2.2, 8]} />
                    <meshStandardMaterial color="#92400e" roughness={0.82} />
                  </mesh>
                  {[0, 1.25, 2.5, 3.75, 5.0].map((fa, fi) => (
                    <mesh
                      key={`frond-${fi}`}
                      position={[Math.cos(fa) * 0.72, 2.55, Math.sin(fa) * 0.72]}
                      rotation={[0.35, -fa, 0]}
                    >
                      <boxGeometry args={[1.35, 0.07, 0.42]} />
                      <meshStandardMaterial color={fi % 2 === 0 ? '#16a34a' : '#22c55e'} roughness={0.72} />
                    </mesh>
                  ))}
                </group>
              ))}
            </group>

            {/* ROOFTOP AMBER FIRE-PIT LOUNGE CIRCLE (North-East Roof: X=15.5, Z=-8.8) */}
            <group position={[15.5, 0.14, -8.8]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
                <circleGeometry args={[5.9, 28]} />
                <meshStandardMaterial map={textures.sidewalkTile} roughness={0.64} />
              </mesh>
              {/* Glowing Amber Lounge Perimeter Ring */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.055, 0]}>
                <ringGeometry args={[5.62, 5.88, 32]} />
                <meshBasicMaterial color="#fbbf24" toneMapped={false} />
              </mesh>
              {/* Circular Stone Fire Pit Bowl + Animated Flickering Amber Plasma Flames */}
              <mesh position={[0, 0.34, 0]}>
                <cylinderGeometry args={[1.35, 1.5, 0.62, 20]} />
                <meshStandardMaterial color="#1e252e" roughness={0.45} metalness={0.35} />
              </mesh>
              {[-0.4, 0, 0.4].map((fx, fi) => (
                <mesh
                  key={`rfire-${fi}`}
                  ref={(el) => {
                    roofFireRefs.current[fi] = el;
                  }}
                  position={[fx, 0.78, fi === 1 ? 0.18 : -0.1]}
                >
                  <coneGeometry args={[0.24, 0.62, 6]} />
                  <meshBasicMaterial color={fi === 1 ? '#fbbf24' : '#f97316'} toneMapped={false} />
                </mesh>
              ))}
              {/* 4 Curved Outdoor Lounge Benches around Fire Pit */}
              {[0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].map((ang, bi) => (
                <group key={`fbench-${bi}`} rotation={[0, ang, 0]}>
                  <mesh position={[0, 0.38, 3.6]}>
                    <boxGeometry args={[2.8, 0.42, 0.92]} />
                    <meshStandardMaterial color="#e7e5e4" roughness={0.58} />
                  </mesh>
                  <mesh position={[0, 0.68, 4.02]}>
                    <boxGeometry args={[2.8, 0.4, 0.18]} />
                    <meshStandardMaterial color="#78350f" roughness={0.65} />
                  </mesh>
                  {/* Warm Bollard Garden Lamp */}
                  <mesh position={[2.2, 0.52, 4.4]}>
                    <cylinderGeometry args={[0.1, 0.12, 0.95, 8]} />
                    <meshStandardMaterial color="#1e293b" metalness={0.7} />
                  </mesh>
                  <mesh position={[2.2, 1.04, 4.4]}>
                    <sphereGeometry args={[0.14, 8, 8]} />
                    <meshBasicMaterial color="#fef08a" toneMapped={false} />
                  </mesh>
                </group>
              ))}
            </group>

            {/* Rooftop Perimeter Landscaped Planter Hedges along Front & Side Parapets */}
            {[-25, -10, 10, 25].map((hx, hi) => (
              <group key={`roof-hedge-${hi}`} position={[hx, 0.16, 18.9]}>
                <mesh position={[0, 0.25, 0]}>
                  <boxGeometry args={[5.4, 0.45, 0.9]} />
                  <meshStandardMaterial color="#1e252e" roughness={0.5} />
                </mesh>
                <mesh position={[0, 0.62, 0]}>
                  <boxGeometry args={[5.0, 0.48, 0.7]} />
                  <meshStandardMaterial color="#22c55e" roughness={0.82} />
                </mesh>
              </group>
            ))}

            {/* Sweeping Rooftop Sky Spotlights */}
            {isNightOrSunset && (
              <>
                <mesh ref={skyBeam1Ref} position={[-28, 12, 16]}>
                  <coneGeometry args={[2.8, 24, 14, 1, true]} />
                  <meshBasicMaterial
                    color="#38bdf8"
                    transparent
                    opacity={isNight ? 0.16 : 0.08}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                    toneMapped={false}
                  />
                </mesh>
                <mesh ref={skyBeam2Ref} position={[28, 12, 16]}>
                  <coneGeometry args={[2.8, 24, 14, 1, true]} />
                  <meshBasicMaterial
                    color="#ec4899"
                    transparent
                    opacity={isNight ? 0.16 : 0.08}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                    toneMapped={false}
                  />
                </mesh>
              </>
            )}

            {/* Rooftop Clean Solar Canopy & 5G Communications Spire (Far NE Corner) */}
            <group position={[26.5, 0.14, -13.5]}>
              <mesh position={[0, 0.4, 0]}>
                <boxGeometry args={[7.2, 0.8, 5.4]} />
                <meshStandardMaterial color="#1e293b" roughness={0.6} />
              </mesh>
              <mesh position={[0, 0.88, 0]} rotation={[0.15, 0, 0]}>
                <boxGeometry args={[6.8, 0.12, 4.8]} />
                <meshStandardMaterial color="#1e3a5f" metalness={0.78} roughness={0.16} />
              </mesh>
              <mesh position={[3.2, 4.2, -2.2]}>
                <cylinderGeometry args={[0.12, 0.35, 8.4, 8]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
              </mesh>
              <mesh position={[3.2, 8.5, -2.2]}>
                <sphereGeometry args={[0.28, 10, 10]} />
                <meshBasicMaterial ref={roofBeaconRef} color="#ef4444" toneMapped={false} />
              </mesh>
            </group>

            {/* ULTRA-LUXURY EXECUTIVE SKY BAR, SLATTED PERGOLA, FAIRY LIGHTS & OUTDOOR CINEMA (South-East Roof) */}
            <group position={[18, 0.16, 10.2]}>
              <mesh position={[0, 0.06, 0]} receiveShadow>
                <boxGeometry args={[16.8, 0.14, 11.6]} />
                <meshStandardMaterial map={textures.lightOakFloor} roughness={0.62} />
              </mesh>
              {/* Sleek Frameless Glass Balcony Guardrail */}
              <mesh position={[0, 0.62, 5.75]}>
                <boxGeometry args={[16.8, 1.0, 0.08]} />
                <meshStandardMaterial color="#cbd5e1" transparent opacity={0.3} depthWrite={false} roughness={0.12} />
              </mesh>
              <mesh position={[-8.35, 0.62, 0]}>
                <boxGeometry args={[0.08, 1.0, 11.6]} />
                <meshStandardMaterial color="#cbd5e1" transparent opacity={0.3} depthWrite={false} roughness={0.12} />
              </mesh>

              {/* SLATTED OAK PERGOLA CANOPY OVER SKY BAR + WARM AMBER FAIRY LIGHTS */}
              <group position={[-0.8, 0.14, -3.5]}>
                {[[-4.5, -1.7], [4.5, -1.7], [-4.5, 1.7], [4.5, 1.7]].map(([px, pz], pi) => (
                  <mesh key={`perg-col-${pi}`} position={[px, 1.65, pz]}>
                    <boxGeometry args={[0.18, 3.3, 0.18]} />
                    <meshStandardMaterial color="#181f29" metalness={0.78} roughness={0.25} />
                  </mesh>
                ))}
                {/* Perimeter Pergola Frame Beams */}
                <mesh position={[0, 3.32, -1.7]}>
                  <boxGeometry args={[9.4, 0.18, 0.2]} />
                  <meshStandardMaterial color="#181f29" metalness={0.75} />
                </mesh>
                <mesh position={[0, 3.32, 1.7]}>
                  <boxGeometry args={[9.4, 0.18, 0.2]} />
                  <meshStandardMaterial color="#181f29" metalness={0.75} />
                </mesh>
                {/* 9 Timber Slats Overhead */}
                {Array.from({ length: 9 }).map((_, si) => (
                  <mesh key={`perg-slat-${si}`} position={[-4.0 + si * 1.0, 3.4, 0]}>
                    <boxGeometry args={[0.16, 0.1, 3.6]} />
                    <meshStandardMaterial color="#92400e" roughness={0.58} />
                  </mesh>
                ))}
                {/* Hanging Warm Amber Fairy Light Bulbs */}
                {[-3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.6].map((fx, fi) => (
                  <mesh key={`fairy-${fi}`} position={[fx, 3.12, 1.65]}>
                    <sphereGeometry args={[0.09, 8, 8]} />
                    <meshBasicMaterial color={fi % 2 === 0 ? '#fef08a' : '#fbbf24'} toneMapped={false} />
                  </mesh>
                ))}

                {/* Marble Sky Cocktail Bar Counter + Backlit Champagne Shelf + 5 Barstools */}
                <mesh position={[0, 0.52, -0.35]}>
                  <boxGeometry args={[7.6, 1.04, 1.15]} />
                  <meshStandardMaterial color="#161d26" roughness={0.3} metalness={0.4} />
                </mesh>
                <mesh position={[0, 1.06, -0.35]}>
                  <boxGeometry args={[7.8, 0.08, 1.32]} />
                  <meshStandardMaterial map={textures.marbleFloor} roughness={0.16} />
                </mesh>
                <mesh position={[0, 0.08, 0.24]}>
                  <boxGeometry args={[7.4, 0.06, 0.06]} />
                  <meshBasicMaterial color="#fbbf24" toneMapped={false} />
                </mesh>
                {/* Backlit Champagne & Neon Accent Wall */}
                <mesh position={[0, 1.55, -1.55]}>
                  <boxGeometry args={[7.2, 2.4, 0.22]} />
                  <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.5} />
                </mesh>
                {[1.25, 1.85, 2.4].map((sy, si) => (
                  <mesh key={`bar-shelf-${si}`} position={[0, sy, -1.38]}>
                    <boxGeometry args={[6.4, 0.06, 0.24]} />
                    <meshBasicMaterial color={si === 1 ? '#38bdf8' : '#fbbf24'} toneMapped={false} />
                  </mesh>
                ))}
                {/* 5 Sleek Gold-Trimmed Barstools */}
                {[-2.8, -1.4, 0, 1.4, 2.8].map((sx, si) => (
                  <group key={`bstool-${si}`} position={[sx, 0, 0.78]}>
                    <mesh position={[0, 0.38, 0]}>
                      <cylinderGeometry args={[0.05, 0.05, 0.74, 8]} />
                      <meshStandardMaterial color="#fbbf24" metalness={0.8} roughness={0.22} />
                    </mesh>
                    <mesh position={[0, 0.76, 0]}>
                      <cylinderGeometry args={[0.26, 0.24, 0.1, 12]} />
                      <meshStandardMaterial color="#1e293b" roughness={0.45} />
                    </mesh>
                  </group>
                ))}
              </group>

              {/* ROOFTOP OUTDOOR LED CINEMA / LIVE KPI BILLBOARD SCREEN (East Edge) */}
              <group position={[7.4, 0.14, 1.4]} rotation={[0, -Math.PI / 2 + 0.14, 0]}>
                <mesh position={[0, 1.95, 0]}>
                  <boxGeometry args={[6.2, 3.1, 0.24]} />
                  <meshStandardMaterial color="#0f172a" metalness={0.72} roughness={0.25} />
                </mesh>
                {/* Glowing Cinema Screen Frame */}
                <mesh position={[0, 1.95, 0.14]}>
                  <planeGeometry args={[5.8, 2.75]} />
                  <meshBasicMaterial color="#0b1830" toneMapped={false} />
                </mesh>
                {/* Vibrant Live Data Bars on Outdoor Rooftop Screen */}
                {[-2.0, -1.2, -0.4, 0.4, 1.2, 2.0].map((bx, bi) => (
                  <mesh key={`rscr-bar-${bi}`} position={[bx, 1.45 + (bi % 3) * 0.22, 0.16]}>
                    <boxGeometry args={[0.45, 0.85 + (bi % 3) * 0.45, 0.03]} />
                    <meshBasicMaterial
                      color={bi % 3 === 0 ? '#38bdf8' : bi % 3 === 1 ? '#34d399' : '#fbbf24'}
                      toneMapped={false}
                    />
                  </mesh>
                ))}
                {/* Twin Steel Support Legs */}
                {[-2.2, 2.2].map((lx, li) => (
                  <mesh key={`cleg-${li}`} position={[lx, 0.35, 0]}>
                    <boxGeometry args={[0.2, 0.7, 0.2]} />
                    <meshStandardMaterial color="#334155" metalness={0.8} />
                  </mesh>
                ))}
              </group>

              {/* Executive Terrace Cafe Tables & Designer Parasols */}
              {[-4.4, -0.4, 3.4].map((ux, ui) => (
                <group key={`roof-umb-${ui}`} position={[ux, 0.14, 2.2]}>
                  <mesh position={[0, 0.74, 0]}>
                    <cylinderGeometry args={[0.98, 0.98, 0.07, 18]} />
                    <meshStandardMaterial color="#f8fafc" roughness={0.28} />
                  </mesh>
                  <mesh position={[0, 1.45, 0]}>
                    <cylinderGeometry args={[0.05, 0.06, 2.9, 8]} />
                    <meshStandardMaterial color="#334155" metalness={0.7} />
                  </mesh>
                  <mesh position={[0, 2.92, 0]}>
                    <coneGeometry args={[2.0, 0.58, 12]} />
                    <meshStandardMaterial color={ui === 1 ? '#0f172a' : '#1e3a5f'} roughness={0.68} />
                  </mesh>
                  {[-1.3, 1.3].map((cx, ci) => (
                    <mesh key={`rc-${ci}`} position={[cx, 0.45, 0]}>
                      <boxGeometry args={[0.52, 0.52, 0.52]} />
                      <meshStandardMaterial color="#cbd5e1" roughness={0.5} />
                    </mesh>
                  ))}
                </group>
              ))}
            </group>
          </group>
        )}
      </group>
    );
  }
);
