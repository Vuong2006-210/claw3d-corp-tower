import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LightingMode } from '../shared/officeData';
import { useBusinessStore } from '../store/businessStore';

interface OutdoorHighTechProps {
  lightingMode: LightingMode;
}

// 16 Solar Panels arranged across North lawn & West green zone
const SOLAR_PANELS: { x: number; z: number; rotY: number }[] = [
  // North Solar Farm (facing South sun)
  { x: -12, z: -40, rotY: 0 },
  { x: -8.5, z: -40, rotY: 0 },
  { x: -5, z: -40, rotY: 0 },
  { x: -1.5, z: -40, rotY: 0 },
  { x: 2, z: -40, rotY: 0 },
  { x: 5.5, z: -40, rotY: 0 },
  { x: 9, z: -40, rotY: 0 },
  { x: 12.5, z: -40, rotY: 0 },
  // Second row North Solar Farm
  { x: -12, z: -43.5, rotY: 0 },
  { x: -8.5, z: -43.5, rotY: 0 },
  { x: -5, z: -43.5, rotY: 0 },
  { x: -1.5, z: -43.5, rotY: 0 },
  // West Green Tech corner
  { x: -46, z: 6, rotY: Math.PI / 2 },
  { x: -46, z: 9.5, rotY: Math.PI / 2 },
  { x: -42.5, z: 6, rotY: Math.PI / 2 },
  { x: -42.5, z: 9.5, rotY: Math.PI / 2 },
];

// 4 Micro-Wind Turbines around perimeter corners
const WIND_TURBINES: [number, number][] = [
  [-48, -24],
  [-48, 22],
  [48, -22],
  [48, 19],
];

// 5 Smart EV Charging Pillars cleanly placed South of East Eco Lake (X=48.2, Z=6.5..20.5 — ZERO lake overlap!)
const EV_CHARGERS: [number, number][] = [
  [48.2, 7.2],
  [48.2, 10.4],
  [48.2, 13.6],
  [48.2, 16.8],
  [48.2, 20.0],
];

// 28 Recessed Ground Pathway LEDs framing North & Expanded South Walkways
const GROUND_LEDS: [number, number][] = [
  ...Array.from({ length: 14 }, (_, i) => [-32.5 + i * 5, 34.0] as [number, number]),
  ...Array.from({ length: 14 }, (_, i) => [-32.5 + i * 5, -22.0] as [number, number]),
];

// 4 E-Scooters at smart mobility dock (South-West plaza edge)
const ESCOOTERS: [number, number][] = [
  [-21.2, 25.4],
  [-20.3, 25.4],
  [-19.4, 25.4],
  [-18.5, 25.4],
];

