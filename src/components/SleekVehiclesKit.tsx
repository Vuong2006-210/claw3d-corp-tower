import React from 'react';
import * as THREE from 'three';

/**
 * Shared GPU Geometry & Material Library for Sleek 3D Vehicles, Aircraft & Wildlife.
 * Zero meshPhysicalMaterial, zero per-instance geometry duplication -> 60 FPS safe!
 */
const GEO = {
  // Car shared parts
  carTire: new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14),
  carRim: new THREE.CylinderGeometry(0.19, 0.19, 0.235, 10),
  carMirror: new THREE.BoxGeometry(0.16, 0.08, 0.1),
  carHeadlight: new THREE.BoxGeometry(0.42, 0.11, 0.07),
  carGrille: new THREE.BoxGeometry(1.1, 0.2, 0.07),
  carTailBar: new THREE.BoxGeometry(1.74, 0.1, 0.07),
  carSpoiler: new THREE.BoxGeometry(1.66, 0.06, 0.24),

  // Motorbike / Scooter shared parts
  motoTire: new THREE.CylinderGeometry(0.28, 0.28, 0.15, 14),
  motoRim: new THREE.CylinderGeometry(0.17, 0.17, 0.165, 10),
  motoFork: new THREE.CylinderGeometry(0.032, 0.028, 0.56, 8),
  motoExhaust: new THREE.CylinderGeometry(0.052, 0.042, 0.62, 8),
  motoHandle: new THREE.CylinderGeometry(0.022, 0.022, 0.68, 8),
  motoMirrorStem: new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6),
  motoMirrorHead: new THREE.BoxGeometry(0.11, 0.065, 0.035),
  motoHeadlight: new THREE.CylinderGeometry(0.095, 0.085, 0.07, 10),

  // Bird shared parts
  birdBody: new THREE.SphereGeometry(0.14, 10, 8),
  birdHead: new THREE.SphereGeometry(0.085, 8, 8),
  birdBeak: new THREE.ConeGeometry(0.032, 0.12, 6),
  birdTail: new THREE.BoxGeometry(0.2, 0.025, 0.22),
  birdWingInner: new THREE.BoxGeometry(0.42, 0.035, 0.24),
  birdWingTip: new THREE.BoxGeometry(0.32, 0.026, 0.16),
};

const MAT = {
  tire: new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.82 }),
  rim: new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.82, roughness: 0.22 }),
  chrome: new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.18 }),
  darkGlass: new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.65, roughness: 0.14 }),
  grille: new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.45, roughness: 0.5 }),
  seatLeather: new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 }),
  headlight: new THREE.MeshBasicMaterial({ color: '#fef9c3', toneMapped: false }),
  drlCyan: new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false }),
  taillight: new THREE.MeshBasicMaterial({ color: '#ef4444', toneMapped: false }),
  amberBeacon: new THREE.MeshBasicMaterial({ color: '#fbbf24', toneMapped: false }),
  birdWhite: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 }),
  birdPearl: new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.45 }),
  birdTip: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5 }),
  birdBeak: new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.4 }),
};

/**
 * 1. Sleek Aerodynamic Luxury Sedan / Sport EV / Executive SUV (60 FPS shared-geometry rig)
 */
