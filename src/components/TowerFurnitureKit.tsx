import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export interface ChairInstanceSpec {
  pos: [number, number, number];
  rotY: number;
  color: string;
  highBack?: boolean;
}

/**
 * High-craft Sculpted Modern Chair rendered via InstancedMesh (5-star base, stem, cushioned seat,
 * contoured backrest, and dual armrests) — renders dozens of detailed chairs in minimal draw calls!
 */
export const InstancedModernChairs: React.FC<{ items: ChairInstanceSpec[] }> = React.memo(({ items }) => {
  const count = items.length;
  const baseRef = useRef<THREE.InstancedMesh>(null);
  const seatRef = useRef<THREE.InstancedMesh>(null);
  const backRef = useRef<THREE.InstancedMesh>(null);
  const armRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (count === 0) return;
    const parent = new THREE.Object3D();
    const local = new THREE.Object3D();
    const mat = new THREE.Matrix4();
    const col = new THREE.Color();

    const setM = (
      mesh: THREE.InstancedMesh | null,
      idx: number,
      px: number,
      py: number,
      pz: number,
      sx = 1,
      sy = 1,
      sz = 1,
      rx = 0
    ) => {
      if (!mesh) return;
      local.position.set(px, py, pz);
      local.rotation.set(rx, 0, 0);
      local.scale.set(sx, sy, sz);
      local.updateMatrix();
      mat.multiplyMatrices(parent.matrix, local.matrix);
      mesh.setMatrixAt(idx, mat);
    };

    items.forEach((it, i) => {
      parent.position.set(it.pos[0], it.pos[1], it.pos[2]);
      parent.rotation.set(0, it.rotY, 0);
      parent.scale.set(1, 1, 1);
      parent.updateMatrix();
      col.set(it.color);

      // Chrome Swivel Base + Pneumatic Cylinder
      setM(baseRef.current, i, 0, 0.22, 0, 1, 1, 1);
      // Upholstered Cushioned Seat
      setM(seatRef.current, i, 0, 0.46, 0.02, 0.54, 0.09, 0.52);
      seatRef.current?.setColorAt(i, col);
      // Contoured Backrest (High executive back or standard ergonomic)
      const backH = it.highBack ? 0.72 : 0.52;
      const backY = it.highBack ? 0.84 : 0.74;
      setM(backRef.current, i, 0, backY, -0.22, 0.5, backH, 0.08, -0.09);
      backRef.current?.setColorAt(i, col);
      // Left & Right Sculpted Armrests
      setM(armRef.current, i * 2, -0.28, 0.62, -0.02, 0.06, 0.05, 0.36);
      setM(armRef.current, i * 2 + 1, 0.28, 0.62, -0.02, 0.06, 0.05, 0.36);
    });

    [baseRef, seatRef, backRef, armRef].forEach((r) => {
      if (!r.current) return;
      r.current.instanceMatrix.needsUpdate = true;
      if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true;
    });
  }, [items, count]);

  if (count === 0) return null;

  return (
    <group>
      <instancedMesh ref={baseRef} args={[undefined, undefined, count]}>
        <cylinderGeometry args={[0.045, 0.27, 0.44, 10]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.22} />
      </instancedMesh>
      <instancedMesh ref={seatRef} args={[undefined, undefined, count]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={backRef} args={[undefined, undefined, count]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.48} />
      </instancedMesh>
      <instancedMesh ref={armRef} args={[undefined, undefined, count * 2]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.35} />
      </instancedMesh>
    </group>
  );
});

/**
 * Architectural Lounge Sofa Set (L-shaped or 3-seat) with legs, cushioned base, angled backrest,
 * padded armrests, throw pillows, matching coffee table & decorative tea/flower accent.
 */