function createHubSignTexture(companyName?: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 180;
  const ctx = canvas.getContext('2d')!;

  // Clean architectural brushed charcoal-slate stone monument plaque (matches reference!)
  ctx.fillStyle = '#252b34';
  ctx.fillRect(0, 0, 1024, 180);

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 1004, 160);

  const label = `${(companyName || 'CLAW3D CORP').trim().toUpperCase().slice(0, 20)} · HEADQUARTERS`;
  const fontSize = label.length > 28 ? 42 : 52;
  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 ${fontSize}px "Segoe UI", system-ui, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, 512, 96);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 24px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('4 FLOORS  ·  15 DEPARTMENTS  ·  60 AUTONOMOUS AI AGENTS', 512, 142);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const QuadcopterDrone: React.FC<{
  mode: 'PARKED' | 'TAKEOFF' | 'PATROL_A' | 'PATROL_B';
  basePos: [number, number, number];
  carryingBox?: boolean;
}> = ({ mode, basePos, carryingBox }) => {
  const groupRef = useRef<THREE.Group>(null);
  const rotorRefs = useRef<(THREE.Mesh | null)[]>([]);
  const phaseRef = useRef(mode === 'PATROL_B' ? Math.PI : 0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    phaseRef.current += dt;
    const t = phaseRef.current;

    // Spin rotors smoothly (slower when parked/charging, fast when flying)
    const spinSpeed = mode === 'PARKED' ? 3.5 : 28;
    for (let i = 0; i < 4; i++) {
      const r = rotorRefs.current[i];
      if (r) r.rotation.y += dt * spinSpeed * (i % 2 === 0 ? 1 : -1);
    }

    if (!groupRef.current) return;
    if (mode === 'PARKED') {
      groupRef.current.position.set(basePos[0], basePos[1], basePos[2]);
    } else if (mode === 'TAKEOFF') {
      // Smooth hover takeoff & landing cycle
      const lift = (Math.sin(t * 0.9) * 0.5 + 0.5) * 4.2;
      groupRef.current.position.set(basePos[0], basePos[1] + lift, basePos[2]);
      groupRef.current.rotation.y = Math.sin(t * 0.45) * 0.35;
    } else if (mode === 'PATROL_A') {
      const angle = t * 0.32;
      const rx = 18;
      const rz = 12;
      const x = -22 + Math.cos(angle) * rx;
      const z = -12 + Math.sin(angle) * rz;
      const y = 7.8 + Math.sin(t * 2.1) * 0.45;
      groupRef.current.position.set(x, y, z);
      groupRef.current.rotation.y = -angle;
    } else {
      const angle = t * 0.26;
      const x = 16 + Math.cos(angle) * 20;
      const z = 8 + Math.sin(angle) * 14;
      const y = 9.2 + Math.cos(t * 1.9) * 0.4;
      groupRef.current.position.set(x, y, z);
      groupRef.current.rotation.y = -angle;
    }
  });

  const arms: [number, number][] = [
    [-0.45, -0.45],
    [0.45, -0.45],
    [-0.45, 0.45],
    [0.45, 0.45],
  ];

  return (
    <group ref={groupRef} position={basePos}>
      {/* Drone Body */}
      <mesh castShadow>
        <boxGeometry args={[0.56, 0.16, 0.56]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.3} metalness={0.35} />
      </mesh>
      {/* Status LED Core */}
      <mesh position={[0, 0.1, 0]}>
        <sphereGeometry args={[0.09, 8, 8]} />
        <meshBasicMaterial color={mode === 'PARKED' ? '#10b981' : '#38bdf8'} toneMapped={false} />
      </mesh>
      {/* 4 Rotor Arms & Spinning Blades */}
      {arms.map(([ax, az], idx) => (
        <group key={idx} position={[ax, 0.04, az]}>
          <mesh position={[-ax * 0.5, -0.02, -az * 0.5]} rotation={[0, Math.atan2(ax, az), 0]}>
            <boxGeometry args={[0.06, 0.05, 0.62]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} />
          </mesh>
          <mesh
            ref={(el) => {
              rotorRefs.current[idx] = el;
            }}
            position={[0, 0.06, 0]}
          >
            <boxGeometry args={[0.48, 0.015, 0.06]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.6} />
          </mesh>
        </group>
      ))}
      {/* Optional Delivery Cargo Parcel */}
      {carryingBox && (
        <mesh position={[0, -0.26, 0]} castShadow>
          <boxGeometry args={[0.42, 0.3, 0.38]} />
          <meshStandardMaterial color="#f97316" roughness={0.5} />
        </mesh>
      )}
    </group>
  );
};

