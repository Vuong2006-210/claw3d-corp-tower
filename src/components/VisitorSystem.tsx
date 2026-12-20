import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useOfficeStore, VisitorEntity } from '../store/officeStore';

// Shared real-time visitor positions for 2D Minimap & Auto-Sliding Glass Doors (zero React re-renders per frame!)
export const liveVisitorPositions = new Map<
  string,
  { x: number; z: number; kind: 'CUSTOMER' | 'SHIPPER'; label: string }
>();

interface OutfitPalette {
  jacket: string;
  inner: string;
  pants: string;
  trim: string;
  shoe: string;
  hair: string;
  skin: string;
  isFemale: boolean;
  bagColor: string;
}

const CUSTOMER_OUTFITS: OutfitPalette[] = [
  { jacket: '#0f766e', inner: '#f8fafc', pants: '#1e293b', trim: '#2dd4bf', shoe: '#f1f5f9', hair: '#291c14', skin: '#ffdbac', isFemale: true, bagColor: '#0ea5e9' },
  { jacket: '#b45309', inner: '#fef3c7', pants: '#27272a', trim: '#fbbf24', shoe: '#e2e8f0', hair: '#1e293b', skin: '#f1c27d', isFemale: false, bagColor: '#f59e0b' },
  { jacket: '#6d28d9', inner: '#f5f3ff', pants: '#1e293b', trim: '#c084fc', shoe: '#f8fafc', hair: '#3f2e21', skin: '#ffdbac', isFemale: true, bagColor: '#ec4899' },
  { jacket: '#1d4ed8', inner: '#e0f2fe', pants: '#0f172a', trim: '#38bdf8', shoe: '#cbd5e1', hair: '#111827', skin: '#e0ac69', isFemale: false, bagColor: '#10b981' },
  { jacket: '#be123c', inner: '#fff1f2', pants: '#1f2937', trim: '#fb7185', shoe: '#f8fafc', hair: '#27272a', skin: '#ffdbac', isFemale: true, bagColor: '#fbbf24' },
];

const SHIPPER_OUTFITS: OutfitPalette[] = [
  { jacket: '#f97316', inner: '#1e293b', pants: '#1e2530', trim: '#fef08a', shoe: '#f8fafc', hair: '#111827', skin: '#e0ac69', isFemale: false, bagColor: '#d97706' },
  { jacket: '#16a34a', inner: '#0f172a', pants: '#1e2530', trim: '#86efac', shoe: '#f1f5f9', hair: '#1e293b', skin: '#f1c27d', isFemale: false, bagColor: '#d97706' },
  { jacket: '#dc2626', inner: '#1e293b', pants: '#18181b', trim: '#fde047', shoe: '#e2e8f0', hair: '#27272a', skin: '#f1c27d', isFemale: false, bagColor: '#d97706' },
];

function pickOutfit(id: string, isShipper: boolean): OutfitPalette {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  const list = isShipper ? SHIPPER_OUTFITS : CUSTOMER_OUTFITS;
  return list[hash % list.length];
}