export const SofaSet: React.FC<{
  position: [number, number, number];
  rotY?: number;
  fabricColor?: string;
  pillowColors?: [string, string, string];
  lShape?: boolean;
  tableStyle?: 'glass' | 'marble';
}> = React.memo(
  ({
    position,
    rotY = 0,
    fabricColor = '#94a3b8',
    pillowColors = ['#38bdf8', '#fbbf24', '#f43f5e'],
    lShape = true,
    tableStyle = 'glass',
  }) => {
    return (
      <group position={position} rotation={[0, rotY, 0]}>
        {/* Main 3-Seat Sofa Base Frame */}
        <mesh position={[0, 0.24, -1.25]} castShadow>
          <boxGeometry args={[3.6, 0.22, 1.05]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} />
        </mesh>
        {/* 3 Segmented Plush Seat Cushions */}
        {[-1.12, 0, 1.12].map((cx, ci) => (
          <mesh key={`sc-${ci}`} position={[cx, 0.42, -1.22]} castShadow>
            <boxGeometry args={[1.08, 0.18, 0.94]} />
            <meshStandardMaterial color={fabricColor} roughness={0.78} />
          </mesh>
        ))}
        {/* Angled Sculpted Backrest */}
        <mesh position={[0, 0.72, -1.66]} rotation={[-0.14, 0, 0]} castShadow>
          <boxGeometry args={[3.6, 0.62, 0.22]} />
          <meshStandardMaterial color={fabricColor} roughness={0.78} />
        </mesh>
        {/* Left & Right Padded Armrests */}
        <mesh position={[-1.74, 0.56, -1.25]} castShadow>
          <boxGeometry args={[0.2, 0.48, 1.04]} />
          <meshStandardMaterial color={fabricColor} roughness={0.75} />
        </mesh>
        <mesh position={[1.74, 0.56, -1.25]} castShadow>
          <boxGeometry args={[0.2, 0.48, 1.04]} />
          <meshStandardMaterial color={fabricColor} roughness={0.75} />
        </mesh>

        {/* Optional L-Shape Chaise Wing */}
        {lShape && (
          <group position={[-1.3, 0, 0.25]}>
            <mesh position={[0, 0.24, 0]} castShadow>
              <boxGeometry args={[1.05, 0.22, 2.05]} />
              <meshStandardMaterial color="#1e293b" roughness={0.5} />
            </mesh>
            <mesh position={[0.02, 0.42, 0]} castShadow>
              <boxGeometry args={[0.96, 0.18, 1.92]} />
              <meshStandardMaterial color={fabricColor} roughness={0.78} />
            </mesh>
            <mesh position={[-0.45, 0.7, 0]} rotation={[0, 0, 0.1]} castShadow>
              <boxGeometry args={[0.2, 0.56, 2.02]} />
              <meshStandardMaterial color={fabricColor} roughness={0.78} />
            </mesh>
          </group>
        )}

        {/* Decorative Throw Pillows */}
        {[
          [-1.15, 0.64, -1.44, pillowColors[0], 0.25],
          [0.05, 0.64, -1.44, pillowColors[1], -0.15],
          [1.15, 0.64, -1.44, pillowColors[2], 0.2],
        ].map(([px, py, pz, col, ry], pi) => (
          <mesh key={`pil-${pi}`} position={[px as number, py as number, pz as number]} rotation={[0.18, ry as number, 0.08]}>
            <boxGeometry args={[0.42, 0.36, 0.15]} />
            <meshStandardMaterial color={col as string} roughness={0.85} />
          </mesh>
        ))}

        {/* Matching Coffee Table (Glass or Round Stone Marble) + Flower Vase / Tea Accent */}
        {tableStyle === 'marble' ? (
          <group position={[0.45, 0, 0.55]}>
            <mesh position={[0, 0.4, 0]} castShadow>
              <cylinderGeometry args={[1.0, 1.0, 0.08, 24]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.18} metalness={0.1} />
            </mesh>
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.35, 0.42, 0.38, 16]} />
              <meshStandardMaterial color="#d97706" metalness={0.75} roughness={0.25} />
            </mesh>
            {/* Ceramic Vase + Bouquet */}
            <mesh position={[0, 0.56, 0]}>
              <cylinderGeometry args={[0.09, 0.13, 0.26, 12]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.74, 0]}>
              <sphereGeometry args={[0.18, 10, 10]} />
              <meshStandardMaterial color="#f43f5e" roughness={0.7} />
            </mesh>
            {/* Tea Cup Pair */}
            <mesh position={[0.48, 0.48, 0.22]}>
              <cylinderGeometry args={[0.06, 0.05, 0.09, 10]} />
              <meshStandardMaterial color="#fef3c7" />
            </mesh>
            <mesh position={[-0.42, 0.48, -0.18]}>
              <cylinderGeometry args={[0.06, 0.05, 0.09, 10]} />
              <meshStandardMaterial color="#fef3c7" />
            </mesh>
          </group>
        ) : (
          <group position={[0.5, 0, 0.55]}>
            <mesh position={[0, 0.42, 0]} castShadow>
              <boxGeometry args={[1.9, 0.06, 1.05]} />
              <meshStandardMaterial color="#bae6fd" transparent opacity={0.48} roughness={0.08} metalness={0.15} />
            </mesh>
            <mesh position={[-0.78, 0.2, -0.38]}>
              <boxGeometry args={[0.07, 0.4, 0.07]} />
              <meshStandardMaterial color="#334155" metalness={0.7} />
            </mesh>
            <mesh position={[0.78, 0.2, -0.38]}>
              <boxGeometry args={[0.07, 0.4, 0.07]} />
              <meshStandardMaterial color="#334155" metalness={0.7} />
            </mesh>
            <mesh position={[-0.78, 0.2, 0.38]}>
              <boxGeometry args={[0.07, 0.4, 0.07]} />
              <meshStandardMaterial color="#334155" metalness={0.7} />
            </mesh>
            <mesh position={[0.78, 0.2, 0.38]}>
              <boxGeometry args={[0.07, 0.4, 0.07]} />
              <meshStandardMaterial color="#334155" metalness={0.7} />
            </mesh>
            {/* Coffee Book & Ceramic Mug */}
            <mesh position={[-0.35, 0.47, 0.1]}>
              <boxGeometry args={[0.38, 0.04, 0.28]} />
              <meshStandardMaterial color="#0ea5e9" />
            </mesh>
            <mesh position={[0.42, 0.5, -0.12]}>
              <cylinderGeometry args={[0.06, 0.05, 0.12, 10]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
          </group>
        )}
      </group>
    );
  }
);

