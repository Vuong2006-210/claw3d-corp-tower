import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { AGENTS, AgentRole, ZONES, ZoneId } from '../shared/officeData';
import { useOfficeStore } from '../store/officeStore';
import { useBusinessStore } from '../store/businessStore';

function buildContextualGreeting(role: AgentRole): string {
  const biz = useBusinessStore.getState();
  const office = useOfficeStore.getState();
  const totalThu = biz.cashbook.filter((c) => c.type === 'THU').reduce((s, c) => s + c.amount, 0);
  const totalDebt = biz.customers.reduce((s, c) => s + c.debt, 0);
  const lowStock = biz.products.filter((p) => p.stock <= 5).length;

  switch (role) {
    case '@Sales':
      return `Chào Chủ tịch! Kho hiện có ${biz.products.length} mã hàng (${lowStock} mã sắp hết), đã chốt ${biz.orders.length} đơn ạ!`;
    case '@CMO':
    case '@Designer':
      return `Chào sếp! Phòng Marketing đã xuất bản ${biz.marketingVideos.length} video AI Studio, ${office.studioRecording ? 'đang quay clip mới!' : 'sẵn sàng lên sóng!'}`;
    case '@CS':
      return `Chào Chủ tịch! CRM hiện có ${biz.customers.length} khách hàng, em đang trực Inbox FB/Zalo 24/7 ạ!`;
    case '@CFO':
      return `Chào Chủ tịch! Tổng thu đạt ${Math.round(totalThu).toLocaleString('vi-VN')}đ, công nợ còn ${Math.round(totalDebt).toLocaleString('vi-VN')}đ ạ!`;
    case '@HR':
    case '@COO':
      return `Chào Chủ tịch! Toàn bộ ${biz.staff.length} nhân sự đang làm việc đầy đủ, KPI đạt tiến độ tốt!`;
    case '@CTO':
    case '@Dev':
    case '@QA':
    case '@DevOps':
      return `Chào sếp! Hạ tầng giữ Uptime 99.99%, CI/CD bước ${biz.ciCdStage}/4 và văn phòng 3D chạy mượt 60 FPS!`;
    case '@CEO':
      return `Chào Chủ tịch! Em đang điều phối các phòng ban bám sát mục tiêu ${Math.round(biz.companyProfile.revenueTarget / 1e6)} triệu!`;
    default:
      return `Chào Chủ tịch đến thăm phòng! Mọi việc đang vận hành rất trơn tru ạ!`;
  }
}