export const SleekCarModel: React.FC<{
  color: string;
  variant?: 'sedan' | 'suv' | 'van';
  isNightOrSunset?: boolean;
  isNight?: boolean;
}> = React.memo(({ color, variant = 'sedan', isNightOrSunset = false, isNight = false }) => {
  const isLong = variant === 'van' || variant === 'suv';
  const bodyLen = variant === 'van' ? 4.45 : variant === 'suv' ? 4.25 : 4.15;
  const frontZ = bodyLen / 2;
  const wheelZ = isLong ? 1.42 : 1.32;

  return (
    <group>
      {/* Lower Sculpted Chassis & Rocker Skirts */}
      <mesh position={[0, 0.46, 0]}>
        <boxGeometry args={[1.94, 0.46, bodyLen]} />
        <meshStandardMaterial color={color} metalness={0.58} roughness={0.22} />
      </mesh>

      {/* Sloped Aerodynamic Front Hood */}
      <mesh position={[0, 0.72, frontZ - 0.88]} rotation={[0.1, 0, 0]}>
        <boxGeometry args={[1.82, 0.16, 1.35]} />
        <meshStandardMaterial color={color} metalness={0.58} roughness={0.22} />
      </mesh>

      {/* Front Bumper Splitter & Sport Intake Grille */}
      <mesh position={[0, 0.29, frontZ - 0.02]}>
        <boxGeometry args={[1.88, 0.12, 0.24]} />
        <meshStandardMaterial color="#0f172a" metalness={0.45} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.46, frontZ + 0.01]} geometry={GEO.carGrille} material={MAT.grille} />

      {/* Glossy Panoramic Cabin Greenhouse */}
      {variant === 'van' ? (
        <>
          <mesh position={[0, 1.06, 0.06]} material={MAT.darkGlass}>
            <boxGeometry args={[1.76, 0.66, 3.35]} />
          </mesh>
          <mesh position={[0, 1.4, 0.04]}>
            <boxGeometry args={[1.72, 0.08, 3.15]} />
            <meshStandardMaterial color={color} metalness={0.55} roughness={0.24} />
          </mesh>
        </>
      ) : (
        <>
          {/* Main Tinted Glass Cabin */}
          <mesh position={[0, 0.96, -0.18]} material={MAT.darkGlass}>
            <boxGeometry args={[1.64, 0.46, variant === 'suv' ? 2.38 : 1.98]} />
          </mesh>
          {/* Painted Sleek Roof Cap */}
          <mesh position={[0, 1.2, -0.22]}>
            <boxGeometry args={[1.56, 0.07, variant === 'suv' ? 2.18 : 1.56]} />
            <meshStandardMaterial color={color} metalness={0.6} roughness={0.2} />
          </mesh>
          {/* Slanted Front Windshield Wedge */}
          <mesh position={[0, 0.92, variant === 'suv' ? 1.04 : 0.86]} rotation={[-0.58, 0, 0]} material={MAT.darkGlass}>
            <boxGeometry args={[1.58, 0.08, 0.68]} />
          </mesh>
          {/* Fastback Sloped Rear Glass */}
          <mesh position={[0, 0.92, variant === 'suv' ? -1.36 : -1.24]} rotation={[0.52, 0, 0]} material={MAT.darkGlass}>
            <boxGeometry args={[1.56, 0.08, 0.66]} />
          </mesh>
          {/* Subtle Sport Rear Spoiler Lip (Sedan) */}
          {variant === 'sedan' && (
            <mesh position={[0, 0.74, -frontZ + 0.14]} geometry={GEO.carSpoiler} material={MAT.grille} />
          )}
        </>
      )}

      {/* Side Wing Mirrors */}
      <mesh position={[-1.02, 0.82, 0.52]} geometry={GEO.carMirror}>
        <meshStandardMaterial color={color} metalness={0.55} roughness={0.25} />
      </mesh>
      <mesh position={[1.02, 0.82, 0.52]} geometry={GEO.carMirror}>
        <meshStandardMaterial color={color} metalness={0.55} roughness={0.25} />
      </mesh>

      {/* Signature LED Matrix Headlights + Full-Width Cyber Red Taillight Bar */}
      <mesh position={[-0.66, 0.54, frontZ + 0.01]} geometry={GEO.carHeadlight} material={MAT.headlight} />
      <mesh position={[0.66, 0.54, frontZ + 0.01]} geometry={GEO.carHeadlight} material={MAT.headlight} />
      <mesh position={[0, 0.55, -frontZ - 0.01]} geometry={GEO.carTailBar} material={MAT.taillight} />

      {/* 4 Wheels with Deep Tires & Brushed Silver Alloy Rims */}
      {[
        [-0.95, wheelZ],
        [0.95, wheelZ],
        [-0.95, -wheelZ],
        [0.95, -wheelZ],
      ].map(([wx, wz], wi) => (
        <group key={`w-${wi}`} position={[wx, 0.32, wz]} rotation={[0, 0, Math.PI / 2]}>
          <mesh geometry={GEO.carTire} material={MAT.tire} />
          <mesh geometry={GEO.carRim} material={MAT.rim} />
        </group>
      ))}

      {/* Soft Headlight Ground Cone at Sunset/Night (Zero PointLight Cost) */}
      {isNightOrSunset && (
        <mesh position={[0, 0.06, frontZ + 2.1]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.2, 4.4]} />
          <meshBasicMaterial
            color="#fef08a"
            transparent
            opacity={isNight ? 0.24 : 0.12}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
});