export interface ServerRackSpec {
  pos: [number, number, number];
  rotY?: number;
}

/**
 * Glass-Front Enterprise Server Racks via InstancedMesh with pulsing cyan/emerald LED telemetry strips.
 */
export const InstancedServerRacks: React.FC<{ items: ServerRackSpec[]; alertMode?: boolean }> = React.memo(
  ({ items, alertMode = false }) => {
    const count = items.length;
    const bodyRef = useRef<THREE.InstancedMesh>(null);
    const glassRef = useRef<THREE.InstancedMesh>(null);
    const ledRef = useRef<THREE.InstancedMesh>(null);
    const ledMatRef = useRef<THREE.MeshBasicMaterial>(null);

    useEffect(() => {
      if (count === 0) return;
      const parent = new THREE.Object3D();
      const local = new THREE.Object3D();
      const mat = new THREE.Matrix4();

      const setM = (
        mesh: THREE.InstancedMesh | null,
        idx: number,
        px: number,
        py: number,
        pz: number,
        sx = 1,
        sy = 1,
        sz = 1
      ) => {
        if (!mesh) return;
        local.position.set(px, py, pz);
        local.rotation.set(0, 0, 0);
        local.scale.set(sx, sy, sz);
        local.updateMatrix();
        mat.multiplyMatrices(parent.matrix, local.matrix);
        mesh.setMatrixAt(idx, mat);
      };

      items.forEach((it, i) => {
        parent.position.set(it.pos[0], it.pos[1], it.pos[2]);
        parent.rotation.set(0, it.rotY ?? 0, 0);
        parent.scale.set(1, 1, 1);
        parent.updateMatrix();

        // Steel Cabinet Chassis
        setM(bodyRef.current, i, 0, 1.28, 0, 1.15, 2.56, 1.15);
        // Transparent Smoked Glass Front Door
        setM(glassRef.current, i, 0, 1.28, 0.59, 1.02, 2.38, 0.04);
        // 4 Horizontal Status LED Bars per Rack
        [0.55, 1.05, 1.55, 2.05].forEach((ly, li) => {
          setM(ledRef.current, i * 4 + li, 0, ly, 0.56, 0.84, 0.07, 0.05);
        });
      });

      [bodyRef, glassRef, ledRef].forEach((r) => {
        if (r.current) r.current.instanceMatrix.needsUpdate = true;
      });
    }, [items, count]);

    useFrame((state) => {
      if (!ledMatRef.current) return;
      const pulse = Math.sin(state.clock.elapsedTime * (alertMode ? 12 : 3.2)) > 0;
      ledMatRef.current.color.set(
        alertMode ? (pulse ? '#ef4444' : '#7f1d1d') : pulse ? '#38bdf8' : '#34d399'
      );
    });

    if (count === 0) return null;

    return (
      <group>
        <instancedMesh ref={bodyRef} args={[undefined, undefined, count]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#0f172a" metalness={0.78} roughness={0.28} />
        </instancedMesh>
        <instancedMesh ref={glassRef} args={[undefined, undefined, count]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#38bdf8" transparent opacity={0.24} roughness={0.08} metalness={0.2} />
        </instancedMesh>
        <instancedMesh ref={ledRef} args={[undefined, undefined, count * 4]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial ref={ledMatRef} color="#38bdf8" toneMapped={false} />
        </instancedMesh>
      </group>
    );
  }
);

/**
 * Multi-Layered Indoor Ceramic Potted Plants via InstancedMesh (white ceramic pot + wood trunk + 3 foliage spheres).
 */
export const InstancedPlantPots: React.FC<{ positions: [number, number, number][]; scale?: number }> = React.memo(
  ({ positions, scale = 1 }) => {
    const count = positions.length;
    const potRef = useRef<THREE.InstancedMesh>(null);
    const trunkRef = useRef<THREE.InstancedMesh>(null);
    const leafRef = useRef<THREE.InstancedMesh>(null);

    useEffect(() => {
      if (count === 0) return;
      const dummy = new THREE.Object3D();
      const col = new THREE.Color();
      const greens = ['#15803d', '#16a34a', '#22c55e'];

      positions.forEach(([x, y, z], i) => {
        // White Ceramic Pot
        dummy.position.set(x, y + 0.34 * scale, z);
        dummy.scale.set(scale, scale, scale);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        potRef.current?.setMatrixAt(i, dummy.matrix);

        // Wood Trunk
        dummy.position.set(x, y + 0.9 * scale, z);
        dummy.updateMatrix();
        trunkRef.current?.setMatrixAt(i, dummy.matrix);

        // 3-Layer Natural Foliage Cluster
        const offsets: [number, number, number, number][] = [
          [0, 1.55, 0, 0.56],
          [-0.28, 1.25, 0.18, 0.42],
          [0.26, 1.32, -0.16, 0.4],
        ];
        offsets.forEach(([ox, oy, oz, rad], oi) => {
          dummy.position.set(x + ox * scale, y + oy * scale, z + oz * scale);
          dummy.scale.set(rad * scale, rad * 0.92 * scale, rad * scale);
          dummy.updateMatrix();
          const idx = i * 3 + oi;
          leafRef.current?.setMatrixAt(idx, dummy.matrix);
          col.set(greens[(i + oi) % greens.length]);
          leafRef.current?.setColorAt(idx, col);
        });
      });

      [potRef, trunkRef, leafRef].forEach((r) => {
        if (!r.current) return;
        r.current.instanceMatrix.needsUpdate = true;
        if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true;
      });
    }, [positions, count, scale]);

    if (count === 0) return null;

    return (
      <group>
        <instancedMesh ref={potRef} args={[undefined, undefined, count]}>
          <cylinderGeometry args={[0.38, 0.28, 0.68, 14]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.28} metalness={0.05} />
        </instancedMesh>
        <instancedMesh ref={trunkRef} args={[undefined, undefined, count]}>
          <cylinderGeometry args={[0.06, 0.09, 0.9, 8]} />
          <meshStandardMaterial color="#78350f" roughness={0.85} />
        </instancedMesh>
        <instancedMesh ref={leafRef} args={[undefined, undefined, count * 3]}>
          <dodecahedronGeometry args={[1, 1]} />
          <meshStandardMaterial roughness={0.78} />
        </instancedMesh>
      </group>
    );
  }
);

/**
 * Sleek Multi-Monitor Architectural Console / Lab Desk (curved dual or triple screen array).
 */
export const MonitorDesk: React.FC<{
  position: [number, number, number];
  rotY?: number;
  width?: number;
  screenTex: THREE.CanvasTexture;
  accent?: string;
  triple?: boolean;
}> = React.memo(({ position, rotY = 0, width = 3.2, screenTex, accent = '#38bdf8', triple = true }) => {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {/* Tabletop */}
      <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.08, 1.05]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.28} metalness={0.08} />
      </mesh>
      {/* LED Under-edge Strip */}
      <mesh position={[0, 0.7, 0.51]}>
        <boxGeometry args={[width - 0.12, 0.04, 0.03]} />
        <meshBasicMaterial color={accent} toneMapped={false} />
      </mesh>
      {/* Brushed Steel Frame Legs */}
      <mesh position={[-width / 2 + 0.18, 0.37, 0]}>
        <boxGeometry args={[0.08, 0.74, 0.92]} />
        <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[width / 2 - 0.18, 0.37, 0]}>
        <boxGeometry args={[0.08, 0.74, 0.92]} />
        <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* Curved Monitor Array */}
      {(triple ? [-0.85, 0, 0.85] : [-0.46, 0.46]).map((mx, mi) => {
        const ang = triple ? (mi === 0 ? 0.24 : mi === 2 ? -0.24 : 0) : mi === 0 ? 0.14 : -0.14;
        return (
          <group key={`mon-${mi}`} position={[mx, 1.12, -0.22]} rotation={[0, ang, 0]}>
            <mesh position={[0, -0.22, -0.04]}>
              <cylinderGeometry args={[0.035, 0.05, 0.32, 8]} />
              <meshStandardMaterial color="#334155" metalness={0.7} />
            </mesh>
            <mesh castShadow>
              <boxGeometry args={[0.82, 0.46, 0.04]} />
              <meshStandardMaterial color="#0f172a" roughness={0.35} />
            </mesh>
            <mesh position={[0, 0, 0.025]}>
              <planeGeometry args={[0.76, 0.4]} />
              <meshBasicMaterial map={screenTex} toneMapped={false} />
            </mesh>
          </group>
        );
      })}
      {/* Keyboard + Mousepad */}
      <mesh position={[0, 0.8, 0.18]}>
        <boxGeometry args={[0.95, 0.015, 0.32]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
    </group>
  );
});

