import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LightingMode } from '../shared/officeData';

interface RealWorldCitizensProps {
  lightingMode: LightingMode;
}

type OutfitStyle = 'BOMBER' | 'BLAZER' | 'DRESS' | 'HOODIE' | 'DENIM' | 'SWEATER' | 'VEST';
type HairStyle = 'BUN' | 'BOB' | 'CAP' | 'SHORT' | 'PONYTAIL';

interface WalkerSpec {
  id: string;
  style: OutfitStyle;
  hairStyle: HairStyle;
  topColor: string;
  innerColor: string;
  accentColor: string;
  pantsColor: string;
  shoeColor: string;
  skin: string;
  hair: string;
  axis: 'x' | 'z';
  x0: number;
  z0: number;
  span: number;
  speed: number;
  phase: number;
  jogger?: boolean;
  scale?: number;
  bagColor?: string;
}

// 10 Unique Stylized Citizens — Every single person wears a distinct outfit, hairstyle & accessories!
const CITIZEN_WALKERS: WalkerSpec[] = [
  // 1. Morning Jogger (South Park) — Cyan Windbreaker + Shorts + Cap
  {
    id: 'jog-south',
    style: 'HOODIE',
    hairStyle: 'CAP',
    topColor: '#0284c7',
    innerColor: '#e0f2fe',
    accentColor: '#38bdf8',
    pantsColor: '#1e293b',
    shoeColor: '#f8fafc',
    skin: '#f1c27d',
    hair: '#1e293b',
    axis: 'x',
    x0: -18,
    z0: 47.2,
    span: 28,
    speed: 0.54,
    phase: 0.4,
    jogger: true,
  },
  // 2. Evening Jogger (North Park) — Coral Athleisure + Leggings + Ponytail
  {
    id: 'jog-north',
    style: 'HOODIE',
    hairStyle: 'PONYTAIL',
    topColor: '#fb7185',
    innerColor: '#fff1f2',
    accentColor: '#fda4af',
    pantsColor: '#27272a',
    shoeColor: '#fef08a',
    skin: '#ffdbac',
    hair: '#3f2e21',
    axis: 'x',
    x0: 8,
    z0: -26.4,
    span: 26,
    speed: 0.56,
    phase: 2.1,
    jogger: true,
  },
  // 3. Stylish Parent (Grand Plaza) — Camel Trench Blazer + Cream Inner + Mustard Tote + Bun
  {
    id: 'parent',
    style: 'BLAZER',
    hairStyle: 'BUN',
    topColor: '#b45309',
    innerColor: '#fef3c7',
    accentColor: '#f59e0b',
    pantsColor: '#292524',
    shoeColor: '#f5f5f4',
    skin: '#ffdbac',
    hair: '#291c14',
    axis: 'x',
    x0: -2,
    z0: 35.6,
    span: 11,
    speed: 0.24,
    phase: 0.8,
    bagColor: '#d97706',
  },
  // 4. Child Strolling with Parent — Sunny Yellow Hoodie + Blue Jeans + Red Mini Backpack
  {
    id: 'child',
    style: 'HOODIE',
    hairStyle: 'SHORT',
    topColor: '#facc15',
    innerColor: '#ffffff',
    accentColor: '#ef4444',
    pantsColor: '#1d4ed8',
    shoeColor: '#ffffff',
    skin: '#ffdbac',
    hair: '#291c14',
    axis: 'x',
    x0: -1.1,
    z0: 35.6,
    span: 11,
    speed: 0.24,
    phase: 0.8,
    scale: 0.68,
    bagColor: '#dc2626',
  },
  // 5. Business Executive (East Boulevard) — Forest Green Suit Blazer + White Shirt + Tie + Briefcase
  {
    id: 'comm-1',
    style: 'BLAZER',
    hairStyle: 'SHORT',
    topColor: '#166534',
    innerColor: '#ffffff',
    accentColor: '#dc2626',
    pantsColor: '#0f172a',
    shoeColor: '#1e293b',
    skin: '#e0ac69',
    hair: '#111827',
    axis: 'z',
    x0: 55.6,
    z0: 8,
    span: 22,
    speed: 0.26,
    phase: 1.2,
    bagColor: '#451a03',
  },
  // 6. Creative Designer (West Boulevard) — Indigo Denim Jacket + White Tee + Black Cargo + Crimson Backpack
  {
    id: 'comm-2',
    style: 'DENIM',
    hairStyle: 'CAP',
    topColor: '#2563eb',
    innerColor: '#f8fafc',
    accentColor: '#93c5fd',
    pantsColor: '#18181b',
    shoeColor: '#f8fafc',
    skin: '#f1c27d',
    hair: '#1e293b',
    axis: 'z',
    x0: -55.6,
    z0: -4,
    span: 24,
    speed: 0.28,
    phase: 3.5,
    bagColor: '#be123c',
  },
  // 7. Fashion Shopper (South Park) — Lavender Cardigan + Pastel Dress + Bob Hair + White Handbag
  {
    id: 'comm-3',
    style: 'DRESS',
    hairStyle: 'BOB',
    topColor: '#a855f7',
    innerColor: '#f3e8ff',
    accentColor: '#f472b6',
    pantsColor: '#c084fc',
    shoeColor: '#fdf2f8',
    skin: '#ffdbac',
    hair: '#451a03',
    axis: 'x',
    x0: 26,
    z0: 47.4,
    span: 18,
    speed: 0.25,
    phase: 4.8,
    bagColor: '#f8fafc',
  },
  // 8. Tech Commuter (East Plaza) — Navy Tech Bomber + Cyan Trim + Grey Cargo
  {
    id: 'comm-4',
    style: 'BOMBER',
    hairStyle: 'SHORT',
    topColor: '#1e293b',
    innerColor: '#f1f5f9',
    accentColor: '#22d3ee',
    pantsColor: '#334155',
    shoeColor: '#f8fafc',
    skin: '#e0ac69',
    hair: '#1e293b',
    axis: 'z',
    x0: 37.5,
    z0: 12,
    span: 14,
    speed: 0.22,
    phase: 2.6,
  },
  // 9. Cozy Writer (North Promenade) — Mustard Knit Sweater + Cream Scarf + Brown Chinos + Satchel
  {
    id: 'comm-5',
    style: 'SWEATER',
    hairStyle: 'BOB',
    topColor: '#d97706',
    innerColor: '#fef9c3',
    accentColor: '#fde047',
    pantsColor: '#57534e',
    shoeColor: '#78350f',
    skin: '#f1c27d',
    hair: '#27272a',
    axis: 'x',
    x0: -28,
    z0: -26.2,
    span: 16,
    speed: 0.24,
    phase: 5.1,
    bagColor: '#92400e',
  },
  // 10. Park Stroller (Central South Promenade) — Burgundy Puffer Vest + White Sleeves + Charcoal Jeans
  {
    id: 'comm-6',
    style: 'VEST',
    hairStyle: 'PONYTAIL',
    topColor: '#9f1239',
    innerColor: '#f8fafc',
    accentColor: '#fb7185',
    pantsColor: '#1e293b',
    shoeColor: '#e2e8f0',
    skin: '#ffdbac',
    hair: '#1e293b',
    axis: 'z',
    x0: 0,
    z0: 54,
    span: 11,
    speed: 0.22,
    phase: 0.3,
  },
];