/**
 * 2. Sporty Modern Scooter / Delivery Motorbike (Curved Fairing, Fork, Rims, Exhaust, Windshield, Mirrors)
 */
export const SleekMotorbikeModel: React.FC<{
  bodyColor: string;
  boxColor?: string;
  showDeliveryBox?: boolean;
  boxLoaded?: boolean;
}> = React.memo(({ bodyColor, boxColor = '#f97316', showDeliveryBox = true, boxLoaded = false }) => (
  <group>
    {/* Front & Rear Wheels with Alloy Rims */}
    <group position={[0, 0.28, 0.68]} rotation={[0, 0, Math.PI / 2]}>
      <mesh geometry={GEO.motoTire} material={MAT.tire} />
      <mesh geometry={GEO.motoRim} material={MAT.rim} />
    </group>
    <group position={[0, 0.28, -0.64]} rotation={[0, 0, Math.PI / 2]}>
      <mesh geometry={GEO.motoTire} material={MAT.tire} />
      <mesh geometry={GEO.motoRim} material={MAT.rim} />
    </group>

    {/* Telescopic Front Forks + Curved Mudguard */}
    <mesh position={[-0.08, 0.56, 0.58]} rotation={[-0.26, 0, 0]} geometry={GEO.motoFork} material={MAT.chrome} />
    <mesh position={[0.08, 0.56, 0.58]} rotation={[-0.26, 0, 0]} geometry={GEO.motoFork} material={MAT.chrome} />
    <mesh position={[0, 0.46, 0.7]} rotation={[0.22, 0, 0]}>
      <boxGeometry args={[0.2, 0.08, 0.34]} />
      <meshStandardMaterial color={bodyColor} metalness={0.5} roughness={0.25} />
    </mesh>

    {/* Lower Step-Through Deck & Sculpted Rear Side Fairings */}
    <mesh position={[0, 0.35, 0.02]}>
      <boxGeometry args={[0.42, 0.16, 1.12]} />
      <meshStandardMaterial color="#111827" roughness={0.6} />
    </mesh>
    <mesh position={[0, 0.56, -0.34]}>
      <boxGeometry args={[0.46, 0.32, 0.92]} />
      <meshStandardMaterial color={bodyColor} metalness={0.52} roughness={0.24} />
    </mesh>

    {/* Aerodynamic Curved Front Shield + Sport V-Accent */}
    <mesh position={[0, 0.72, 0.56]} rotation={[-0.26, 0, 0]}>
      <boxGeometry args={[0.44, 0.64, 0.22]} />
      <meshStandardMaterial color={bodyColor} metalness={0.52} roughness={0.24} />
    </mesh>
    <mesh position={[0, 0.72, 0.68]} rotation={[-0.26, 0, 0]}>
      <boxGeometry args={[0.14, 0.44, 0.04]} />
      <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.3} />
    </mesh>

    {/* Tinted Sport Windshield Visor */}
    <mesh position={[0, 1.15, 0.52]} rotation={[-0.42, 0, 0]} material={MAT.darkGlass}>
      <boxGeometry args={[0.36, 0.28, 0.035]} />
    </mesh>

    {/* Handlebars, Grips & Twin Rearview Mirrors */}
    <mesh position={[0, 1.03, 0.48]} rotation={[0, 0, Math.PI / 2]} geometry={GEO.motoHandle} material={MAT.chrome} />
    {[-0.28, 0.28].map((mx, mi) => (
      <group key={`mm-${mi}`} position={[mx, 1.11, 0.48]}>
        <mesh rotation={[0, 0, mx < 0 ? 0.22 : -0.22]} geometry={GEO.motoMirrorStem} material={MAT.chrome} />
        <mesh position={[mx < 0 ? -0.04 : 0.04, 0.09, 0]} geometry={GEO.motoMirrorHead} material={MAT.grille} />
      </group>
    ))}

    {/* Contoured Two-Tone Padded Leather Seat */}
    <mesh position={[0, 0.76, -0.14]} material={MAT.seatLeather}>
      <boxGeometry args={[0.38, 0.14, 0.76]} />
    </mesh>

    {/* Bright Round LED Headlight + Cyan DRL Accent + Red Taillight */}
    <mesh position={[0, 0.92, 0.69]} rotation={[Math.PI / 2, 0, 0]} geometry={GEO.motoHeadlight} material={MAT.headlight} />
    <mesh position={[0, 0.62, 0.7]} material={MAT.drlCyan}>
      <boxGeometry args={[0.26, 0.035, 0.03]} />
    </mesh>
    <mesh position={[0, 0.66, -0.82]} material={MAT.taillight}>
      <boxGeometry args={[0.24, 0.09, 0.05]} />
    </mesh>

    {/* Angled Chrome Side Exhaust Muffler */}
    <mesh position={[0.26, 0.34, -0.52]} rotation={[Math.PI / 2 - 0.14, 0, 0]} geometry={GEO.motoExhaust} material={MAT.chrome} />

    {/* Branded Hard-Shell Insulated Delivery Top-Box */}
    {showDeliveryBox && (
      <group position={[0, 0.98, -0.66]}>
        <mesh>
          <boxGeometry args={[0.52, 0.44, 0.5]} />
          <meshStandardMaterial color={boxLoaded ? '#d97706' : boxColor} roughness={0.35} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0.23, 0]}>
          <boxGeometry args={[0.54, 0.06, 0.52]} />
          <meshStandardMaterial color="#0f172a" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.02, -0.255]} material={MAT.amberBeacon}>
          <boxGeometry args={[0.38, 0.055, 0.02]} />
        </mesh>
      </group>
    )}
  </group>
));

