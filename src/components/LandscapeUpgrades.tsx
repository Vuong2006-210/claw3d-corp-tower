import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LightingMode } from '../shared/officeData';
import { useOfficeStore, WeatherMode } from '../store/officeStore';
import { OfficeTextures } from '../utils/textures';

interface LandscapeUpgradesProps {
  lightingMode: LightingMode;
  weatherMode: WeatherMode;
  textures: OfficeTextures;
}

// L1: 24 Multi-puff Volumetric-Feel Clouds drifting gently across the sky dome
const CLOUDS = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2 + (i % 3) * 0.25;
  const radius = 85 + (i % 4) * 32;
  return {
    baseX: Math.cos(angle) * radius,
    y: 58 + (i % 5) * 6.5,
    baseZ: Math.sin(angle) * radius,
    sx: 9 + (i % 4) * 3.8,
    sy: 2.2 + (i % 3) * 0.75,
    sz: 5.5 + (i % 3) * 2.2,
    speed: 0.75 + (i % 5) * 0.22,
  };
});

// L1: 28 Distant Mountain & Rolling Hill Peaks forming a 360-degree natural horizon beyond the skyscrapers
const MOUNTAINS = Array.from({ length: 28 }, (_, i) => {
  const a = (i / 28) * Math.PI * 2;
  const r = 178 + (i % 3) * 16;
  const h = 28 + ((i * 19) % 34);
  const w = 30 + ((i * 11) % 20);
  return {
    x: Math.cos(a) * r,
    z: Math.sin(a) * r,
    h,
    w,
    rotY: (i * 0.7) % Math.PI,
  };
});

// L2: 14 Architectural Palm Trees framing South Reflecting Pools, Boulevard & East Eco Lake
const PALM_TREES: [number, number, number][] = [
  [-21, 24.5, 1.0],
  [-11, 24.5, 1.05],
  [11, 24.5, 1.05],
  [21, 24.5, 1.0],
  [-28, 34.8, 1.1],
  [28, 34.8, 1.1],
  [-6, 47.5, 1.08],
  [6, 47.5, 1.08],
  [-6, 65.5, 1.12],
  [6, 65.5, 1.12],
  [39.5, -13.5, 1.0],
  [53.5, -13.5, 1.05],
  [39.5, -1.5, 0.95],
  [53.5, -1.5, 1.0],
];

// L2: 18 Tall Architectural Cypress / Pine Trees for vertical silhouette contrast
const PINE_TREES: [number, number, number][] = [
  [-56, 56, 1.15],
  [-52, 68, 1.25],
  [-32, 74, 1.1],
  [32, 74, 1.15],
  [52, 68, 1.25],
  [56, 56, 1.1],
  [-56, -50, 1.2],
  [-54, -64, 1.3],
  [-24, -66, 1.15],
  [24, -66, 1.2],
  [54, -64, 1.25],
  [56, -48, 1.15],
  [-70, -32, 1.3],
  [-70, 32, 1.25],
  [70, -32, 1.3],
  [70, 32, 1.25],
  [-48, -36, 1.05],
  [48, -36, 1.1],
];

// L2: 16 Animated Koi Fish (8 in North Zen Pond [42, -55], 8 in East Eco Lake [47, -7.5])
const KOI_FISH = Array.from({ length: 16 }, (_, i) => {
  const inZen = i < 8;
  return {
    cx: inZen ? 42 : 47,
    cz: inZen ? -55 : -7.5,
    rx: inZen ? 4.8 + (i % 4) * 1.15 : 2.6 + (i % 4) * 0.75,
    rz: inZen ? 4.6 + ((i + 1) % 4) * 1.1 : 3.8 + ((i + 1) % 4) * 0.85,
    speed: (0.28 + (i % 5) * 0.07) * (i % 2 === 0 ? 1 : -1),
    phase: (i / 8) * Math.PI * 2,
    color: ['#f97316', '#f8fafc', '#fbbf24', '#ef4444'][i % 4],
  };
});