// 2 Urban Cyclists & 2 Delivery Motorbike Scooters
const CYCLISTS = [
  { color: '#16a34a', helmet: '#f8fafc', shirt: '#0ea5e9', pants: '#0f172a', z: 37.0, dir: 1, speed: 6.2, offset: -45 },
  { color: '#f59e0b', helmet: '#ef4444', shirt: '#f43f5e', pants: '#1e293b', z: -28.0, dir: -1, speed: 5.8, offset: 35 },
];

const SCOOTERS = [
  { body: '#16a34a', box: '#22c55e', shirt: '#15803d', z: 43.2, dir: -1, speed: 12.2, offset: 20 },
  { body: '#ef4444', box: '#f97316', shirt: '#dc2626', z: -34.2, dir: 1, speed: 11.8, offset: -40 },
];

// 4 Intersection Traffic Lights
const TRAFFIC_LIGHTS: { x: number; z: number; rotY: number; phaseOffset: number }[] = [
  { x: -15.5, z: 36.2, rotY: 0, phaseOffset: 0 },
  { x: 15.5, z: -27.4, rotY: Math.PI, phaseOffset: 0 },
  { x: -56.4, z: 36.2, rotY: Math.PI / 2, phaseOffset: 4.5 },
  { x: 56.4, z: 36.2, rotY: -Math.PI / 2, phaseOffset: 4.5 },
];

/**
 * Stylized Citizen Head with Expressive Eyes, Catchlights, Smile & Individual Hairstyles
 */