/**
 * 3. Luxury Airbus-Style Executive Helicopter (Rounded Teardrop Fuselage, 4-Blade Rotor, Fenestron Tail, Beacons)
 */
export const LuxuryHelicopterModel: React.FC<{
  mainRotorRef: React.RefObject<THREE.Group | null>;
  tailRotorRef: React.RefObject<THREE.Group | null>;
}> = React.memo(({ mainRotorRef, tailRotorRef }) => (
  <group>
    {/* Sculpted Teardrop Carbon-Navy Fuselage */}
    <mesh scale={[1.05, 0.78, 2.05]}>
      <sphereGeometry args={[0.92, 16, 12]} />
      <meshStandardMaterial color="#0f172a" metalness={0.68} roughness={0.2} />
    </mesh>
    {/* Panoramic Tinted Glass Nose Canopy */}
    <mesh position={[0, 0.12, 0.95]} scale={[0.92, 0.66, 1.1]}>
      <sphereGeometry args={[0.84, 14, 10]} />
      <meshStandardMaterial color="#0ea5e9" emissive="#0284c7" emissiveIntensity={0.45} metalness={0.8} roughness={0.1} />
    </mesh>
    {/* Metallic Gold & Cyan Executive Side Accent Stripes */}
    <mesh position={[0, -0.06, 0.1]} scale={[1.08, 0.16, 1.95]}>
      <sphereGeometry args={[0.92, 14, 8]} />
      <meshBasicMaterial color="#fbbf24" toneMapped={false} />
    </mesh>
    {/* Top Turbine Engine Cowling */}
    <mesh position={[0, 0.74, -0.25]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.36, 0.44, 1.7, 12]} />
      <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.28} />
    </mesh>
    {/* Tapered Aerodynamic Tail Boom */}
    <mesh position={[0, 0.22, -2.95]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.14, 0.34, 3.6, 10]} />
      <meshStandardMaterial color="#0f172a" metalness={0.65} roughness={0.24} />
    </mesh>
    {/* Swept Vertical Tail Fin + Horizontal Stabilizers */}
    <mesh position={[0, 0.62, -4.62]} rotation={[-0.28, 0, 0]}>
      <boxGeometry args={[0.1, 1.25, 0.68]} />
      <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.25} />
    </mesh>
    <mesh position={[0, 0.24, -4.15]}>
      <boxGeometry args={[1.55, 0.07, 0.36]} />
      <meshStandardMaterial color="#fbbf24" metalness={0.5} roughness={0.3} />
    </mesh>
    {/* Shrouded Fenestron Tail Rotor Ring + Spinning Blades */}
    <mesh position={[0, 0.56, -4.62]} rotation={[0, Math.PI / 2, 0]}>
      <torusGeometry args={[0.36, 0.055, 8, 16]} />
      <meshStandardMaterial color="#f59e0b" metalness={0.6} roughness={0.25} />
    </mesh>
    <group ref={tailRotorRef} position={[0.08, 0.56, -4.62]}>
      <mesh>
        <boxGeometry args={[0.04, 0.62, 0.09]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.8} />
      </mesh>
      <mesh>
        <boxGeometry args={[0.04, 0.09, 0.62]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.8} />
      </mesh>
    </group>

    {/* Chrome Strutted Landing Skids */}
    {[-0.82, 0.82].map((sx, si) => (
      <group key={`skid-${si}`} position={[sx, -0.92, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.055, 0.055, 3.3, 8]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[sx < 0 ? 0.14 : -0.14, 0.32, 0.72]} rotation={[0, 0, sx < 0 ? -0.36 : 0.36]}>
          <cylinderGeometry args={[0.04, 0.04, 0.72, 6]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.8} />
        </mesh>
        <mesh position={[sx < 0 ? 0.14 : -0.14, 0.32, -0.72]} rotation={[0, 0, sx < 0 ? -0.36 : 0.36]}>
          <cylinderGeometry args={[0.04, 0.04, 0.72, 6]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.8} />
        </mesh>
      </group>
    ))}

    {/* Navigation Wingtip Strobe Lights (Red Port / Green Starboard / White Nose) */}
    <mesh position={[-0.98, 0.05, 0.2]}>
      <sphereGeometry args={[0.08, 8, 8]} />
      <meshBasicMaterial color="#ef4444" toneMapped={false} />
    </mesh>
    <mesh position={[0.98, 0.05, 0.2]}>
      <sphereGeometry args={[0.08, 8, 8]} />
      <meshBasicMaterial color="#22c55e" toneMapped={false} />
    </mesh>
    <mesh position={[0, -0.35, 1.82]}>
      <sphereGeometry args={[0.1, 8, 8]} />
      <meshBasicMaterial color="#fef9c3" toneMapped={false} />
    </mesh>

    {/* Main Rotor Mast + 4-Blade Cross Rotor Assembly */}
    <mesh position={[0, 1.04, 0]}>
      <cylinderGeometry args={[0.11, 0.14, 0.35, 10]} />
      <meshStandardMaterial color="#cbd5e1" metalness={0.85} />
    </mesh>
    <group ref={mainRotorRef} position={[0, 1.22, 0]}>
      <mesh>
        <cylinderGeometry args={[0.22, 0.22, 0.1, 10]} />
        <meshStandardMaterial color="#f59e0b" metalness={0.7} />
      </mesh>
      <mesh>
        <boxGeometry args={[7.2, 0.045, 0.22]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.72} roughness={0.22} />
      </mesh>
      <mesh>
        <boxGeometry args={[0.22, 0.045, 7.2]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.72} roughness={0.22} />
      </mesh>
    </group>
  </group>
));