/**
 * Slim Architectural Linear LED Ceiling Lights (emissive bars — bright modern look, 0 extra shadow cost).
 */
export const LinearCeilingLights: React.FC<{
  isNightOrSunset: boolean;
  accent?: string;
}> = React.memo(({ isNightOrSunset, accent = '#e0f2fe' }) => {
  const positions: [number, number, number][] = [
    [-22, 3.85, -10],
    [-12, 3.85, -10],
    [-22, 3.85, 10],
    [-12, 3.85, 10],
    [12, 3.85, -10],
    [22, 3.85, -10],
    [12, 3.85, 10],
    [22, 3.85, 10],
  ];
  return (
    <group>
      {positions.map(([x, y, z], i) => (
        <group key={`lcl-${i}`} position={[x, y, z]}>
          <mesh>
            <boxGeometry args={[5.8, 0.08, 0.24]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} />
          </mesh>
          <mesh position={[0, -0.05, 0]}>
            <boxGeometry args={[5.6, 0.03, 0.16]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive={isNightOrSunset ? '#fef3c7' : accent}
              emissiveIntensity={isNightOrSunset ? 2.2 : 1.15}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
});

/**
 * Articulated 3D Lab Robotic Testing Arm for Floor 2 AI Research Lab.
 */
export const LabRoboticArm: React.FC<{ position: [number, number, number]; phase?: number }> = React.memo(
  ({ position, phase = 0 }) => {
    const armRef = useRef<THREE.Group>(null);
    const wristRef = useRef<THREE.Group>(null);

    useFrame((state) => {
      const t = state.clock.elapsedTime + phase;
      if (armRef.current) armRef.current.rotation.y = Math.sin(t * 0.9) * 0.75;
      if (wristRef.current) wristRef.current.rotation.z = -0.35 + Math.sin(t * 1.4) * 0.28;
    });

    return (
      <group position={position}>
        {/* Bench Pedestal */}
        <mesh position={[0, 0.42, 0]} castShadow>
          <boxGeometry args={[1.1, 0.84, 1.1]} />
          <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.3} />
        </mesh>
        <group ref={armRef} position={[0, 0.88, 0]}>
          <mesh>
            <cylinderGeometry args={[0.22, 0.28, 0.16, 12]} />
            <meshStandardMaterial color="#0ea5e9" metalness={0.7} />
          </mesh>
          <mesh position={[0, 0.42, 0]} rotation={[0, 0, 0.28]}>
            <boxGeometry args={[0.14, 0.85, 0.14]} />
            <meshStandardMaterial color="#f8fafc" metalness={0.4} roughness={0.3} />
          </mesh>
          <group ref={wristRef} position={[-0.22, 0.78, 0]}>
            <mesh>
              <sphereGeometry args={[0.12, 10, 10]} />
              <meshStandardMaterial color="#06b6d4" metalness={0.7} />
            </mesh>
            <mesh position={[0.35, 0.18, 0]} rotation={[0, 0, -1.1]}>
              <boxGeometry args={[0.1, 0.72, 0.1]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.5} />
            </mesh>
            <mesh position={[0.68, 0.34, 0]}>
              <sphereGeometry args={[0.07, 8, 8]} />
              <meshBasicMaterial color="#22d3ee" toneMapped={false} />
            </mesh>
          </group>
        </group>
      </group>
    );
  }
);

/**
 * Sky Observatory Astronomical Telescope on Tripod (Floor 4 VIP Lounge panoramic window).
 */
export const SkyTelescope: React.FC<{ position: [number, number, number]; rotY?: number }> = React.memo(
  ({ position, rotY = -0.6 }) => (
    <group position={position} rotation={[0, rotY, 0]}>
      {/* 3 Tripod Legs */}
      {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((a, i) => (
        <mesh
          key={`tleg-${i}`}
          position={[Math.cos(a) * 0.26, 0.65, Math.sin(a) * 0.26]}
          rotation={[Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25]}
        >
          <cylinderGeometry args={[0.025, 0.032, 1.38, 8]} />
          <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.25} />
        </mesh>
      ))}
      {/* Brass Mount & Optical Tube */}
      <group position={[0, 1.35, 0]} rotation={[0.32, 0, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.09, 1.35, 16]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.45} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0, 0.68]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.155, 0.155, 0.12, 16]} />
          <meshStandardMaterial color="#f59e0b" metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0, -0.72]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.05, 0.06, 0.18, 12]} />
          <meshStandardMaterial color="#0f172a" metalness={0.7} />
        </mesh>
      </group>
    </group>
  )
);