const MicroWindTurbine: React.FC<{ position: [number, number, number]; speedOffset: number }> = ({
  position,
  speedOffset,
}) => {
  const rotorRef = useRef<THREE.Group>(null);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    if (rotorRef.current) {
      rotorRef.current.rotation.z -= dt * (1.8 + speedOffset);
    }
  });

  return (
    <group position={position}>
      {/* Tapered White Tower */}
      <mesh position={[0, 4.8, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.34, 9.6, 10]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.35} metalness={0.18} />
      </mesh>
      {/* Base Pad */}
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.8, 0.95, 0.3, 10]} />
        <meshStandardMaterial color="#334155" roughness={0.7} />
      </mesh>
      {/* Nacelle */}
      <mesh position={[0, 9.6, 0.15]} castShadow>
        <boxGeometry args={[0.44, 0.44, 1.1]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
      </mesh>
      {/* Spinning 3-Blade Rotor */}
      <group ref={rotorRef} position={[0, 9.6, 0.72]}>
        <mesh>
          <sphereGeometry args={[0.2, 8, 8]} />
          <meshStandardMaterial color="#38bdf8" emissive="#06b6d4" emissiveIntensity={0.8} toneMapped={false} />
        </mesh>
        {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, i) => (
          <group key={i} rotation={[0, 0, ang]}>
            <mesh position={[0, 1.55, 0]}>
              <boxGeometry args={[0.18, 3.0, 0.05]} />
              <meshStandardMaterial color="#ffffff" roughness={0.3} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};

const StylizedElectricVehicle: React.FC<{
  position: [number, number, number];
  rotY?: number;
  variant: 'TRUCK' | 'POD' | 'COUPE';
  accentColor: string;
}> = ({ position, rotY = 0, variant, accentColor }) => (
  <group position={position} rotation={[0, rotY, 0]}>
    {/* Chassis Body */}
    <mesh position={[0, 0.55, 0]} castShadow>
      <boxGeometry
        args={variant === 'TRUCK' ? [1.85, 0.72, 3.9] : variant === 'POD' ? [1.75, 1.35, 3.1] : [1.65, 0.56, 3.2]}
      />
      <meshStandardMaterial color={variant === 'TRUCK' ? '#f8fafc' : accentColor} roughness={0.32} metalness={0.35} />
    </mesh>
    {/* Cabin / Cargo Module */}
    {variant === 'TRUCK' && (
      <>
        <mesh position={[0, 1.15, -0.75]} castShadow>
          <boxGeometry args={[1.76, 0.85, 1.95]} />
          <meshStandardMaterial color={accentColor} roughness={0.38} />
        </mesh>
        <mesh position={[0, 1.08, 0.92]}>
          <boxGeometry args={[1.68, 0.58, 1.15]} />
          <meshStandardMaterial color="#38bdf8" transparent opacity={0.58} depthWrite={false} roughness={0.14} metalness={0.2} />
        </mesh>
      </>
    )}
    {variant === 'POD' && (
      <mesh position={[0, 0.85, 0]}>
        <boxGeometry args={[1.79, 0.62, 2.25]} />
        <meshStandardMaterial color="#7dd3fc" transparent opacity={0.52} depthWrite={false} roughness={0.14} />
      </mesh>
    )}
    {variant === 'COUPE' && (
      <mesh position={[0, 1.0, -0.15]}>
        <boxGeometry args={[1.45, 0.45, 1.65]} />
        <meshStandardMaterial color="#38bdf8" transparent opacity={0.6} depthWrite={false} roughness={0.14} />
      </mesh>
    )}
    {/* Headlights & Taillights */}
    <mesh position={[0, 0.52, variant === 'TRUCK' ? 1.96 : 1.58]}>
      <boxGeometry args={[1.45, 0.1, 0.04]} />
      <meshBasicMaterial color="#e0f2fe" toneMapped={false} />
    </mesh>
    <mesh position={[0, 0.52, variant === 'TRUCK' ? -1.96 : -1.58]}>
      <boxGeometry args={[1.45, 0.1, 0.04]} />
      <meshBasicMaterial color="#ef4444" toneMapped={false} />
    </mesh>
    {/* 4 Low-Poly Wheels */}
    {[
      [-0.88, 0.28, 1.1],
      [0.88, 0.28, 1.1],
      [-0.88, 0.28, -1.1],
      [0.88, 0.28, -1.1],
    ].map(([wx, wy, wz], i) => (
      <mesh key={i} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.28, 0.28, 0.22, 10]} />
        <meshStandardMaterial color="#0f172a" roughness={0.8} />
      </mesh>
    ))}
  </group>
);

