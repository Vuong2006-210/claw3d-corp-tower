import React, { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { AgentDefinition, FLOOR_HEIGHT, ZONES } from '../shared/officeData';
import { EXPLODED_FLOOR_GAP, liveAgentPositions, useOfficeStore } from '../store/officeStore';
import { useBusinessStore } from '../store/businessStore';

interface AgentCharacterProps {
  def: AgentDefinition;
}

const STATUS_BADGE_COLOR: Record<string, string> = {
  WORKING: 'bg-cyan-400 text-slate-950',
  WALKING: 'bg-sky-400 text-slate-950',
  MEETING: 'bg-violet-500 text-white',
  HANDOFF: 'bg-amber-400 text-slate-950',
  REVIEWING: 'bg-emerald-400 text-slate-950',
  IDLE_LOUNGE: 'bg-orange-400 text-slate-950',
  BLOCKED: 'bg-red-500 text-white animate-pulse',
};

const FEMALE_ROLES = new Set([
  '@Secretary',
  '@Designer',
  '@QA',
  '@CMO',
  '@CS',
  '@HR',
  '@Content',
  '@Sales_Online',
  '@CS_VIP',
  '@Accountant',
  '@Recruiter',
  '@DataSci',
  '@Trainer',
  '@Livestreamer',
  '@InvestorRel',
  '@VIP_Concierge',
  '@PromptEng',
  '@Mentor_AI',
  '@SkyHost',
  '@Vision_AI',
  '@Curriculum',
  '@SocialLive',
  '@BoardSec',
  '@LuxuryCRM',
]);

// Shared cached geometries for the ultra-fast 12-mesh Lite LOD rig (cuts 60-agent GPU buffers & draw calls by 85%!)
const LITE_GEO = {
  shadow: new THREE.CircleGeometry(0.36, 12),
  leg: new THREE.CapsuleGeometry(0.072, 0.44, 4, 6),
  shoe: new THREE.BoxGeometry(0.14, 0.1, 0.24),
  torso: new THREE.BoxGeometry(0.34, 0.52, 0.21),
  accent: new THREE.BoxGeometry(0.36, 0.12, 0.225),
  arm: new THREE.CapsuleGeometry(0.056, 0.38, 4, 6),
  head: new THREE.SphereGeometry(0.185, 10, 8),
  hair: new THREE.SphereGeometry(0.196, 10, 8),
  visor: new THREE.BoxGeometry(0.22, 0.065, 0.05),
};

const LITE_MAT = {
  shadow: new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.26 }),
  pants: new THREE.MeshStandardMaterial({ color: '#1e2530', roughness: 0.7 }),
  shoe: new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.45 }),
  skin: new THREE.MeshStandardMaterial({ color: '#f4c7a5', roughness: 0.58 }),
  hairDark: new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 }),
  hairWarm: new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.55 }),
  visor: new THREE.MeshBasicMaterial({ color: '#22d3ee', toneMapped: false }),
};