export const ChairmanAvatar: React.FC = () => {
  const cameraMode = useOfficeStore((s) => s.cameraMode);
  const hide3DLabels = useOfficeStore((s) => s.showBusinessOS || s.showKanban || s.showApprovals);
  const setCameraOrbit = useOfficeStore((s) => s.setCameraOrbit);
  const { camera } = useThree();

  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Mesh>(null);

  const posRef = useRef(new THREE.Vector3(0, 0, 1.5));
  const yawRef = useRef(Math.PI); // facing north (-Z) initially
  const keysRef = useRef<Set<string>>(new Set());
  const lastProximityCheck = useRef(0);
  const camTargetVec = useRef(new THREE.Vector3());
  const camDesiredPos = useRef(new THREE.Vector3());

  useEffect(() => {
    if (cameraMode !== 'CHAIRMAN') {
      keysRef.current.clear();
      return;
    }

    const onDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        setCameraOrbit();
        return;
      }
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        keysRef.current.add(k);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [cameraMode, setCameraOrbit]);

  useFrame((state, rawDelta) => {
    if (cameraMode !== 'CHAIRMAN' || !rootRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;

    // Input direction in world XZ relative to current camera facing
    let moveZ = 0;
    let moveX = 0;
    if (keysRef.current.has('w') || keysRef.current.has('arrowup')) moveZ -= 1;
    if (keysRef.current.has('s') || keysRef.current.has('arrowdown')) moveZ += 1;
    if (keysRef.current.has('a') || keysRef.current.has('arrowleft')) moveX -= 1;
    if (keysRef.current.has('d') || keysRef.current.has('arrowright')) moveX += 1;

    const moving = moveX !== 0 || moveZ !== 0;
    if (moving) {
      const len = Math.hypot(moveX, moveZ);
      const nx = moveX / len;
      const nz = moveZ / len;
      const speed = 7.2 * dt;
      // Clamp cleanly inside HQ glass perimeter
      posRef.current.x = THREE.MathUtils.clamp(posRef.current.x + nx * speed, -30.5, 30.5);
      posRef.current.z = THREE.MathUtils.clamp(posRef.current.z + nz * speed, -18.5, 18.5);

      const targetYaw = Math.atan2(nx, nz);
      let diff = targetYaw - yawRef.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      yawRef.current += diff * Math.min(1, dt * 11);
    }

    rootRef.current.position.set(posRef.current.x, 0, posRef.current.z);
    rootRef.current.rotation.y = yawRef.current;

    // Walking limb animation
    if (bodyRef.current) {
      const bob = moving ? Math.abs(Math.sin(t * 10.5)) * 0.065 : Math.sin(t * 2.2) * 0.01;
      bodyRef.current.position.y = THREE.MathUtils.lerp(bodyRef.current.position.y, bob, dt * 12);
    }
    const swing = moving ? Math.sin(t * 10.5) * 0.62 : 0;
    if (leftLegRef.current) leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, swing, dt * 12);
    if (rightLegRef.current) rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -swing, dt * 12);
    if (leftArmRef.current) leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -swing * 0.7, dt * 12);
    if (rightArmRef.current) rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, swing * 0.7, dt * 12);

    if (haloRef.current) {
      haloRef.current.rotation.z = t * 1.1;
    }

    // Smooth Third-Person Follow Camera behind Chairman
    const behindDist = 6.2;
    const camX = posRef.current.x - Math.sin(yawRef.current) * behindDist * 0.35;
    const camZ = posRef.current.z + Math.max(4.8, behindDist - Math.cos(yawRef.current) * 1.5);
    camDesiredPos.current.set(camX, 4.6, camZ);
    camera.position.lerp(camDesiredPos.current, dt * 5.5);

    camTargetVec.current.set(posRef.current.x, 1.35, posRef.current.z);
    camera.lookAt(camTargetVec.current);

    // Throttled Proximity Detection (every 260ms) — zero per-frame React state churn
    if (t - lastProximityCheck.current > 0.26) {
      lastProximityCheck.current = t;
      const office = useOfficeStore.getState();
      const dismissed = useBusinessStore.getState().dismissedRoles;

      // 1. Detect current zone
      let foundZone: ZoneId | null = null;
      for (const zId of Object.keys(ZONES) as ZoneId[]) {
        const b = ZONES[zId].bounds;
        if (
          posRef.current.x >= b.minX - 0.8 &&
          posRef.current.x <= b.maxX + 0.8 &&
          posRef.current.z >= b.minZ - 0.8 &&
          posRef.current.z <= b.maxZ + 0.8
        ) {
          foundZone = zId;
          break;
        }
      }

      // 2. Detect nearest active agent within 3.8m
      let nearestRole: AgentRole | null = null;
      let minDist = 3.8;
      for (const def of AGENTS) {
        if (dismissed.includes(def.id)) continue;
        const ag = office.agents[def.id];
        if (!ag) continue;
        const d = Math.hypot(ag.position.x - posRef.current.x, ag.position.z - posRef.current.z);
        if (d < minDist) {
          minDist = d;
          nearestRole = def.id;
        }
      }

      const greeting = nearestRole ? buildContextualGreeting(nearestRole) : '';
      office.setChairmanPos({ x: posRef.current.x, z: posRef.current.z });
      office.setProximityState(nearestRole, foundZone, greeting);
    }
  });

  if (cameraMode !== 'CHAIRMAN') return null;

  return (
    <group ref={rootRef} position={[0, 0, 1.5]}>
      {/* Golden Executive Halo Ring */}
      <mesh ref={haloRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[0.52, 0.68, 32]} />
        <meshStandardMaterial
          color="#fbbf24"
          emissive="#f59e0b"
          emissiveIntensity={1.6}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.5, 24]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.18} />
      </mesh>

      <group ref={bodyRef}>
        {/* Left Leg — Charcoal Tech Cargo + White/Gold/Cyan Executive Sneaker */}
        <group ref={leftLegRef} position={[-0.12, 0.76, 0]}>
          <mesh position={[0, -0.33, 0]}>
            <capsuleGeometry args={[0.078, 0.45, 6, 10]} />
            <meshStandardMaterial color="#1e2530" roughness={0.62} />
          </mesh>
          <group position={[0, -0.67, 0.045]}>
            <mesh position={[0, 0.02, 0]}>
              <boxGeometry args={[0.145, 0.088, 0.25]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.045, 0.02]}>
              <boxGeometry args={[0.15, 0.036, 0.1]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.4} />
            </mesh>
            <mesh position={[0, -0.028, 0]}>
              <boxGeometry args={[0.155, 0.036, 0.265]} />
              <meshStandardMaterial color="#0ea5e9" emissive="#22d3ee" emissiveIntensity={0.3} />
            </mesh>
          </group>
        </group>

        {/* Right Leg — Charcoal Tech Cargo + White/Gold/Cyan Executive Sneaker */}
        <group ref={rightLegRef} position={[0.12, 0.76, 0]}>
          <mesh position={[0, -0.33, 0]}>
            <capsuleGeometry args={[0.078, 0.45, 6, 10]} />
            <meshStandardMaterial color="#1e2530" roughness={0.62} />
          </mesh>
          <group position={[0, -0.67, 0.045]}>
            <mesh position={[0, 0.02, 0]}>
              <boxGeometry args={[0.145, 0.088, 0.25]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.045, 0.02]}>
              <boxGeometry args={[0.15, 0.036, 0.1]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.4} />
            </mesh>
            <mesh position={[0, -0.028, 0]}>
              <boxGeometry args={[0.155, 0.036, 0.265]} />
              <meshStandardMaterial color="#0ea5e9" emissive="#22d3ee" emissiveIntensity={0.3} />
            </mesh>
          </group>
        </group>

        {/* Executive Gold-Trimmed CLAW3D Tech Bomber Torso */}
        <group position={[0, 0.78, 0]}>
          <mesh position={[0, 0.35, 0]}>
            <capsuleGeometry args={[0.205, 0.31, 8, 14]} />
            <meshStandardMaterial color="#182638" roughness={0.42} metalness={0.2} />
          </mesh>
          {/* White Upper Chest Yoke Panels + Gold Piping + Chairman Lanyard Badge */}
          <mesh position={[-0.1, 0.42, 0.15]} rotation={[0, -0.2, 0]}>
            <boxGeometry args={[0.12, 0.22, 0.06]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.35} />
          </mesh>
          <mesh position={[0.1, 0.42, 0.15]} rotation={[0, 0.2, 0]}>
            <boxGeometry args={[0.12, 0.22, 0.06]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.17, 0]}>
            <cylinderGeometry args={[0.208, 0.208, 0.03, 14]} />
            <meshBasicMaterial color="#fbbf24" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.38, 0.175]}>
            <boxGeometry args={[0.1, 0.34, 0.03]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, 0.34, 0.196]}>
            <boxGeometry args={[0.075, 0.1, 0.015]} />
            <meshStandardMaterial color="#fef3c7" emissive="#f59e0b" emissiveIntensity={0.35} />
          </mesh>

          {/* Arms with Gold Tech Stripes & Holo Smartwatch */}
          <group ref={leftArmRef} position={[-0.26, 0.54, 0]}>
            <mesh position={[0, -0.22, 0]}>
              <capsuleGeometry args={[0.062, 0.34, 6, 10]} />
              <meshStandardMaterial color="#182638" roughness={0.45} />
            </mesh>
            <mesh position={[0, -0.28, 0]}>
              <cylinderGeometry args={[0.066, 0.066, 0.034, 10]} />
              <meshBasicMaterial color="#fbbf24" toneMapped={false} />
            </mesh>
            <mesh position={[-0.06, -0.35, 0.04]} rotation={[0, -0.45, 0.3]}>
              <planeGeometry args={[0.12, 0.08]} />
              <meshBasicMaterial color="#38bdf8" transparent opacity={0.65} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
            <mesh position={[0, -0.44, 0]}>
              <sphereGeometry args={[0.056, 8, 8]} />
              <meshStandardMaterial color="#f1c29b" />
            </mesh>
          </group>
          <group ref={rightArmRef} position={[0.26, 0.54, 0]}>
            <mesh position={[0, -0.22, 0]}>
              <capsuleGeometry args={[0.062, 0.34, 6, 10]} />
              <meshStandardMaterial color="#182638" roughness={0.45} />
            </mesh>
            <mesh position={[0, -0.28, 0]}>
              <cylinderGeometry args={[0.066, 0.066, 0.034, 10]} />
              <meshBasicMaterial color="#fbbf24" toneMapped={false} />
            </mesh>
            <mesh position={[0, -0.44, 0]}>
              <sphereGeometry args={[0.056, 8, 8]} />
              <meshStandardMaterial color="#f1c29b" />
            </mesh>
          </group>

          {/* Stylized Head + Expressive Eyes + Modern Swept Hair */}
          <group position={[0, 0.82, 0]}>
            <mesh>
              <sphereGeometry args={[0.18, 16, 16]} />
              <meshStandardMaterial color="#f1c29b" roughness={0.52} />
            </mesh>
            <mesh position={[0, 0.055, -0.02]}>
              <sphereGeometry args={[0.188, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
              <meshStandardMaterial color="#0f172a" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.16, 0.055]} rotation={[-0.22, 0, 0]}>
              <boxGeometry args={[0.25, 0.08, 0.16]} />
              <meshStandardMaterial color="#0f172a" roughness={0.65} />
            </mesh>
            {[-0.06, 0.06].map((ex, ei) => (
              <group key={`ceye-${ei}`} position={[ex, 0.015, 0.158]}>
                <mesh scale={[1.15, 0.95, 0.55]}>
                  <sphereGeometry args={[0.03, 10, 10]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                <mesh position={[0, 0, 0.013]}>
                  <sphereGeometry args={[0.02, 10, 10]} />
                  <meshBasicMaterial color="#1e1b24" />
                </mesh>
                <mesh position={[ei === 0 ? -0.007 : 0.007, 0.007, 0.024]}>
                  <sphereGeometry args={[0.007, 6, 6]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              </group>
            ))}
          </group>
        </group>

        {/* Chairman's Personal Hovering Golden-Cyan Mini Companion Bot */}
        <group position={[0.48, 1.72, 0.08]}>
          <mesh scale={[1.18, 0.94, 0.98]}>
            <sphereGeometry args={[0.145, 12, 12]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.22} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.1]} scale={[1.1, 0.82, 0.45]}>
            <sphereGeometry args={[0.12, 12, 10]} />
            <meshStandardMaterial color="#090d16" roughness={0.12} metalness={0.5} />
          </mesh>
          <mesh position={[-0.046, 0.016, 0.155]}>
            <capsuleGeometry args={[0.016, 0.024, 4, 8]} />
            <meshBasicMaterial color="#38bdf8" toneMapped={false} />
          </mesh>
          <mesh position={[0.046, 0.016, 0.155]}>
            <capsuleGeometry args={[0.016, 0.024, 4, 8]} />
            <meshBasicMaterial color="#38bdf8" toneMapped={false} />
          </mesh>
          <mesh position={[-0.115, 0.15, 0]} rotation={[0, 0, 0.38]}>
            <capsuleGeometry args={[0.018, 0.095, 4, 8]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.7} />
          </mesh>
          <mesh position={[0.115, 0.15, 0]} rotation={[0, 0, -0.38]}>
            <capsuleGeometry args={[0.018, 0.095, 4, 8]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.7} />
          </mesh>
          <mesh position={[0, -0.22, 0]}>
            <coneGeometry args={[0.038, 0.09, 8]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.75} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      </group>

      {/* Floating Chairman Badge */}
      {!hide3DLabels && (
        <Html position={[0, 2.2, 0]} center distanceFactor={20} zIndexRange={[1, 10]}>
          <div className="pointer-events-none select-none px-3 py-1 rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-[11px] shadow-2xl border-2 border-white whitespace-nowrap">
            👑 CHAIRMAN
          </div>
        </Html>
      )}
    </group>
  );
};