export const OutdoorHighTech: React.FC<OutdoorHighTechProps> = React.memo(({ lightingMode }) => {
  const isNight = lightingMode === 'NIGHT';
  const isNightOrSunset = lightingMode !== 'DAY';

  const companyName = useBusinessStore((s) => s.companyProfile.name);
  const hubSignTex = useMemo(() => createHubSignTexture(companyName), [companyName]);
  useEffect(() => () => hubSignTex.dispose(), [hubSignTex]);

  // InstancedMesh refs
  const solarFrameRef = useRef<THREE.InstancedMesh>(null);
  const solarCellRef = useRef<THREE.InstancedMesh>(null);
  const chargerPoleRef = useRef<THREE.InstancedMesh>(null);
  const chargerLedRef = useRef<THREE.InstancedMesh>(null);
  const groundLedRef = useRef<THREE.InstancedMesh>(null);
  const scooterRef = useRef<THREE.InstancedMesh>(null);

  // Animated outdoor entity refs
  const radarDishRef = useRef<THREE.Group>(null);
  const roadShuttleRef = useRef<THREE.Group>(null);
  const sidewalkAgvRef = useRef<THREE.Group>(null);
  const patrolBotRef = useRef<THREE.Group>(null);
  const patrolBeaconRef = useRef<THREE.MeshBasicMaterial>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Populate static InstancedMeshes once
  useEffect(() => {
    // 1. 16 Instanced Solar Panels (2 draw calls)
    if (solarFrameRef.current && solarCellRef.current) {
      SOLAR_PANELS.forEach((sp, i) => {
        dummy.position.set(sp.x, 0.55, sp.z);
        dummy.rotation.set(0.45, sp.rotY, 0);
        dummy.scale.set(2.8, 0.08, 1.7);
        dummy.updateMatrix();
        solarFrameRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(sp.x, 0.61, sp.z);
        dummy.scale.set(2.62, 0.04, 1.54);
        dummy.updateMatrix();
        solarCellRef.current!.setMatrixAt(i, dummy.matrix);
      });
      solarFrameRef.current.instanceMatrix.needsUpdate = true;
      solarCellRef.current.instanceMatrix.needsUpdate = true;
    }

    // 2. 5 Instanced Smart EV Chargers
    if (chargerPoleRef.current && chargerLedRef.current) {
      EV_CHARGERS.forEach(([x, z], i) => {
        dummy.position.set(x, 0.35, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.36, 1.75, 0.32);
        dummy.updateMatrix();
        chargerPoleRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x - 0.19, 0.85, z);
        dummy.scale.set(0.05, 0.45, 0.22);
        dummy.updateMatrix();
        chargerLedRef.current!.setMatrixAt(i, dummy.matrix);
      });
      chargerPoleRef.current.instanceMatrix.needsUpdate = true;
      chargerLedRef.current.instanceMatrix.needsUpdate = true;
    }

    // 3. 28 Recessed Ground Pathway LEDs
    if (groundLedRef.current) {
      GROUND_LEDS.forEach(([x, z], i) => {
        dummy.position.set(x, -0.5, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.55, 0.04, 0.14);
        dummy.updateMatrix();
        groundLedRef.current!.setMatrixAt(i, dummy.matrix);
      });
      groundLedRef.current.instanceMatrix.needsUpdate = true;
    }

    // 4. 4 Instanced E-Scooters
    if (scooterRef.current) {
      ESCOOTERS.forEach(([x, z], i) => {
        dummy.position.set(x, -0.05, z);
        dummy.rotation.set(0, Math.PI, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        scooterRef.current!.setMatrixAt(i, dummy.matrix);
      });
      scooterRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [dummy]);

  // Smooth FPS-independent delta animation for radar, autonomous shuttle, AGV delivery rover & patrol bot
  const clockRef = useRef(0);
  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    clockRef.current += dt;
    const t = clockRef.current;

    // 1. Slow ATC Radar Rotation
    if (radarDishRef.current) {
      radarDishRef.current.rotation.y += dt * 1.1;
    }

    // 2. Autonomous Pod Shuttle cruising smoothly along expanded South Avenue (Z = 39.5)
    if (roadShuttleRef.current) {
      const span = 170;
      const x = ((t * 7.5) % span) - span / 2;
      roadShuttleRef.current.position.set(x, -0.52, 39.5);
    }

    // 3. Sidewalk AGV Delivery Rover gliding smoothly along expanded Front Lobby Promenade (Z = 25.4)
    if (sidewalkAgvRef.current) {
      const pingPong = Math.sin(t * 0.24);
      const x = pingPong * 22;
      sidewalkAgvRef.current.position.set(x, -0.52, 25.4);
      sidewalkAgvRef.current.rotation.y = Math.cos(t * 0.24) >= 0 ? Math.PI / 2 : -Math.PI / 2;
    }

    // 4. Security Patrol Bot patrolling North walkway with flashing blue/red beacon
    if (patrolBotRef.current) {
      const p = Math.sin(t * 0.3);
      patrolBotRef.current.position.set(p * 26, -0.52, -22.8);
      patrolBotRef.current.rotation.y = Math.cos(t * 0.3) >= 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    if (patrolBeaconRef.current) {
      patrolBeaconRef.current.color.set(Math.floor(t * 4) % 2 === 0 ? '#38bdf8' : '#ef4444');
    }
  });

  return (
    <group>
      {/* ================================================================= */}
      {/* 1. DRONE PORT & DELIVERY BAY (Upper-Left Lawn: X=-49..-40, Z=-18..-8) */}
      {/* ================================================================= */}
      <group>
        {/* Drone Pad 01 (Cyan LED Ring) */}
        <group position={[-44, -0.52, -16.5]}>
          <mesh receiveShadow>
            <cylinderGeometry args={[2.5, 2.7, 0.14, 20]} />
            <meshStandardMaterial color="#1e293b" roughness={0.65} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
            <ringGeometry args={[2.1, 2.35, 24]} />
            <meshBasicMaterial color="#06b6d4" toneMapped={false} />
          </mesh>
          {/* H-Mark */}
          <mesh position={[-0.45, 0.085, 0]}>
            <boxGeometry args={[0.16, 0.02, 1.3]} />
            <meshBasicMaterial color="#38bdf8" toneMapped={false} />
          </mesh>
          <mesh position={[0.45, 0.085, 0]}>
            <boxGeometry args={[0.16, 0.02, 1.3]} />
            <meshBasicMaterial color="#38bdf8" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.085, 0]}>
            <boxGeometry args={[0.9, 0.02, 0.16]} />
            <meshBasicMaterial color="#38bdf8" toneMapped={false} />
          </mesh>
        </group>

        {/* Drone Pad 02 (Amber LED Ring) */}
        <group position={[-44, -0.52, -10.0]}>
          <mesh receiveShadow>
            <cylinderGeometry args={[2.5, 2.7, 0.14, 20]} />
            <meshStandardMaterial color="#1e293b" roughness={0.65} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
            <ringGeometry args={[2.1, 2.35, 24]} />
            <meshBasicMaterial color="#f59e0b" toneMapped={false} />
          </mesh>
        </group>

        {/* 4 Animated Quadcopter Drones */}
        <QuadcopterDrone mode="PARKED" basePos={[-44, -0.25, -16.5]} />
        <QuadcopterDrone mode="TAKEOFF" basePos={[-44, 0.05, -10.0]} carryingBox />
        <QuadcopterDrone mode="PATROL_A" basePos={[-22, 8.0, -12]} carryingBox />
        <QuadcopterDrone mode="PATROL_B" basePos={[16, 9.2, 8]} />

        {/* Mini Air Traffic Control Tower + Rotating Radar */}
        <group position={[-49.5, -0.55, -13.2]}>
          <mesh position={[0, 2.4, 0]} castShadow>
            <cylinderGeometry args={[0.55, 0.9, 4.8, 8]} />
            <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.4} />
          </mesh>
          <mesh position={[0, 5.3, 0]} castShadow>
            <cylinderGeometry args={[1.35, 1.05, 1.25, 8]} />
            <meshStandardMaterial color="#38bdf8" transparent opacity={0.52} depthWrite={false} roughness={0.14} />
          </mesh>
          <mesh position={[0, 6.05, 0]}>
            <cylinderGeometry args={[1.45, 1.45, 0.2, 8]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          {/* Rotating Radar Bar */}
          <group ref={radarDishRef} position={[0, 6.55, 0]}>
            <mesh>
              <cylinderGeometry args={[0.08, 0.08, 0.8, 6]} />
              <meshStandardMaterial color="#94a3b8" />
            </mesh>
            <mesh position={[0, 0.35, 0]}>
              <boxGeometry args={[1.6, 0.24, 0.1]} />
              <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={1.2} toneMapped={false} />
            </mesh>
          </group>
        </group>
      </group>

      {/* ================================================================= */}
      {/* 2. GREEN TECH: INSTANCED SOLAR FARM, POWER STORAGE, WIND & SATELLITE */}
      {/* ================================================================= */}
      <instancedMesh ref={solarFrameRef} args={[undefined, undefined, SOLAR_PANELS.length]} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.35} />
      </instancedMesh>
      <instancedMesh ref={solarCellRef} args={[undefined, undefined, SOLAR_PANELS.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#1d4ed8" metalness={0.65} roughness={0.18} />
      </instancedMesh>

      {/* Industrial Lithium-Ion Power Storage Units */}
      {[17.5, 20.5, 23.5].map((px, idx) => (
        <group key={idx} position={[px, -0.55, -40.5]}>
          <mesh position={[0, 1.15, 0]} castShadow>
            <boxGeometry args={[2.2, 2.3, 1.35]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.38} metalness={0.3} />
          </mesh>
          <mesh position={[0, 1.5, 0.69]}>
            <boxGeometry args={[1.4, 0.16, 0.04]} />
            <meshBasicMaterial color="#10b981" toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.2, 0.69]}>
            <boxGeometry args={[1.1, 0.14, 0.04]} />
            <meshBasicMaterial color="#38bdf8" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* 4 Spinning Micro-Wind Turbines */}
      {WIND_TURBINES.map(([wx, wz], idx) => (
        <MicroWindTurbine key={idx} position={[wx, -0.55, wz]} speedOffset={idx * 0.25} />
      ))}

      {/* 2 LabOps Satellite Communication Dishes */}
      {[
        [-46, 16, 0.6],
        [46, -15, -0.8],
      ].map(([sx, sz, ry], idx) => (
        <group key={idx} position={[sx, -0.55, sz]} rotation={[0, ry, 0]}>
          <mesh position={[0, 1.1, 0]} castShadow>
            <cylinderGeometry args={[0.25, 0.45, 2.2, 8]} />
            <meshStandardMaterial color="#475569" metalness={0.6} />
          </mesh>
          <group position={[0, 2.4, 0]} rotation={[-0.65, 0, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[1.85, 0.3, 0.55, 16]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.35} metalness={0.25} />
            </mesh>
            <mesh position={[0, 0.7, 0]}>
              <cylinderGeometry args={[0.06, 0.06, 1.2, 6]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            <mesh position={[0, 1.32, 0]}>
              <sphereGeometry args={[0.14, 8, 8]} />
              <meshBasicMaterial color="#22d3ee" toneMapped={false} />
            </mesh>
          </group>
        </group>
      ))}

      {/* ================================================================= */}
      {/* 3. SMART EV CHARGING HUB & AUTONOMOUS FLEET (East Plaza South: X=41..50, Z=6..22 — ZERO Eco Lake overlap!) */}
      {/* ================================================================= */}
      <group>
        {/* EV Charging Matte Asphalt Pad */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[45.2, -0.52, 13.6]} receiveShadow>
          <planeGeometry args={[9.8, 17.5]} />
          <meshStandardMaterial color="#3b424c" roughness={0.82} />
        </mesh>
        {/* Clean Architectural Matte-Charcoal Solar EV Canopy */}
        <group position={[45.4, -0.55, 13.6]}>
          {[
            [-3.8, -6.8],
            [3.8, -6.8],
            [-3.8, 6.8],
            [3.8, 6.8],
          ].map(([px, pz], i) => (
            <mesh key={i} position={[px, 2.0, pz]}>
              <cylinderGeometry args={[0.14, 0.16, 4.0, 8]} />
              <meshStandardMaterial color="#252c36" metalness={0.7} />
            </mesh>
          ))}
          <mesh position={[0, 4.05, 0]} rotation={[0, 0, 0.08]}>
            <boxGeometry args={[8.4, 0.18, 16.2]} />
            <meshStandardMaterial color="#1f2837" metalness={0.6} roughness={0.28} />
          </mesh>
          {isNightOrSunset && (
            <mesh position={[-4.2, 3.92, 0]}>
              <boxGeometry args={[0.08, 0.08, 16.2]} />
              <meshBasicMaterial color="#10b981" toneMapped={false} />
            </mesh>
          )}
        </group>

        {/* 5 Instanced Smart EV Charging Pillars + Green Status LEDs */}
        <instancedMesh ref={chargerPoleRef} args={[undefined, undefined, EV_CHARGERS.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#1e252e" roughness={0.35} metalness={0.5} />
        </instancedMesh>
        <instancedMesh ref={chargerLedRef} args={[undefined, undefined, EV_CHARGERS.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial color="#10b981" toneMapped={false} />
        </instancedMesh>

        {/* 4 Parked Electric Vehicles at EV Charging Hub */}
        <StylizedElectricVehicle position={[44.8, -0.52, 7.2]} rotY={Math.PI / 2} variant="TRUCK" accentColor="#0ea5e9" />
        <StylizedElectricVehicle position={[44.8, -0.52, 11.2]} rotY={Math.PI / 2} variant="TRUCK" accentColor="#10b981" />
        <StylizedElectricVehicle position={[44.8, -0.52, 15.6]} rotY={Math.PI / 2} variant="POD" accentColor="#f8fafc" />
        <StylizedElectricVehicle position={[44.8, -0.52, 19.6]} rotY={Math.PI / 2} variant="COUPE" accentColor="#64748b" />

        {/* 1 Live Autonomous Pod Shuttle Cruising South Avenue */}
        <group ref={roadShuttleRef} position={[0, -0.52, 39.5]}>
          <StylizedElectricVehicle position={[0, 0, 0]} rotY={Math.PI / 2} variant="POD" accentColor="#e0f2fe" />
        </group>

        {/* Live AGV Delivery Rover on South Lobby Promenade */}
        <group ref={sidewalkAgvRef} position={[0, -0.52, 25.4]}>
          <mesh position={[0, 0.28, 0]} castShadow>
            <boxGeometry args={[0.72, 0.36, 1.02]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.58, -0.05]}>
            <boxGeometry args={[0.54, 0.32, 0.56]} />
            <meshStandardMaterial color="#10b981" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.82, 0.25]}>
            <sphereGeometry args={[0.07, 8, 8]} />
            <meshBasicMaterial color="#fbbf24" toneMapped={false} />
          </mesh>
        </group>
      </group>

      {/* ================================================================= */}
      {/* 4. SMART OUTDOOR TECH PARK (LED Hub Sign, Kiosks, Benches, Patrol Bot) */}
      {/* ================================================================= */}
      {/* Low Sleek Architectural Stone Monument Plinth "CLAW3D CORP · HEADQUARTERS" (Z = 34.4 — never blocks Fountain or Tower!) */}
      <group position={[0, -0.54, 34.4]}>
        {/* Light Granite Stepped Base */}
        <mesh position={[0, 0.16, 0]} receiveShadow>
          <boxGeometry args={[8.8, 0.32, 1.15]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.45} />
        </mesh>
        {/* Dark Slate Monument Body */}
        <mesh position={[0, 0.78, 0]} castShadow>
          <boxGeometry args={[8.0, 0.96, 0.62]} />
          <meshStandardMaterial color="#252b34" metalness={0.35} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.8, 0.33]}>
          <planeGeometry args={[7.6, 0.84]} />
          <meshBasicMaterial map={hubSignTex} />
        </mesh>
        <mesh position={[0, 0.8, -0.33]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[7.6, 0.84]} />
          <meshBasicMaterial map={hubSignTex} />
        </mesh>
      </group>

      {/* Smart Solar Outdoor Benches + Digital Info Kiosks framing the Grand Fountain Courtyard */}
      {[-11.5, 11.5].map((bx, i) => (
        <group key={i} position={[bx, -0.55, 33.4]}>
          {/* Smart Bench */}
          <mesh position={[0, 0.45, 0]} castShadow>
            <boxGeometry args={[2.2, 0.12, 0.65]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.4} />
          </mesh>
          <mesh position={[-0.95, 1.2, -0.25]}>
            <cylinderGeometry args={[0.05, 0.05, 2.4, 6]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[0.95, 1.2, -0.25]}>
            <cylinderGeometry args={[0.05, 0.05, 2.4, 6]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          {/* Mini Solar Canopy over Bench */}
          <mesh position={[0, 2.42, 0]} rotation={[0.18, 0, 0]}>
            <boxGeometry args={[2.5, 0.08, 1.2]} />
            <meshStandardMaterial color="#1d4ed8" metalness={0.65} roughness={0.2} />
          </mesh>
          {/* Digital Info Kiosk beside Bench */}
          <group position={[2.2, 0, 0]}>
            <mesh position={[0, 1.1, 0]} castShadow>
              <boxGeometry args={[0.72, 2.1, 0.22]} />
              <meshStandardMaterial color="#0f172a" metalness={0.6} />
            </mesh>
            <mesh position={[0, 1.35, 0.12]}>
              <planeGeometry args={[0.58, 1.05]} />
              <meshBasicMaterial color="#0ea5e9" toneMapped={false} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Instanced E-Scooter Mobility Dock */}
      <mesh position={[-19.85, -0.49, 25.4]} receiveShadow>
        <boxGeometry args={[3.8, 0.08, 1.4]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <instancedMesh ref={scooterRef} args={[undefined, undefined, ESCOOTERS.length]}>
        <boxGeometry args={[0.24, 0.95, 0.85]} />
        <meshStandardMaterial color="#22d3ee" roughness={0.35} metalness={0.4} />
      </instancedMesh>

      {/* Instanced Recessed Ground Guide LEDs */}
      <instancedMesh ref={groundLedRef} args={[undefined, undefined, GROUND_LEDS.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#06b6d4"
          emissiveIntensity={isNight ? 2.4 : isNightOrSunset ? 1.4 : 0.4}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Animated Security Patrol Bot cruising North Walkway */}
      <group ref={patrolBotRef} position={[0, -0.52, -22.8]}>
        <mesh position={[0, 0.48, 0]} castShadow>
          <cylinderGeometry args={[0.32, 0.42, 0.85, 10]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.3} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0.72, 0.28]}>
          <boxGeometry args={[0.32, 0.14, 0.12]} />
          <meshBasicMaterial color="#38bdf8" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.98, 0]}>
          <sphereGeometry args={[0.1, 8, 8]} />
          <meshBasicMaterial ref={patrolBeaconRef} color="#38bdf8" toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
});