// L2: 24 Lotus Pads + 12 Blossoms + 32 Shoreline Stones across Zen Pond & East Eco Lake
const LOTUS_PADS = Array.from({ length: 24 }, (_, i) => {
  const inZen = i < 14;
  const a = (i / (inZen ? 14 : 10)) * Math.PI * 2 + 0.3;
  const r = inZen ? 6.2 + (i % 3) * 1.35 : 3.6 + (i % 3) * 0.9;
  return {
    x: (inZen ? 42 : 47) + Math.cos(a) * r,
    z: (inZen ? -55 : -7.5) + Math.sin(a) * (inZen ? r : r * 1.25),
    scale: 0.42 + (i % 3) * 0.14,
    hasFlower: i % 2 === 0,
  };
});

const SHORE_STONES = Array.from({ length: 32 }, (_, i) => {
  const inZen = i < 18;
  const a = (i / (inZen ? 18 : 14)) * Math.PI * 2;
  const r = inZen ? 11.4 + (i % 3) * 0.35 : 6.1 + (i % 2) * 0.35;
  return {
    x: (inZen ? 42 : 47) + Math.cos(a) * r,
    z: (inZen ? -55 : -7.5) + Math.sin(a) * (inZen ? r : r * 1.38),
    sx: 0.42 + (i % 4) * 0.14,
    sy: 0.22 + (i % 3) * 0.08,
    sz: 0.38 + ((i + 1) % 4) * 0.12,
  };
});

// L2: 32 Cherry Blossom Falling Petals above North Arboretum (X = 28..58, Z = -66..-42)
const PETAL_COUNT = 32;
// L4: 36 Night Fireflies hovering around Zen Pond & East Eco Lake
const FIREFLY_COUNT = 36;
// L4: 16 Expanding Rain Ripples on ponds during RAIN
const RAIN_RIPPLE_COUNT = 16;

// L3: Café Patio Fairy String Lights draped neatly under the existing Pergola (X = 24.5..32.5, Z = 26.6..31.4)
const FAIRY_BULBS: [number, number, number][] = [
  ...Array.from({ length: 7 }, (_, i) => [24.6 + i * 1.3, 2.78 - Math.sin((i / 6) * Math.PI) * 0.22, 26.8] as [number, number, number]),
  ...Array.from({ length: 7 }, (_, i) => [24.6 + i * 1.3, 2.78 - Math.sin((i / 6) * Math.PI) * 0.22, 29.0] as [number, number, number]),
  ...Array.from({ length: 7 }, (_, i) => [24.6 + i * 1.3, 2.78 - Math.sin((i / 6) * Math.PI) * 0.22, 31.2] as [number, number, number]),
];

// L4: Soft streetlamp halo coordinates (matches main avenue lamps in OutdoorScenery)
const HALO_LAMPS: [number, number][] = [
  [-50, -26.8], [-36, -26.8], [-22, -26.8], [-8, -26.8], [8, -26.8], [22, -26.8], [36, -26.8], [50, -26.8],
  [-50, 35.8], [-36, 35.8], [-22, 35.8], [-8, 35.8], [8, 35.8], [22, 35.8], [36, 35.8], [50, 35.8],
];

