import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { AGENTS, ZONES } from '../shared/officeData';
import { EXPLODED_FLOOR_GAP, useOfficeStore } from '../store/officeStore';
import { getOfficeTextures } from '../utils/textures';

interface InstancedWorkstationsProps {
  isNightOrSunset: boolean;
}

/**
 * Renders all 28 workstations (cluster desks, legs, props, monitors & dept-colored ergonomic chairs)
 * using InstancedMesh to keep draw calls minimal and maintain locked 60 FPS.
 */
export const InstancedWorkstations: React.FC<InstancedWorkstationsProps> = React.memo(({ isNightOrSunset }) => {
  const selectAgent = useOfficeStore((s) => s.selectAgent);
  const activeFloor = useOfficeStore((s) => s.activeFloor);
  const explodedView = useOfficeStore((s) => s.explodedView);
  const textures = useMemo(() => getOfficeTextures(), []);
  const explodeProgressRef = useRef(0);
  const lastRenderedProgressRef = useRef(-1);
  const scratchParent = useMemo(() => new THREE.Object3D(), []);
  const scratchLocal = useMemo(() => new THREE.Object3D(), []);
  const scratchMat = useMemo(() => new THREE.Matrix4(), []);
  const scratchColor = useMemo(() => new THREE.Color(), []);

  const count = AGENTS.length;
  const legCount = count * 4;
  const monCount = count * 2;

  const topRef = useRef<THREE.InstancedMesh>(null);
  const panelRef = useRef<THREE.InstancedMesh>(null);
  const legRef = useRef<THREE.InstancedMesh>(null);
  const matRef = useRef<THREE.InstancedMesh>(null);
  const kbRef = useRef<THREE.InstancedMesh>(null);
  const mugRef = useRef<THREE.InstancedMesh>(null);
  const lampRef = useRef<THREE.InstancedMesh>(null);
  const monFrameRef = useRef<THREE.InstancedMesh>(null);
  const monScreenRef = useRef<THREE.InstancedMesh>(null);
  const seatRef = useRef<THREE.InstancedMesh>(null);
  const backRef = useRef<THREE.InstancedMesh>(null);
  const baseRef = useRef<THREE.InstancedMesh>(null);

  const rebuildInstances = (ep: number) => {
    const parent = scratchParent;
    const local = scratchLocal;
    const mat = scratchMat;
    const color = scratchColor;
    const gapOffset = ep * EXPLODED_FLOOR_GAP;

    const setLocal = (
      mesh: THREE.InstancedMesh | null,
      idx: number,
      px: number,
      py: number,
      pz: number,
      sx = 1,
      sy = 1,
      sz = 1,
      ry = 0
    ) => {
      if (!mesh) return;
      local.position.set(px, py, pz);
      local.rotation.set(0, ry, 0);
      local.scale.set(sx, sy, sz);
      local.updateMatrix();
      mat.multiplyMatrices(parent.matrix, local.matrix);
      mesh.setMatrixAt(idx, mat);
    };

    AGENTS.forEach((agent, i) => {
      const zColor = ZONES[agent.zone]?.color ?? '#38bdf8';
      color.set(zColor);
      const agentFloor = agent.floor ?? 1;
      const visScale = activeFloor === 0 || agentFloor <= activeFloor ? 1 : 0;
      const floorExtraY = (agentFloor - 1) * gapOffset;

      // Desk transform (supports Floors 1..4 + smooth Exploded View offset!)
      parent.position.set(agent.deskPos.x, (agent.deskPos.y ?? 0) + floorExtraY, agent.deskPos.z);
      parent.rotation.set(0, agent.facingAngle, 0);
      parent.scale.set(visScale, visScale, visScale);
      parent.updateMatrix();

      // 1. Tabletop (1.82m wide x 0.88m deep — spacious >=1.2m aisles between cluster desks)
      setLocal(topRef.current, i, 0, 0.74, 0, 1.82, 0.075, 0.88);
      // 2. Modesty Panel
      setLocal(panelRef.current, i, 0, 0.45, 0.37, 1.7, 0.48, 0.035);
      // 3. 4 Steel Legs
      const legOffsets: [number, number][] = [
        [-0.82, -0.35],
        [0.82, -0.35],
        [-0.82, 0.35],
        [0.82, 0.35],
      ];
      legOffsets.forEach(([lx, lz], lIdx) => {
        setLocal(legRef.current, i * 4 + lIdx, lx, 0.37, lz, 0.055, 0.74, 0.055);
      });

      // 4. Desk Mat & Keyboard
      setLocal(matRef.current, i, 0, 0.783, -0.12, 0.82, 0.008, 0.32);
      setLocal(kbRef.current, i, -0.05, 0.796, -0.12, 0.42, 0.02, 0.15);

      // 5. Department-colored Coffee Mug & Architectural Desk Lamp Shade
      setLocal(mugRef.current, i, -0.68, 0.83, -0.18, 1, 1, 1);
      mugRef.current?.setColorAt(i, color);
      setLocal(lampRef.current, i, 0.72, 1.05, 0.18, 1, 1, 1);
      lampRef.current?.setColorAt(i, color);

      // 6. Dual Monitors
      [-0.35, 0.35].forEach((mx, mIdx) => {
        const mGlobal = i * 2 + mIdx;
        setLocal(monFrameRef.current, mGlobal, mx, 1.04, 0.22, 0.62, 0.38, 0.04);
        setLocal(monScreenRef.current, mGlobal, mx, 1.04, 0.195, 0.56, 0.32, 1);
      });

      // 7. Ergonomic Swivel Chair
      parent.position.set(agent.chairPos.x, (agent.chairPos.y ?? 0) + floorExtraY, agent.chairPos.z);
      parent.rotation.set(0, agent.facingAngle, 0);
      parent.scale.set(visScale, visScale, visScale);
      parent.updateMatrix();

      setLocal(seatRef.current, i, 0, 0.44, 0, 0.52, 0.08, 0.5);
      setLocal(backRef.current, i, 0, 0.79, -0.23, 0.46, 0.62, 0.065);
      backRef.current?.setColorAt(i, color);
      setLocal(baseRef.current, i, 0, 0.21, 0, 1, 1, 1);
    });

    [
      topRef,
      panelRef,
      legRef,
      matRef,
      kbRef,
      mugRef,
      lampRef,
      monFrameRef,
      monScreenRef,
      seatRef,
      backRef,
      baseRef,
    ].forEach((r) => {
      if (!r.current) return;
      r.current.instanceMatrix.needsUpdate = true;
      if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true;
    });
  };

  useEffect(() => {
    lastRenderedProgressRef.current = -1;
    rebuildInstances(explodeProgressRef.current);
  }, [count, activeFloor]);

  // Smoothly animate upper-floor workstation matrices ONLY during Exploded View transitions (0 CPU cost once settled)
  useFrame((_, rawDelta) => {
    const target = explodedView ? 1 : 0;
    if (Math.abs(explodeProgressRef.current - target) < 0.0015 && Math.abs(lastRenderedProgressRef.current - target) < 0.0015) {
      return;
    }
    const dt = Math.min(rawDelta, 0.05);
    explodeProgressRef.current = THREE.MathUtils.lerp(explodeProgressRef.current, target, 1 - Math.exp(-6.5 * dt));
    if (Math.abs(explodeProgressRef.current - target) < 0.0015) {
      explodeProgressRef.current = target;
    }
    lastRenderedProgressRef.current = explodeProgressRef.current;
    rebuildInstances(explodeProgressRef.current);
  });

  const handleDeskClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (typeof e.instanceId === 'number' && AGENTS[e.instanceId]) {
      selectAgent(AGENTS[e.instanceId].id);
    }
  };

  return (
    <group>
      {/* 28 Desk Surfaces (clickable to focus Agent) */}
      <instancedMesh
        ref={topRef}
        args={[undefined, undefined, count]}
        castShadow
        receiveShadow
        onClick={handleDeskClick}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.32} metalness={0.05} />
      </instancedMesh>

      {/* 28 Modesty Panels */}
      <instancedMesh ref={panelRef} args={[undefined, undefined, count]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
      </instancedMesh>

      {/* 112 Steel Legs */}
      <instancedMesh ref={legRef} args={[undefined, undefined, legCount]} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
      </instancedMesh>

      {/* 28 Mousepads & 28 Keyboards */}
      <instancedMesh ref={matRef} args={[undefined, undefined, count]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#0f172a" roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={kbRef} args={[undefined, undefined, count]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#334155" roughness={0.5} />
      </instancedMesh>

      {/* 28 Department-Colored Mugs */}
      <instancedMesh ref={mugRef} args={[undefined, undefined, count]}>
        <cylinderGeometry args={[0.042, 0.036, 0.1, 10]} />
        <meshStandardMaterial roughness={0.35} />
      </instancedMesh>

      {/* 28 Desk Lamps */}
      <instancedMesh ref={lampRef} args={[undefined, undefined, count]}>
        <coneGeometry args={[0.085, 0.12, 10]} />
        <meshStandardMaterial
          emissive={isNightOrSunset ? '#fef08a' : '#000000'}
          emissiveIntensity={isNightOrSunset ? 1.15 : 0}
          roughness={0.4}
        />
      </instancedMesh>

      {/* 56 Monitor Frames & Glowing Screens */}
      <instancedMesh ref={monFrameRef} args={[undefined, undefined, monCount]} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#0f172a" roughness={0.4} />
      </instancedMesh>
      <instancedMesh ref={monScreenRef} args={[undefined, undefined, monCount]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={textures.monitorDash} side={THREE.DoubleSide} toneMapped={false} />
      </instancedMesh>

      {/* 28 Ergonomic Chairs (Seats, Dept-Colored Backrests, Bases) */}
      <instancedMesh ref={seatRef} args={[undefined, undefined, count]} castShadow onClick={handleDeskClick}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#1e293b" roughness={0.55} />
      </instancedMesh>
      <instancedMesh ref={backRef} args={[undefined, undefined, count]} castShadow onClick={handleDeskClick}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.46} />
      </instancedMesh>
      <instancedMesh ref={baseRef} args={[undefined, undefined, count]}>
        <cylinderGeometry args={[0.04, 0.24, 0.42, 8]} />
        <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.35} />
      </instancedMesh>
    </group>
  );
});
