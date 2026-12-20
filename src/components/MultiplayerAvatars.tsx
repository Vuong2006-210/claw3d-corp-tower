import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { HumanPlayer, useMultiplayerStore } from '../store/multiplayerStore';
import { useOfficeStore } from '../store/officeStore';

const RemotePlayerMesh: React.FC<{ player: HumanPlayer; hideHtml: boolean }> = ({ player, hideHtml }) => {
  const groupRef = useRef<THREE.Group>(null);
  const targetPos = useRef(new THREE.Vector3(player.position.x, player.position.y, player.position.z));

  targetPos.current.set(player.position.x, player.position.y, player.position.z);

  useFrame((_, delta) => {
    const g = groupRef.current;
    if (!g) return;
    const k = 1 - Math.exp(-8 * Math.min(delta, 0.05));
    g.position.lerp(targetPos.current, k);
    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, player.facingAngle || 0, k);
  });

  return (
    <group ref={groupRef} position={[player.position.x, player.position.y, player.position.z]}>
      {/* Glowing Multiplayer Floor Ring */}
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, 0.56, 24]} />
        <meshBasicMaterial color={player.color || '#38bdf8'} transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>
      {/* Legs */}
      <mesh position={[-0.12, 0.42, 0]}>
        <boxGeometry args={[0.16, 0.78, 0.18]} />
        <meshStandardMaterial color="#0f172a" roughness={0.7} />
      </mesh>
      <mesh position={[0.12, 0.42, 0]}>
        <boxGeometry args={[0.16, 0.78, 0.18]} />
        <meshStandardMaterial color="#0f172a" roughness={0.7} />
      </mesh>
      {/* Jacket Torso */}
      <mesh position={[0, 1.08, 0]}>
        <boxGeometry args={[0.46, 0.58, 0.26]} />
        <meshStandardMaterial color={player.color || '#0284c7'} roughness={0.45} metalness={0.2} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.56, 0]}>
        <sphereGeometry args={[0.19, 14, 14]} />
        <meshStandardMaterial color="#f5cfa0" roughness={0.6} />
      </mesh>
      {/* Voice / Name Badge */}
      {!hideHtml && (
        <Html position={[0, 2.08, 0]} center distanceFactor={14} zIndexRange={[10, 0]}>
          <div className="pointer-events-none px-2 py-0.5 rounded-full bg-slate-950/90 border border-cyan-400/60 text-[10px] font-extrabold text-white whitespace-nowrap shadow-lg flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span>{player.name}</span>
            {player.voiceRoom && <span className="text-cyan-300">🎙️</span>}
            {player.screenSharing && <span className="text-amber-300">🖥️</span>}
          </div>
        </Html>
      )}
    </group>
  );
};

export const MultiplayerAvatars: React.FC = () => {
  const players = useMultiplayerStore((s) => s.players);
  const localPlayerId = useMultiplayerStore((s) => s.localPlayerId);
  const showBusinessOS = useOfficeStore((s) => s.showBusinessOS);
  const showDailyReport = useOfficeStore((s) => s.showDailyReport);
  const showApprovals = useOfficeStore((s) => s.showApprovals);
  const showKanban = useOfficeStore((s) => s.showKanban);

  const remotePlayers = players.filter((p) => p.id !== localPlayerId);
  if (remotePlayers.length === 0) return null;

  const hideHtml = showBusinessOS || showDailyReport || showApprovals || showKanban;

  return (
    <group name="multiplayer-avatars">
      {remotePlayers.map((p) => (
        <RemotePlayerMesh key={p.id} player={p} hideHtml={hideHtml} />
      ))}
    </group>
  );
};