export const AgentCharacter: React.FC<AgentCharacterProps> = React.memo(({ def }) => {
  // Atomic primitive selectors ONLY — zero React re-renders while agents walk!
  const speechBubble = useOfficeStore((s) => s.agents[def.id]?.speech_bubble ?? '');
  const agentStatus = useOfficeStore((s) => s.agents[def.id]?.status ?? 'WORKING');
  const agentAnim = useOfficeStore((s) => s.agents[def.id]?.animation ?? 'typing');
  const vitalMood = useOfficeStore((s) => s.agentVitals[def.id]?.mood ?? 'Tập trung');
  const vitalEnergy = useOfficeStore((s) => s.agentVitals[def.id]?.energy ?? 85);
  const isTopSpeaker = useOfficeStore((s) => s.recentBubbleRoles.includes(def.id));
  const isSelected = useOfficeStore((s) => s.selectedAgent === def.id);
  const isSpeakingNow = useOfficeStore((s) => s.activeSpeaker?.role === def.id);
  const activeSpeakerText = useOfficeStore((s) => (s.activeSpeaker?.role === def.id ? s.activeSpeaker.text : ''));
  const speakingRingRef = useRef<THREE.Mesh>(null);
  const isGreetingChairman = useOfficeStore(
    (s) => s.cameraMode === 'CHAIRMAN' && s.nearbyAgent === def.id && Boolean(s.nearbyGreeting)
  );
  const myGreeting = useOfficeStore((s) => (s.nearbyAgent === def.id ? s.nearbyGreeting : ''));
  const hide3DLabels = useOfficeStore(
    (s) => s.showBusinessOS || s.showKanban || s.showApprovals || s.showDailyReport || s.cleanMode
  );
  const activeFloor = useOfficeStore((s) => s.activeFloor);
  const graphicsQuality = useOfficeStore((s) => s.graphicsQuality);
  const selectAgent = useOfficeStore((s) => s.selectAgent);
  const explodeProgressRef = useRef(0);

  const [hovered, setHovered] = useState(false);
  const [bubbleFresh, setBubbleFresh] = useState(false);
  const customStaffName = useBusinessStore((s) => s.staff.find((m) => m.role === def.id)?.name);

  // Auto-hide speech bubble after 4.0s and limit to 3-4 recent speakers
  useEffect(() => {
    const txt = speechBubble;
    if (!txt || txt === 'Sẵn sàng vận hành Business OS!') {
      setBubbleFresh(false);
      return;
    }
    setBubbleFresh(true);
    const tid = window.setTimeout(() => setBubbleFresh(false), 4000);
    return () => window.clearTimeout(tid);
  }, [speechBubble]);

  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const companionBotRef = useRef<THREE.Group>(null);

  const isFemale = FEMALE_ROLES.has(def.id);
  const accentColor = ZONES[def.zone]?.color ?? '#22d3ee';
  const useLiteRig =
    (graphicsQuality === 'ECO' || (graphicsQuality === 'BALANCED' && activeFloor === 0)) &&
    !isSelected &&
    !hovered;
  const showCompanionBot =
    !useLiteRig &&
    (isSelected ||
      hovered ||
      activeFloor === (def.floor ?? 1) ||
      def.id === '@CEO' ||
      def.id === '@CTO' ||
      def.id === '@CMO' ||
      def.id === '@AI_Lead');

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const st = useOfficeStore.getState();
    const liveTel = liveAgentPositions.get(def.id) ?? st.agents[def.id];
    if (!rootRef.current || !bodyRef.current || !liveTel) return;

    if (speakingRingRef.current) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 7.5) * 0.14;
      speakingRingRef.current.scale.set(pulse, pulse, 1);
    }

    const posAlpha = 1 - Math.exp(-11 * dt);
    const rotAlpha = 1 - Math.exp(-10 * dt);
    const targetExplode = st.explodedView ? 1 : 0;
    explodeProgressRef.current = THREE.MathUtils.lerp(explodeProgressRef.current, targetExplode, 1 - Math.exp(-6.5 * dt));

    const liveY = liveTel.position.y ?? 0;
    const floorIdx = Math.max(0, Math.round(liveY / FLOOR_HEIGHT));
    const explodedY = liveY + floorIdx * EXPLODED_FLOOR_GAP * explodeProgressRef.current;

    rootRef.current.position.x = THREE.MathUtils.lerp(rootRef.current.position.x, liveTel.position.x, posAlpha);
    rootRef.current.position.y = THREE.MathUtils.lerp(rootRef.current.position.y, explodedY, posAlpha);
    rootRef.current.position.z = THREE.MathUtils.lerp(rootRef.current.position.z, liveTel.position.z, posAlpha);

    let targetAngle = liveTel.facingAngle;
    if (st.cameraMode === 'CHAIRMAN' && st.nearbyAgent === def.id) {
      targetAngle = Math.atan2(
        st.chairmanPos.x - rootRef.current.position.x,
        st.chairmanPos.z - rootRef.current.position.z
      );
    }

    let diff = targetAngle - rootRef.current.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rootRef.current.rotation.y += diff * rotAlpha;

    const t = state.clock.elapsedTime + def.deskPos.x * 0.3;
    const anim = liveTel.animation;

    const targetY = anim === 'typing' ? -0.22 : 0;
    const walkBob = anim === 'walking' ? Math.abs(Math.sin(t * 9.5)) * 0.055 : Math.sin(t * 2.2) * 0.008;
    bodyRef.current.position.y = THREE.MathUtils.lerp(bodyRef.current.position.y, targetY + walkBob, rotAlpha);

    let lArmX = 0;
    let rArmX = 0;
    let lArmZ = 0.08;
    let rArmZ = -0.08;
    let lLegX = 0;
    let rLegX = 0;
    let headPitch = 0;
    let headYaw = 0;
    let torsoLean = 0;

    if (anim === 'walking') {
      const swing = Math.sin(t * 9.5) * 0.58;
      lLegX = swing;
      rLegX = -swing;
      lArmX = -swing * 0.65;
      rArmX = swing * 0.65;
      torsoLean = 0.06;
    } else if (anim === 'typing') {
      lArmX = -0.95 + Math.sin(t * 14) * 0.07;
      rArmX = -0.95 + Math.cos(t * 14.5) * 0.07;
      lArmZ = -0.12;
      rArmZ = 0.12;
      lLegX = -1.35;
      rLegX = -1.35;
      headPitch = 0.12 + Math.sin(t * 2.1) * 0.03;
      torsoLean = 0.05;
    } else if (anim === 'talking' || anim === 'presenting') {
      lArmX = -0.45 + Math.sin(t * 4.8) * 0.28;
      rArmX = -0.55 + Math.cos(t * 4.3) * 0.32;
      lArmZ = 0.18;
      rArmZ = -0.18;
      headPitch = Math.sin(t * 3.8) * 0.07;
      headYaw = Math.sin(t * 1.9) * 0.14;
    } else if (anim === 'pointing_screen') {
      rArmX = -1.45 + Math.sin(t * 5.5) * 0.08;
      lArmX = -0.25;
      headYaw = -0.1;
    } else if (anim === 'drinking_coffee') {
      rArmX = -1.05 + Math.sin(t * 1.8) * 0.35;
      lArmX = -0.15;
      headPitch = -0.05;
    } else if (anim === 'thinking') {
      rArmX = -1.35;
      rArmZ = 0.25;
      headPitch = -0.08;
      headYaw = Math.sin(t * 1.2) * 0.22;
    } else if (anim === 'celebrate') {
      lArmX = -2.6 + Math.sin(t * 11) * 0.3;
      rArmX = -2.6 + Math.cos(t * 11) * 0.3;
      lArmZ = 0.35;
      rArmZ = -0.35;
      bodyRef.current.position.y += Math.abs(Math.sin(t * 9)) * 0.14;
      headPitch = -0.15;
    }

    if (leftArmRef.current) {
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, lArmX, dt * 10);
      leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, lArmZ, dt * 10);
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, rArmX, dt * 10);
      rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, rArmZ, dt * 10);
    }
    if (leftLegRef.current) leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, lLegX, dt * 10);
    if (rightLegRef.current) rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, rLegX, dt * 10);
    if (headRef.current) {
      headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, headPitch, dt * 8);
      headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, headYaw, dt * 6);
    }
    if (torsoRef.current) {
      torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, torsoLean, dt * 8);
    }
    if (companionBotRef.current) {
      companionBotRef.current.position.y = 1.62 + Math.sin(t * 2.8) * 0.065;
      companionBotRef.current.rotation.y = Math.sin(t * 1.4) * 0.22;
      companionBotRef.current.rotation.z = Math.cos(t * 1.8) * 0.08;
    }
  });

  const activeBubbleText = isGreetingChairman ? myGreeting : speechBubble;
  const showBubble =
    isGreetingChairman || isSelected || hovered || (bubbleFresh && isTopSpeaker && Boolean(speechBubble));

  const agentFloor = def.floor ?? 1;
  const hiddenByFloorCut = activeFloor > 0 && agentFloor > activeFloor;
  if (hiddenByFloorCut) return null;

  // Smart LOD:
  // - In Full 4F view (activeFloor === 0): hide noisy nametags/bubbles unless hovered/selected/greeting Chairman
  // - In Single-Floor Cutaway (activeFloor > 0): ONLY show labels for agents on the active floor (zero bleed-through from below)
  const showAgentLabel =
    !hide3DLabels &&
    (isSelected || hovered || isGreetingChairman || isSpeakingNow || (activeFloor > 0 && agentFloor === activeFloor));

  return (
    <group
      ref={rootRef}
      position={[def.chairPos.x, def.chairPos.y ?? 0, def.chairPos.z]}
      rotation={[0, def.facingAngle, 0]}
      onClick={(e) => {
        e.stopPropagation();
        selectAgent(def.id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Ground Contact Shadow & Selection Ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} geometry={LITE_GEO.shadow} material={LITE_MAT.shadow} />
      {(isSelected || hovered) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
          <ringGeometry args={[0.42, 0.56, 24]} />
          <meshBasicMaterial color={isSelected ? '#38bdf8' : '#fbbf24'} side={THREE.DoubleSide} />
        </mesh>
      )}
      {isSpeakingNow && (
        <mesh ref={speakingRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, 0]}>
          <ringGeometry args={[0.56, 0.78, 24]} />
          <meshBasicMaterial
            color="#22d3ee"
            transparent
            opacity={0.85}
            depthWrite={false}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {useLiteRig ? (
        /* Ultra-Fast 12-Mesh Shared-Geometry Stylized Rig (60 FPS guaranteed on laptop GPUs!) */
        <group ref={bodyRef}>
          <group ref={leftLegRef} position={[-0.105, 0.74, 0]}>
            <mesh position={[0, -0.31, 0]} geometry={LITE_GEO.leg} material={LITE_MAT.pants} />
            <mesh position={[0, -0.64, 0.04]} geometry={LITE_GEO.shoe} material={LITE_MAT.shoe} />
          </group>
          <group ref={rightLegRef} position={[0.105, 0.74, 0]}>
            <mesh position={[0, -0.31, 0]} geometry={LITE_GEO.leg} material={LITE_MAT.pants} />
            <mesh position={[0, -0.64, 0.04]} geometry={LITE_GEO.shoe} material={LITE_MAT.shoe} />
          </group>
          <group ref={torsoRef} position={[0, 0.96, 0]}>
            <mesh position={[0, 0.04, 0]} geometry={LITE_GEO.torso}>
              <meshStandardMaterial color="#1e293b" roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.14, 0]} geometry={LITE_GEO.accent}>
              <meshStandardMaterial color={accentColor} roughness={0.42} />
            </mesh>
            <group ref={leftArmRef} position={[-0.22, 0.22, 0]}>
              <mesh position={[0, -0.2, 0]} geometry={LITE_GEO.arm}>
                <meshStandardMaterial color="#1e293b" roughness={0.55} />
              </mesh>
            </group>
            <group ref={rightArmRef} position={[0.22, 0.22, 0]}>
              <mesh position={[0, -0.2, 0]} geometry={LITE_GEO.arm}>
                <meshStandardMaterial color="#1e293b" roughness={0.55} />
              </mesh>
            </group>
            <group ref={headRef} position={[0, 0.44, 0]}>
              <mesh geometry={LITE_GEO.head}>
                <meshStandardMaterial color={def.appearance.skinColor} roughness={0.58} />
              </mesh>
              <mesh
                position={[0, 0.055, -0.02]}
                scale={isFemale ? [1.05, 1.15, 1.05] : [1.02, 0.85, 1.02]}
                geometry={LITE_GEO.hair}
              >
                <meshStandardMaterial color={def.appearance.hairColor} roughness={0.55} />
              </mesh>
              <mesh position={[0, 0.015, 0.165]} geometry={LITE_GEO.visor} material={LITE_MAT.visor} />
            </group>
          </group>
        </group>
      ) : (
      <group ref={bodyRef}>
        {/* ================= LEFT LEG: TACTICAL CARGO JOGGER + CHUNKY WHITE/ORANGE/CYAN TECH SNEAKER ================= */}
        <group ref={leftLegRef} position={[-0.105, 0.74, 0]}>
          {/* Tapered Dark Charcoal Cargo Leg */}
          <mesh position={[0, -0.31, 0]}>
            <capsuleGeometry args={[0.072, 0.44, 6, 10]} />
            <meshStandardMaterial color="#1e2530" roughness={0.68} />
          </mesh>
          {/* Side Cargo Pocket */}
          <mesh position={[-0.072, -0.26, 0.01]}>
            <boxGeometry args={[0.038, 0.14, 0.1]} />
            <meshStandardMaterial color="#151b24" roughness={0.65} />
          </mesh>
          {/* Subtle Cyan Shin Tech Trim */}
          <mesh position={[-0.058, -0.45, 0.045]} rotation={[0, 0, -0.18]}>
            <boxGeometry args={[0.018, 0.08, 0.025]} />
            <meshBasicMaterial color="#22d3ee" toneMapped={false} />
          </mesh>
          {/* Ankle Rib Cuff */}
          <mesh position={[0, -0.57, 0]}>
            <cylinderGeometry args={[0.056, 0.052, 0.06, 8]} />
            <meshStandardMaterial color="#0f172a" roughness={0.7} />
          </mesh>
          {/* Chunky Layered White / Orange / Cyan Tech Sneaker */}
          <group position={[0, -0.655, 0.045]}>
            {/* White Sculpted Upper */}
            <mesh position={[0, 0.02, 0]}>
              <boxGeometry args={[0.135, 0.085, 0.24]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.38} />
            </mesh>
            {/* Vibrant Orange Side & Tongue Accent */}
            <mesh position={[0, 0.045, 0.02]}>
              <boxGeometry args={[0.142, 0.036, 0.1]} />
              <meshStandardMaterial color="#f97316" roughness={0.45} />
            </mesh>
            {/* Cyan Cushioned Air-Sole */}
            <mesh position={[0, -0.028, 0]}>
              <boxGeometry args={[0.145, 0.036, 0.255]} />
              <meshStandardMaterial color="#0ea5e9" emissive="#06b6d4" emissiveIntensity={0.25} roughness={0.28} />
            </mesh>
          </group>
        </group>

        {/* ================= RIGHT LEG: TACTICAL CARGO JOGGER + THIGH STRAP + TECH SNEAKER ================= */}
        <group ref={rightLegRef} position={[0.105, 0.74, 0]}>
          <mesh position={[0, -0.31, 0]}>
            <capsuleGeometry args={[0.072, 0.44, 6, 10]} />
            <meshStandardMaterial color="#1e2530" roughness={0.68} />
          </mesh>
          {/* Tactical Thigh Strap & Side Utility Holster */}
          <mesh position={[0, -0.14, 0]}>
            <cylinderGeometry args={[0.079, 0.079, 0.038, 10]} />
            <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.3} />
          </mesh>
          <mesh position={[0.076, -0.14, 0]}>
            <boxGeometry args={[0.042, 0.12, 0.09]} />
            <meshStandardMaterial color="#151b24" roughness={0.55} />
          </mesh>
          {/* Side Cargo Pocket */}
          <mesh position={[0.072, -0.3, 0.01]}>
            <boxGeometry args={[0.038, 0.14, 0.1]} />
            <meshStandardMaterial color="#151b24" roughness={0.65} />
          </mesh>
          <mesh position={[0.058, -0.45, 0.045]} rotation={[0, 0, 0.18]}>
            <boxGeometry args={[0.018, 0.08, 0.025]} />
            <meshBasicMaterial color="#22d3ee" toneMapped={false} />
          </mesh>
          <mesh position={[0, -0.57, 0]}>
            <cylinderGeometry args={[0.056, 0.052, 0.06, 8]} />
            <meshStandardMaterial color="#0f172a" roughness={0.7} />
          </mesh>
          {/* Chunky Layered White / Orange / Cyan Tech Sneaker */}
          <group position={[0, -0.655, 0.045]}>
            <mesh position={[0, 0.02, 0]}>
              <boxGeometry args={[0.135, 0.085, 0.24]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.38} />
            </mesh>
            <mesh position={[0, 0.045, 0.02]}>
              <boxGeometry args={[0.142, 0.036, 0.1]} />
              <meshStandardMaterial color="#f97316" roughness={0.45} />
            </mesh>
            <mesh position={[0, -0.028, 0]}>
              <boxGeometry args={[0.145, 0.036, 0.255]} />
              <meshStandardMaterial color="#0ea5e9" emissive="#06b6d4" emissiveIntensity={0.25} roughness={0.28} />
            </mesh>
          </group>
        </group>

        {/* ================= UPPER BODY: CLAW3D TECH BOMBER JACKET, LANYARD, NECK HEADPHONES & EXPRESSIVE HEAD ================= */}
        <group ref={torsoRef} position={[0, 0.76, 0]}>
          {/* Pelvis & Utility Tactical Belt with Chrome Buckle */}
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.165, 0.175, 0.15, 12]} />
            <meshStandardMaterial color="#1e2530" roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.09, 0]}>
            <cylinderGeometry args={[0.174, 0.174, 0.042, 12]} />
            <meshStandardMaterial color="#0f172a" roughness={0.45} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0.09, 0.172]}>
            <boxGeometry args={[0.075, 0.048, 0.025]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
          </mesh>

          {/* Deep Navy CLAW3D Tech Bomber Jacket Torso */}
          <mesh position={[0, 0.34, 0]}>
            <capsuleGeometry args={[isFemale ? 0.168 : 0.19, 0.28, 8, 14]} />
            <meshStandardMaterial color="#182638" roughness={0.48} metalness={0.14} />
          </mesh>

          {/* Crisp White Upper-Chest & Shoulder Yoke Panels (Signature Reference Jacket Look!) */}
          <mesh position={[-0.095, 0.41, 0.135]} rotation={[0, -0.22, 0]}>
            <boxGeometry args={[0.115, 0.2, 0.06]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.38} />
          </mesh>
          <mesh position={[0.095, 0.41, 0.135]} rotation={[0, 0.22, 0]}>
            <boxGeometry args={[0.115, 0.2, 0.06]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.38} />
          </mesh>
          {/* Glowing Cyan / Department Accent Piping across Jacket Chest & Waist Hem */}
          <mesh position={[0, 0.16, 0]}>
            <cylinderGeometry args={[isFemale ? 0.172 : 0.194, isFemale ? 0.172 : 0.194, 0.026, 14]} />
            <meshBasicMaterial color={accentColor} toneMapped={false} />
          </mesh>
          <mesh position={[-0.095, 0.305, 0.166]} rotation={[0, -0.2, 0.16]}>
            <boxGeometry args={[0.12, 0.02, 0.018]} />
            <meshBasicMaterial color="#22d3ee" toneMapped={false} />
          </mesh>
          <mesh position={[0.095, 0.305, 0.166]} rotation={[0, 0.2, -0.16]}>
            <boxGeometry args={[0.12, 0.02, 0.018]} />
            <meshBasicMaterial color="#22d3ee" toneMapped={false} />
          </mesh>

          {/* Inner Dark Tech Tee + CLAW3D Lanyard & Glowing White ID Badge */}
          <mesh position={[0, 0.36, 0.155]}>
            <boxGeometry args={[0.095, 0.36, 0.03]} />
            <meshStandardMaterial color="#0f172a" roughness={0.75} />
          </mesh>
          {/* Cyan Lanyard Ribbon */}
          <mesh position={[0, 0.46, 0.176]}>
            <boxGeometry args={[0.024, 0.22, 0.012]} />
            <meshStandardMaterial color="#06b6d4" roughness={0.45} />
          </mesh>
          {/* Crisp White CLAW3D ID Badge */}
          <mesh position={[0, 0.31, 0.18]}>
            <boxGeometry args={[0.068, 0.096, 0.014]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.325, 0.189]}>
            <boxGeometry args={[0.044, 0.032, 0.005]} />
            <meshBasicMaterial color={accentColor} toneMapped={false} />
          </mesh>

          {/* Signature Neck-Worn Tech Headphones resting cleanly around Collar */}
          <group position={[0, 0.56, 0.01]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.105, 0.024, 8, 16, Math.PI * 1.35]} />
              <meshStandardMaterial color="#273240" metalness={0.55} roughness={0.3} />
            </mesh>
            {[-0.1, 0.1].map((hx, hi) => (
              <group key={`nphone-${hi}`} position={[hx, -0.01, 0.075]} rotation={[0, hi === 0 ? 0.5 : -0.5, 0]}>
                <mesh rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.052, 0.052, 0.042, 12]} />
                  <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.25} />
                </mesh>
                <mesh position={[hi === 0 ? -0.023 : 0.023, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
                  <ringGeometry args={[0.026, 0.038, 14]} />
                  <meshBasicMaterial color="#22d3ee" side={THREE.DoubleSide} toneMapped={false} />
                </mesh>
              </group>
            ))}
          </group>

          {/* Neck */}
          <mesh position={[0, 0.63, 0]}>
            <cylinderGeometry args={[0.054, 0.064, 0.12, 10]} />
            <meshStandardMaterial color={def.appearance.skinColor} roughness={0.5} />
          </mesh>

          {/* ================= LEFT ARM: BOMBER SLEEVE, CYAN STRIPE, FINGERLESS GLOVE & HOLO SMARTWATCH ================= */}
          <group ref={leftArmRef} position={[-0.235, 0.51, 0]}>
            <mesh position={[0, -0.19, 0]}>
              <capsuleGeometry args={[0.058, 0.31, 6, 10]} />
              <meshStandardMaterial color="#182638" roughness={0.5} />
            </mesh>
            {/* White Shoulder Patch + Glowing Cyan Forearm Band */}
            <mesh position={[-0.036, -0.06, 0]}>
              <boxGeometry args={[0.045, 0.1, 0.09]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.4} />
            </mesh>
            <mesh position={[0, -0.26, 0]}>
              <cylinderGeometry args={[0.062, 0.062, 0.032, 10]} />
              <meshBasicMaterial color="#22d3ee" toneMapped={false} />
            </mesh>
            {/* Holographic Tech Smartwatch + Mini Floating Cyan Holo-Panel */}
            <mesh position={[0, -0.34, 0]}>
              <cylinderGeometry args={[0.058, 0.058, 0.044, 10]} />
              <meshStandardMaterial color="#0f172a" metalness={0.7} />
            </mesh>
            <mesh position={[-0.055, -0.34, 0.035]} rotation={[0, -0.5, 0.35]}>
              <planeGeometry args={[0.11, 0.075]} />
              <meshBasicMaterial color="#38bdf8" transparent opacity={0.62} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
            {/* Fingerless Tech Glove + Hand */}
            <mesh position={[0, -0.39, 0]}>
              <sphereGeometry args={[0.054, 8, 8]} />
              <meshStandardMaterial color="#1e293b" roughness={0.55} />
            </mesh>
            <mesh position={[0, -0.43, 0.015]}>
              <sphereGeometry args={[0.042, 8, 8]} />
              <meshStandardMaterial color={def.appearance.skinColor} roughness={0.55} />
            </mesh>
            {def.appearance.accessory === 'tablet' && agentAnim !== 'typing' && (
              <mesh position={[0.08, -0.42, 0.12]} rotation={[0.6, 0, 0]}>
                <boxGeometry args={[0.24, 0.02, 0.18]} />
                <meshStandardMaterial color="#0f172a" emissive="#38bdf8" emissiveIntensity={0.45} />
              </mesh>
            )}
          </group>

          {/* ================= RIGHT ARM: BOMBER SLEEVE, CYAN STRIPE & FINGERLESS GLOVE ================= */}
          <group ref={rightArmRef} position={[0.235, 0.51, 0]}>
            <mesh position={[0, -0.19, 0]}>
              <capsuleGeometry args={[0.058, 0.31, 6, 10]} />
              <meshStandardMaterial color="#182638" roughness={0.5} />
            </mesh>
            <mesh position={[0.036, -0.06, 0]}>
              <boxGeometry args={[0.045, 0.1, 0.09]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.4} />
            </mesh>
            <mesh position={[0, -0.26, 0]}>
              <cylinderGeometry args={[0.062, 0.062, 0.032, 10]} />
              <meshBasicMaterial color="#22d3ee" toneMapped={false} />
            </mesh>
            <mesh position={[0, -0.39, 0]}>
              <sphereGeometry args={[0.054, 8, 8]} />
              <meshStandardMaterial color="#1e293b" roughness={0.55} />
            </mesh>
            <mesh position={[0, -0.43, 0.015]}>
              <sphereGeometry args={[0.042, 8, 8]} />
              <meshStandardMaterial color={def.appearance.skinColor} roughness={0.55} />
            </mesh>
            {/* Coffee Cup when drinking_coffee */}
            {agentAnim === 'drinking_coffee' && (
              <group position={[0, -0.42, 0.08]}>
                <mesh>
                  <cylinderGeometry args={[0.048, 0.038, 0.12, 10]} />
                  <meshStandardMaterial color="#f8fafc" />
                </mesh>
                <mesh position={[0, 0.06, 0]}>
                  <cylinderGeometry args={[0.042, 0.042, 0.01, 10]} />
                  <meshStandardMaterial color="#451a03" />
                </mesh>
              </group>
            )}
          </group>

          {/* ================= EXPRESSIVE STYLIZED HEAD & TEAL-HIGHLIGHTED HAIR ================= */}
          <group ref={headRef} position={[0, 0.8, 0]}>
            {/* Warm Stylized Head */}
            <mesh>
              <sphereGeometry args={[0.172, 16, 16]} />
              <meshStandardMaterial color={def.appearance.skinColor} roughness={0.52} />
            </mesh>

            {/* Expressive Stylized Eyes (White Sclera + Rich Iris + Bright Catchlight Sparkle + Eyebrows) */}
            {[-0.058, 0.058].map((ex, ei) => (
              <group key={`eye-${ei}`} position={[ex, 0.012, 0.15]}>
                {/* White Sclera */}
                <mesh scale={[1.15, 0.95, 0.55]}>
                  <sphereGeometry args={[0.03, 10, 10]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                {/* Dark Expressive Iris */}
                <mesh position={[0, 0, 0.013]} scale={[0.95, 1.05, 0.6]}>
                  <sphereGeometry args={[0.021, 10, 10]} />
                  <meshBasicMaterial color="#1e1b24" />
                </mesh>
                {/* Crisp White Specular Catchlight Dot */}
                <mesh position={[ei === 0 ? -0.007 : 0.007, 0.007, 0.024]}>
                  <sphereGeometry args={[0.007, 6, 6]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                {/* Expressive Eyebrow */}
                <mesh position={[0, 0.046, 0.008]} rotation={[0, 0, ei === 0 ? 0.12 : -0.12]}>
                  <boxGeometry args={[0.056, 0.012, 0.012]} />
                  <meshStandardMaterial color="#1c1917" roughness={0.7} />
                </mesh>
              </group>
            ))}

            {/* Soft Rosy Blush Cheeks & Friendly Smile */}
            <mesh position={[-0.092, -0.028, 0.142]} rotation={[0, -0.45, 0]}>
              <circleGeometry args={[0.022, 10]} />
              <meshBasicMaterial color="#fb7185" transparent opacity={0.26} depthWrite={false} />
            </mesh>
            <mesh position={[0.092, -0.028, 0.142]} rotation={[0, 0.45, 0]}>
              <circleGeometry args={[0.022, 10]} />
              <meshBasicMaterial color="#fb7185" transparent opacity={0.26} depthWrite={false} />
            </mesh>
            <mesh position={[0, -0.062, 0.156]} rotation={[0, 0, Math.PI]}>
              <torusGeometry args={[0.024, 0.0055, 6, 12, Math.PI]} />
              <meshBasicMaterial color="#b45353" />
            </mesh>

            {/* Hair Crown Cap */}
            <mesh position={[0, 0.042, -0.018]}>
              <sphereGeometry args={[0.182, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
              <meshStandardMaterial color={def.appearance.hairColor} roughness={0.68} />
            </mesh>

            {/* Female Layered Hair: Messy High Top Bun + Swept Side Bangs + Signature Teal-Cyan Dyed Tips! */}
            {isFemale ? (
              <group>
                {/* High Top Bun */}
                <mesh position={[0, 0.21, -0.045]}>
                  <sphereGeometry args={[0.072, 10, 10]} />
                  <meshStandardMaterial color={def.appearance.hairColor} roughness={0.68} />
                </mesh>
                {/* Teal Hair Tie Ring */}
                <mesh position={[0, 0.165, -0.04]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.055, 0.011, 6, 12]} />
                  <meshBasicMaterial color="#14b8a6" />
                </mesh>
                {/* Face-Framing Side Locks + Signature Teal Dyed Tips */}
                {[-0.145, 0.145].map((hx, hi) => (
                  <group key={`lock-${hi}`} position={[hx, -0.03, 0.055]} rotation={[0, 0, hi === 0 ? 0.14 : -0.14]}>
                    <mesh position={[0, 0.03, 0]}>
                      <capsuleGeometry args={[0.036, 0.11, 6, 8]} />
                      <meshStandardMaterial color={def.appearance.hairColor} roughness={0.68} />
                    </mesh>
                    <mesh position={[0, -0.075, 0]}>
                      <coneGeometry args={[0.04, 0.11, 8]} />
                      <meshStandardMaterial color="#0d9488" emissive="#14b8a6" emissiveIntensity={0.22} roughness={0.6} />
                    </mesh>
                  </group>
                ))}
                {/* Layered Shoulder Back Hair with Teal Under-Tips */}
                <mesh position={[0, -0.06, -0.135]}>
                  <boxGeometry args={[0.28, 0.22, 0.11]} />
                  <meshStandardMaterial color={def.appearance.hairColor} roughness={0.7} />
                </mesh>
                <mesh position={[0, -0.17, -0.13]}>
                  <boxGeometry args={[0.3, 0.08, 0.1]} />
                  <meshStandardMaterial color="#0d9488" emissive="#14b8a6" emissiveIntensity={0.2} roughness={0.6} />
                </mesh>
              </group>
            ) : (
              /* Modern Male Tech Hairstyle: Textured Swept Front + Subtle Teal Highlight */
              <group>
                <mesh position={[0, 0.15, 0.055]} rotation={[-0.25, 0, 0]}>
                  <boxGeometry args={[0.24, 0.08, 0.16]} />
                  <meshStandardMaterial color={def.appearance.hairColor} roughness={0.68} />
                </mesh>
                <mesh position={[0.07, 0.145, 0.12]} rotation={[-0.2, 0, -0.25]}>
                  <boxGeometry args={[0.075, 0.035, 0.055]} />
                  <meshStandardMaterial color="#0d9488" emissive="#14b8a6" emissiveIntensity={0.2} roughness={0.6} />
                </mesh>
              </group>
            )}

            {/* Glasses (if role wears glasses) */}
            {def.appearance.accessory === 'glasses' && (
              <group position={[0, 0.015, 0.172]}>
                <mesh position={[-0.058, 0, 0]}>
                  <torusGeometry args={[0.038, 0.007, 6, 14]} />
                  <meshStandardMaterial color="#0f172a" metalness={0.65} />
                </mesh>
                <mesh position={[0.058, 0, 0]}>
                  <torusGeometry args={[0.038, 0.007, 6, 14]} />
                  <meshStandardMaterial color="#0f172a" metalness={0.65} />
                </mesh>
                <mesh>
                  <boxGeometry args={[0.04, 0.008, 0.008]} />
                  <meshStandardMaterial color="#0f172a" />
                </mesh>
              </group>
            )}
          </group>
        </group>

        {/* ================= HOVERING CUTE MINI COMPANION DRONE BOT (RIGHT SHOULDER — EXACT REFERENCE MATCH!) ================= */}
        {showCompanionBot && (
          <group ref={companionBotRef} position={[0.42, 1.62, 0.08]}>
            {/* Cute Rounded White Robot Head */}
            <mesh scale={[1.18, 0.94, 0.98]}>
              <sphereGeometry args={[0.135, 12, 12]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.25} metalness={0.22} />
            </mesh>
            {/* Dark Navy Side Ear Caps */}
            <mesh position={[-0.155, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.052, 0.052, 0.035, 10]} />
              <meshStandardMaterial color="#1e293b" metalness={0.5} />
            </mesh>
            <mesh position={[0.155, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.052, 0.052, 0.035, 10]} />
              <meshStandardMaterial color="#1e293b" metalness={0.5} />
            </mesh>
            {/* 2 Angled Cute White/Cyan Ear Antennas */}
            <mesh position={[-0.11, 0.14, 0]} rotation={[0, 0, 0.38]}>
              <capsuleGeometry args={[0.018, 0.09, 4, 8]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.3} />
            </mesh>
            <mesh position={[0.11, 0.14, 0]} rotation={[0, 0, -0.38]}>
              <capsuleGeometry args={[0.018, 0.09, 4, 8]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.3} />
            </mesh>
            {/* Glossy Black Curved Visor Face */}
            <mesh position={[0, 0, 0.095]} scale={[1.1, 0.82, 0.45]}>
              <sphereGeometry args={[0.115, 12, 10]} />
              <meshStandardMaterial color="#090d16" roughness={0.12} metalness={0.45} />
            </mesh>
            {/* 2 Glowing Cyan Happy Pill-Eyes + Cute Smile */}
            <mesh position={[-0.044, 0.015, 0.148]}>
              <capsuleGeometry args={[0.015, 0.022, 4, 8]} />
              <meshBasicMaterial color="#38bdf8" toneMapped={false} />
            </mesh>
            <mesh position={[0.044, 0.015, 0.148]}>
              <capsuleGeometry args={[0.015, 0.022, 4, 8]} />
              <meshBasicMaterial color="#38bdf8" toneMapped={false} />
            </mesh>
            <mesh position={[0, -0.028, 0.146]} rotation={[0, 0, Math.PI]}>
              <torusGeometry args={[0.024, 0.006, 6, 10, Math.PI]} />
              <meshBasicMaterial color="#38bdf8" toneMapped={false} />
            </mesh>
            {/* Tiny Floating Robot Torso + Side Thruster Arms */}
            <mesh position={[0, -0.145, 0]}>
              <cylinderGeometry args={[0.075, 0.05, 0.075, 10]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.45} roughness={0.3} />
            </mesh>
            <mesh position={[-0.125, -0.145, 0.02]} rotation={[0, 0, -0.55]}>
              <capsuleGeometry args={[0.018, 0.065, 4, 6]} />
              <meshStandardMaterial color="#e2e8f0" />
            </mesh>
            <mesh position={[0.125, -0.145, 0.02]} rotation={[0, 0, 0.55]}>
              <capsuleGeometry args={[0.018, 0.065, 4, 6]} />
              <meshStandardMaterial color="#e2e8f0" />
            </mesh>
            {/* Glowing Cyan Hover Jet Thruster Glow underneath */}
            <mesh position={[0, -0.215, 0]}>
              <coneGeometry args={[0.036, 0.085, 8]} />
              <meshBasicMaterial color="#38bdf8" transparent opacity={0.75} depthWrite={false} toneMapped={false} />
            </mesh>
          </group>
        )}
      </group>
      )}

      {/* Smart LOD Floating Nametag + Speech Bubble (Zero clutter in 4F view; active-floor-only in cutaway) */}
      {showAgentLabel && (
        <Html position={[0, 2.02, 0]} center distanceFactor={22} zIndexRange={[1, 10]}>
          <div className="pointer-events-none flex flex-col items-center gap-1 select-none">
            {(isSpeakingNow || (showBubble && activeBubbleText)) && (
              <div
                className={`max-w-[184px] px-2.5 py-1 rounded-xl text-[10px] font-semibold shadow-xl backdrop-blur-md leading-snug text-center transition-opacity duration-300 ${
                  isSpeakingNow
                    ? 'bg-cyan-950/95 text-cyan-50 border-2 border-cyan-400 shadow-cyan-500/35'
                    : isGreetingChairman
                    ? 'bg-amber-50/95 text-slate-950 border-2 border-amber-400'
                    : 'bg-white/90 text-slate-900 border border-slate-200/80'
                }`}
              >
                {isSpeakingNow ? `🔊 ${activeSpeakerText.slice(0, 96)}` : activeBubbleText}
              </div>
            )}
            <div
              className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full backdrop-blur-md whitespace-nowrap transition-all ${
                isSpeakingNow
                  ? 'bg-cyan-950/95 border border-cyan-300 shadow-xl shadow-cyan-500/30 scale-105'
                  : hovered || isSelected
                  ? 'bg-slate-950/95 border border-cyan-400/80 shadow-xl scale-105'
                  : 'bg-slate-950/72 border border-white/15 shadow-md'
              }`}
            >
              {isSpeakingNow && <span className="text-[10px] animate-pulse">🔊</span>}
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: ZONES[def.zone]?.color ?? '#38bdf8' }}
              />
              <span className="text-[10px] font-bold text-white leading-none">{def.id}</span>
              {customStaffName && (
                <span className="text-[9.5px] font-medium text-cyan-200/95 leading-none max-w-[84px] truncate">
                  {customStaffName}
                </span>
              )}
              {(hovered || isSelected) && (
                <span className="text-[10px] leading-none" title={`${vitalMood} (${vitalEnergy}%)`}>
                  {vitalMood === 'Hào hứng'
                    ? '🎉'
                    : vitalMood === 'Căng thẳng'
                    ? '⚠️'
                    : vitalMood === 'Mệt mỏi'
                    ? '☕'
                    : '⚡'}
                </span>
              )}
              {(hovered || isSelected) && (
                <span
                  className={`text-[8px] font-bold px-1 py-0.2 rounded-full leading-tight ${
                    STATUS_BADGE_COLOR[agentStatus] ?? 'bg-slate-600 text-white'
                  }`}
                >
                  {agentStatus}
                </span>
              )}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
});