function createRadialGlowTexture(innerHex: string, midHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, innerHex);
  grad.addColorStop(0.35, midHex);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const LandscapeUpgrades: React.FC<LandscapeUpgradesProps> = React.memo(
  ({ lightingMode, weatherMode, textures }) => {
    const graphicsQuality = useOfficeStore((s) => s.graphicsQuality);
    const isEco = graphicsQuality === 'ECO';
    const isNight = lightingMode === 'NIGHT' || weatherMode === 'NEON_NIGHT';
    const isSunset = lightingMode === 'SUNSET';
    const isNightOrSunset = isNight || isSunset;
    const isRain = weatherMode === 'RAIN';

    const dummy = useMemo(() => new THREE.Object3D(), []);
    const tempColor = useMemo(() => new THREE.Color(), []);

    // Radial glow sprites (disposed on unmount)
    const sunHaloTex = useMemo(
      () =>
        createRadialGlowTexture(
          isSunset ? 'rgba(255,210,140,0.9)' : isNight ? 'rgba(226,232,240,0.65)' : 'rgba(255,250,210,0.88)',
          isSunset ? 'rgba(251,146,60,0.35)' : isNight ? 'rgba(147,197,253,0.18)' : 'rgba(253,224,71,0.22)'
        ),
      [isNight, isSunset]
    );
    const lampHaloTex = useMemo(
      () => createRadialGlowTexture('rgba(254,240,138,0.62)', 'rgba(251,191,36,0.18)'),
      []
    );

    useEffect(() => {
      return () => {
        sunHaloTex.dispose();
        lampHaloTex.dispose();
      };
    }, [sunHaloTex, lampHaloTex]);

    // InstancedMesh Refs
    const cloudMainRef = useRef<THREE.InstancedMesh>(null);
    const cloudPuffRef = useRef<THREE.InstancedMesh>(null);
    const mountainRef = useRef<THREE.InstancedMesh>(null);
    const palmTrunkRef = useRef<THREE.InstancedMesh>(null);
    const palmCrownRef = useRef<THREE.InstancedMesh>(null);
    const pineTrunkRef = useRef<THREE.InstancedMesh>(null);
    const pineCone1Ref = useRef<THREE.InstancedMesh>(null);
    const pineCone2Ref = useRef<THREE.InstancedMesh>(null);
    const koiRef = useRef<THREE.InstancedMesh>(null);
    const lotusPadRef = useRef<THREE.InstancedMesh>(null);
    const lotusFlowerRef = useRef<THREE.InstancedMesh>(null);
    const stoneRef = useRef<THREE.InstancedMesh>(null);
    const petalRef = useRef<THREE.InstancedMesh>(null);
    const fireflyRef = useRef<THREE.InstancedMesh>(null);
    const rainRippleRef = useRef<THREE.InstancedMesh>(null);
    const fairyBulbRef = useRef<THREE.InstancedMesh>(null);
    const fineLodGroupRef = useRef<THREE.Group>(null);

    // Populate Static Instanced Geometry once (Mountains, Palms, Pines, Lotus, Stones, Fairy Bulbs)
    useEffect(() => {
      // 1. Distant Mountain Horizon Ring
      if (mountainRef.current) {
        MOUNTAINS.forEach((m, i) => {
          dummy.position.set(m.x, m.h * 0.44 - 1.5, m.z);
          dummy.scale.set(m.w, m.h, m.w * 0.85);
          dummy.rotation.set(0, m.rotY, 0);
          dummy.updateMatrix();
          mountainRef.current!.setMatrixAt(i, dummy.matrix);
          const col = isNight
            ? '#0f172a'
            : isSunset
            ? i % 2 === 0
              ? '#4c1d3d'
              : '#5b2640'
            : i % 2 === 0
            ? '#648394'
            : '#557587';
          tempColor.set(col);
          mountainRef.current!.setColorAt(i, tempColor);
        });
        mountainRef.current.instanceMatrix.needsUpdate = true;
        if (mountainRef.current.instanceColor) mountainRef.current.instanceColor.needsUpdate = true;
      }

      // 2. Palm Trees (trunk + splayed crown)
      if (palmTrunkRef.current && palmCrownRef.current) {
        PALM_TREES.forEach(([x, z, s], i) => {
          const lean = (i % 2 === 0 ? 1 : -1) * 0.08;
          dummy.position.set(x, 2.35 * s - 0.52, z);
          dummy.scale.set(s, s, s);
          dummy.rotation.set(lean * 0.5, i * 0.9, lean);
          dummy.updateMatrix();
          palmTrunkRef.current!.setMatrixAt(i, dummy.matrix);

          dummy.position.set(x + lean * 2.1, 4.7 * s - 0.52, z);
          dummy.scale.set(1.55 * s, 0.58 * s, 1.55 * s);
          dummy.rotation.set(0, i * 1.1, 0);
          dummy.updateMatrix();
          palmCrownRef.current!.setMatrixAt(i, dummy.matrix);
        });
        palmTrunkRef.current.instanceMatrix.needsUpdate = true;
        palmCrownRef.current.instanceMatrix.needsUpdate = true;
      }

      // 3. Tall Cypress / Pine Trees
      if (pineTrunkRef.current && pineCone1Ref.current && pineCone2Ref.current) {
        PINE_TREES.forEach(([x, z, s], i) => {
          dummy.position.set(x, 0.75 * s - 0.52, z);
          dummy.scale.set(s, s, s);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          pineTrunkRef.current!.setMatrixAt(i, dummy.matrix);

          dummy.position.set(x, 2.55 * s - 0.52, z);
          dummy.scale.set(1.05 * s, 1.15 * s, 1.05 * s);
          dummy.updateMatrix();
          pineCone1Ref.current!.setMatrixAt(i, dummy.matrix);

          dummy.position.set(x, 4.15 * s - 0.52, z);
          dummy.scale.set(0.72 * s, 0.95 * s, 0.72 * s);
          dummy.updateMatrix();
          pineCone2Ref.current!.setMatrixAt(i, dummy.matrix);
        });
        pineTrunkRef.current.instanceMatrix.needsUpdate = true;
        pineCone1Ref.current.instanceMatrix.needsUpdate = true;
        pineCone2Ref.current.instanceMatrix.needsUpdate = true;
      }

      // 4. Lotus Pads & Blossoms
      if (lotusPadRef.current && lotusFlowerRef.current) {
        let fIdx = 0;
        LOTUS_PADS.forEach((lp, i) => {
          dummy.position.set(lp.x, -0.465, lp.z);
          dummy.scale.set(lp.scale, 1, lp.scale);
          dummy.rotation.set(-Math.PI / 2, 0, i * 0.7);
          dummy.updateMatrix();
          lotusPadRef.current!.setMatrixAt(i, dummy.matrix);

          if (lp.hasFlower && fIdx < 12) {
            dummy.position.set(lp.x, -0.37, lp.z);
            dummy.scale.set(0.22, 0.2, 0.22);
            dummy.rotation.set(0, i, 0);
            dummy.updateMatrix();
            lotusFlowerRef.current!.setMatrixAt(fIdx, dummy.matrix);
            tempColor.set(fIdx % 3 === 0 ? '#fef3c7' : '#f472b6');
            lotusFlowerRef.current!.setColorAt(fIdx, tempColor);
            fIdx++;
          }
        });
        lotusPadRef.current.instanceMatrix.needsUpdate = true;
        lotusFlowerRef.current.instanceMatrix.needsUpdate = true;
        if (lotusFlowerRef.current.instanceColor) lotusFlowerRef.current.instanceColor.needsUpdate = true;
      }

      // 5. Shoreline Smooth Stones
      if (stoneRef.current) {
        SHORE_STONES.forEach((st, i) => {
          dummy.position.set(st.x, -0.44, st.z);
          dummy.scale.set(st.sx, st.sy, st.sz);
          dummy.rotation.set(0, i * 0.8, 0);
          dummy.updateMatrix();
          stoneRef.current!.setMatrixAt(i, dummy.matrix);
        });
        stoneRef.current.instanceMatrix.needsUpdate = true;
      }

      // 6. Koi Base Colors
      if (koiRef.current) {
        KOI_FISH.forEach((k, i) => {
          tempColor.set(k.color);
          koiRef.current!.setColorAt(i, tempColor);
        });
        if (koiRef.current.instanceColor) koiRef.current.instanceColor.needsUpdate = true;
      }

      // 7. Café Fairy String Bulbs
      if (fairyBulbRef.current) {
        FAIRY_BULBS.forEach(([x, y, z], i) => {
          dummy.position.set(x, y, z);
          dummy.scale.set(1, 1, 1);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          fairyBulbRef.current!.setMatrixAt(i, dummy.matrix);
        });
        fairyBulbRef.current.instanceMatrix.needsUpdate = true;
      }
    }, [dummy, tempColor, isNight, isSunset]);

    // Single Lightweight Frame Loop (Zero React setState + Camera-Distance LOD!)
    useFrame((state, rawDelta) => {
      const dt = Math.min(rawDelta, 0.05);
      const t = state.clock.elapsedTime;

      // #4 Camera-Distance LOD: auto-hide fine micro-details (Koi, lotus, pebbles, petals, fireflies) when zoomed far out (> 122m)
      const camDist = state.camera.position.length();
      const showFine = camDist <= 122;
      if (fineLodGroupRef.current && fineLodGroupRef.current.visible !== showFine) {
        fineLodGroupRef.current.visible = showFine;
      }

      // L2: Continuous Water Ripple Shimmer (zero draw calls!)
      textures.waterRipple.offset.x = (textures.waterRipple.offset.x + dt * 0.045) % 1;
      textures.waterRipple.offset.y = (textures.waterRipple.offset.y + dt * 0.028) % 1;

      // L1: Drifting 3D Clouds
      if (cloudMainRef.current && cloudPuffRef.current) {
        CLOUDS.forEach((c, i) => {
          const drift = ((c.baseX + t * c.speed + 180) % 360) - 180;
          const bob = Math.sin(t * 0.25 + i) * 0.4;
          dummy.position.set(drift, c.y + bob, c.baseZ);
          dummy.scale.set(c.sx, c.sy, c.sz);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          cloudMainRef.current!.setMatrixAt(i, dummy.matrix);

          dummy.position.set(drift + c.sx * 0.26, c.y + c.sy * 0.42 + bob, c.baseZ + 0.5);
          dummy.scale.set(c.sx * 0.62, c.sy * 0.95, c.sz * 0.72);
          dummy.updateMatrix();
          cloudPuffRef.current!.setMatrixAt(i, dummy.matrix);
        });
        cloudMainRef.current.instanceMatrix.needsUpdate = true;
        cloudPuffRef.current.instanceMatrix.needsUpdate = true;
      }

      // L2: Swimming Koi Fish in Zen Pond & East Eco Lake (skipped when LOD far out)
      if (showFine && koiRef.current) {
        KOI_FISH.forEach((k, i) => {
          const a = t * k.speed + k.phase;
          const x = k.cx + Math.cos(a) * k.rx;
          const z = k.cz + Math.sin(a) * k.rz;
          const dx = -Math.sin(a) * k.rx * k.speed;
          const dz = Math.cos(a) * k.rz * k.speed;
          const heading = Math.atan2(dx, dz) + Math.sin(t * 6 + i) * 0.08;
          dummy.position.set(x, -0.455, z);
          dummy.rotation.set(0, heading, 0);
          dummy.scale.set(0.14, 0.09, 0.54);
          dummy.updateMatrix();
          koiRef.current!.setMatrixAt(i, dummy.matrix);
        });
        koiRef.current.instanceMatrix.needsUpdate = true;
      }

      // L2: Fluttering Cherry Blossom Petals (skipped in ECO or far LOD)
      if (showFine && !isEco && petalRef.current) {
        for (let i = 0; i < PETAL_COUNT; i++) {
          const cycle = (t * 0.16 + i * 0.137) % 1;
          const px = 31 + ((i * 7.3) % 28) + Math.sin(t * 1.1 + i) * 1.6;
          const py = 7.5 - cycle * 7.6;
          const pz = -64 + ((i * 5.9) % 22) + Math.cos(t * 0.9 + i) * 1.4;
          dummy.position.set(px, py, pz);
          dummy.rotation.set(t * 1.8 + i, t * 1.3 + i, t * 2.1);
          dummy.scale.set(0.14, 0.02, 0.1);
          dummy.updateMatrix();
          petalRef.current.setMatrixAt(i, dummy.matrix);
        }
        petalRef.current.instanceMatrix.needsUpdate = true;
      }

      // L4: Night Fireflies around Zen Pond & Eco Lake (active at Sunset/Night, skipped in ECO or far LOD)
      if (showFine && !isEco && isNightOrSunset && fireflyRef.current) {
        for (let i = 0; i < FIREFLY_COUNT; i++) {
          const inZen = i < 20;
          const cx = inZen ? 42 : 47;
          const cz = inZen ? -55 : -7.5;
          const a = (i / 20) * Math.PI * 2 + t * 0.25;
          const rad = (inZen ? 7.5 : 4.5) + Math.sin(t * 0.7 + i) * 2.4;
          const y = 0.65 + Math.sin(t * 1.9 + i * 1.3) * 0.65 + (i % 3) * 0.35;
          const pulse = 0.06 + (Math.sin(t * 4.2 + i * 2.1) * 0.5 + 0.5) * 0.08;
          dummy.position.set(cx + Math.cos(a) * rad, y, cz + Math.sin(a) * rad);
          dummy.scale.set(pulse, pulse, pulse);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          fireflyRef.current.setMatrixAt(i, dummy.matrix);
        }
        fireflyRef.current.instanceMatrix.needsUpdate = true;
      }

      // L4: Expanding Rain Pond Ripples (active only in RAIN)
      if (!isEco && isRain && rainRippleRef.current) {
        for (let i = 0; i < RAIN_RIPPLE_COUNT; i++) {
          const inZen = i < 10;
          const cyc = (t * 0.85 + i * 0.23) % 1;
          const rx = (inZen ? 42 : 47) + Math.sin(i * 12.7) * (inZen ? 7.5 : 4.2);
          const rz = (inZen ? -55 : -7.5) + Math.cos(i * 9.3) * (inZen ? 7.5 : 5.5);
          const sc = 0.2 + cyc * 1.35;
          dummy.position.set(rx, -0.45, rz);
          dummy.rotation.set(-Math.PI / 2, 0, 0);
          dummy.scale.set(sc, sc, 1);
          dummy.updateMatrix();
          rainRippleRef.current.setMatrixAt(i, dummy.matrix);
        }
        rainRippleRef.current.instanceMatrix.needsUpdate = true;
      }
    });

    const cloudColor = isRain
      ? '#64748b'
      : isNight
      ? '#1e293b'
      : isSunset
      ? '#fdba74'
      : '#f8fafc';
    const sunPos: [number, number, number] =
      lightingMode === 'DAY' ? [85, 82, -105] : lightingMode === 'SUNSET' ? [-105, 32, -88] : [75, 76, -98];

    return (
      <group name="landscape-upgrades-l1-l4">
        {/* ================= L1: SUN/MOON RADIAL HALO, 3D DRIFTING CLOUDS & 360° MOUNTAIN HORIZON ================= */}
        <sprite position={sunPos} scale={[46, 46, 1]}>
          <spriteMaterial map={sunHaloTex} transparent depthWrite={false} fog={false} />
        </sprite>

        <instancedMesh ref={cloudMainRef} args={[undefined, undefined, CLOUDS.length]}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshBasicMaterial color={cloudColor} transparent opacity={isNight ? 0.26 : isRain ? 0.68 : 0.78} depthWrite={false} />
        </instancedMesh>
        <instancedMesh ref={cloudPuffRef} args={[undefined, undefined, CLOUDS.length]}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshBasicMaterial color={cloudColor} transparent opacity={isNight ? 0.22 : isRain ? 0.6 : 0.72} depthWrite={false} />
        </instancedMesh>

        <instancedMesh ref={mountainRef} args={[undefined, undefined, MOUNTAINS.length]}>
          <coneGeometry args={[1, 1, 6]} />
          <meshStandardMaterial roughness={0.95} metalness={0.02} />
        </instancedMesh>

        {/* ================= L2: PALMS, PINES, KOI FISH, LOTUS, SHORELINE STONES & CHERRY PETALS ================= */}
        <instancedMesh ref={palmTrunkRef} args={[undefined, undefined, PALM_TREES.length]}>
          <cylinderGeometry args={[0.13, 0.22, 4.7, 7]} />
          <meshStandardMaterial color="#785134" roughness={0.9} />
        </instancedMesh>
        <instancedMesh ref={palmCrownRef} args={[undefined, undefined, PALM_TREES.length]}>
          <dodecahedronGeometry args={[1.05, 1]} />
          <meshStandardMaterial color={isNight ? '#14532d' : '#2e7d32'} roughness={0.82} />
        </instancedMesh>

        <instancedMesh ref={pineTrunkRef} args={[undefined, undefined, PINE_TREES.length]}>
          <cylinderGeometry args={[0.15, 0.24, 1.6, 6]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.9} />
        </instancedMesh>
        <instancedMesh ref={pineCone1Ref} args={[undefined, undefined, PINE_TREES.length]}>
          <coneGeometry args={[1.45, 3.2, 7]} />
          <meshStandardMaterial color={isNight ? '#0f3923' : '#1b5e36'} roughness={0.86} />
        </instancedMesh>
        <instancedMesh ref={pineCone2Ref} args={[undefined, undefined, PINE_TREES.length]}>
          <coneGeometry args={[1.1, 2.5, 7]} />
          <meshStandardMaterial color={isNight ? '#14532d' : '#237342'} roughness={0.84} />
        </instancedMesh>

        {/* Camera-Distance LOD Group: fine ground/water details auto-cull beyond 122m */}
        <group ref={fineLodGroupRef}>
          <instancedMesh ref={koiRef} args={[undefined, undefined, KOI_FISH.length]}>
            <sphereGeometry args={[1, 8, 6]} />
            <meshBasicMaterial />
          </instancedMesh>

          <instancedMesh ref={lotusPadRef} args={[undefined, undefined, LOTUS_PADS.length]}>
            <circleGeometry args={[1, 12]} />
            <meshStandardMaterial color={isNight ? '#14532d' : '#15803d'} roughness={0.8} />
          </instancedMesh>
          <instancedMesh ref={lotusFlowerRef} args={[undefined, undefined, 12]}>
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial roughness={0.65} />
          </instancedMesh>

          <instancedMesh ref={stoneRef} args={[undefined, undefined, SHORE_STONES.length]}>
            <dodecahedronGeometry args={[1, 1]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.88} />
          </instancedMesh>

          {!isEco && (
            <instancedMesh ref={petalRef} args={[undefined, undefined, PETAL_COUNT]}>
              <planeGeometry args={[1, 1]} />
              <meshBasicMaterial color="#fbcfe8" side={THREE.DoubleSide} transparent opacity={0.88} />
            </instancedMesh>
          )}
        </group>

        {/* ================= L3: ARCHITECTURAL GLASS PEDESTRIAN SKYBRIDGE (EAST BOULEVARD X=62, Z=22) ================= */}
        <group position={[62, -0.5, 22]}>
          {/* Steel Support Columns on West & East sidewalks */}
          {[-6.8, 6.8].map((sx, si) => (
            <group key={`skyb-col-${si}`} position={[sx, 0, 0]}>
              <mesh position={[0, 3.0, -1.3]}>
                <cylinderGeometry args={[0.24, 0.28, 6.0, 10]} />
                <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
              </mesh>
              <mesh position={[0, 3.0, 1.3]}>
                <cylinderGeometry args={[0.24, 0.28, 6.0, 10]} />
                <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
              </mesh>
              {/* Ramp / Stair Landing Base */}
              <mesh position={[si === 0 ? -2.2 : 2.2, 2.8, 0]} rotation={[0, 0, si === 0 ? 0.56 : -0.56]}>
                <boxGeometry args={[6.4, 0.22, 2.6]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.65} />
              </mesh>
            </group>
          ))}
          {/* Main Elevated Walkway Deck */}
          <mesh position={[0, 5.8, 0]}>
            <boxGeometry args={[14.6, 0.32, 3.2]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.55} metalness={0.2} />
          </mesh>
          {/* Glowing Cyan LED Under-Deck Trim */}
          <mesh position={[0, 5.6, 1.56]}>
            <boxGeometry args={[14.4, 0.1, 0.08]} />
            <meshBasicMaterial color={isNightOrSunset ? '#38bdf8' : '#0284c7'} toneMapped={false} />
          </mesh>
          <mesh position={[0, 5.6, -1.56]}>
            <boxGeometry args={[14.4, 0.1, 0.08]} />
            <meshBasicMaterial color={isNightOrSunset ? '#38bdf8' : '#0284c7'} toneMapped={false} />
          </mesh>
          {/* Curved Glass Canopy Arch */}
          <mesh position={[0, 7.1, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[1.65, 1.65, 14.2, 16, 1, true, -Math.PI / 2, Math.PI]} />
            <meshStandardMaterial
              color="#bae6fd"
              transparent
              opacity={0.28}
              depthWrite={false}
              side={THREE.DoubleSide}
              roughness={0.14}
              metalness={0.2}
            />
          </mesh>
          {/* Architectural Steel Ribs */}
          {[-6, -3, 0, 3, 6].map((rx, ri) => (
            <mesh key={`rib-${ri}`} position={[rx, 7.1, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[1.68, 0.06, 6, 18, Math.PI]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
            </mesh>
          ))}
        </group>

        {/* ================= L3: CAFÉ PATIO WARM FAIRY STRING LIGHTS (under Pergola X = 24.6..32.4, Z = 26.8..31.2) ================= */}
        <instancedMesh ref={fairyBulbRef} args={[undefined, undefined, FAIRY_BULBS.length]}>
          <sphereGeometry args={[0.085, 6, 6]} />
          <meshBasicMaterial
            color={isNightOrSunset ? '#fef08a' : '#e2e8f0'}
            toneMapped={!isNightOrSunset}
          />
        </instancedMesh>

        {/* ================= L3: ILLUMINATED CAMPUS DIRECTORY KIOSK & STREET AMENITIES ================= */}
        <group position={[-13.5, -0.5, 34.8]}>
          <mesh position={[0, 1.35, 0]}>
            <boxGeometry args={[2.55, 2.7, 0.24]} />
            <meshStandardMaterial color="#0f172a" metalness={0.65} roughness={0.3} />
          </mesh>
          <mesh position={[0, 1.55, 0.13]}>
            <planeGeometry args={[2.3, 1.45]} />
            <meshStandardMaterial
              map={textures.campusMapTex}
              emissive="#ffffff"
              emissiveMap={textures.campusMapTex}
              emissiveIntensity={isNightOrSunset ? 0.85 : 0.25}
              roughness={0.25}
            />
          </mesh>
        </group>

        {/* Recycling Bin Stations & Fire Hydrants along Grand Plaza */}
        {[
          [-26.5, 34.6],
          [26.5, 34.6],
        ].map(([bx, bz], bi) => (
          <group key={`bin-st-${bi}`} position={[bx, -0.5, bz]}>
            <mesh position={[-0.32, 0.45, 0]}>
              <boxGeometry args={[0.3, 0.85, 0.34]} />
              <meshStandardMaterial color="#10b981" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.45, 0]}>
              <boxGeometry args={[0.3, 0.85, 0.34]} />
              <meshStandardMaterial color="#3b82f6" roughness={0.5} />
            </mesh>
            <mesh position={[0.32, 0.45, 0]}>
              <boxGeometry args={[0.3, 0.85, 0.34]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.5} />
            </mesh>
          </group>
        ))}

        {/* ================= L4: NIGHT FIREFLIES, RAIN POND RIPPLES & STREETLAMP SOFT HALOS ================= */}
        {!isEco && isNightOrSunset && (
          <instancedMesh ref={fireflyRef} args={[undefined, undefined, FIREFLY_COUNT]}>
            <sphereGeometry args={[1, 6, 6]} />
            <meshBasicMaterial color="#bef264" toneMapped={false} />
          </instancedMesh>
        )}

        {!isEco && isRain && (
          <instancedMesh ref={rainRippleRef} args={[undefined, undefined, RAIN_RIPPLE_COUNT]}>
            <ringGeometry args={[0.78, 0.96, 16]} />
            <meshBasicMaterial color="#bae6fd" transparent opacity={0.42} depthWrite={false} side={THREE.DoubleSide} />
          </instancedMesh>
        )}

        {isNightOrSunset &&
          HALO_LAMPS.map(([lx, lz], li) => (
            <sprite key={`lhalo-${li}`} position={[lx, 4.45, lz]} scale={[3.4, 3.4, 1]}>
              <spriteMaterial map={lampHaloTex} transparent opacity={isNight ? 0.72 : 0.38} depthWrite={false} />
            </sprite>
          ))}
      </group>
    );
  }
);
