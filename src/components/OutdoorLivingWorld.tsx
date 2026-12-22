import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LightingMode } from '../shared/officeData';
import { useOfficeStore } from '../store/officeStore';
import { OfficeTextures } from '../utils/textures';
import { RealWorldCitizens } from './RealWorldCitizens';

interface OutdoorLivingWorldProps {
  lightingMode: LightingMode;
  textures: OfficeTextures;
}

const FOUNTAIN_DROP_COUNT = 48;
const BIRD_COUNT = 10;
const BOLLARD_COUNT = 8;

const ROAD_CARS: {
  color: string;
  z: number;
  x?: number;
  axis?: 'x' | 'z';
  dir: number;
  speed: number;
  offset: number;
  kind: string;
}[] = [
  { color: '#ef4444', z: 39.5, axis: 'x', dir: 1, speed: 9.5, offset: -55, kind: 'suv' },
  { color: '#facc15', z: 42.3, axis: 'x', dir: -1, speed: 8.2, offset: 35, kind: 'taxi' },
  { color: '#3b82f6', z: -31.0, axis: 'x', dir: 1, speed: 10.2, offset: -20, kind: 'sedan' },
  { color: '#f8fafc', z: -33.8, axis: 'x', dir: -1, speed: 7.4, offset: 50, kind: 'van' },
  { color: '#10b981', z: 0, x: -60.5, axis: 'z', dir: 1, speed: 9.0, offset: -40, kind: 'suv' },
  { color: '#a855f7', z: 0, x: 63.5, axis: 'z', dir: -1, speed: 8.6, offset: 30, kind: 'sedan' },
];

// Stylized citizens are now rendered via RealWorldCitizens.tsx (removed legacy blocky PEDESTRIANS)

/**
 * Rich, Living Outdoor World (60 FPS via InstancedMesh & lightweight procedural animations):
 * 1. Central Plaza Animated Water Fountain (48 instanced parabolic water droplets)
 * 2. Elevated High-Speed Skytrain / Monorail cruising North skyline
 * 3. Executive Helicopter orbiting/hovering above Floor 4 Helipad
 * 4. Colorful Hot Air Balloon floating over city skyline
 * 5. East Eco Lake with Wooden Bridge, Sailboat & Swimming Swans
 * 6. 2-Way Multi-Color City Traffic Cars + 6 Strolling Park Pedestrians
 * 7. Flock of 10 Animated Flying Birds + Park Clock Tower & Glowing City Billboards
 */