const StylizedVisitorBody: React.FC<{
  outfit: OutfitPalette;
  isShipper: boolean;
  carryingBox: boolean;
  carryingBag: boolean;
  leftLegRef: React.RefObject<THREE.Group | null>;
  rightLegRef: React.RefObject<THREE.Group | null>;
  leftArmRef: React.RefObject<THREE.Group | null>;
  rightArmRef: React.RefObject<THREE.Group | null>;
}> = ({ outfit, isShipper, carryingBox, carryingBag, leftLegRef, rightLegRef, leftArmRef, rightArmRef }) => (
  <group>
    {/* Left Leg + Layered Sneaker */}
    <group ref={leftLegRef} position={[-0.105, 0.72, 0]}>
      <mesh position={[0, -0.31, 0]}>
        <capsuleGeometry args={[0.072, 0.43, 6, 8]} />
        <meshStandardMaterial color={outfit.pants} roughness={0.68} />
      </mesh>
      <mesh position={[0, -0.635, 0.045]}>
        <boxGeometry args={[0.135, 0.085, 0.23]} />
        <meshStandardMaterial color={outfit.shoe} roughness={0.38} />
      </mesh>
      <mesh position={[0, -0.675, 0.045]}>
        <boxGeometry args={[0.142, 0.03, 0.24]} />
        <meshStandardMaterial color={outfit.trim} roughness={0.35} />
      </mesh>
    </group>

    {/* Right Leg + Layered Sneaker */}
    <group ref={rightLegRef} position={[0.105, 0.72, 0]}>
      <mesh position={[0, -0.31, 0]}>
        <capsuleGeometry args={[0.072, 0.43, 6, 8]} />
        <meshStandardMaterial color={outfit.pants} roughness={0.68} />
      </mesh>
      <mesh position={[0, -0.635, 0.045]}>
        <boxGeometry args={[0.135, 0.085, 0.23]} />
        <meshStandardMaterial color={outfit.shoe} roughness={0.38} />
      </mesh>
      <mesh position={[0, -0.675, 0.045]}>
        <boxGeometry args={[0.142, 0.03, 0.24]} />
        <meshStandardMaterial color={outfit.trim} roughness={0.35} />
      </mesh>
    </group>

    {/* Torso + Jacket / Uniform + Reflective/Fashion Trim */}
    <group position={[0, 0.74, 0]}>
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.165, 0.175, 0.15, 10]} />
        <meshStandardMaterial color={outfit.pants} roughness={0.68} />
      </mesh>
      <mesh position={[0, 0.34, 0]}>
        <capsuleGeometry args={[outfit.isFemale ? 0.168 : 0.188, 0.27, 8, 12]} />
        <meshStandardMaterial color={outfit.jacket} roughness={0.48} />
      </mesh>
      {/* Inner Shirt Panel */}
      <mesh position={[0, 0.36, 0.155]}>
        <boxGeometry args={[0.095, 0.32, 0.035]} />
        <meshStandardMaterial color={outfit.inner} roughness={0.55} />
      </mesh>
      {/* Reflective Vest Stripes for Shipper OR Fashion Lapel/Trim for Customer */}
      {isShipper ? (
        <>
          <mesh position={[0, 0.28, 0.178]}>
            <boxGeometry args={[0.3, 0.045, 0.015]} />
            <meshBasicMaterial color={outfit.trim} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.42, 0.178]}>
            <boxGeometry args={[0.28, 0.035, 0.015]} />
            <meshBasicMaterial color="#e2e8f0" toneMapped={false} />
          </mesh>
        </>
      ) : (
        <mesh position={[0, 0.17, 0]}>
          <cylinderGeometry args={[0.176, 0.176, 0.03, 12]} />
          <meshStandardMaterial color={outfit.trim} roughness={0.45} />
        </mesh>
      )}

      {/* Left Arm */}
      <group ref={leftArmRef} position={[-0.23, 0.5, 0]}>
        <mesh position={[0, -0.19, 0]}>
          <capsuleGeometry args={[0.055, 0.3, 6, 8]} />
          <meshStandardMaterial color={outfit.jacket} roughness={0.5} />
        </mesh>
        <mesh position={[0, -0.39, 0]}>
          <sphereGeometry args={[0.048, 8, 8]} />
          <meshStandardMaterial color={outfit.skin} />
        </mesh>
      </group>

      {/* Right Arm + Optional Customer Shopping Gift Bag */}
      <group ref={rightArmRef} position={[0.23, 0.5, 0]}>
        <mesh position={[0, -0.19, 0]}>
          <capsuleGeometry args={[0.055, 0.3, 6, 8]} />
          <meshStandardMaterial color={outfit.jacket} roughness={0.5} />
        </mesh>
        <mesh position={[0, -0.39, 0]}>
          <sphereGeometry args={[0.048, 8, 8]} />
          <meshStandardMaterial color={outfit.skin} />
        </mesh>
        {carryingBag && (
          <group position={[0.06, -0.52, 0.04]}>
            <mesh>
              <boxGeometry args={[0.12, 0.28, 0.24]} />
              <meshStandardMaterial color={outfit.bagColor} roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.16, 0]}>
              <torusGeometry args={[0.06, 0.012, 6, 10, Math.PI]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
          </group>
        )}
      </group>

      {/* Branded CLAW3D Cardboard Delivery Box held by Shipper */}
      {carryingBox && (
        <group position={[0, 0.34, 0.36]}>
          <mesh>
            <boxGeometry args={[0.42, 0.34, 0.34]} />
            <meshStandardMaterial color="#d97706" roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.175, 0]}>
            <boxGeometry args={[0.43, 0.015, 0.08]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.02, 0.175]}>
            <planeGeometry args={[0.16, 0.1]} />
            <meshBasicMaterial color="#f8fafc" />
          </mesh>
        </group>
      )}

      {/* Expressive Stylized Head + Hair / Shipper Visor Helmet */}
      <group position={[0, 0.78, 0]}>
        <mesh>
          <sphereGeometry args={[0.168, 14, 14]} />
          <meshStandardMaterial color={outfit.skin} roughness={0.52} />
        </mesh>
        {/* Expressive Eyes with White Sclera & Catchlight */}
        {[-0.055, 0.055].map((ex, ei) => (
          <group key={`veye-${ei}`} position={[ex, 0.012, 0.148]}>
            <mesh scale={[1.1, 0.95, 0.55]}>
              <sphereGeometry args={[0.027, 8, 8]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[0, 0, 0.012]}>
              <sphereGeometry args={[0.018, 8, 8]} />
              <meshBasicMaterial color="#1e1b24" />
            </mesh>
            <mesh position={[ei === 0 ? -0.006 : 0.006, 0.006, 0.022]}>
              <sphereGeometry args={[0.006, 6, 6]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>
        ))}
        {/* Friendly Smile */}
        <mesh position={[0, -0.058, 0.154]} rotation={[0, 0, Math.PI]}>
          <torusGeometry args={[0.022, 0.005, 6, 10, Math.PI]} />
          <meshBasicMaterial color="#b45353" />
        </mesh>

        {isShipper ? (
          /* Safety Delivery Helmet + Tinted Visor */
          <group>
            <mesh position={[0, 0.055, -0.01]}>
              <sphereGeometry args={[0.184, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
              <meshStandardMaterial color={outfit.jacket} roughness={0.28} metalness={0.25} />
            </mesh>
            <mesh position={[0, 0.055, 0.155]}>
              <boxGeometry args={[0.24, 0.065, 0.09]} />
              <meshStandardMaterial color="#0f172a" transparent opacity={0.65} depthWrite={false} roughness={0.12} />
            </mesh>
          </group>
        ) : (
          /* Stylish Customer Hair (Bun/Bob for Female, Swept Modern for Male) */
          <group>
            <mesh position={[0, 0.045, -0.015]}>
              <sphereGeometry args={[0.178, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
              <meshStandardMaterial color={outfit.hair} roughness={0.68} />
            </mesh>
            {outfit.isFemale ? (
              <>
                <mesh position={[0, 0.195, -0.05]}>
                  <sphereGeometry args={[0.068, 10, 10]} />
                  <meshStandardMaterial color={outfit.hair} roughness={0.68} />
                </mesh>
                <mesh position={[0, -0.05, -0.13]}>
                  <boxGeometry args={[0.25, 0.18, 0.1]} />
                  <meshStandardMaterial color={outfit.hair} roughness={0.7} />
                </mesh>
              </>
            ) : (
              <mesh position={[0, 0.145, 0.05]} rotation={[-0.22, 0, 0]}>
                <boxGeometry args={[0.22, 0.075, 0.14]} />
                <meshStandardMaterial color={outfit.hair} roughness={0.68} />
              </mesh>
            )}
          </group>
        )}
      </group>
    </group>
  </group>
);

const VisitorActor: React.FC<{ visitor: VisitorEntity }> = ({ visitor }) => {
  const removeVisitor = useOfficeStore((s) => s.removeVisitor);
  const hide3DLabels = useOfficeStore((s) => s.showBusinessOS || s.showKanban || s.showApprovals || s.cleanMode);

  const rootRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);

  const isShipper = visitor.kind === 'SHIPPER';
  const outfit = useMemo(() => pickOutfit(visitor.id, isShipper), [visitor.id, isShipper]);

  // Grand Front Lobby Entry & Exit Path:
  // South Plaza Promenade (Z=35.4) -> Past Fountain Courtyard (Z=27.5) -> Under Glass Porte-Cochère Canopy (Z=22.4)
  // -> Through Main Front Glass Lobby Doors (Z=20.0) -> Inside Reception/Warehouse -> Back out through Grand Front Lobby!
  const waypoints = useMemo(
    () =>
      isShipper
        ? [
            new THREE.Vector3(-4.4, -0.45, 35.4),
            new THREE.Vector3(-3.8, -0.45, 27.6),
            new THREE.Vector3(-1.8, -0.25, 22.4), // Under Grand Canopy
            new THREE.Vector3(-1.8, 0, 18.8), // Inside Front Lobby
            new THREE.Vector3(-8.5, 0, 15.2), // Warehouse parcel pickup
            new THREE.Vector3(-1.8, 0, 18.8),
            new THREE.Vector3(-1.8, -0.25, 22.4),
            new THREE.Vector3(-3.8, -0.45, 27.6),
            new THREE.Vector3(-4.4, -0.45, 35.4),
          ]
        : [
            new THREE.Vector3(4.4, -0.45, 35.4),
            new THREE.Vector3(3.8, -0.45, 27.6),
            new THREE.Vector3(1.8, -0.25, 22.4), // Under Grand Canopy
            new THREE.Vector3(1.8, 0, 18.8), // Inside Front Lobby
            new THREE.Vector3(-6.2, 0, 10.2), // Meet @Sales & Reception
            new THREE.Vector3(1.8, 0, 18.8),
            new THREE.Vector3(1.8, -0.25, 22.4),
            new THREE.Vector3(3.8, -0.45, 27.6),
            new THREE.Vector3(4.4, -0.45, 35.4),
          ],
    [isShipper]
  );

  const posRef = useRef(waypoints[0].clone());
  const wpIdxRef = useRef(1);
  const pauseTimerRef = useRef(0);
  const doneRef = useRef(false);
  const [phase, setPhase] = useState<'INBOUND' | 'INTERACT' | 'OUTBOUND'>('INBOUND');

  useEffect(() => {
    return () => {
      liveVisitorPositions.delete(visitor.id);
    };
  }, [visitor.id]);

  useFrame((state, rawDelta) => {
    if (!rootRef.current || doneRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;

    let moving = false;

    if (pauseTimerRef.current > 0) {
      pauseTimerRef.current -= dt;
      if (pauseTimerRef.current <= 0) {
        setPhase('OUTBOUND');
      }
    } else {
      const target = waypoints[wpIdxRef.current];
      if (!target) {
        doneRef.current = true;
        liveVisitorPositions.delete(visitor.id);
        removeVisitor(visitor.id);
        return;
      }

      const dx = target.x - posRef.current.x;
      const dy = target.y - posRef.current.y;
      const dz = target.z - posRef.current.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.32) {
        if (wpIdxRef.current === 4) {
          pauseTimerRef.current = 4.2;
          setPhase('INTERACT');
        }
        wpIdxRef.current++;
      } else {
        moving = true;
        const speed = isShipper ? 4.3 : 3.7;
        posRef.current.x += (dx / dist) * speed * dt;
        posRef.current.y += dy * Math.min(1, dt * 6);
        posRef.current.z += (dz / dist) * speed * dt;

        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - rootRef.current.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        rootRef.current.rotation.y += diff * Math.min(1, dt * 10);
      }
    }

    rootRef.current.position.copy(posRef.current);
    liveVisitorPositions.set(visitor.id, {
      x: posRef.current.x,
      z: posRef.current.z,
      kind: visitor.kind,
      label: visitor.label,
    });

    const swing = moving ? Math.sin(t * 9.5) * 0.55 : 0;
    const carryingParcel = isShipper && phase === 'OUTBOUND';
    if (leftLegRef.current) leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, swing, dt * 12);
    if (rightLegRef.current) rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -swing, dt * 12);
    if (leftArmRef.current) {
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(
        leftArmRef.current.rotation.x,
        carryingParcel ? -1.05 : -swing * 0.65,
        dt * 12
      );
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(
        rightArmRef.current.rotation.x,
        carryingParcel ? -1.05 : swing * 0.65,
        dt * 12
      );
    }
  });

  const carryingBox = isShipper && phase === 'OUTBOUND';
  const carryingBag = !isShipper && phase === 'OUTBOUND';
  const bubble = isShipper
    ? phase === 'INBOUND'
      ? 'Đang qua Sảnh chính vào lấy đơn giao...'
      : phase === 'INTERACT'
      ? 'Đang nhận kiện hàng tại Kho CLAW3D!'
      : 'Đã nhận kiện hàng, ra sảnh giao khách!'
    : phase === 'INBOUND'
    ? 'Vào Sảnh chính gặp @Sales tư vấn!'
    : phase === 'INTERACT'
    ? 'Đã chốt hợp đồng tại CLAW3D!'
    : 'Cảm ơn CLAW3D, hẹn gặp lại!';

  return (
    <group ref={rootRef} position={[waypoints[0].x, waypoints[0].y, waypoints[0].z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <ringGeometry args={[0.38, 0.5, 22]} />
        <meshBasicMaterial color={isShipper ? '#f97316' : '#10b981'} side={THREE.DoubleSide} />
      </mesh>

      <StylizedVisitorBody
        outfit={outfit}
        isShipper={isShipper}
        carryingBox={carryingBox}
        carryingBag={carryingBag}
        leftLegRef={leftLegRef}
        rightLegRef={rightLegRef}
        leftArmRef={leftArmRef}
        rightArmRef={rightArmRef}
      />

      {!hide3DLabels && (
        <Html position={[0, 2.08, 0]} center distanceFactor={24} zIndexRange={[1, 10]}>
          <div className="pointer-events-none select-none flex flex-col items-center gap-1">
            <div className="px-2 py-0.5 rounded-lg bg-white/95 text-slate-900 text-[10px] font-semibold shadow-lg whitespace-nowrap">
              {bubble}
            </div>
            <div
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black shadow-lg whitespace-nowrap border ${
                isShipper
                  ? 'bg-orange-500 text-slate-950 border-orange-200'
                  : 'bg-emerald-500 text-slate-950 border-emerald-200'
              }`}
            >
              {isShipper ? `📦 ${visitor.label}` : `🤝 ${visitor.label}`}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
};

/**
 * Continuous Ambient Front-Lobby Vehicle + Walking Traffic:
 * - Shippers RIDE Delivery Motorbikes up to the Front Lobby curb, park, walk in through the Canopy for parcels, then ride away!
 * - VIP Customers DRIVE sleek Sedans/SUVs up to the Front Lobby drop-off, park, walk in through the Canopy, then drive away!
 */
const AmbientLobbyTrafficActor: React.FC<{
  isShipper: boolean;
  outfitIdx: number;
  phaseOffset: number;
  bayOffsetX: number;
  vehicleColor: string;
}> = ({ isShipper, outfitIdx, phaseOffset, bayOffsetX, vehicleColor }) => {
  const personRef = useRef<THREE.Group>(null);
  const vehicleRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const [outbound, setOutbound] = useState(false);
  const [ridingVehicle, setRidingVehicle] = useState(true);
  const lastOutRef = useRef(false);
  const lastRideRef = useRef(true);

  const outfit = isShipper
    ? SHIPPER_OUTFITS[outfitIdx % SHIPPER_OUTFITS.length]
    : CUSTOMER_OUTFITS[outfitIdx % CUSTOMER_OUTFITS.length];

  const parkX = isShipper ? -7.5 - bayOffsetX : 7.5 + bayOffsetX;
  const parkZ = 37.4;

  useFrame((state, rawDelta) => {
    if (!personRef.current || !vehicleRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime + phaseOffset;

    // 36-second full realistic round trip:
    // 0.00..0.16: Drive/Ride up South Boulevard -> Park at Grand Lobby Curb
    // 0.16..0.44: Dismount & Walk IN through Grand Lobby Porte-Cochère -> Inside Reception/Warehouse
    // 0.44..0.56: Interact / Pick up parcel or shopping bag inside
    // 0.56..0.84: Walk OUT through Grand Lobby back to parked Motorbike / VIP Car
    // 0.84..1.00: Mount Motorbike / Enter Car & Drive Away down South Boulevard!
    const period = 36;
    const cyc = (t % period) / period;

    let vx = parkX;
    let vz = parkZ;
    let vyaw = isShipper ? Math.PI / 2 : -Math.PI / 2;

    let px = parkX;
    let py = -0.45;
    let pz = parkZ;
    let pyaw = Math.PI;
    let movingFoot = false;
    let isOut = false;
    let isRiding = false;

    if (cyc < 0.16) {
      // Arriving by Motorbike (Shipper from West) or VIP Car (Customer from East)
      const p = cyc / 0.16;
      const ease = 1 - Math.pow(1 - p, 2);
      isRiding = true;
      vx = isShipper ? THREE.MathUtils.lerp(-58, parkX, ease) : THREE.MathUtils.lerp(58, parkX, ease);
      vz = THREE.MathUtils.lerp(39.4, parkZ, Math.max(0, (p - 0.6) / 0.4));
      vyaw = isShipper ? Math.PI / 2 : -Math.PI / 2;
      px = vx;
      pz = vz;
      py = isShipper ? -0.18 : -0.45;
      pyaw = vyaw;
    } else if (cyc < 0.44) {
      // Walking IN through Grand Lobby
      const p = (cyc - 0.16) / 0.28;
      movingFoot = true;
      pz = THREE.MathUtils.lerp(parkZ - 1.2, 15.2, p);
      px = THREE.MathUtils.lerp(parkX, isShipper ? -1.7 : 1.7, Math.min(1, p * 1.45));
      py = pz < 21.5 ? 0 : pz < 24.5 ? -0.22 : -0.45;
      pyaw = Math.atan2((isShipper ? -1.7 : 1.7) - parkX, 15.2 - (parkZ - 1.2));
    } else if (cyc < 0.56) {
      // Pausing inside Lobby / Warehouse
      pz = 15.2;
      px = isShipper ? -1.7 : 1.7;
      py = 0;
      pyaw = isShipper ? -Math.PI / 2 : Math.PI / 2;
      isOut = true;
    } else if (cyc < 0.84) {
      // Walking OUT through Grand Front Lobby back to parked vehicle
      const p = (cyc - 0.56) / 0.28;
      movingFoot = true;
      isOut = true;
      pz = THREE.MathUtils.lerp(15.2, parkZ - 1.2, p);
      px = THREE.MathUtils.lerp(isShipper ? -1.7 : 1.7, parkX, Math.max(0, (p - 0.18) / 0.82));
      py = pz < 21.5 ? 0 : pz < 24.5 ? -0.22 : -0.45;
      pyaw = Math.atan2(parkX - (isShipper ? -1.7 : 1.7), parkZ - 1.2 - 15.2);
    } else {
      // Mounted back on Motorbike / Seated inside VIP Car & Driving Away!
      const p = (cyc - 0.84) / 0.16;
      const ease = p * p;
      isRiding = true;
      isOut = true;
      vx = isShipper ? THREE.MathUtils.lerp(parkX, 58, ease) : THREE.MathUtils.lerp(parkX, -58, ease);
      vz = THREE.MathUtils.lerp(parkZ, 39.6, Math.min(1, p * 2.5));
      vyaw = isShipper ? Math.PI / 2 : -Math.PI / 2;
      px = vx;
      pz = vz;
      py = isShipper ? -0.18 : -0.45;
      pyaw = vyaw;
    }

    if (isOut !== lastOutRef.current) {
      lastOutRef.current = isOut;
      setOutbound(isOut);
    }
    if (isRiding !== lastRideRef.current) {
      lastRideRef.current = isRiding;
      setRidingVehicle(isRiding);
    }

    vehicleRef.current.position.set(vx, -0.5, vz);
    vehicleRef.current.rotation.y = vyaw;

    // Hide customer body while inside closed sedan cabin; show shipper seated cleanly on motorbike!
    personRef.current.visible = isShipper || !isRiding;
    personRef.current.position.set(px, py, pz);
    personRef.current.rotation.y = pyaw;

    const swing = movingFoot ? Math.sin(t * 8.5) * 0.5 : 0;
    const holdBox = isShipper && isOut && !isRiding;
    const legPose = isShipper && isRiding ? -0.95 : swing;
    if (leftLegRef.current) leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, legPose, dt * 10);
    if (rightLegRef.current) rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, isShipper && isRiding ? -0.95 : -swing, dt * 10);
    if (leftArmRef.current) {
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(
        leftArmRef.current.rotation.x,
        isShipper && isRiding ? -0.95 : holdBox ? -1.05 : -swing * 0.65,
        dt * 10
      );
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(
        rightArmRef.current.rotation.x,
        isShipper && isRiding ? -0.95 : holdBox ? -1.05 : swing * 0.65,
        dt * 10
      );
    }
  });

  return (
    <group>
      {/* Animated Delivery Motorbike (for Shipper) OR Sleek VIP Sedan Car (for Customer) */}
      <group ref={vehicleRef} position={[parkX, -0.5, parkZ]}>
        {isShipper ? (
          /* Realistic Stylized Delivery Motorbike / Scooter */
          <group>
            {/* Wheels */}
            <mesh position={[0, 0.28, 0.62]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.26, 0.26, 0.16, 12]} />
              <meshStandardMaterial color="#0f172a" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.28, -0.62]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.26, 0.26, 0.16, 12]} />
              <meshStandardMaterial color="#0f172a" roughness={0.8} />
            </mesh>
            {/* Scooter Chassis & Front Shield */}
            <mesh position={[0, 0.44, 0]}>
              <boxGeometry args={[0.52, 0.36, 1.65]} />
              <meshStandardMaterial color={vehicleColor} roughness={0.32} metalness={0.35} />
            </mesh>
            <mesh position={[0, 0.78, 0.58]} rotation={[-0.2, 0, 0]}>
              <boxGeometry args={[0.48, 0.55, 0.22]} />
              <meshStandardMaterial color={vehicleColor} roughness={0.32} />
            </mesh>
            {/* Handlebars & Glowing Headlight */}
            <mesh position={[0, 1.04, 0.52]}>
              <boxGeometry args={[0.68, 0.06, 0.08]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} />
            </mesh>
            <mesh position={[0, 0.9, 0.74]}>
              <boxGeometry args={[0.24, 0.14, 0.08]} />
              <meshBasicMaterial color="#fef08a" toneMapped={false} />
            </mesh>
            {/* Rear Branded Delivery Cargo Box (brightens when loaded with parcel!) */}
            <mesh position={[0, 0.88, -0.58]}>
              <boxGeometry args={[0.56, 0.48, 0.56]} />
              <meshStandardMaterial color={outbound ? '#d97706' : vehicleColor} roughness={0.45} />
            </mesh>
          </group>
        ) : (
          /* Sleek VIP Customer Sedan / Executive Car */
          <group>
            {/* Lower Body */}
            <mesh position={[0, 0.52, 0]}>
              <boxGeometry args={[1.92, 0.66, 4.1]} />
              <meshStandardMaterial color={vehicleColor} roughness={0.28} metalness={0.48} />
            </mesh>
            {/* Tinted Glass Cabin */}
            <mesh position={[0, 1.02, -0.18]}>
              <boxGeometry args={[1.64, 0.48, 2.05]} />
              <meshStandardMaterial color="#1e293b" roughness={0.15} metalness={0.6} />
            </mesh>
            {/* Headlights & Taillights */}
            <mesh position={[-0.64, 0.54, 2.07]}>
              <boxGeometry args={[0.38, 0.16, 0.06]} />
              <meshBasicMaterial color="#fef9c3" toneMapped={false} />
            </mesh>
            <mesh position={[0.64, 0.54, 2.07]}>
              <boxGeometry args={[0.38, 0.16, 0.06]} />
              <meshBasicMaterial color="#fef9c3" toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.54, -2.07]}>
              <boxGeometry args={[1.55, 0.14, 0.06]} />
              <meshBasicMaterial color="#ef4444" toneMapped={false} />
            </mesh>
            {/* 4 Wheels */}
            {[[-0.94, 1.28], [0.94, 1.28], [-0.94, -1.28], [0.94, -1.28]].map(([wx, wz], wi) => (
              <mesh key={`cw-${wi}`} position={[wx, 0.3, wz]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.3, 0.3, 0.22, 12]} />
                <meshStandardMaterial color="#0f172a" roughness={0.8} />
              </mesh>
            ))}
          </group>
        )}
      </group>

      {/* Stylized Shipper / Customer Actor */}
      <group ref={personRef} position={[parkX, -0.45, parkZ]}>
        <StylizedVisitorBody
          outfit={outfit}
          isShipper={isShipper}
          carryingBox={isShipper && outbound && !ridingVehicle}
          carryingBag={!isShipper && outbound && !ridingVehicle}
          leftLegRef={leftLegRef}
          rightLegRef={rightLegRef}
          leftArmRef={leftArmRef}
          rightArmRef={rightArmRef}
        />
      </group>
    </group>
  );
};

export const VisitorSystem: React.FC = () => {
  const visitors = useOfficeStore((s) => s.visitors);
  return (
    <group>
      {/* Dynamic Order/CRM-triggered Customers & Shippers entering via Grand Front Lobby */}
      {visitors.map((v) => (
        <VisitorActor key={v.id} visitor={v} />
      ))}

      {/* Continuous Live Front-Lobby Shippers (on Delivery Motorbikes) & Customers (in VIP Cars) */}
      <AmbientLobbyTrafficActor isShipper={true} outfitIdx={0} phaseOffset={2} bayOffsetX={0} vehicleColor="#f97316" />
      <AmbientLobbyTrafficActor isShipper={true} outfitIdx={1} phaseOffset={20} bayOffsetX={3.2} vehicleColor="#16a34a" />
      <AmbientLobbyTrafficActor isShipper={false} outfitIdx={0} phaseOffset={9} bayOffsetX={0} vehicleColor="#e2e8f0" />
      <AmbientLobbyTrafficActor isShipper={false} outfitIdx={2} phaseOffset={27} bayOffsetX={4.8} vehicleColor="#1e3a8a" />

      {/* Dedicated Lobby Shipper Parcel Drop-Off Dock & Smart Locker (West side of Main Canopy: X=-11.2, Z=23.0) */}
      <group position={[-11.2, -0.52, 23.0]}>
        <mesh position={[0, 0.95, -1.2]}>
          <boxGeometry args={[2.2, 1.9, 0.68]} />
          <meshStandardMaterial color="#1e293b" roughness={0.42} metalness={0.35} />
        </mesh>
        <mesh position={[0, 1.22, -0.84]}>
          <planeGeometry args={[0.52, 0.42]} />
          <meshBasicMaterial color="#38bdf8" toneMapped={false} />
        </mesh>
        <mesh position={[1.45, 0.25, -1.0]}>
          <boxGeometry args={[0.52, 0.5, 0.48]} />
          <meshStandardMaterial color="#d97706" roughness={0.75} />
        </mesh>
        <mesh position={[1.45, 0.68, -1.0]} rotation={[0, 0.25, 0]}>
          <boxGeometry args={[0.42, 0.36, 0.4]} />
          <meshStandardMaterial color="#b45309" roughness={0.75} />
        </mesh>
        <mesh position={[1.98, 0.2, -0.95]}>
          <boxGeometry args={[0.42, 0.4, 0.42]} />
          <meshStandardMaterial color="#ca8a04" roughness={0.75} />
        </mesh>
      </group>
    </group>
  );
};