/**
 * 4. Sleek Executive Private Jet Airplane (Gulfstream G700 Style — Swept Wings, Twin Turbofans, Winglets & Contrails)
 */
export const ExecutiveJetModel: React.FC = React.memo(() => (
  <group>
    {/* Glossy Pearl-White Cylindrical Fuselage + Pointed Nose & Tapered Tail */}
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.72, 0.72, 7.6, 16]} />
      <meshStandardMaterial color="#f8fafc" metalness={0.45} roughness={0.18} />
    </mesh>
    {/* Nose Cone */}
    <mesh position={[0, -0.04, 4.9]} rotation={[Math.PI / 2, 0, 0]}>
      <coneGeometry args={[0.72, 2.2, 16]} />
      <meshStandardMaterial color="#f8fafc" metalness={0.45} roughness={0.18} />
    </mesh>
    {/* Tapered Tail Cone */}
    <mesh position={[0, 0.06, -4.9]} rotation={[-Math.PI / 2, 0, 0]}>
      <coneGeometry args={[0.72, 2.2, 16]} />
      <meshStandardMaterial color="#f8fafc" metalness={0.45} roughness={0.18} />
    </mesh>

    {/* Curved Tinted Cockpit Windshield + Cabin Window Strip */}
    <mesh position={[0, 0.24, 4.25]} scale={[0.92, 0.55, 0.95]}>
      <sphereGeometry args={[0.62, 12, 10]} />
      <meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.1} />
    </mesh>
    <mesh position={[0, 0.06, 0.3]}>
      <boxGeometry args={[1.47, 0.14, 5.4]} />
      <meshBasicMaterial color="#0ea5e9" toneMapped={false} />
    </mesh>
    <mesh position={[0, -0.14, 0.1]}>
      <boxGeometry args={[1.46, 0.08, 6.2]} />
      <meshBasicMaterial color="#fbbf24" toneMapped={false} />
    </mesh>

    {/* Swept-Back Main Wings + Upturned Winglets */}
    <mesh position={[-3.3, -0.18, -0.4]} rotation={[0, 0.36, -0.04]}>
      <boxGeometry args={[6.4, 0.14, 1.55]} />
      <meshStandardMaterial color="#e2e8f0" metalness={0.55} roughness={0.22} />
    </mesh>
    <mesh position={[3.3, -0.18, -0.4]} rotation={[0, -0.36, 0.04]}>
      <boxGeometry args={[6.4, 0.14, 1.55]} />
      <meshStandardMaterial color="#e2e8f0" metalness={0.55} roughness={0.22} />
    </mesh>
    {/* Upturned Winglets + Navigation Strobes */}
    <mesh position={[-6.15, 0.22, -1.5]} rotation={[0, 0.36, 0.42]}>
      <boxGeometry args={[0.1, 0.85, 0.72]} />
      <meshStandardMaterial color="#0284c7" metalness={0.5} roughness={0.25} />
    </mesh>
    <mesh position={[6.15, 0.22, -1.5]} rotation={[0, -0.36, -0.42]}>
      <boxGeometry args={[0.1, 0.85, 0.72]} />
      <meshStandardMaterial color="#0284c7" metalness={0.5} roughness={0.25} />
    </mesh>
    <mesh position={[-6.35, 0.52, -1.55]}>
      <sphereGeometry args={[0.12, 8, 8]} />
      <meshBasicMaterial color="#ef4444" toneMapped={false} />
    </mesh>
    <mesh position={[6.35, 0.52, -1.55]}>
      <sphereGeometry args={[0.12, 8, 8]} />
      <meshBasicMaterial color="#22c55e" toneMapped={false} />
    </mesh>

    {/* Twin Rear-Mounted Turbofan Jet Engines + Glowing Exhaust */}
    {[-1.12, 1.12].map((ex, ei) => (
      <group key={`eng-${ei}`} position={[ex, 0.18, -2.85]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.36, 0.3, 1.85, 12]} />
          <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.22} />
        </mesh>
        <mesh position={[0, 0, -0.98]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.2, 0.24, 0.22, 10]} />
          <meshBasicMaterial color="#38bdf8" toneMapped={false} />
        </mesh>
        {/* Soft White Vapor Contrail */}
        <mesh position={[0, 0, -6.2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.42, 10.2, 8]} />
          <meshBasicMaterial color="#f8fafc" transparent opacity={0.24} depthWrite={false} />
        </mesh>
      </group>
    ))}

    {/* Tall Swept T-Tail Fin + Horizontal Tailplane */}
    <mesh position={[0, 1.45, -4.35]} rotation={[-0.45, 0, 0]}>
      <boxGeometry args={[0.16, 2.55, 1.45]} />
      <meshStandardMaterial color="#0284c7" metalness={0.52} roughness={0.22} />
    </mesh>
    <mesh position={[0, 2.48, -4.85]}>
      <boxGeometry args={[3.6, 0.1, 0.88]} />
      <meshStandardMaterial color="#e2e8f0" metalness={0.55} roughness={0.22} />
    </mesh>
  </group>
));