/**
 * Multi-Tier Architectural Bookshelf / Display Cabinet with colorful books & warm LED shelf backlighting.
 */
export const MultiTierCabinet: React.FC<{
  position: [number, number, number];
  rotY?: number;
  width?: number;
  frameColor?: string;
  glowColor?: string;
}> = React.memo(
  ({ position, rotY = 0, width = 4.2, frameColor = '#5c3a21', glowColor = '#fef08a' }) => {
    const bookColors = ['#0ea5e9', '#f59e0b', '#10b981', '#ec4899', '#6366f1', '#f8fafc'];
    return (
      <group position={position} rotation={[0, rotY, 0]}>
        {/* Outer Cabinet Frame */}
        <mesh position={[0, 1.25, -0.18]} castShadow>
          <boxGeometry args={[width, 2.5, 0.08]} />
          <meshStandardMaterial color={frameColor} roughness={0.5} />
        </mesh>
        <mesh position={[-width / 2 + 0.05, 1.25, 0]}>
          <boxGeometry args={[0.1, 2.5, 0.45]} />
          <meshStandardMaterial color={frameColor} roughness={0.5} />
        </mesh>
        <mesh position={[width / 2 - 0.05, 1.25, 0]}>
          <boxGeometry args={[0.1, 2.5, 0.45]} />
          <meshStandardMaterial color={frameColor} roughness={0.5} />
        </mesh>
        {/* 4 Horizontal Shelves with Warm LED Strip & Books/Trophies */}
        {[0.45, 1.05, 1.65, 2.25].map((sy, si) => (
          <group key={`sh-${si}`} position={[0, sy, 0]}>
            <mesh>
              <boxGeometry args={[width - 0.1, 0.06, 0.42]} />
              <meshStandardMaterial color={frameColor} roughness={0.45} />
            </mesh>
            <mesh position={[0, -0.04, -0.1]}>
              <boxGeometry args={[width - 0.25, 0.02, 0.04]} />
              <meshBasicMaterial color={glowColor} toneMapped={false} />
            </mesh>
            {/* Decor Items / Books / Trophies */}
            {si < 3 &&
              [-1.3, -0.65, 0, 0.65, 1.3].map((bx, bi) => (
                <mesh key={`bk-${bi}`} position={[bx, 0.2, 0.02]}>
                  <boxGeometry args={[0.38, 0.32 + ((si + bi) % 2) * 0.08, 0.22]} />
                  <meshStandardMaterial color={bookColors[(si * 3 + bi) % bookColors.length]} roughness={0.4} metalness={0.2} />
                </mesh>
              ))}
          </group>
        ))}
      </group>
    );
  }
);
