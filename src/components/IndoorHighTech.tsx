import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useOfficeStore } from '../store/officeStore';
import { useBusinessStore } from '../store/businessStore';

interface IndoorHighTechProps {
  crisisActive: boolean;
  studioRecording: boolean;
}

const SERVER_LED_COUNT = 36;

/**
 * Indoor High-Tech 3D Upgrades (zero impact on 28 agent desks or corridor pathfinding):
 * 1. ZONE_MEETING: Giant rotating 3D Cyan Wireframe Hologram Globe + Floating Data Bars
 * 2. ZONE_TECH: Multi-color Instanced Server Blade LEDs + Mini Robotic Test Arm + SecOps Visualizer
 * 3. ZONE_SALES: Articulated Robotic Picker Arm + Automated Warehouse AGV Cart + Mini Conveyor
 * 4. ZONE_MARKETING: Auto-tracking Robotic Camera Gimbal + Glowing Virtual Stage Ring
 * 5. Central Corridor: Department-colored Neon Guide Strips
 */
export const IndoorHighTech: React.FC<IndoorHighTechProps> = React.memo(({
  crisisActive,
  studioRecording,
}) => {
  // Meeting Room Hologram refs
  const holoGlobeRef = useRef<THREE.Mesh>(null);
  const holoRing1Ref = useRef<THREE.Mesh>(null);
  const holoRing2Ref = useRef<THREE.Mesh>(null);
  const holoBarsRef = useRef<THREE.Group>(null);

  // Tech Zone refs
  const serverLedsRef = useRef<THREE.InstancedMesh>(null);
  const techArmUpperRef = useRef<THREE.Group>(null);
  const techArmForeRef = useRef<THREE.Group>(null);

  // Sales Warehouse Automation refs
  const pickerBaseRef = useRef<THREE.Group>(null);
  const pickerArmRef = useRef<THREE.Group>(null);
  const warehouseAgvRef = useRef<THREE.Group>(null);

  // Marketing Robotic Camera Gimbal ref
  const studioGimbalRef = useRef<THREE.Group>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorObj = useMemo(() => new THREE.Color(), []);

  // Position 36 instanced multi-color Server Blade LEDs across the Tech Rack cabinets
  useEffect(() => {
    if (!serverLedsRef.current) return;
    for (let i = 0; i < SERVER_LED_COUNT; i++) {
      const rackCol = Math.floor(i / 18); // 2 racks (0 and 1)
      const localIdx = i % 18;
      const row = Math.floor(localIdx / 3);
      const col = localIdx % 3;

      const x = (rackCol === 0 ? -30.5 : -27.4) + (col - 1) * 0.52;
      const y = 0.65 + row * 0.34;
      const z = 17.67;

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.32, 0.055, 0.03);
      dummy.updateMatrix();
      serverLedsRef.current.setMatrixAt(i, dummy.matrix);
    }
    serverLedsRef.current.instanceMatrix.needsUpdate = true;
  }, [dummy]);

  const elapsedRef = useRef(0);
  const lastLedUpdateRef = useRef(0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    elapsedRef.current += dt;
    const t = elapsedRef.current;

    // 1. Meeting Room 3D Hologram Rotation & Live KPI / AI Studio Progress Bars (zero setState!)
    const officeSnap = useOfficeStore.getState();
    const bizSnap = useBusinessStore.getState();
    const activityBoost = studioRecording ? 1.55 : crisisActive ? 1.85 : 1.0;
    const orderFactor = Math.min(1.45, 0.8 + bizSnap.orders.length * 0.04);
    const renderFactor = Math.max(0.65, officeSnap.studioRenderProgress / 100);

    if (holoGlobeRef.current) {
      holoGlobeRef.current.rotation.y += dt * 0.45 * activityBoost;
      holoGlobeRef.current.rotation.x = Math.sin(t * 0.4) * 0.15;
    }
    if (holoRing1Ref.current) {
      holoRing1Ref.current.rotation.z += dt * 0.75 * activityBoost;
    }
    if (holoRing2Ref.current) {
      holoRing2Ref.current.rotation.z -= dt * 0.55 * activityBoost;
    }
    if (holoBarsRef.current) {
      holoBarsRef.current.children.forEach((child, idx) => {
        const liveScale = idx === 3 && studioRecording ? renderFactor * 1.4 : orderFactor;
        const pulse = liveScale * (0.72 + Math.sin(t * 2.2 * activityBoost + idx * 1.1) * 0.24);
        child.scale.y = Math.max(0.35, pulse);
      });
    }

    // 2. Tech Server Rack Multi-Color Blinking LEDs (throttled to ~6Hz for zero overhead)
    if (serverLedsRef.current && t - lastLedUpdateRef.current > 0.16) {
      lastLedUpdateRef.current = t;
      const palette = crisisActive
        ? ['#ef4444', '#f97316', '#dc2626']
        : ['#06b6d4', '#10b981', '#a855f7', '#38bdf8'];
      for (let i = 0; i < SERVER_LED_COUNT; i++) {
        const blink = Math.sin(t * 4.5 + i * 1.37) > -0.35;
        colorObj.set(blink ? palette[(i + Math.floor(t * 2)) % palette.length] : '#0f172a');
        serverLedsRef.current.setColorAt(i, colorObj);
      }
      if (serverLedsRef.current.instanceColor) {
        serverLedsRef.current.instanceColor.needsUpdate = true;
      }
    }

    // 3. Tech Mini Robotic Test Arm smooth articulation
    if (techArmUpperRef.current) {
      techArmUpperRef.current.rotation.y = Math.sin(t * 0.9) * 0.7;
    }
    if (techArmForeRef.current) {
      techArmForeRef.current.rotation.z = -0.35 + Math.sin(t * 1.6) * 0.3;
    }

    // 4. Warehouse Robotic Picker Arm + AGV Cart
    if (pickerBaseRef.current) {
      pickerBaseRef.current.rotation.y = Math.sin(t * 0.75) * 0.85;
    }
    if (pickerArmRef.current) {
      pickerArmRef.current.rotation.x = 0.25 + Math.sin(t * 1.5) * 0.28;
    }
    if (warehouseAgvRef.current) {
      const wave = Math.sin(t * 0.42);
      warehouseAgvRef.current.position.x = -8.5 + wave * 3.8;
      warehouseAgvRef.current.rotation.y = Math.cos(t * 0.42) >= 0 ? Math.PI / 2 : -Math.PI / 2;
    }

    // 5. Marketing Auto-Tracking Camera Gimbal
    if (studioGimbalRef.current) {
      studioGimbalRef.current.rotation.y = Math.sin(t * (studioRecording ? 1.1 : 0.4)) * 0.42;
    }
  });

  return (
    <group>
      {/* ================================================================= */}
      {/* 1. ZONE_MEETING: GIANT 3D HOLOGRAM PROJECTION ABOVE TABLE (-8, -11.2) */}
      {/* ================================================================= */}
      <group position={[-8.0, 0.82, -11.2]}>
        {/* Glowing Emitter Pad on Table */}
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.82, 0.92, 0.05, 20]} />
          <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.055, 0]}>
          <ringGeometry args={[0.62, 0.78, 24]} />
          <meshBasicMaterial color="#22d3ee" toneMapped={false} />
        </mesh>

        {/* Translucent Hologram Projection Light Cone */}
        <mesh position={[0, 0.88, 0]}>
          <cylinderGeometry args={[1.35, 0.58, 1.65, 20, 1, true]} />
          <meshBasicMaterial
            color="#06b6d4"
            transparent
            opacity={0.12}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Rotating Wireframe Data Globe */}
        <mesh ref={holoGlobeRef} position={[0, 1.32, 0]}>
          <icosahedronGeometry args={[0.68, 2]} />
          <meshBasicMaterial
            color="#22d3ee"
            wireframe
            transparent
            opacity={0.62}
            toneMapped={false}
          />
        </mesh>
        {/* Inner Core Glow */}
        <mesh position={[0, 1.32, 0]}>
          <sphereGeometry args={[0.38, 14, 14]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.28} depthWrite={false} />
        </mesh>

        {/* Dual Orbiting Telemetry Rings */}
        <mesh ref={holoRing1Ref} position={[0, 1.32, 0]} rotation={[Math.PI / 2.6, 0.3, 0]}>
          <torusGeometry args={[0.96, 0.018, 6, 36]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.65} toneMapped={false} />
        </mesh>
        <mesh ref={holoRing2Ref} position={[0, 1.32, 0]} rotation={[-Math.PI / 2.8, -0.4, 0]}>
          <torusGeometry args={[1.12, 0.014, 6, 36]} />
          <meshBasicMaterial color="#818cf8" transparent opacity={0.55} toneMapped={false} />
        </mesh>

        {/* Floating Holographic 3D KPI Bar Chart */}
        <group ref={holoBarsRef} position={[0, 0.38, 1.45]}>
          {[
            [-0.44, 0.35, '#22d3ee'],
            [-0.22, 0.52, '#38bdf8'],
            [0, 0.68, '#10b981'],
            [0.22, 0.58, '#818cf8'],
            [0.44, 0.82, '#fbbf24'],
          ].map(([bx, bh, col], i) => (
            <mesh key={i} position={[bx as number, (bh as number) / 2, 0]}>
              <boxGeometry args={[0.14, bh as number, 0.14]} />
              <meshBasicMaterial color={col as string} transparent opacity={0.62} toneMapped={false} />
            </mesh>
          ))}
        </group>

        {/* Soft Cyan Reflection Light onto Conference Table */}
        <pointLight position={[0, 1.2, 0]} color="#22d3ee" intensity={7} distance={8} decay={2} />
      </group>

      {/* ================================================================= */}
      {/* 2. ZONE_TECH: MODULAR GLASS SERVER RACKS + ROBOTIC ARM + SECOPS RADAR */}
      {/* ================================================================= */}
      {/* Second Smoked-Glass Modular Server Cabinet beside existing rack */}
      <group position={[-27.4, 0, 18.2]}>
        <mesh position={[0, 1.3, 0]} castShadow>
          <boxGeometry args={[2.3, 2.6, 1.0]} />
          <meshStandardMaterial color="#09090b" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0, 1.3, -0.52]}>
          <planeGeometry args={[2.1, 2.35]} />
          <meshStandardMaterial color="#0ea5e9" transparent opacity={0.18} depthWrite={false} roughness={0.12} />
        </mesh>
      </group>

      {/* 36 Instanced Multi-Color Blinking Server Blade LEDs */}
      <instancedMesh ref={serverLedsRef} args={[undefined, undefined, SERVER_LED_COUNT]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      {/* Mini Robotic Test Arm on Compact Tech Workbench (Z=18.5 — clear of desks!) */}
      <group position={[-23.2, 0, 18.5]}>
        <mesh position={[0, 0.42, 0]} castShadow>
          <boxGeometry args={[1.4, 0.84, 0.9]} />
          <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.4} />
        </mesh>
        <group ref={techArmUpperRef} position={[0, 0.86, 0]}>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.18, 0.22, 0.24, 10]} />
            <meshStandardMaterial color="#06b6d4" metalness={0.6} />
          </mesh>
          <mesh position={[0, 0.42, 0]} rotation={[0, 0, 0.2]}>
            <boxGeometry args={[0.12, 0.55, 0.12]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.35} />
          </mesh>
          <group ref={techArmForeRef} position={[0.1, 0.66, 0]}>
            <mesh position={[0.22, 0.08, 0]} rotation={[0, 0, -1.1]}>
              <boxGeometry args={[0.09, 0.48, 0.09]} />
              <meshStandardMaterial color="#38bdf8" metalness={0.5} />
            </mesh>
            <mesh position={[0.45, 0.15, 0]}>
              <sphereGeometry args={[0.07, 8, 8]} />
              <meshBasicMaterial color="#22d3ee" toneMapped={false} />
            </mesh>
          </group>
        </group>
      </group>

      {/* SecOps Network Radar Display Console (Z=18.6) */}
      <group position={[-18.8, 0, 18.6]}>
        <mesh position={[0, 0.55, 0]}>
          <boxGeometry args={[2.2, 1.1, 0.7]} />
          <meshStandardMaterial color="#0f172a" metalness={0.6} />
        </mesh>
        <mesh position={[0, 1.65, -0.15]}>
          <boxGeometry args={[2.2, 1.1, 0.08]} />
          <meshStandardMaterial color="#020617" />
        </mesh>
        <mesh position={[0, 1.65, -0.21]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[2.0, 0.92]} />
          <meshBasicMaterial color={crisisActive ? '#ef4444' : '#06b6d4'} transparent opacity={0.75} toneMapped={false} />
        </mesh>
      </group>

      {/* ================================================================= */}
      {/* 3. ZONE_SALES: ROBOTIC PICKER ARM + WAREHOUSE AGV + MINI CONVEYOR */}
      {/* ================================================================= */}
      {/* Articulated Robotic Picker Arm at Left Warehouse Corner */}
      <group position={[-14.1, 0, 15.8]}>
        <mesh position={[0, 0.35, 0]} castShadow>
          <cylinderGeometry args={[0.38, 0.45, 0.7, 10]} />
          <meshStandardMaterial color="#334155" metalness={0.6} />
        </mesh>
        <group ref={pickerBaseRef} position={[0, 0.72, 0]}>
          <mesh position={[0, 0.55, 0]} rotation={[0.18, 0, 0]}>
            <boxGeometry args={[0.2, 1.1, 0.2]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.35} />
          </mesh>
          <group ref={pickerArmRef} position={[0, 1.05, 0.14]}>
            <mesh position={[0, 0.12, 0.45]} rotation={[Math.PI / 2.2, 0, 0]}>
              <boxGeometry args={[0.16, 0.95, 0.16]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.35} />
            </mesh>
            {/* Gripper holding emerald parcel */}
            <mesh position={[0, 0.05, 0.95]}>
              <boxGeometry args={[0.32, 0.24, 0.32]} />
              <meshStandardMaterial color="#10b981" roughness={0.45} />
            </mesh>
          </group>
        </group>
      </group>

      {/* Mini Automated Conveyor Track beside Right Shelf */}
      <group position={[-2.1, 0, 15.8]}>
        <mesh position={[0, 0.45, 0]} castShadow>
          <boxGeometry args={[1.1, 0.14, 4.2]} />
          <meshStandardMaterial color="#1e293b" metalness={0.5} />
        </mesh>
        <mesh position={[0, 0.53, 0]}>
          <boxGeometry args={[0.88, 0.02, 4.0]} />
          <meshStandardMaterial color="#0f172a" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.72, -0.9]}>
          <boxGeometry args={[0.52, 0.36, 0.52]} />
          <meshStandardMaterial color="#f97316" />
        </mesh>
        <mesh position={[0, 0.72, 0.8]}>
          <boxGeometry args={[0.52, 0.36, 0.52]} />
          <meshStandardMaterial color="#38bdf8" />
        </mesh>
      </group>

      {/* Automated Warehouse AGV Forklift/Cart gliding cleanly along Z=15.5 */}
      <group ref={warehouseAgvRef} position={[-8.5, 0, 15.5]}>
        <mesh position={[0, 0.18, 0]} castShadow>
          <boxGeometry args={[0.85, 0.24, 1.15]} />
          <meshStandardMaterial color="#10b981" roughness={0.35} metalness={0.3} />
        </mesh>
        <mesh position={[0, 0.48, 0]} castShadow>
          <boxGeometry args={[0.62, 0.38, 0.62]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.35, 0.58]}>
          <boxGeometry args={[0.45, 0.08, 0.04]} />
          <meshBasicMaterial color="#34d399" toneMapped={false} />
        </mesh>
      </group>

      {/* ================================================================= */}
      {/* 4. ZONE_MARKETING: ROBOTIC GIMBAL CAMERA + HOLOGRAM STAGE RING */}
      {/* ================================================================= */}
      <group position={[13.8, 0.03, -16.1]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.25, 1.4, 28]} />
          <meshBasicMaterial
            color={studioRecording ? '#f43f5e' : '#ec4899'}
            transparent
            opacity={studioRecording ? 0.9 : 0.45}
            toneMapped={false}
          />
        </mesh>
      </group>
      <group ref={studioGimbalRef} position={[14.2, 1.56, -13.8]}>
        <mesh>
          <boxGeometry args={[0.24, 0.14, 0.34]} />
          <meshStandardMaterial color="#ec4899" emissive="#ec4899" emissiveIntensity={studioRecording ? 1.5 : 0.4} toneMapped={false} />
        </mesh>
      </group>

      {/* ================================================================= */}
      {/* 5. CENTRAL CORRIDOR NEON GUIDE STRIPS (Department Color-Matched) */}
      {/* ================================================================= */}
      {[
        { x: -24.5, z: -3.25, w: 14.2, color: '#F59E0B' }, // Exec Gold
        { x: -8.0, z: -3.25, w: 15.0, color: '#6366F1' }, // Meeting Indigo
        { x: 8.5, z: -3.25, w: 14.2, color: '#EC4899' }, // Marketing Pink
        { x: 24.5, z: -3.25, w: 14.2, color: '#22C55E' }, // Garden Green
        { x: -24.0, z: 3.25, w: 15.0, color: '#06B6D4' }, // Tech Cyan
        { x: -8.0, z: 3.25, w: 13.2, color: '#10B981' }, // Sales Emerald
        { x: 6.0, z: 3.25, w: 11.2, color: '#3B82F6' }, // CRM Blue
        { x: 18.0, z: 3.25, w: 9.2, color: '#8B5CF6' }, // Finance Violet
        { x: 28.0, z: 3.25, w: 7.4, color: '#F97316' }, // HR Orange
      ].map((strip, idx) => (
        <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={[strip.x, 0.032, strip.z]}>
          <planeGeometry args={[strip.w, 0.1]} />
          <meshBasicMaterial color={strip.color} transparent opacity={0.85} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
});