const CitizenHead: React.FC<{ skin: string; hair: string; hairStyle: HairStyle; accent: string }> = ({
  skin,
  hair,
  hairStyle,
  accent,
}) => (
  <group>
    <mesh>
      <sphereGeometry args={[0.165, 14, 14]} />
      <meshStandardMaterial color={skin} roughness={0.52} />
    </mesh>
    {/* Expressive Stylized Eyes with White Sclera & Catchlight */}
    {[-0.054, 0.054].map((ex, ei) => (
      <group key={`ce-${ei}`} position={[ex, 0.012, 0.145]}>
        <mesh scale={[1.1, 0.92, 0.55]}>
          <sphereGeometry args={[0.025, 8, 8]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, 0, 0.011]}>
          <sphereGeometry args={[0.017, 8, 8]} />
          <meshBasicMaterial color="#1e1b24" />
        </mesh>
        <mesh position={[ei === 0 ? -0.005 : 0.005, 0.005, 0.02]}>
          <sphereGeometry args={[0.0055, 6, 6]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>
    ))}
    {/* Friendly Smile */}
    <mesh position={[0, -0.056, 0.15]} rotation={[0, 0, Math.PI]}>
      <torusGeometry args={[0.02, 0.005, 6, 10, Math.PI]} />
      <meshBasicMaterial color="#b45353" />
    </mesh>

    {/* Base Hair Cap */}
    <mesh position={[0, 0.044, -0.015]}>
      <sphereGeometry args={[0.175, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
      <meshStandardMaterial color={hair} roughness={0.68} />
    </mesh>

    {hairStyle === 'BUN' && (
      <>
        <mesh position={[0, 0.195, -0.045]}>
          <sphereGeometry args={[0.066, 10, 10]} />
          <meshStandardMaterial color={hair} roughness={0.68} />
        </mesh>
        <mesh position={[0, 0.155, -0.04]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.052, 0.01, 6, 10]} />
          <meshBasicMaterial color={accent} />
        </mesh>
      </>
    )}
    {hairStyle === 'PONYTAIL' && (
      <mesh position={[0, 0.02, -0.19]} rotation={[0.45, 0, 0]}>
        <capsuleGeometry args={[0.046, 0.16, 6, 8]} />
        <meshStandardMaterial color={hair} roughness={0.68} />
      </mesh>
    )}
    {hairStyle === 'BOB' && (
      <mesh position={[0, -0.045, -0.12]}>
        <boxGeometry args={[0.26, 0.19, 0.11]} />
        <meshStandardMaterial color={hair} roughness={0.7} />
      </mesh>
    )}
    {hairStyle === 'CAP' && (
      <group>
        <mesh position={[0, 0.095, 0]}>
          <sphereGeometry args={[0.178, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
          <meshStandardMaterial color={accent} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.075, 0.165]}>
          <boxGeometry args={[0.2, 0.022, 0.14]} />
          <meshStandardMaterial color={accent} roughness={0.55} />
        </mesh>
      </group>
    )}
    {hairStyle === 'SHORT' && (
      <mesh position={[0, 0.145, 0.05]} rotation={[-0.22, 0, 0]}>
        <boxGeometry args={[0.21, 0.068, 0.13]} />
        <meshStandardMaterial color={hair} roughness={0.68} />
      </mesh>
    )}
  </group>
);

/**
 * Stylized Seated Citizen with Unique Layered Outfit & Expressive Face
 */
const SeatedCitizen: React.FC<{
  position: [number, number, number];
  rotY?: number;
  shirt: string;
  inner?: string;
  accent?: string;
  pants?: string;
  skin?: string;
  hair?: string;
  hairStyle?: HairStyle;
  holdingCup?: boolean;
}> = ({
  position,
  rotY = 0,
  shirt,
  inner = '#f8fafc',
  accent = '#38bdf8',
  pants = '#1e293b',
  skin = '#f1c27d',
  hair = '#1e293b',
  hairStyle = 'SHORT',
  holdingCup,
}) => (
  <group position={position} rotation={[0, rotY, 0]}>
    {/* Sculpted Torso + Inner Shirt */}
    <mesh position={[0, 0.78, 0]}>
      <capsuleGeometry args={[0.175, 0.25, 6, 10]} />
      <meshStandardMaterial color={shirt} roughness={0.55} />
    </mesh>
    <mesh position={[0, 0.8, 0.145]}>
      <boxGeometry args={[0.085, 0.28, 0.035]} />
      <meshStandardMaterial color={inner} roughness={0.55} />
    </mesh>
    {/* Head */}
    <group position={[0, 1.2, 0]}>
      <CitizenHead skin={skin} hair={hair} hairStyle={hairStyle} accent={accent} />
    </group>
    {/* Seated Capsule Legs + Shoes */}
    {[-0.1, 0.1].map((lx, li) => (
      <group key={`sleg-${li}`} position={[lx, 0, 0]}>
        <mesh position={[0, 0.48, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.066, 0.22, 6, 8]} />
          <meshStandardMaterial color={pants} roughness={0.68} />
        </mesh>
        <mesh position={[0, 0.25, 0.31]}>
          <capsuleGeometry args={[0.062, 0.28, 6, 8]} />
          <meshStandardMaterial color={pants} roughness={0.68} />
        </mesh>
        <mesh position={[0, 0.06, 0.36]}>
          <boxGeometry args={[0.125, 0.08, 0.2]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.4} />
        </mesh>
      </group>
    ))}
    {/* Arms */}
    <mesh position={[-0.22, 0.78, 0.1]} rotation={[-0.55, 0, 0]}>
      <capsuleGeometry args={[0.05, 0.26, 6, 8]} />
      <meshStandardMaterial color={shirt} roughness={0.55} />
    </mesh>
    <mesh position={[0.22, 0.78, 0.12]} rotation={holdingCup ? [-1.05, 0, 0] : [-0.55, 0, 0]}>
      <capsuleGeometry args={[0.05, 0.26, 6, 8]} />
      <meshStandardMaterial color={shirt} roughness={0.55} />
    </mesh>
    {holdingCup && (
      <mesh position={[0.22, 0.88, 0.3]}>
        <cylinderGeometry args={[0.044, 0.036, 0.11, 8]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.3} />
      </mesh>
    )}
  </group>
);

/**
 * Living Real-World Neighborhood & Citizens Layer (60 FPS, zero useFrame allocations):
 * Every single citizen has a stylized humanoid rig, expressive eyes/hairstyle & unique individual clothing!
 */
export const RealWorldCitizens: React.FC<RealWorldCitizensProps> = React.memo(({ lightingMode }) => {
  const isNight = lightingMode === 'NIGHT';
  const isNightOrSunset = lightingMode !== 'DAY';

  const walkerRefs = useRef<(THREE.Group | null)[]>([]);
  const dogWalkerRef = useRef<THREE.Group>(null);
  const dogRef = useRef<THREE.Group>(null);
  const dogTailRef = useRef<THREE.Mesh>(null);
  const cyclistRefs = useRef<(THREE.Group | null)[]>([]);
  const scooterRefs = useRef<(THREE.Group | null)[]>([]);
  const tennisP1Ref = useRef<THREE.Group>(null);
  const tennisP2Ref = useRef<THREE.Group>(null);
  const tennisBallRef = useRef<THREE.Mesh>(null);
  const bballRef = useRef<THREE.Mesh>(null);
  const bballPlayerRef = useRef<THREE.Group>(null);
  const yogaRefs = useRef<(THREE.Group | null)[]>([]);
  const lightRedRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const lightYelRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const lightGrnRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;

    // 1. 10 Articulated Stylized Walkers & Joggers
    CITIZEN_WALKERS.forEach((w, idx) => {
      const grp = walkerRefs.current[idx];
      if (!grp) return;
      const wave = Math.sin(t * w.speed + w.phase);
      const dir = Math.cos(t * w.speed + w.phase) >= 0 ? 1 : -1;
      const strideFreq = w.jogger ? 11.2 : 6.6;
      const strideAmp = w.jogger ? 0.65 : 0.44;
      const swing = Math.sin(t * strideFreq + w.phase) * strideAmp;
      const bob = Math.abs(Math.sin(t * strideFreq + w.phase)) * (w.jogger ? 0.075 : 0.038);

      if (w.axis === 'z') {
        grp.position.set(w.x0, -0.52 + bob, w.z0 + wave * w.span);
        grp.rotation.y = dir > 0 ? 0 : Math.PI;
      } else {
        grp.position.set(w.x0 + wave * w.span, -0.52 + bob, w.z0);
        grp.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      if (grp.children[2]) grp.children[2].rotation.x = swing;
      if (grp.children[3]) grp.children[3].rotation.x = -swing;
      if (grp.children[4]) grp.children[4].rotation.x = -swing * 0.85;
      if (grp.children[5]) grp.children[5].rotation.x = swing * 0.85;
    });

    // 2. Citizen Walking Cute Dog along West Promenade (X = -37.2)
    if (dogWalkerRef.current && dogRef.current) {
      const dw = Math.sin(t * 0.25 + 1.1);
      const dir = Math.cos(t * 0.25 + 1.1) >= 0 ? 1 : -1;
      const zPos = 8 + dw * 14;
      const swing = Math.sin(t * 6.5) * 0.42;
      dogWalkerRef.current.position.set(-37.2, -0.52 + Math.abs(Math.sin(t * 6.5)) * 0.035, zPos);
      dogWalkerRef.current.rotation.y = dir > 0 ? 0 : Math.PI;
      if (dogWalkerRef.current.children[2]) dogWalkerRef.current.children[2].rotation.x = swing;
      if (dogWalkerRef.current.children[3]) dogWalkerRef.current.children[3].rotation.x = -swing;
      if (dogWalkerRef.current.children[4]) dogWalkerRef.current.children[4].rotation.x = -swing * 0.7;
      if (dogWalkerRef.current.children[5]) dogWalkerRef.current.children[5].rotation.x = swing * 0.7;

      dogRef.current.position.set(-37.2, -0.52 + Math.abs(Math.sin(t * 11)) * 0.04, zPos + dir * 1.45);
      dogRef.current.rotation.y = dir > 0 ? 0 : Math.PI;
      if (dogTailRef.current) {
        dogTailRef.current.rotation.z = Math.sin(t * 14) * 0.55;
      }
    }

    // 3. 2 Urban Cyclists
    CYCLISTS.forEach((cy, idx) => {
      const grp = cyclistRefs.current[idx];
      if (!grp) return;
      const span = 150;
      const raw = ((t * cy.speed * cy.dir + cy.offset + 75) % span + span) % span - 75;
      grp.position.set(raw, -0.52, cy.z);
      grp.rotation.y = cy.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    });

    // 4. 2 Urban Delivery Scooters
    SCOOTERS.forEach((sc, idx) => {
      const grp = scooterRefs.current[idx];
      if (!grp) return;
      const span = 176;
      const raw = ((t * sc.speed * sc.dir + sc.offset + 88) % span + span) % span - 88;
      grp.position.set(raw, -0.52, sc.z);
      grp.rotation.y = sc.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    });

    // 5. LIVE Tennis Match Rally (SW Sports Complex)
    const rally = (t * 0.95) % 2;
    const toNorth = rally < 1;
    const prog = toNorth ? rally : rally - 1;
    const ballZ = toNorth ? 4.8 - prog * 9.6 : -4.8 + prog * 9.6;
    const ballX = Math.sin(t * 0.7) * 2.4;
    const ballY = 0.55 + Math.sin(prog * Math.PI) * 2.1;
    if (tennisBallRef.current) {
      tennisBallRef.current.position.set(ballX, ballY, ballZ);
    }
    if (tennisP1Ref.current) {
      tennisP1Ref.current.position.x = THREE.MathUtils.lerp(tennisP1Ref.current.position.x, ballX * 0.85, 0.08);
      if (tennisP1Ref.current.children[4]) {
        tennisP1Ref.current.children[4].rotation.x = -0.8 + Math.sin(t * 4.5) * 0.65;
      }
    }
    if (tennisP2Ref.current) {
      tennisP2Ref.current.position.x = THREE.MathUtils.lerp(tennisP2Ref.current.position.x, ballX * 0.85, 0.08);
      if (tennisP2Ref.current.children[4]) {
        tennisP2Ref.current.children[4].rotation.x = -0.8 + Math.cos(t * 4.5) * 0.65;
      }
    }

    // 6. Basketball Shootaround Arc
    const shotCycle = (t * 0.65) % 1;
    if (bballRef.current) {
      if (shotCycle < 0.55) {
        const p = shotCycle / 0.55;
        bballRef.current.position.set(0, 1.35 + Math.sin(p * Math.PI) * 2.6, -1.6 - p * 3.85);
      } else {
        const p = (shotCycle - 0.55) / 0.45;
        bballRef.current.position.set(0, 2.75 * (1 - p) + 0.25 + Math.abs(Math.sin(p * Math.PI * 2)) * 0.45, -5.45 + p * 3.85);
      }
    }
    if (bballPlayerRef.current) {
      bballPlayerRef.current.position.y = shotCycle < 0.15 ? Math.sin((shotCycle / 0.15) * Math.PI) * 0.35 : 0;
    }

    // 7. Synchronized Outdoor Yoga / Tai-Chi Class
    yogaRefs.current.forEach((yg, idx) => {
      if (!yg) return;
      const armWave = -1.35 + Math.sin(t * 1.4 + idx * 0.15) * 0.85;
      if (yg.children[2]) yg.children[2].rotation.x = armWave;
      if (yg.children[3]) yg.children[3].rotation.x = armWave;
    });

    // 8. 4 Working Traffic Lights
    TRAFFIC_LIGHTS.forEach((tl, idx) => {
      const cyc = (t + tl.phaseOffset) % 9;
      const isGrn = cyc < 4.0;
      const isYel = cyc >= 4.0 && cyc < 5.2;
      const isRed = cyc >= 5.2;
      if (lightRedRefs.current[idx]) lightRedRefs.current[idx]!.color.set(isRed ? '#ef4444' : '#3f1111');
      if (lightYelRefs.current[idx]) lightYelRefs.current[idx]!.color.set(isYel ? '#facc15' : '#3d3108');
      if (lightGrnRefs.current[idx]) lightGrnRefs.current[idx]!.color.set(isGrn ? '#22c55e' : '#09381a');
    });
  });

  return (
    <group>
      {/* ================= 1. 10 UNIQUE STYLIZED WALKERS, JOGGERS & FAMILY ================= */}
      {CITIZEN_WALKERS.map((w, idx) => {
        const sleeveColor = w.style === 'VEST' ? w.innerColor : w.topColor;
        return (
          <group
            key={w.id}
            ref={(el) => {
              walkerRefs.current[idx] = el;
            }}
            position={[w.x0, -0.52, w.z0]}
            scale={w.scale ?? 1}
          >
            {/* Child 0: Sculpted Layered Torso (each style looks genuinely distinct!) */}
            <group position={[0, 1.04, 0]}>
              <mesh>
                <capsuleGeometry args={[0.17, 0.27, 8, 12]} />
                <meshStandardMaterial color={w.topColor} roughness={0.55} />
              </mesh>
              {/* Inner Shirt / Lapel Front Panel */}
              <mesh position={[0, 0.02, 0.148]}>
                <boxGeometry args={[0.09, 0.3, 0.032]} />
                <meshStandardMaterial color={w.innerColor} roughness={0.58} />
              </mesh>
              {/* Style-Specific Fashion Details */}
              {w.style === 'BOMBER' && (
                <>
                  <mesh position={[-0.085, 0.07, 0.135]}>
                    <boxGeometry args={[0.1, 0.16, 0.05]} />
                    <meshStandardMaterial color={w.innerColor} roughness={0.4} />
                  </mesh>
                  <mesh position={[0.085, 0.07, 0.135]}>
                    <boxGeometry args={[0.1, 0.16, 0.05]} />
                    <meshStandardMaterial color={w.innerColor} roughness={0.4} />
                  </mesh>
                  <mesh position={[0, -0.17, 0]}>
                    <cylinderGeometry args={[0.175, 0.175, 0.028, 12]} />
                    <meshBasicMaterial color={w.accentColor} toneMapped={false} />
                  </mesh>
                </>
              )}
              {w.style === 'BLAZER' && (
                <mesh position={[0, 0.02, 0.168]}>
                  <boxGeometry args={[0.034, 0.2, 0.015]} />
                  <meshStandardMaterial color={w.accentColor} roughness={0.45} />
                </mesh>
              )}
              {w.style === 'DRESS' && (
                <mesh position={[0, -0.26, 0]}>
                  <coneGeometry args={[0.24, 0.42, 12]} />
                  <meshStandardMaterial color={w.pantsColor} roughness={0.62} />
                </mesh>
              )}
              {w.style === 'SWEATER' && (
                /* Cozy Knit Scarf around Neck */
                <mesh position={[0, 0.21, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.105, 0.036, 8, 14]} />
                  <meshStandardMaterial color={w.innerColor} roughness={0.85} />
                </mesh>
              )}
              {w.style === 'HOODIE' && (
                <mesh position={[0, 0.2, -0.13]}>
                  <sphereGeometry args={[0.11, 8, 8]} />
                  <meshStandardMaterial color={w.topColor} roughness={0.75} />
                </mesh>
              )}
              {w.style === 'DENIM' && (
                <>
                  <mesh position={[-0.07, 0.08, 0.16]}>
                    <boxGeometry args={[0.06, 0.065, 0.02]} />
                    <meshStandardMaterial color={w.accentColor} roughness={0.7} />
                  </mesh>
                  <mesh position={[0.07, 0.08, 0.16]}>
                    <boxGeometry args={[0.06, 0.065, 0.02]} />
                    <meshStandardMaterial color={w.accentColor} roughness={0.7} />
                  </mesh>
                </>
              )}
              {/* Optional Backpack / Tote Bag */}
              {w.bagColor && (
                <mesh position={[0, -0.02, -0.185]}>
                  <boxGeometry args={[0.25, 0.3, 0.13]} />
                  <meshStandardMaterial color={w.bagColor} roughness={0.6} />
                </mesh>
              )}
            </group>

            {/* Child 1: Stylized Expressive Head */}
            <group position={[0, 1.5, 0]}>
              <CitizenHead skin={w.skin} hair={w.hair} hairStyle={w.hairStyle} accent={w.accentColor} />
            </group>

            {/* Child 2: Left Leg + Layered Sneakers */}
            <group position={[-0.1, 0.72, 0]}>
              <mesh position={[0, -0.32, 0]}>
                <capsuleGeometry args={[0.068, 0.42, 6, 8]} />
                <meshStandardMaterial color={w.style === 'DRESS' ? w.skin : w.pantsColor} roughness={0.68} />
              </mesh>
              <mesh position={[0, -0.63, 0.04]}>
                <boxGeometry args={[0.13, 0.085, 0.22]} />
                <meshStandardMaterial color={w.shoeColor} roughness={0.4} />
              </mesh>
            </group>

            {/* Child 3: Right Leg + Layered Sneakers */}
            <group position={[0.1, 0.72, 0]}>
              <mesh position={[0, -0.32, 0]}>
                <capsuleGeometry args={[0.068, 0.42, 6, 8]} />
                <meshStandardMaterial color={w.style === 'DRESS' ? w.skin : w.pantsColor} roughness={0.68} />
              </mesh>
              <mesh position={[0, -0.63, 0.04]}>
                <boxGeometry args={[0.13, 0.085, 0.22]} />
                <meshStandardMaterial color={w.shoeColor} roughness={0.4} />
              </mesh>
            </group>

            {/* Child 4: Left Arm */}
            <group position={[-0.225, 1.22, 0]}>
              <mesh position={[0, -0.2, 0]}>
                <capsuleGeometry args={[0.052, 0.29, 6, 8]} />
                <meshStandardMaterial color={sleeveColor} roughness={0.58} />
              </mesh>
              <mesh position={[0, -0.39, 0]}>
                <sphereGeometry args={[0.045, 8, 8]} />
                <meshStandardMaterial color={w.skin} />
              </mesh>
            </group>

            {/* Child 5: Right Arm */}
            <group position={[0.225, 1.22, 0]}>
              <mesh position={[0, -0.2, 0]}>
                <capsuleGeometry args={[0.052, 0.29, 6, 8]} />
                <meshStandardMaterial color={sleeveColor} roughness={0.58} />
              </mesh>
              <mesh position={[0, -0.39, 0]}>
                <sphereGeometry args={[0.045, 8, 8]} />
                <meshStandardMaterial color={w.skin} />
              </mesh>
            </group>
          </group>
        );
      })}

      {/* ================= 2. CITIZEN IN SAGE JACKET WALKING CUTE GOLDEN DOG (WEST PROMENADE) ================= */}
      <group ref={dogWalkerRef} position={[-37.2, -0.52, 8]}>
        <group position={[0, 1.04, 0]}>
          <mesh>
            <capsuleGeometry args={[0.17, 0.27, 8, 12]} />
            <meshStandardMaterial color="#4d7c0f" roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.02, 0.148]}>
            <boxGeometry args={[0.085, 0.28, 0.03]} />
            <meshStandardMaterial color="#fefce8" />
          </mesh>
        </group>
        <group position={[0, 1.5, 0]}>
          <CitizenHead skin="#ffdbac" hair="#3f2e21" hairStyle="CAP" accent="#84cc16" />
        </group>
        <group position={[-0.1, 0.72, 0]}>
          <mesh position={[0, -0.32, 0]}>
            <capsuleGeometry args={[0.068, 0.42, 6, 8]} />
            <meshStandardMaterial color="#78716c" />
          </mesh>
          <mesh position={[0, -0.63, 0.04]}>
            <boxGeometry args={[0.13, 0.085, 0.22]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
        </group>
        <group position={[0.1, 0.72, 0]}>
          <mesh position={[0, -0.32, 0]}>
            <capsuleGeometry args={[0.068, 0.42, 6, 8]} />
            <meshStandardMaterial color="#78716c" />
          </mesh>
          <mesh position={[0, -0.63, 0.04]}>
            <boxGeometry args={[0.13, 0.085, 0.22]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
        </group>
        <group position={[-0.225, 1.22, 0]}>
          <mesh position={[0, -0.2, 0]}>
            <capsuleGeometry args={[0.052, 0.29, 6, 8]} />
            <meshStandardMaterial color="#4d7c0f" />
          </mesh>
        </group>
        <group position={[0.225, 1.22, 0]}>
          <mesh position={[0, -0.2, 0]}>
            <capsuleGeometry args={[0.052, 0.29, 6, 8]} />
            <meshStandardMaterial color="#4d7c0f" />
          </mesh>
        </group>
      </group>
      {/* Cute Golden Retriever Dog */}
      <group ref={dogRef} position={[-37.2, -0.52, 9.5]}>
        <mesh position={[0, 0.34, 0]}>
          <boxGeometry args={[0.26, 0.24, 0.54]} />
          <meshStandardMaterial color="#d97706" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.48, 0.28]}>
          <boxGeometry args={[0.2, 0.2, 0.22]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.8} />
        </mesh>
        {[[-0.08, 0.18], [0.08, 0.18], [-0.08, -0.18], [0.08, -0.18]].map(([lx, lz], li) => (
          <mesh key={`dleg-${li}`} position={[lx, 0.14, lz]}>
            <boxGeometry args={[0.07, 0.28, 0.07]} />
            <meshStandardMaterial color="#b45309" />
          </mesh>
        ))}
        <mesh ref={dogTailRef} position={[0, 0.45, -0.3]} rotation={[0.6, 0, 0]}>
          <boxGeometry args={[0.06, 0.24, 0.06]} />
          <meshStandardMaterial color="#f59e0b" />
        </mesh>
      </group>

      {/* ================= 3. 2 URBAN CYCLISTS & 2 DELIVERY SCOOTER RIDERS ================= */}
      {CYCLISTS.map((cy, idx) => (
        <group
          key={`cyc-${idx}`}
          ref={(el) => {
            cyclistRefs.current[idx] = el;
          }}
          position={[cy.offset, -0.52, cy.z]}
        >
          <mesh position={[0, 0.34, 0.55]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.3, 0.045, 6, 14]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, 0.34, -0.55]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.3, 0.045, 6, 14]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, 0.54, 0]}>
            <boxGeometry args={[0.08, 0.08, 1.15]} />
            <meshStandardMaterial color={cy.color} metalness={0.5} />
          </mesh>
          <mesh position={[0, 0.82, 0.48]}>
            <boxGeometry args={[0.52, 0.06, 0.06]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
          <mesh position={[0, 1.05, -0.05]} rotation={[0.28, 0, 0]}>
            <capsuleGeometry args={[0.16, 0.24, 6, 10]} />
            <meshStandardMaterial color={cy.shirt} />
          </mesh>
          <mesh position={[0, 1.42, 0.08]}>
            <sphereGeometry args={[0.165, 10, 10]} />
            <meshStandardMaterial color={cy.helmet} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {SCOOTERS.map((sc, idx) => (
        <group
          key={`scoot-${idx}`}
          ref={(el) => {
            scooterRefs.current[idx] = el;
          }}
          position={[sc.offset, -0.52, sc.z]}
        >
          <mesh position={[0, 0.42, 0]}>
            <boxGeometry args={[0.55, 0.42, 1.75]} />
            <meshStandardMaterial color={sc.body} roughness={0.35} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0.72, 0.82]}>
            <boxGeometry args={[0.28, 0.16, 0.1]} />
            <meshBasicMaterial color="#fef08a" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.88, -0.56]}>
            <boxGeometry args={[0.52, 0.46, 0.52]} />
            <meshStandardMaterial color={sc.box} roughness={0.45} />
          </mesh>
          <mesh position={[0, 1.08, 0.08]}>
            <capsuleGeometry args={[0.165, 0.24, 6, 10]} />
            <meshStandardMaterial color={sc.shirt} />
          </mesh>
          <mesh position={[0, 1.46, 0.1]}>
            <sphereGeometry args={[0.17, 10, 10]} />
            <meshStandardMaterial color="#0f172a" roughness={0.25} />
          </mesh>
        </group>
      ))}

      {/* ================= 4. OUTDOOR CAFÉ PATRONS & STREET COFFEE CART (UNIQUE OUTFITS) ================= */}
      <SeatedCitizen position={[25.7, -0.38, 28.05]} rotY={0} shirt="#0284c7" inner="#ffffff" pants="#1e293b" hair="#291c14" hairStyle="BUN" accent="#38bdf8" holdingCup />
      <SeatedCitizen position={[25.7, -0.38, 29.95]} rotY={Math.PI} shirt="#e11d48" inner="#fff1f2" pants="#334155" hair="#3f2e21" hairStyle="BOB" accent="#fb7185" />
      <SeatedCitizen position={[28.5, -0.38, 28.05]} rotY={0} shirt="#059669" inner="#ecfdf5" pants="#0f172a" hair="#111827" hairStyle="SHORT" accent="#34d399" holdingCup />
      <SeatedCitizen position={[31.3, -0.38, 29.95]} rotY={Math.PI} shirt="#7c3aed" inner="#f5f3ff" pants="#27272a" hair="#1e293b" hairStyle="PONYTAIL" accent="#c084fc" holdingCup />

      {/* Street Coffee & Bánh Mì Cart (West Plaza Approach) */}
      <group position={[-32.2, -0.52, 34.0]}>
        <mesh position={[0, 0.55, 0]}>
          <boxGeometry args={[2.6, 1.0, 1.25]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.55, 0.64]}>
          <boxGeometry args={[2.4, 0.52, 0.05]} />
          <meshStandardMaterial color="#ea580c" roughness={0.45} />
        </mesh>
        <mesh position={[0, 2.25, 0]} rotation={[0.12, 0, 0]}>
          <boxGeometry args={[3.0, 0.12, 1.7]} />
          <meshStandardMaterial color="#dc2626" roughness={0.55} />
        </mesh>
        <mesh position={[-1.25, 1.6, -0.55]}>
          <cylinderGeometry args={[0.04, 0.04, 1.25, 6]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <mesh position={[1.25, 1.6, -0.55]}>
          <cylinderGeometry args={[0.04, 0.04, 1.25, 6]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <SeatedCitizen position={[0, 0.15, -0.95]} rotY={0} shirt="#ea580c" inner="#fef3c7" hair="#1e293b" hairStyle="CAP" accent="#f97316" />
        <SeatedCitizen position={[-0.65, 0.12, 1.35]} rotY={Math.PI} shirt="#0d9488" inner="#f0fdfa" hair="#291c14" hairStyle="BUN" accent="#2dd4bf" holdingCup />
        <SeatedCitizen position={[0.75, 0.12, 1.45]} rotY={Math.PI} shirt="#d97706" inner="#ffffff" hair="#3f2e21" hairStyle="SHORT" accent="#fbbf24" />
      </group>

      {/* ================= 5. LIVE TENNIS MATCH & BASKETBALL SHOOTAROUND (SW SPORTS COMPLEX) ================= */}
      <group position={[-46.2, -0.5, 60]}>
        <group ref={tennisP1Ref} position={[0, 0, 4.8]} rotation={[0, Math.PI, 0]}>
          <mesh position={[0, 1.0, 0]}>
            <capsuleGeometry args={[0.165, 0.25, 6, 10]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          <group position={[0, 1.44, 0]}>
            <CitizenHead skin="#f1c27d" hair="#1e293b" hairStyle="CAP" accent="#0284c7" />
          </group>
          <mesh position={[-0.1, 0.36, 0]}>
            <capsuleGeometry args={[0.065, 0.42, 6, 8]} />
            <meshStandardMaterial color="#0284c7" />
          </mesh>
          <mesh position={[0.1, 0.36, 0]}>
            <capsuleGeometry args={[0.065, 0.42, 6, 8]} />
            <meshStandardMaterial color="#0284c7" />
          </mesh>
          <group position={[0.25, 1.15, 0]}>
            <mesh position={[0, -0.18, 0.18]}>
              <boxGeometry args={[0.1, 0.1, 0.45]} />
              <meshStandardMaterial color="#f1c27d" />
            </mesh>
            <mesh position={[0, -0.18, 0.62]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.18, 0.03, 6, 12]} />
              <meshStandardMaterial color="#ef4444" />
            </mesh>
          </group>
        </group>

        <group ref={tennisP2Ref} position={[0, 0, -4.8]}>
          <mesh position={[0, 1.0, 0]}>
            <capsuleGeometry args={[0.165, 0.25, 6, 10]} />
            <meshStandardMaterial color="#facc15" />
          </mesh>
          <group position={[0, 1.44, 0]}>
            <CitizenHead skin="#e0ac69" hair="#291c14" hairStyle="PONYTAIL" accent="#facc15" />
          </group>
          <mesh position={[-0.1, 0.36, 0]}>
            <capsuleGeometry args={[0.065, 0.42, 6, 8]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0.1, 0.36, 0]}>
            <capsuleGeometry args={[0.065, 0.42, 6, 8]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <group position={[0.25, 1.15, 0]}>
            <mesh position={[0, -0.18, 0.18]}>
              <boxGeometry args={[0.1, 0.1, 0.45]} />
              <meshStandardMaterial color="#e0ac69" />
            </mesh>
            <mesh position={[0, -0.18, 0.62]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.18, 0.03, 6, 12]} />
              <meshStandardMaterial color="#38bdf8" />
            </mesh>
          </group>
        </group>

        <mesh ref={tennisBallRef} position={[0, 1.2, 0]}>
          <sphereGeometry args={[0.11, 8, 8]} />
          <meshBasicMaterial color="#bef264" toneMapped={false} />
        </mesh>
      </group>

      {/* Basketball Shootaround */}
      <group position={[-32.6, -0.5, 60]}>
        <group ref={bballPlayerRef} position={[0, 0, -1.6]} rotation={[0, Math.PI, 0]}>
          <mesh position={[0, 1.02, 0]}>
            <capsuleGeometry args={[0.175, 0.27, 6, 10]} />
            <meshStandardMaterial color="#dc2626" />
          </mesh>
          <group position={[0, 1.48, 0]}>
            <CitizenHead skin="#e0ac69" hair="#111827" hairStyle="SHORT" accent="#dc2626" />
          </group>
          <mesh position={[0, 0.38, 0]}>
            <capsuleGeometry args={[0.14, 0.4, 6, 8]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
        </group>
        <SeatedCitizen position={[2.2, 0.15, -3.4]} rotY={-Math.PI / 2} shirt="#2563eb" inner="#ffffff" hairStyle="CAP" accent="#3b82f6" />
        <mesh ref={bballRef} position={[0, 1.5, -2.0]}>
          <sphereGeometry args={[0.18, 10, 10]} />
          <meshStandardMaterial color="#f97316" roughness={0.6} />
        </mesh>
      </group>

      {/* ================= 6. OUTDOOR YOGA / TAI-CHI CLASS & SPECTATORS (SE AMPHITHEATER) ================= */}
      <group position={[40, -0.5, 60]}>
        {[
          { x: 0, z: 3.4, shirt: '#f43f5e', mat: '#fb7185', hs: 'BUN' as HairStyle },
          { x: -3.2, z: 5.8, shirt: '#0284c7', mat: '#7dd3fc', hs: 'PONYTAIL' as HairStyle },
          { x: -1.1, z: 5.8, shirt: '#10b981', mat: '#6ee7b7', hs: 'BOB' as HairStyle },
          { x: 1.1, z: 5.8, shirt: '#8b5cf6', mat: '#d8b4fe', hs: 'SHORT' as HairStyle },
          { x: 3.2, z: 5.8, shirt: '#d97706', mat: '#fde047', hs: 'BUN' as HairStyle },
        ].map((yg, yi) => (
          <group key={`yoga-${yi}`} position={[yg.x, 0, yg.z]} rotation={[0, yi === 0 ? 0 : Math.PI, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
              <planeGeometry args={[0.9, 1.85]} />
              <meshStandardMaterial color={yg.mat} roughness={0.85} />
            </mesh>
            <group
              ref={(el) => {
                yogaRefs.current[yi] = el;
              }}
            >
              <mesh position={[0, 1.0, 0]}>
                <capsuleGeometry args={[0.16, 0.24, 6, 10]} />
                <meshStandardMaterial color={yg.shirt} />
              </mesh>
              <group position={[0, 1.44, 0]}>
                <CitizenHead skin="#ffdbac" hair="#291c14" hairStyle={yg.hs} accent={yg.shirt} />
              </group>
              <group position={[-0.22, 1.18, 0]}>
                <mesh position={[0, -0.2, 0]}>
                  <capsuleGeometry args={[0.048, 0.26, 6, 8]} />
                  <meshStandardMaterial color={yg.shirt} />
                </mesh>
              </group>
              <group position={[0.22, 1.18, 0]}>
                <mesh position={[0, -0.2, 0]}>
                  <capsuleGeometry args={[0.048, 0.26, 6, 8]} />
                  <meshStandardMaterial color={yg.shirt} />
                </mesh>
              </group>
              <mesh position={[0, 0.36, 0]}>
                <capsuleGeometry args={[0.125, 0.42, 6, 8]} />
                <meshStandardMaterial color="#1e293b" />
              </mesh>
            </group>
          </group>
        ))}
        <SeatedCitizen position={[-4.5, 0.35, -5.2]} rotY={0.6} shirt="#db2777" inner="#fdf2f8" hairStyle="BOB" accent="#f472b6" />
        <SeatedCitizen position={[0, 0.7, -8.5]} rotY={0} shirt="#0369a1" inner="#e0f2fe" hairStyle="CAP" accent="#38bdf8" />
        <SeatedCitizen position={[4.5, 0.35, -5.2]} rotY={-0.6} shirt="#15803d" inner="#f0fdf4" hairStyle="BUN" accent="#4ade80" />
      </group>

      {/* ================= 7. NORTH-EAST ZEN POND TEA DRINKERS & PHOTOGRAPHER ================= */}
      <SeatedCitizen position={[40.8, 0.08, -55.2]} rotY={Math.PI / 2} shirt="#b45309" inner="#fef3c7" hairStyle="BUN" accent="#f59e0b" holdingCup />
      <SeatedCitizen position={[43.2, 0.08, -55.2]} rotY={-Math.PI / 2} shirt="#0f766e" inner="#ccfbf1" hairStyle="SHORT" accent="#2dd4bf" holdingCup />
      <SeatedCitizen position={[42.0, -0.18, -48.2]} rotY={Math.PI} shirt="#be185d" inner="#fce7f3" hairStyle="PONYTAIL" accent="#f472b6" />
      <group position={[34.5, -0.52, -52.5]} rotation={[0, 0.5, 0]}>
        <SeatedCitizen position={[0, 0.15, 0]} rotY={0} shirt="#4338ca" inner="#e0e7ff" hairStyle="CAP" accent="#818cf8" />
        <mesh position={[0, 0.75, 0.85]}>
          <cylinderGeometry args={[0.04, 0.22, 1.5, 6]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
        <mesh position={[0, 1.54, 0.85]}>
          <boxGeometry args={[0.24, 0.18, 0.24]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
      </group>

      {/* ================= 8. WAITING BUS STOP COMMUTERS (X=18, Z=36.0) ================= */}
      <SeatedCitizen position={[16.8, -0.45, 35.7]} rotY={0} shirt="#0284c7" inner="#ffffff" pants="#0f172a" hairStyle="SHORT" accent="#38bdf8" />
      <SeatedCitizen position={[18.2, -0.45, 35.7]} rotY={0} shirt="#e11d48" inner="#fff1f2" pants="#334155" hairStyle="BUN" accent="#fb7185" holdingCup />
      <SeatedCitizen position={[19.8, -0.35, 36.2]} rotY={-0.3} shirt="#d97706" inner="#fefce8" pants="#292524" hairStyle="CAP" accent="#fbbf24" />

      {/* ================= 9. 4 WORKING TRAFFIC LIGHTS & CRISP ZEBRA CROSSWALKS ================= */}
      {TRAFFIC_LIGHTS.map((tl, idx) => (
        <group key={`tlight-${idx}`} position={[tl.x, -0.52, tl.z]} rotation={[0, tl.rotY, 0]}>
          <mesh position={[0, 2.4, 0]}>
            <cylinderGeometry args={[0.08, 0.11, 4.8, 8]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[0, 4.2, 0.22]}>
            <boxGeometry args={[0.42, 1.15, 0.34]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} />
          </mesh>
          <mesh position={[0, 4.55, 0.41]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshBasicMaterial
              ref={(el) => {
                lightRedRefs.current[idx] = el;
              }}
              color="#ef4444"
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 4.2, 0.41]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshBasicMaterial
              ref={(el) => {
                lightYelRefs.current[idx] = el;
              }}
              color="#facc15"
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 3.85, 0.41]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshBasicMaterial
              ref={(el) => {
                lightGrnRefs.current[idx] = el;
              }}
              color="#22c55e"
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* Crisp White Zebra Crosswalks at Main Boulevard Crossings */}
      {[
        { x: -13.5, z: 41.0, rotY: 0 },
        { x: 13.5, z: 41.0, rotY: 0 },
        { x: -13.5, z: -32.5, rotY: 0 },
        { x: 13.5, z: -32.5, rotY: 0 },
        { x: -62.0, z: 18.0, rotY: Math.PI / 2 },
        { x: 62.0, z: 18.0, rotY: Math.PI / 2 },
      ].map((cw, ci) => (
        <group key={`zebra-${ci}`} position={[cw.x, -0.495, cw.z]} rotation={[0, cw.rotY, 0]}>
          {[-3.2, -1.9, -0.6, 0.7, 2.0, 3.3].map((sz, si) => (
            <mesh key={`zs-${si}`} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, sz]}>
              <planeGeometry args={[3.4, 0.62]} />
              <meshStandardMaterial
                color={isNight ? '#94a3b8' : '#f8fafc'}
                emissive={isNightOrSunset ? '#e2e8f0' : '#000000'}
                emissiveIntensity={isNight ? 0.15 : 0}
                roughness={0.8}
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
});