export const OutdoorLivingWorld: React.FC<OutdoorLivingWorldProps> = React.memo(({ lightingMode, textures }) => {
  const graphicsQuality = useOfficeStore((s) => s.graphicsQuality);
  const isNight = lightingMode === 'NIGHT';
  const isNightOrSunset = lightingMode !== 'DAY';

  const fountainDropsRef = useRef<THREE.InstancedMesh>(null);
  const skytrainRef = useRef<THREE.Group>(null);
  const heliRef = useRef<THREE.Group>(null);
  const heliMainRotorRef = useRef<THREE.Mesh>(null);
  const heliTailRotorRef = useRef<THREE.Mesh>(null);
  const balloonRef = useRef<THREE.Group>(null);
  const boatRef = useRef<THREE.Group>(null);
  const swan1Ref = useRef<THREE.Group>(null);
  const swan2Ref = useRef<THREE.Group>(null);
  const carRefs = useRef<(THREE.Group | null)[]>([]);
  const birdRefs = useRef<(THREE.Group | null)[]>([]);
  const busRef = useRef<THREE.Group>(null);
  const bollardBodyRef = useRef<THREE.InstancedMesh>(null);
  const bollardGlowRef = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Populate 8 modern architectural LED bollards framing the South Fountain Plaza (zero per-frame cost)
  useEffect(() => {
    if (!bollardBodyRef.current || !bollardGlowRef.current) return;
    for (let i = 0; i < BOLLARD_COUNT; i++) {
      const a = (i / BOLLARD_COUNT) * Math.PI * 2 + Math.PI / 8;
      const r = 4.65;
      const bx = Math.cos(a) * r;
      const bz = 29.2 + Math.sin(a) * r;

      dummy.position.set(bx, -0.08, bz);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bollardBodyRef.current.setMatrixAt(i, dummy.matrix);

      dummy.position.set(bx, 0.36, bz);
      dummy.updateMatrix();
      bollardGlowRef.current.setMatrixAt(i, dummy.matrix);
    }
    bollardBodyRef.current.instanceMatrix.needsUpdate = true;
    bollardGlowRef.current.instanceMatrix.needsUpdate = true;
  }, [dummy]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;

    // 1. Fountain parabolic animated droplets (48 instanced spheres)
    if (fountainDropsRef.current) {
      for (let i = 0; i < FOUNTAIN_DROP_COUNT; i++) {
        const ring = i % 3;
        const angle = (i / FOUNTAIN_DROP_COUNT) * Math.PI * 2 * 3 + t * 0.4;
        const cycle = (t * (0.95 + ring * 0.15) + i * 0.17) % 1;
        const maxR = ring === 0 ? 0.85 : ring === 1 ? 1.55 : 2.15;
        const maxH = ring === 0 ? 2.4 : ring === 1 ? 1.8 : 1.25;
        const r = cycle * maxR;
        const y = 0.55 + Math.sin(cycle * Math.PI) * maxH;
        dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
        const s = 0.055 + (1 - cycle) * 0.045;
        dummy.scale.set(s, s * 1.4, s);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        fountainDropsRef.current.setMatrixAt(i, dummy.matrix);
      }
      fountainDropsRef.current.instanceMatrix.needsUpdate = true;
    }

    // 2. Elevated Skytrain smooth glide along X: -64..+64 at Z = -41, Y = 10.6
    if (skytrainRef.current) {
      const tx = Math.sin(t * 0.22) * 58;
      skytrainRef.current.position.x = tx;
    }

    // 3. Executive Helicopter orbiting gracefully above Rooftop Helipad (Y ~ 21..23.5)
    if (heliRef.current) {
      const a = t * 0.28;
      const hx = -17 + Math.cos(a) * 14;
      const hz = Math.sin(a) * 11;
      const hy = 21.8 + Math.sin(t * 1.1) * 0.9;
      heliRef.current.position.set(hx, hy, hz);
      heliRef.current.rotation.y = -a + Math.PI;
      heliRef.current.rotation.z = 0.08;
    }
    if (heliMainRotorRef.current) heliMainRotorRef.current.rotation.y += dt * 26;
    if (heliTailRotorRef.current) heliTailRotorRef.current.rotation.x += dt * 32;

    // 4. Hot Air Balloon drifting gently over East skyline (exact hero framing!)
    if (balloonRef.current) {
      balloonRef.current.position.y = 26.5 + Math.sin(t * 0.45) * 1.4;
      balloonRef.current.position.x = 34 + Math.cos(t * 0.12) * 3.5;
      balloonRef.current.rotation.y = t * 0.12;
    }

    // 5. East Eco Lake Sailboat & Swans (positioned cleanly North of EV Hub at X=47.0, Z=-7.5 — ZERO overlap!)
    if (boatRef.current) {
      const ba = t * 0.22;
      boatRef.current.position.set(47.0 + Math.cos(ba) * 3.2, -0.45, -7.5 + Math.sin(ba) * 4.2);
      boatRef.current.rotation.y = -ba + Math.PI;
      boatRef.current.rotation.z = Math.sin(t * 1.8) * 0.04;
    }
    if (swan1Ref.current) {
      const sa1 = -t * 0.35;
      swan1Ref.current.position.set(46.2 + Math.cos(sa1) * 1.9, -0.42, -3.5 + Math.sin(sa1) * 1.9);
      swan1Ref.current.rotation.y = -sa1;
    }
    if (swan2Ref.current) {
      const sa2 = -t * 0.35 + 0.65;
      swan2Ref.current.position.set(46.2 + Math.cos(sa2) * 1.6, -0.42, -3.5 + Math.sin(sa2) * 1.6);
      swan2Ref.current.rotation.y = -sa2;
    }

    // 6. 4-Way City Traffic Cars (East-West + West/East North-South Boulevards) + Double-Decker Red Bus
    ROAD_CARS.forEach((car, idx) => {
      const grp = carRefs.current[idx];
      if (!grp) return;
      const span = 180;
      const raw = ((t * car.speed * car.dir + car.offset + 90) % span + span) % span - 90;
      if (car.axis === 'z') {
        grp.position.set(car.x ?? 62, -0.5, raw);
        grp.rotation.y = car.dir > 0 ? 0 : Math.PI;
      } else {
        grp.position.set(raw, -0.5, car.z);
        grp.rotation.y = car.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
    });
    if (busRef.current) {
      const span = 180;
      const bx = ((t * 6.4 + 20 + 90) % span + span) % span - 90;
      busRef.current.position.set(bx, -0.5, 40.8);
      busRef.current.rotation.y = Math.PI / 2;
    }

    // 8. Flock of 10 Animated Flying Birds
    for (let i = 0; i < BIRD_COUNT; i++) {
      const b = birdRefs.current[i];
      if (!b) continue;
      const angle = t * 0.36 + i * 0.62;
      const radius = 26 + (i % 3) * 8;
      const bx = Math.cos(angle) * radius;
      const bz = Math.sin(angle) * (radius * 0.72);
      const by = 22 + (i % 4) * 2.2 + Math.sin(t * 2.2 + i) * 0.7;
      b.position.set(bx, by, bz);
      b.rotation.y = -angle;
      const wingFlap = Math.sin(t * 11 + i * 1.4) * 0.55;
      if (b.children[1]) b.children[1].rotation.z = wingFlap;
      if (b.children[2]) b.children[2].rotation.z = -wingFlap;
    }
  });

  return (
    <group>
      {/* ================= 1. SOUTH PLAZA ARCHITECTURAL REFLECTIVE WATER FOUNTAIN (X=0, Z=29.2) ================= */}
      <group position={[0, -0.5, 29.2]}>
        {/* Outer Sleek Dark-Granite Rim */}
        <mesh position={[0, 0.22, 0]}>
          <cylinderGeometry args={[3.25, 3.45, 0.44, 32]} />
          <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.35} />
        </mesh>
        {/* Subtle Cyan Underwater LED Ring */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.45, 0]}>
          <ringGeometry args={[2.75, 2.9, 32]} />
          <meshBasicMaterial color="#38bdf8" toneMapped={false} />
        </mesh>
        {/* Reflective Water Mirror Surface */}
        <mesh position={[0, 0.41, 0]}>
          <cylinderGeometry args={[2.82, 2.82, 0.14, 32]} />
            <meshStandardMaterial
            color="#0284c7"
            emissive="#0ea5e9"
            emissiveIntensity={isNight ? 0.85 : 0.22}
            roughness={0.08}
            metalness={0.45}
          />
        </mesh>
        {/* Minimalist Brushed-Steel Tiered Spire */}
        <mesh position={[0, 0.85, 0]}>
          <cylinderGeometry args={[0.38, 0.65, 1.0, 16]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.25} />
        </mesh>
        <mesh position={[0, 1.32, 0]}>
          <cylinderGeometry args={[0.98, 0.5, 0.18, 20]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.55} roughness={0.25} />
        </mesh>
        {/* 48 Instanced Animated Water Jets */}
        <instancedMesh ref={fountainDropsRef} args={[undefined, undefined, FOUNTAIN_DROP_COUNT]}>
          <sphereGeometry args={[1, 6, 6]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.82} />
        </instancedMesh>

        {/* 4 Manicured Trimmed Green Hedge Planters around Fountain (replacing colorful balls) */}
        {[0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].map((ang, hi) => (
          <group key={`hedge-${hi}`} rotation={[0, ang + Math.PI / 4, 0]}>
            {/* Stone Planter Box */}
            <mesh position={[0, 0.24, 4.15]}>
              <boxGeometry args={[2.5, 0.44, 0.92]} />
              <meshStandardMaterial color="#334155" roughness={0.55} metalness={0.2} />
            </mesh>
            {/* Trimmed Architectural Deep-Emerald Boxwood Hedge */}
            <mesh position={[0, 0.58, 4.15]}>
              <boxGeometry args={[2.28, 0.46, 0.72]} />
              <meshStandardMaterial color="#15803d" roughness={0.82} />
            </mesh>
            {/* Lighter Fresh Foliage Top Trim */}
            <mesh position={[0, 0.82, 4.15]}>
              <boxGeometry args={[2.16, 0.1, 0.62]} />
              <meshStandardMaterial color="#22c55e" roughness={0.8} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ================= 2. ELEVATED CONCRETE MONORAIL VIADUCT (NORTH SKYLINE, Z=-41) ================= */}
      <group position={[0, 0, -41]}>
        {/* Sleek Light Architectural Concrete Track Beam */}
        <mesh position={[0, 9.6, 0]}>
          <boxGeometry args={[260, 0.92, 2.4]} />
          <meshStandardMaterial color="#b9c1cb" roughness={0.68} metalness={0.08} />
        </mesh>
        {/* Subtle Night Guide Rail Strip */}
        <mesh position={[0, 10.08, 1.22]}>
          <boxGeometry args={[260, 0.1, 0.06]} />
          <meshStandardMaterial
            color={isNightOrSunset ? '#38bdf8' : '#64748b'}
            emissive={isNightOrSunset ? '#38bdf8' : '#000000'}
            emissiveIntensity={isNight ? 1.8 : 0}
          />
        </mesh>
        {/* Clean Light-Grey Concrete T-Piers */}
        {[-100, -80, -60, -40, -20, 0, 20, 40, 60, 80, 100].map((px) => (
          <mesh key={`rail-pil-${px}`} position={[px, 4.5, 0]}>
            <boxGeometry args={[1.25, 10.2, 1.35]} />
            <meshStandardMaterial color="#aeb7c2" roughness={0.72} />
          </mesh>
        ))}
        {/* 3-Car Modern Silver-White Express Monorail Train */}
        <group ref={skytrainRef} position={[0, 10.9, 0]}>
          {[-8.4, 0, 8.4].map((cx, ci) => (
            <group key={`car-${ci}`} position={[cx, 0, 0]}>
              <mesh>
                <boxGeometry args={[7.8, 1.72, 1.9]} />
                <meshStandardMaterial color="#eceff3" roughness={0.28} metalness={0.28} />
              </mesh>
              <mesh position={[0, -0.35, 0.97]}>
                <boxGeometry args={[7.82, 0.18, 0.05]} />
                <meshStandardMaterial color="#475569" roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.22, 0.96]}>
                <boxGeometry args={[6.8, 0.58, 0.05]} />
                <meshStandardMaterial
                  color="#1e293b"
                  emissive={isNightOrSunset ? '#fef08a' : '#000000'}
                  emissiveIntensity={isNight ? 1.4 : 0}
                />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* ================= 3. EXECUTIVE HELICOPTER (ORBITING ABOVE FLOOR 4) ================= */}
      <group ref={heliRef} position={[-17, 22, 0]}>
        {/* Fuselage */}
        <mesh>
          <boxGeometry args={[1.7, 1.25, 3.4]} />
          <meshStandardMaterial color="#0f172a" metalness={0.65} roughness={0.25} />
        </mesh>
        {/* Gold Accent Stripe */}
        <mesh position={[0, -0.1, 0]}>
          <boxGeometry args={[1.74, 0.22, 3.2]} />
          <meshBasicMaterial color="#f59e0b" toneMapped={false} />
        </mesh>
        {/* Cockpit Windshield */}
        <mesh position={[0, 0.12, 1.45]}>
          <boxGeometry args={[1.45, 0.65, 0.85]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.6} roughness={0.1} />
        </mesh>
        {/* Tail Boom */}
        <mesh position={[0, 0.15, -3.1]}>
          <boxGeometry args={[0.35, 0.35, 3.2]} />
          <meshStandardMaterial color="#1e293b" metalness={0.6} />
        </mesh>
        {/* Landing Skids */}
        <mesh position={[-0.75, -0.82, 0]}>
          <boxGeometry args={[0.12, 0.12, 3.0]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.8} />
        </mesh>
        <mesh position={[0.75, -0.82, 0]}>
          <boxGeometry args={[0.12, 0.12, 3.0]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.8} />
        </mesh>
        {/* Main Spinning Rotor */}
        <mesh ref={heliMainRotorRef} position={[0, 0.95, 0]}>
          <boxGeometry args={[6.4, 0.06, 0.24]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.7} />
        </mesh>
        {/* Tail Spinning Rotor */}
        <mesh ref={heliTailRotorRef} position={[0.25, 0.25, -4.6]}>
          <boxGeometry args={[0.06, 1.2, 0.16]} />
          <meshStandardMaterial color="#fbbf24" />
        </mesh>
      </group>

      {/* ================= 4. WARM STRIPED HOT AIR BALLOON IN EAST SKYLINE ================= */}
      <group ref={balloonRef} position={[34, 26.5, -52]}>
        <mesh position={[0, 2.2, 0]}>
          <sphereGeometry args={[3.4, 18, 16]} />
          <meshStandardMaterial color="#dc4c3e" roughness={0.62} />
        </mesh>
        <mesh position={[0, 2.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.42, 0.42, 8, 24]} />
          <meshStandardMaterial color="#f5e6c8" roughness={0.62} />
        </mesh>
        <mesh position={[0, 3.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.15, 0.35, 8, 24]} />
          <meshStandardMaterial color="#eab308" roughness={0.58} />
        </mesh>
        <mesh position={[0, -0.9, 0]}>
          <coneGeometry args={[1.6, 1.8, 14]} />
          <meshStandardMaterial color="#f5e6c8" roughness={0.62} />
        </mesh>
        {/* Glowing Burner Flame */}
        <mesh position={[0, -1.9, 0]}>
          <sphereGeometry args={[0.38, 8, 8]} />
          <meshBasicMaterial color="#fb923c" toneMapped={false} />
        </mesh>
        {/* Wicker Basket */}
        <mesh position={[0, -3.2, 0]}>
          <boxGeometry args={[1.2, 1.0, 1.2]} />
          <meshStandardMaterial color="#92400e" roughness={0.85} />
        </mesh>
      </group>

      {/* ================= 5. EAST ECO LAKE + WOODEN BRIDGE + SAILBOAT + SWANS (X=47.0, Z=-7.5 — ZERO EV HUB OVERLAP!) ================= */}
      <group>
        <mesh position={[47.0, -0.52, -7.5]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[8.4, 28]} />
          <meshStandardMaterial
            map={textures.waterRipple}
            color={isNight ? '#0369a1' : '#38bdf8'}
            emissive="#0369a1"
            emissiveIntensity={isNight ? 0.45 : 0.1}
            roughness={0.14}
            metalness={0.34}
          />
        </mesh>
        <mesh position={[47.0, -0.54, -7.5]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[8.3, 9.1, 28]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.78} />
        </mesh>
        <group position={[39.6, -0.35, -7.5]}>
          <mesh>
            <boxGeometry args={[4.0, 0.18, 2.2]} />
            <meshStandardMaterial color="#854d0e" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.5, -1.0]}>
            <boxGeometry args={[4.0, 0.1, 0.1]} />
            <meshStandardMaterial color="#92400e" />
          </mesh>
          <mesh position={[0, 0.5, 1.0]}>
            <boxGeometry args={[4.0, 0.1, 0.1]} />
            <meshStandardMaterial color="#92400e" />
          </mesh>
        </group>

        {/* Animated Mini Sailboat */}
        <group ref={boatRef} position={[46, -0.45, -2]}>
          <mesh position={[0, 0.15, 0]}>
            <boxGeometry args={[0.9, 0.32, 2.1]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.35} />
          </mesh>
          <mesh position={[0, 1.15, 0]}>
            <cylinderGeometry args={[0.04, 0.05, 2.0, 6]} />
            <meshStandardMaterial color="#78350f" />
          </mesh>
          <mesh position={[0.02, 1.2, 0.25]}>
            <boxGeometry args={[0.06, 1.5, 1.1]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.25} />
          </mesh>
        </group>

        {/* 2 White Swans Swimming */}
        {[swan1Ref, swan2Ref].map((sRef, idx) => (
          <group key={`swan-${idx}`} ref={sRef} position={[44.5, -0.42, 3.2]}>
            <mesh position={[0, 0.14, 0]}>
              <sphereGeometry args={[0.22, 8, 8]} />
              <meshStandardMaterial color="#ffffff" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.36, 0.18]}>
              <cylinderGeometry args={[0.05, 0.07, 0.34, 6]} />
              <meshStandardMaterial color="#ffffff" />
            </mesh>
            <mesh position={[0, 0.5, 0.24]}>
              <sphereGeometry args={[0.08, 6, 6]} />
              <meshStandardMaterial color="#f97316" />
            </mesh>
          </group>
        ))}
      </group>

      {/* ================= 6. MULTI-COLOR 2-WAY CITY TRAFFIC CARS ================= */}
      {ROAD_CARS.map((car, idx) => (
        <group
          key={`road-car-${idx}`}
          ref={(el) => {
            carRefs.current[idx] = el;
          }}
          position={[car.offset, -0.5, car.z]}
        >
          {/* Body */}
          <mesh position={[0, 0.55, 0]}>
            <boxGeometry args={[1.95, 0.72, car.kind === 'van' ? 4.4 : 3.8]} />
            <meshStandardMaterial color={car.color} roughness={0.28} metalness={0.45} />
          </mesh>
          {/* Cabin */}
          <mesh position={[0, 1.1, car.kind === 'van' ? 0.1 : -0.25]}>
            <boxGeometry args={[1.7, 0.58, car.kind === 'van' ? 3.4 : 2.0]} />
            <meshStandardMaterial color="#1e293b" roughness={0.18} metalness={0.5} />
          </mesh>
          {/* Headlights */}
          <mesh position={[-0.62, 0.55, car.kind === 'van' ? 2.22 : 1.92]}>
            <boxGeometry args={[0.35, 0.18, 0.08]} />
            <meshBasicMaterial color="#fef08a" toneMapped={false} />
          </mesh>
          <mesh position={[0.62, 0.55, car.kind === 'van' ? 2.22 : 1.92]}>
            <boxGeometry args={[0.35, 0.18, 0.08]} />
            <meshBasicMaterial color="#fef08a" toneMapped={false} />
          </mesh>
          {/* L4: Soft Headlight Ground Beam Cone at Sunset/Night (zero PointLight cost!) */}
          {isNightOrSunset && (
            <mesh
              position={[0, 0.06, car.kind === 'van' ? 4.3 : 4.0]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[2.1, 4.2]} />
              <meshBasicMaterial
                color="#fef08a"
                transparent
                opacity={isNight ? 0.24 : 0.12}
                depthWrite={false}
              />
            </mesh>
          )}
          {/* Taillights */}
          <mesh position={[0, 0.55, car.kind === 'van' ? -2.22 : -1.92]}>
            <boxGeometry args={[1.55, 0.16, 0.08]} />
            <meshBasicMaterial color="#ef4444" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* ================= 8. FLOCK OF 10 ANIMATED FLYING BIRDS ================= */}
      {Array.from({ length: BIRD_COUNT }).map((_, i) => (
        <group
          key={`bird-${i}`}
          ref={(el) => {
            birdRefs.current[i] = el;
          }}
          position={[20, 24, 0]}
        >
          {/* Body */}
          <mesh>
            <boxGeometry args={[0.18, 0.14, 0.52]} />
            <meshBasicMaterial color={i % 2 === 0 ? '#f8fafc' : '#e2e8f0'} />
          </mesh>
          {/* Left Wing */}
          <mesh position={[-0.35, 0.02, 0]}>
            <boxGeometry args={[0.62, 0.04, 0.24]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          {/* Right Wing */}
          <mesh position={[0.35, 0.02, 0]}>
            <boxGeometry args={[0.62, 0.04, 0.24]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      ))}

      {/* ================= 9. PARK CLOCK TOWER & CITY LED BILLBOARDS ================= */}
      {/* Sleek Architectural Matte-Charcoal Clock Monolith (East Plaza Terrace Corner X=36.0, Z=25.5) */}
      <group position={[36.0, -0.5, 25.5]}>
        <mesh position={[0, 2.9, 0]}>
          <boxGeometry args={[1.55, 5.8, 1.55]} />
          <meshStandardMaterial color="#20262f" roughness={0.38} metalness={0.5} />
        </mesh>
        <mesh position={[0, 5.88, 0]}>
          <boxGeometry args={[1.7, 0.16, 1.7]} />
          <meshStandardMaterial color="#333c48" metalness={0.6} />
        </mesh>
        {/* Minimalist Illuminated Clock Faces */}
        {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((ry, fi) => (
          <group key={`cf-${fi}`} position={[0, 4.75, 0]} rotation={[0, ry, 0]}>
            <mesh position={[0, 0, 0.8]}>
              <circleGeometry args={[0.52, 16]} />
              <meshBasicMaterial color="#f8fafc" />
            </mesh>
            <mesh position={[0, 0.14, 0.81]}>
              <boxGeometry args={[0.04, 0.28, 0.02]} />
              <meshBasicMaterial color="#0f172a" />
            </mesh>
            <mesh position={[0.12, 0, 0.81]}>
              <boxGeometry args={[0.24, 0.04, 0.02]} />
              <meshBasicMaterial color="#0f172a" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Clean Architectural Matte Dark Highway Billboards (North curb of South Avenue) */}
      {[
        { x: -34, z: 36.6, color: '#38bdf8' },
        { x: 34, z: 36.6, color: '#fbbf24' },
      ].map((bb, bi) => (
        <group key={`billboard-${bi}`} position={[bb.x, -0.5, bb.z]}>
          <mesh position={[0, 2.3, 0]}>
            <cylinderGeometry args={[0.24, 0.32, 4.6, 8]} />
            <meshStandardMaterial color="#252c36" metalness={0.65} />
          </mesh>
          <mesh position={[0, 5.1, 0]}>
            <boxGeometry args={[8.2, 3.0, 0.38]} />
            <meshStandardMaterial color="#181e26" roughness={0.42} metalness={0.4} />
          </mesh>
          <mesh position={[0, 5.1, 0.21]}>
            <planeGeometry args={[7.7, 2.55]} />
            <meshStandardMaterial
              color={isNightOrSunset ? bb.color : '#222831'}
              emissive={isNightOrSunset ? bb.color : '#000000'}
              emissiveIntensity={isNight ? 1.4 : 0}
              roughness={0.35}
            />
          </mesh>
        </group>
      ))}

      {/* ================= 10. MODERN ARCHITECTURAL LED BOLLARD LIGHTS (8 INSTANCED) ================= */}
      <instancedMesh ref={bollardBodyRef} args={[undefined, undefined, BOLLARD_COUNT]}>
        <cylinderGeometry args={[0.11, 0.13, 0.82, 10]} />
        <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.25} />
      </instancedMesh>
      <instancedMesh ref={bollardGlowRef} args={[undefined, undefined, BOLLARD_COUNT]}>
        <cylinderGeometry args={[0.105, 0.105, 0.14, 10]} />
        <meshBasicMaterial color={isNightOrSunset ? '#fef08a' : '#7dd3fc'} toneMapped={false} />
      </instancedMesh>

      {/* ================= 11. DOUBLE-DECKER CITY BUS & SMART BUS SHELTER ================= */}
      <group ref={busRef} position={[0, -0.5, 32.3]}>
        <mesh position={[0, 1.45, 0]}>
          <boxGeometry args={[2.3, 2.6, 7.2]} />
          <meshStandardMaterial color="#dc2626" roughness={0.3} metalness={0.35} />
        </mesh>
        {/* Lower & Upper Glowing Windows */}
        <mesh position={[1.17, 1.0, 0]}>
          <planeGeometry args={[6.4, 0.72]} />
          <meshBasicMaterial color={isNightOrSunset ? '#fef08a' : '#bae6fd'} />
        </mesh>
        <mesh position={[1.17, 2.1, 0]}>
          <planeGeometry args={[6.4, 0.72]} />
          <meshBasicMaterial color={isNightOrSunset ? '#fef08a' : '#bae6fd'} />
        </mesh>
        <mesh position={[-1.17, 1.0, 0]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[6.4, 0.72]} />
          <meshBasicMaterial color={isNightOrSunset ? '#fef08a' : '#bae6fd'} />
        </mesh>
        <mesh position={[-1.17, 2.1, 0]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[6.4, 0.72]} />
          <meshBasicMaterial color={isNightOrSunset ? '#fef08a' : '#bae6fd'} />
        </mesh>
        {/* Bus Headlights + Night Ground Cone */}
        <mesh position={[0, 0.55, 3.62]}>
          <boxGeometry args={[1.7, 0.22, 0.08]} />
          <meshBasicMaterial color="#fef08a" toneMapped={false} />
        </mesh>
        {isNightOrSunset && (
          <mesh position={[0, 0.06, 5.9]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[2.4, 4.6]} />
            <meshBasicMaterial color="#fef08a" transparent opacity={isNight ? 0.26 : 0.12} depthWrite={false} />
          </mesh>
        )}
      </group>

      {/* Glass Smart Bus Shelter (Expanded South Boulevard Stop: X=18, Z=36.0) */}
      <group position={[18, -0.5, 36.0]}>
        <mesh position={[0, 2.4, 0]}>
          <boxGeometry args={[5.2, 0.14, 1.9]} />
          <meshStandardMaterial color="#0ea5e9" metalness={0.5} roughness={0.25} />
        </mesh>
        <mesh position={[0, 1.2, -0.85]}>
          <boxGeometry args={[4.8, 2.2, 0.1]} />
          <meshStandardMaterial color="#bae6fd" transparent opacity={0.38} depthWrite={false} roughness={0.12} metalness={0.2} />
        </mesh>
        {/* L3: Glowing LED Smart Bus Route Screen */}
        <mesh position={[0, 1.55, -0.78]}>
          <planeGeometry args={[3.2, 1.0]} />
          <meshStandardMaterial
            map={textures.busRouteTex}
            emissive="#ffffff"
            emissiveMap={textures.busRouteTex}
            emissiveIntensity={isNightOrSunset ? 0.95 : 0.35}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[0, 0.5, -0.35]}>
          <boxGeometry args={[3.4, 0.12, 0.55]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.5} />
        </mesh>
      </group>

      {/* Real-World Living Neighborhood: Rendered in BALANCED & ULTRA (skipped in ECO to keep 60 FPS on laptop GPUs) */}
      {graphicsQuality !== 'ECO' && <RealWorldCitizens lightingMode={lightingMode} />}
    </group>
  );
});