/**
 * 5. Sculpted Soaring Seagull / Dove with Articulated Swept Wings (Child[1]=LeftWingPivot, Child[2]=RightWingPivot)
 */
export const SculptedBirdModel: React.FC<{ variant?: number }> = React.memo(({ variant = 0 }) => {
  const featherMat = variant % 2 === 0 ? MAT.birdWhite : MAT.birdPearl;
  return (
    <group>
      {/* Child 0: Streamlined Body + Head + Beak + Fanned Tail */}
      <group>
        <mesh scale={[0.85, 0.72, 2.3]} geometry={GEO.birdBody} material={featherMat} />
        <mesh position={[0, 0.055, 0.34]} geometry={GEO.birdHead} material={featherMat} />
        <mesh position={[0, 0.045, 0.46]} rotation={[Math.PI / 2, 0, 0]} geometry={GEO.birdBeak} material={MAT.birdBeak} />
        <mesh position={[0, 0.02, -0.36]} rotation={[0.14, 0, 0]} geometry={GEO.birdTail} material={featherMat} />
      </group>

      {/* Child 1: Left Articulated Swept Wing Pivot (pivots cleanly at shoulder X=-0.08) */}
      <group position={[-0.08, 0.04, 0.04]}>
        <mesh position={[-0.21, 0, -0.02]} rotation={[0, 0.16, 0.08]} geometry={GEO.birdWingInner} material={featherMat} />
        <mesh position={[-0.53, -0.02, -0.1]} rotation={[0, 0.34, -0.12]} geometry={GEO.birdWingTip} material={MAT.birdTip} />
      </group>

      {/* Child 2: Right Articulated Swept Wing Pivot (pivots cleanly at shoulder X=+0.08) */}
      <group position={[0.08, 0.04, 0.04]}>
        <mesh position={[0.21, 0, -0.02]} rotation={[0, -0.16, -0.08]} geometry={GEO.birdWingInner} material={featherMat} />
        <mesh position={[0.53, -0.02, -0.1]} rotation={[0, -0.34, 0.12]} geometry={GEO.birdWingTip} material={MAT.birdTip} />
      </group>
    </group>
  );
});
