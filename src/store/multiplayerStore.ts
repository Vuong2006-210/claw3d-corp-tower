import { create } from 'zustand';

export interface HumanPlayer {
  id: string;
  name: string;
  role: string;
  color: string;
  position: { x: number; y: number; z: number };
  facingAngle: number;
  voiceRoom: string | null;
  screenSharing: boolean;
  updatedAt: number;
}

interface MultiplayerState {
  localPlayerId: string;
  localName: string;
  localRole: string;
  players: HumanPlayer[];
  voiceRoom: string | null;
  micActive: boolean;
  screenSharing: boolean;
  showOnboarding: boolean;
  setPlayers: (players: HumanPlayer[]) => void;
  setLocalIdentity: (name: string, role: string) => void;
  setVoiceState: (voiceRoom: string | null, micActive: boolean) => void;
  setScreenSharing: (on: boolean) => void;
  setShowOnboarding: (open: boolean) => void;
}

const randomPlayerId = `P-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

export const useMultiplayerStore = create<MultiplayerState>((set) => ({
  localPlayerId: randomPlayerId,
  localName: 'Chủ tịch',
  localRole: 'Chairman',
  players: [],
  voiceRoom: null,
  micActive: false,
  screenSharing: false,
  showOnboarding: false,
  setPlayers: (players) => set({ players }),
  setLocalIdentity: (localName, localRole) => set({ localName, localRole }),
  setVoiceState: (voiceRoom, micActive) => set({ voiceRoom, micActive }),
  setScreenSharing: (screenSharing) => set({ screenSharing }),
  setShowOnboarding: (showOnboarding) => set({ showOnboarding }),
}));
