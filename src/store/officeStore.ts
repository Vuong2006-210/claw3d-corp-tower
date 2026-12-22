import { create } from 'zustand';
import {
  AGENTS,
  AgentMood,
  AgentRole,
  AgentTelemetry,
  ApprovalRequest,
  AutonomousActionPayload,
  KanbanTask,
  LightingMode,
  OfficeChatMessage,
  ZONES,
  ZoneId,
} from '../shared/officeData';
import { useBusinessStore } from './businessStore';
import { HumanPlayer, useMultiplayerStore } from './multiplayerStore';
import { askAgentLLM } from '../engine/LLMClient';
import { ActiveSpeakerInfo, audioManager, SpeechSpeed, VoiceMode } from '../engine/AudioManager';
import { MeetingTopic, speakBossDelegation, startVoicedMeeting } from '../engine/MeetingVoiceDirector';
import { pushZaloAutoNotification } from '../services/zaloNotifier';

export const EXPLODED_FLOOR_GAP = 4.2;

// Non-reactive 60 FPS live telemetry cache read inside useFrame (eliminates 400+ React re-renders/sec!)
export const liveAgentPositions = new Map<AgentRole, AgentTelemetry>();
let lastMinimapSyncAt = 0;

export interface AgentVital {
  energy: number; // 0..100
  mood: AgentMood;
  history: { time: string; text: string }[];
}

export type CameraMode = 'ORBIT' | 'FOLLOW' | 'TOUR' | 'ZONE' | 'POINT' | 'CHAIRMAN';
export type BusinessModuleKey = 'SALES' | 'CRM' | 'MARKETING' | 'FINANCE' | 'HR' | 'TECH' | 'KNOWLEDGE';
export type WeatherMode = 'SUNNY' | 'RAIN' | 'NEON_NIGHT';

export interface VisitorEntity {
  id: string;
  kind: 'CUSTOMER' | 'SHIPPER';
  label: string;
  color: string;
  orderId?: string;
  createdAt: number;
}

export interface SystemNotification {
  id: string;
  level: 'info' | 'crisis' | 'success';
  message: string;
  time: string;
}

export interface ChatEntry {
  id: string;
  sender: 'Chairman' | AgentRole;
  text: string;
  time: string;
}

interface OfficeState {
  connected: boolean;
  agents: Record<AgentRole, AgentTelemetry>;
  agentVitals: Record<AgentRole, AgentVital>;
  recentBubbleRoles: AgentRole[];
  studioRecording: boolean;
  studioStatusText: string;
  activeStudioVideoUrl: string | null;
  studioRenderProgress: number;
  kanban: KanbanTask[];
  telemetryLogs: string[];
  notifications: SystemNotification[];
  officeChat: OfficeChatMessage[];
  chatByAgent: Partial<Record<AgentRole, ChatEntry[]>>;
  crisisActive: boolean;
  meetingActive: boolean;
  officeTime: string;
  lightingMode: LightingMode;
  weatherMode: WeatherMode;
  graphicsQuality: 'ECO' | 'BALANCED' | 'ULTRA';
  activeFloor: 0 | 1 | 2 | 3 | 4;
  explodedView: boolean;
  heatmapMode: boolean;
  cleanMode: boolean;
  screenshotNonce: number;
  visitors: VisitorEntity[];
  selectedAgent: AgentRole | null;
  cameraMode: CameraMode;
  followAgent: AgentRole | null;
  focusZone: ZoneId | null;
  focusPoint: { x: number; y: number; z: number } | null;
  activeBusinessModule: BusinessModuleKey | null;
  showBusinessOS: boolean;
  showKanban: boolean;
  showTelemetry: boolean;
  showLiveChat: boolean;
  showDailyReport: boolean;
  autoPilotEnabled: boolean;
  simSpeed: 1 | 2 | 5;
  pendingApprovals: ApprovalRequest[];
  showApprovals: boolean;
  chairmanPriorityUntil: Partial<Record<AgentRole, number>>;
  sfxEnabled: boolean;
  voiceEnabled: boolean;
  voiceMode: VoiceMode;
  speechSpeed: SpeechSpeed;
  activeSpeaker: ActiveSpeakerInfo | null;
  lofiEnabled: boolean;
  nearbyAgent: AgentRole | null;
  nearbyZone: ZoneId | null;
  nearbyGreeting: string;
  chairmanPos: { x: number; z: number };
  celebrationUntil: number;
  celebrationReason: string;
  celebratedGoalHit: boolean;
  ws: WebSocket | null;

  connect: () => void;
  sendCommand: (text: string, targetAgent?: AgentRole) => void;
  triggerBusinessEvent: (event: string, payload?: Record<string, unknown>) => void;
  dispatchAutonomousAction: (action: AutonomousActionPayload) => void;
  moveKanbanTask: (taskId: string, status: KanbanTask['status']) => void;
  createKanbanTask: (title: string, assignee: AgentRole, priority?: KanbanTask['priority'], status?: KanbanTask['status']) => void;
  assignKanbanTask: (taskId: string, assignee: AgentRole, status?: KanbanTask['status']) => void;
  assignTaskToAgent: (role: AgentRole, title: string, priority?: KanbanTask['priority']) => void;
  addNotification: (level: SystemNotification['level'], message: string) => void;
  toggleAutoPilot: () => void;
  setSimSpeed: (speed: 1 | 2 | 5) => void;
  toggleApprovals: () => void;
  addApproval: (req: Omit<ApprovalRequest, 'id' | 'createdAt'>) => void;
  resolveApproval: (id: string, approved: boolean) => void;
  selectAgent: (role: AgentRole | null) => void;
  setLightingMode: (mode: LightingMode) => void;
  setWeatherMode: (mode: WeatherMode) => void;
  cycleGraphicsQuality: () => void;
  setActiveFloor: (floor: 0 | 1 | 2 | 3 | 4) => void;
  toggleExplodedView: () => void;
  toggleHeatmapMode: () => void;
  toggleCleanMode: () => void;
  setCleanMode: (val: boolean) => void;
  triggerScreenshot: () => void;
  rewardAgent: (role: AgentRole) => void;
  spawnVisitor: (kind: VisitorEntity['kind'], label: string, orderId?: string) => void;
  removeVisitor: (id: string) => void;
  openBusinessOS: (module?: BusinessModuleKey) => void;
  closeBusinessOS: () => void;
  setCameraOrbit: () => void;
  setCameraFollow: (role: AgentRole) => void;
  setCameraTour: () => void;
  setCameraChairman: () => void;
  setFocusZone: (zone: ZoneId) => void;
  setFocusPoint: (pt: { x: number; y: number; z: number }) => void;
  setProximityState: (agent: AgentRole | null, zone: ZoneId | null, greeting: string) => void;
  setChairmanPos: (pos: { x: number; z: number }) => void;
  toggleSfx: () => void;
  toggleVoice: () => void;
  setVoiceMode: (mode: VoiceMode, opts?: { silent?: boolean }) => void;
  setSpeechSpeed: (speed: SpeechSpeed) => void;
  togglePauseSpeech: () => void;
  stopAllSpeech: () => void;
  skipSpeech: () => void;
  startMeetingWithVoice: (topic?: MeetingTopic) => void;
  toggleLofi: () => void;
  triggerCelebration: (reason: string) => void;
  toggleKanban: () => void;
  toggleTelemetry: () => void;
  toggleLiveChat: () => void;
  openDailyReport: () => void;
  closeDailyReport: () => void;
  pushLocalOfficeChat: (entry: Omit<OfficeChatMessage, 'id' | 'time'>) => void;
  adjustAgentEnergy: (role: AgentRole, delta: number) => void;
  rechargeAllAgents: () => void;
  setAgentMood: (role: AgentRole, mood: AgentMood) => void;
  recordAgentAction: (role: AgentRole, text: string) => void;
  setStudioState: (patch: {
    studioRecording?: boolean;
    studioStatusText?: string;
    activeStudioVideoUrl?: string | null;
    studioRenderProgress?: number;
  }) => void;
}

function buildInitialAgents(): Record<AgentRole, AgentTelemetry> {
  const map = {} as Record<AgentRole, AgentTelemetry>;
  for (const def of AGENTS) {
    const initial: AgentTelemetry = {
      agent: def.id,
      status: 'WORKING',
      location: def.deskId,
      zone: def.zone,
      movement: 'STAY',
      animation: 'typing',
      screen_display: def.defaultScreen,
      speech_bubble: 'Sẵn sàng vận hành Business OS!',
      talkingTo: null,
      position: { ...def.chairPos },
      targetPosition: { ...def.chairPos },
      path: [],
      facingAngle: def.facingAngle,
      currentTask: def.screenDetail[0],
      updatedAt: Date.now(),
    };
    map[def.id] = initial;
    liveAgentPositions.set(def.id, initial);
  }
  return map;
}

function buildInitialVitals(): Record<AgentRole, AgentVital> {
  const map = {} as Record<AgentRole, AgentVital>;
  AGENTS.forEach((def, idx) => {
    map[def.id] = {
      energy: 74 + ((idx * 7) % 24),
      mood: 'Tập trung',
      history: [{ time: '09:00', text: `Check-in tại ${def.deskId} và khởi động hệ thống.` }],
    };
  });
  return map;
}

export const useOfficeStore = create<OfficeState>((set, get) => ({
  connected: false,
  agents: buildInitialAgents(),
  agentVitals: buildInitialVitals(),
  recentBubbleRoles: [],
  studioRecording: false,
  studioStatusText: 'Sẵn sàng quay video AI',
  activeStudioVideoUrl: null,
  studioRenderProgress: 0,
  kanban: [],
  telemetryLogs: [],
  notifications: [],
  officeChat: [],
  chatByAgent: {},
  crisisActive: false,
  meetingActive: false,
  officeTime: '09:15',
  lightingMode: 'DAY',
  weatherMode: 'SUNNY',
  graphicsQuality: 'ECO',
  activeFloor: 0,
  explodedView: false,
  heatmapMode: false,
  cleanMode: false,
  screenshotNonce: 0,
  visitors: [],
  selectedAgent: null,
  cameraMode: 'ORBIT',
  followAgent: null,
  focusZone: null,
  focusPoint: null,
  activeBusinessModule: null,
  showBusinessOS: false,
  showKanban: false,
  showTelemetry: false,
  showLiveChat: true,
  showDailyReport: false,
  autoPilotEnabled: true,
  simSpeed: 1,
  pendingApprovals: [],
  showApprovals: false,
  chairmanPriorityUntil: {},
  sfxEnabled: true,
  voiceEnabled: audioManager.isVoiceEnabled(),
  voiceMode: audioManager.getVoiceMode(),
  speechSpeed: audioManager.getSpeechSpeed(),
  activeSpeaker: null,
  lofiEnabled: false,
  nearbyAgent: null,
  nearbyZone: null,
  nearbyGreeting: '',
  chairmanPos: { x: 0, z: 0 },
  celebrationUntil: 0,
  celebrationReason: '',
  celebratedGoalHit: false,
  ws: null,

  connect: () => {
    const existing = get().ws;
    if (existing && (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      set({ connected: true, ws });
      ws.send(JSON.stringify({ type: 'SET_AUTOPILOT', enabled: get().autoPilotEnabled }));
      ws.send(JSON.stringify({ type: 'SET_SIM_SPEED', speed: get().simSpeed }));
      const mp = useMultiplayerStore.getState();
      ws.send(
        JSON.stringify({
          type: 'PLAYER_JOIN',
          id: mp.localPlayerId,
          name: mp.localName,
          role: mp.localRole,
          position: { x: 0, y: 0, z: 14 },
        })
      );
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'PLAYERS_SYNC' && Array.isArray(msg.players)) {
          useMultiplayerStore.getState().setPlayers(msg.players as HumanPlayer[]);
          return;
        }
        if (msg.type === 'STATE_SYNC' || msg.type === 'POSITIONS_TICK') {
          const prevAgents = get().agents;
          let uiChanged = msg.type === 'STATE_SYNC';
          let nextRecent = get().recentBubbleRoles;
          const nowMs = Date.now();
          const shouldRefreshMinimap = nowMs - lastMinimapSyncAt > 800;

          // Always update non-reactive liveAgentPositions map immediately for silky 60 FPS useFrame locomotion
          for (const a of msg.agents as AgentTelemetry[]) {
            liveAgentPositions.set(a.agent, a);
            const prev = prevAgents[a.agent];
            if (
              !prev ||
              prev.status !== a.status ||
              prev.animation !== a.animation ||
              prev.speech_bubble !== a.speech_bubble ||
              prev.talkingTo !== a.talkingTo ||
              prev.screen_display !== a.screen_display
            ) {
              uiChanged = true;
            }
            if (
              a.speech_bubble &&
              a.speech_bubble !== 'Sẵn sàng vận hành Business OS!' &&
              a.speech_bubble !== prev?.speech_bubble
            ) {
              nextRecent = [a.agent, ...nextRecent.filter((r) => r !== a.agent)].slice(0, 4);
            }
          }

          // Only trigger Zustand/React updates when UI state changed or throttled 1.25Hz for Minimap
          if (uiChanged || shouldRefreshMinimap) {
            if (shouldRefreshMinimap) lastMinimapSyncAt = nowMs;
            const nextAgents = { ...prevAgents };
            for (const a of msg.agents as AgentTelemetry[]) {
              const prev = prevAgents[a.agent];
              const moved =
                !prev ||
                Math.abs(prev.position.x - a.position.x) > 0.05 ||
                Math.abs(prev.position.z - a.position.z) > 0.05 ||
                Math.abs((prev.position.y ?? 0) - (a.position.y ?? 0)) > 0.05;
              const metaDiff =
                !prev ||
                prev.status !== a.status ||
                prev.animation !== a.animation ||
                prev.speech_bubble !== a.speech_bubble ||
                prev.talkingTo !== a.talkingTo ||
                prev.screen_display !== a.screen_display;
              if (moved || metaDiff) {
                nextAgents[a.agent] = a;
              }
            }
            if (msg.type === 'STATE_SYNC') {
              set({
                agents: nextAgents,
                recentBubbleRoles: nextRecent,
                kanban: msg.kanban ?? get().kanban,
                telemetryLogs: msg.telemetryLogs ?? get().telemetryLogs,
                officeChat: msg.officeChat ?? get().officeChat,
                crisisActive: msg.crisisActive ?? false,
                meetingActive: msg.meetingActive ?? false,
                officeTime: msg.officeTime ?? get().officeTime,
              });
            } else {
              set({ agents: nextAgents, recentBubbleRoles: nextRecent });
            }
          }
        } else if (msg.type === 'CLOCK_TICK') {
          set({ officeTime: msg.officeTime });
        } else if (msg.type === 'OFFICE_CHAT_MSG') {
          set((s) => ({
            officeChat: [msg.entry as OfficeChatMessage, ...s.officeChat].slice(0, 60),
          }));
        } else if (msg.type === 'SYSTEM_EVENT') {
          get().addNotification(msg.level ?? 'info', msg.message);
        } else if (msg.type === 'AGENT_REPLY') {
          const role = msg.agent as AgentRole;
          const prev = get().chatByAgent[role] ?? [];
          const entry: ChatEntry = {
            id: `${Date.now()}-${Math.random()}`,
            sender: role,
            text: msg.message,
            time: get().officeTime,
          };
          set({
            chatByAgent: {
              ...get().chatByAgent,
              [role]: [...prev, entry],
            },
          });
        }
      } catch {
        // Ignore
      }
    };

    ws.onclose = () => {
      set({ connected: false, ws: null });
      setTimeout(() => get().connect(), 2000);
    };
  },

  sendCommand: (text: string, targetAgent?: AgentRole) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    if (trimmed.startsWith('/tour')) {
      get().setCameraTour();
      return;
    }
    if (trimmed.startsWith('/follow')) {
      const m = trimmed.match(/@\w+/);
      if (m) {
        get().setCameraFollow(m[0] as AgentRole);
        return;
      }
    }

    // Lock Chairman priority on mentioned/target agents for 20s
    const mentions = trimmed.match(/@\w+/g) as AgentRole[] | null;
    const validRoles = new Set<string>(AGENTS.map((a) => a.id));
    const validMentions = (mentions ?? []).filter((m) => validRoles.has(m)) as AgentRole[];

    const lockUntil = Date.now() + 20000;
    const nextLocks = { ...get().chairmanPriorityUntil };
    if (targetAgent) nextLocks[targetAgent] = lockUntil;
    for (const m of validMentions) nextLocks[m] = lockUntil;
    set({ chairmanPriorityUntil: nextLocks });

    const isSlashCommand = trimmed.startsWith('/');
    const isHandoffCommand = validMentions.length >= 2 && /bảo|nói|nhờ|gặp|bàn giao|sang/i.test(trimmed);

    if (isSlashCommand || isHandoffCommand) {
      if (trimmed.startsWith('/standup') || trimmed.startsWith('/meeting')) {
        startVoicedMeeting('STANDUP');
      } else if (trimmed.startsWith('/crisis')) {
        audioManager.playAlert();
        audioManager.speakVietnamese(
          'Cảnh báo sự cố hệ thống P0! Đội kỹ thuật lập tức tập trung xử lý ngay!',
          '@CTO',
          'URGENT'
        );
        pushZaloAutoNotification(
          'alert',
          '🚨 CẢNH BÁO SỰ CỐ P0 TẠI CLAW3D HQ',
          `Hệ thống vừa kích hoạt chế độ xử lý sự cố khẩn cấp P0.\nĐội ngũ @CTO, @Dev, @DevOps & Tầng 3 NOC đang trực chiến xử lý!`
        );
      }
      if (targetAgent) {
        const prev = get().chatByAgent[targetAgent] ?? [];
        set({
          chatByAgent: {
            ...get().chatByAgent,
            [targetAgent]: [
              ...prev,
              { id: `${Date.now()}`, sender: 'Chairman', text: trimmed, time: get().officeTime },
            ],
          },
        });
      }
      const ws = get().ws;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'COMMAND', text: trimmed, targetAgent }));
      }
      return;
    }

    // Free-form Chairman prompt -> route through Real LLM Brain (Gemini / OpenAI / Smart Offline)
    const lower = trimmed.toLowerCase();
    let resolvedRole: AgentRole = targetAgent ?? validMentions[0] ?? '@CEO';
    if (!targetAgent && validMentions.length === 0) {
      if (lower.includes('doanh thu') || lower.includes('tiền') || lower.includes('quỹ') || lower.includes('công nợ')) {
        resolvedRole = '@CFO';
      } else if (lower.includes('kho') || lower.includes('hàng') || lower.includes('đơn') || lower.includes('pos')) {
        resolvedRole = '@Sales';
      } else if (lower.includes('video') || lower.includes('marketing') || lower.includes('quảng cáo') || lower.includes('ý tưởng')) {
        resolvedRole = '@CMO';
      } else if (lower.includes('khách') || lower.includes('crm') || lower.includes('inbox')) {
        resolvedRole = '@CS';
      } else if (lower.includes('nhân sự') || lower.includes('lương') || lower.includes('phòng')) {
        resolvedRole = '@HR';
      } else if (lower.includes('server') || lower.includes('code') || lower.includes('bug') || lower.includes('kỹ thuật')) {
        resolvedRole = '@CTO';
      }
    }

    const nowTimeStr = get().officeTime;
    const prevChat = get().chatByAgent[resolvedRole] ?? [];
    set((s) => ({
      chatByAgent: {
        ...s.chatByAgent,
        [resolvedRole]: [
          ...prevChat,
          { id: `${Date.now()}-c`, sender: 'Chairman', text: trimmed, time: nowTimeStr },
        ],
      },
      officeChat: [
        {
          id: `${Date.now()}-oc`,
          category: 'CHAIRMAN' as const,
          sender: 'Chairman',
          target: resolvedRole,
          text: trimmed,
          time: nowTimeStr,
        },
        ...s.officeChat,
      ].slice(0, 60),
    }));

    void askAgentLLM(resolvedRole, trimmed).then(({ reply, providerUsed, actionHint }) => {
      const state = get();
      const tag = providerUsed === 'OFFLINE' ? '' : ` [${providerUsed}]`;
      const finalReply = `${reply}${tag}`;
      const existing = state.chatByAgent[resolvedRole] ?? [];
      set({
        chatByAgent: {
          ...state.chatByAgent,
          [resolvedRole]: [
            ...existing,
            { id: `${Date.now()}-r`, sender: resolvedRole, text: finalReply, time: state.officeTime },
          ],
        },
        officeChat: [
          {
            id: `${Date.now()}-or`,
            category: 'DIALOGUE' as const,
            sender: resolvedRole,
            target: 'Chairman',
            text: finalReply,
            time: state.officeTime,
          },
          ...state.officeChat,
        ].slice(0, 60),
      });
      state.recordAgentAction(resolvedRole, `Trả lời Chủ tịch: "${reply.slice(0, 56)}"`);
      state.dispatchAutonomousAction({
        kind: 'DESK_WORK',
        agent: resolvedRole,
        speech: reply.slice(0, 100),
        screen: `AI Reply (${providerUsed}): ${trimmed.slice(0, 28)}`,
        animation: actionHint === 'CELEBRATE' ? 'celebrate' : actionHint === 'PRESENT' ? 'presenting' : 'talking',
      });
      audioManager.playNotification();
      audioManager.speakVietnamese(reply, resolvedRole, 'URGENT');
    });
  },

  triggerBusinessEvent: (event, payload) => {
    if (event === 'ORDER_CREATED') {
      audioManager.playCashRegister();
      const total = Number(payload?.total ?? 0);
      const customerName = String(payload?.customerName ?? 'Khách hàng mới');
      const orderId = String(payload?.orderId ?? 'ORD');
      pushZaloAutoNotification(
        'order',
        total >= 30_000_000 ? '💎 CHỐT ĐƠN VIP MỚI!' : '💰 ĐƠN HÀNG MỚI VỪA CHỐT',
        `• Mã đơn: ${orderId}\n• Khách hàng: ${customerName}\n• Giá trị: ${Math.round(total).toLocaleString('vi-VN')} đ\n• Đồng bộ tự động sang Kho 3D & Kế toán @CFO.`
      );
      const biz = useBusinessStore.getState();
      const totalThu = biz.cashbook.filter((c) => c.type === 'THU').reduce((s, c) => s + c.amount, 0);
      if (total >= 30_000_000) {
        get().triggerCelebration(`🎉 CHỐT ĐƠN VIP ${total.toLocaleString('vi-VN')} đ!`);
      } else if (totalThu >= biz.companyProfile.revenueTarget && !get().celebratedGoalHit) {
        set({ celebratedGoalHit: true });
        get().triggerCelebration(`🏆 CHẠM MỐC DOANH THU ${biz.companyProfile.revenueTarget.toLocaleString('vi-VN')} đ!`);
      }
    }
    const ws = get().ws;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'BUSINESS_EVENT', event, payload }));
    }
  },

  dispatchAutonomousAction: (action) => {
    const ws = get().ws;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'AUTONOMOUS_ACTION', action }));
    }
  },

  moveKanbanTask: (taskId, status) => {
    const ws = get().ws;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'KANBAN_MOVE', taskId, status }));
    }
  },

  createKanbanTask: (title, assignee, priority = 'P1', status = 'BACKLOG') => {
    const ws = get().ws;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'KANBAN_CREATE', title, assignee, priority, status }));
    }
  },

  assignTaskToAgent: (role, title, priority = 'P1') => {
    const clean = title.trim();
    if (!clean) return;
    // Chairman priority lock so Auto-Pilot does not pull the agent away
    set((s) => ({ chairmanPriorityUntil: { ...s.chairmanPriorityUntil, [role]: Date.now() + 20000 } }));
    get().recordAgentAction(role, `Chairman giao việc: "${clean.slice(0, 48)}"`);
    get().addNotification('success', `📌 Đã giao ${role}: ${clean} (${priority})`);
    speakBossDelegation(role, clean, priority, '@CEO');
    const ws = get().ws;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'ASSIGN_TASK', role, title: clean, priority }));
    }
  },

  assignKanbanTask: (taskId, assignee, status) => {
    const ws = get().ws;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'KANBAN_ASSIGN', taskId, assignee, status }));
    }
  },

  addNotification: (level, message) => {
    const id = `${Date.now()}-${Math.random()}`;
    const notif: SystemNotification = {
      id,
      level,
      message,
      time: get().officeTime,
    };
    set((s) => ({ notifications: [notif, ...s.notifications].slice(0, 2) }));
    window.setTimeout(() => {
      set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) }));
    }, 4000);
  },

  toggleAutoPilot: () => {
    const next = !get().autoPilotEnabled;
    set({ autoPilotEnabled: next });
    const ws = get().ws;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'SET_AUTOPILOT', enabled: next }));
    }
    get().addNotification('info', next ? '🤖 Auto-Pilot: ĐÃ BẬT chế độ nhân sự tự chủ!' : '⏸️ Auto-Pilot: Đã tạm dừng.');
  },

  setSimSpeed: (speed) => {
    set({ simSpeed: speed });
    const ws = get().ws;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'SET_SIM_SPEED', speed }));
    }
  },

  toggleApprovals: () => set((s) => ({ showApprovals: !s.showApprovals })),

  addApproval: (req) =>
    set((s) => {
      // Prevent duplicate pending approval in same category + title
      if (s.pendingApprovals.some((a) => a.category === req.category && a.title === req.title)) {
        return s;
      }
      const item: ApprovalRequest = {
        ...req,
        id: `APR-${Date.now()}-${Math.floor(Math.random() * 900)}`,
        createdAt: s.officeTime,
      };
      return {
        pendingApprovals: [item, ...s.pendingApprovals].slice(0, 12),
      };
    }),

  resolveApproval: (id, approved) => {
    const req = get().pendingApprovals.find((a) => a.id === id);
    if (!req) return;
    set((s) => ({
      pendingApprovals: s.pendingApprovals.filter((a) => a.id !== id),
    }));

    const biz = useBusinessStore.getState();
    if (approved) {
      if (req.category === 'RESTOCK_BULK' && req.payload?.productId) {
        biz.restockProduct(String(req.payload.productId), Number(req.payload.qty ?? 15), true);
        get().addNotification('success', `✅ Đã duyệt nhập lô hàng: ${req.title}`);
        get().dispatchAutonomousAction({
          kind: 'CROSS_DIALOGUE',
          from: '@CFO',
          to: '@Sales',
          line1: 'Chairman đã duyệt nhập lô hàng mới, kho đã cộng tồn!',
          line2: 'Tuyệt vời! Em ra kệ kho sắp xếp hàng ngay.',
        });
      } else if (req.category === 'ADS_BUDGET') {
        biz.addCashEntry({
          type: 'CHI',
          amount: req.amount ?? 15000000,
          category: 'Ngân sách Ads lớn',
          note: req.title,
        });
        biz.addCampaign({
          title: `Chiến dịch Tăng Tốc: ${req.title}`,
          format: 'Video ngắn',
          channel: 'TikTok',
          scheduleTime: 'Ngay hôm nay',
          content: req.description,
          imagePrompt: 'Enterprise AI 3D HQ viral promo banner',
          status: 'Đã đăng',
        });
        get().addNotification('success', `✅ Đã duyệt ngân sách Ads: ${req.title}`);
        get().dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@CMO',
          speech: 'Chairman đã duyệt ngân sách! Đang đẩy chiến dịch Ads!',
          screen: `LIVE ADS: ${req.title}`,
        });
      } else if (req.category === 'PROD_DEPLOY') {
        get().addNotification('success', `🚀 Đã duyệt Deploy Production: ${req.title}`);
        get().dispatchAutonomousAction({
          kind: 'CROSS_DIALOGUE',
          from: '@CTO',
          to: '@DevOps',
          line1: 'Chairman đã bấm duyệt Deploy Production!',
          line2: 'Đang rollout zero-downtime ngay!',
        });
      } else {
        get().addNotification('success', `✅ Chairman đã phê duyệt: ${req.title}`);
      }
    } else {
      get().addNotification('info', `❌ Chairman đã từ chối đề xuất: ${req.title}`);
      get().dispatchAutonomousAction({
        kind: 'DESK_WORK',
        agent: req.proposer,
        speech: 'Đã nhận phản hồi từ chối từ Chairman, sẽ điều chỉnh lại.',
        screen: `Điều chỉnh đề xuất: ${req.title}`,
      });
    }
  },

  selectAgent: (role) =>
    set((s) => {
      if (!role) {
        return {
          selectedAgent: null,
          followAgent: null,
          cameraMode: s.cameraMode === 'FOLLOW' ? 'ORBIT' : s.cameraMode,
        };
      }
      const def = AGENTS.find((a) => a.id === role);
      const agentFloor = (def?.floor ?? 1) as 1 | 2 | 3 | 4;
      const nextFloor = s.activeFloor > 0 && s.activeFloor < agentFloor ? agentFloor : s.activeFloor;
      return {
        selectedAgent: role,
        followAgent: role,
        cameraMode: 'FOLLOW',
        activeFloor: nextFloor,
        focusZone: null,
        focusPoint: null,
      };
    }),
  setLightingMode: (lightingMode) =>
    set({
      lightingMode,
      weatherMode: lightingMode === 'NIGHT' ? 'NEON_NIGHT' : get().weatherMode === 'NEON_NIGHT' ? 'SUNNY' : get().weatherMode,
    }),
  setWeatherMode: (weatherMode) =>
    set({
      weatherMode,
      lightingMode: weatherMode === 'NEON_NIGHT' ? 'NIGHT' : weatherMode === 'RAIN' ? 'SUNSET' : 'DAY',
    }),
  spawnVisitor: (kind, label, orderId) =>
    set((s) => {
      const id = `VIS-${Date.now()}-${Math.floor(Math.random() * 900)}`;
      const entry: VisitorEntity = {
        id,
        kind,
        label,
        color: kind === 'CUSTOMER' ? '#10b981' : '#f97316',
        orderId,
        createdAt: Date.now(),
      };
      return { visitors: [...s.visitors.slice(-5), entry] };
    }),
  removeVisitor: (id) =>
    set((s) => ({
      visitors: s.visitors.filter((v) => v.id !== id),
    })),
  openBusinessOS: (module) =>
    set({ showBusinessOS: true, activeBusinessModule: module ?? get().activeBusinessModule ?? 'SALES' }),
  closeBusinessOS: () => set({ showBusinessOS: false }),
  setCameraOrbit: () => set({ cameraMode: 'ORBIT', followAgent: null, focusZone: null, nearbyAgent: null, nearbyZone: null, nearbyGreeting: '' }),
  setCameraFollow: (role) => set({ cameraMode: 'FOLLOW', followAgent: role, selectedAgent: role, nearbyAgent: null, nearbyZone: null }),
  setCameraTour: () => set({ cameraMode: 'TOUR', followAgent: null, focusZone: null, nearbyAgent: null, nearbyZone: null }),
  setCameraChairman: () =>
    set({
      cameraMode: 'CHAIRMAN',
      followAgent: null,
      focusZone: null,
      focusPoint: null,
      selectedAgent: null,
    }),
  setFocusZone: (zone) =>
    set({
      cameraMode: 'ZONE',
      focusZone: zone,
      activeFloor: (ZONES[zone]?.floor ?? 1) as 1 | 2 | 3 | 4,
      followAgent: null,
      focusPoint: null,
      nearbyAgent: null,
      nearbyZone: null,
    }),
  setFocusPoint: (pt) => set({ cameraMode: 'POINT', focusPoint: pt, focusZone: null, followAgent: null }),
  setProximityState: (nearbyAgent, nearbyZone, nearbyGreeting) =>
    set((s) =>
      s.nearbyAgent === nearbyAgent && s.nearbyZone === nearbyZone && s.nearbyGreeting === nearbyGreeting
        ? s
        : { nearbyAgent, nearbyZone, nearbyGreeting }
    ),
  setChairmanPos: (chairmanPos) => set({ chairmanPos }),
  toggleSfx: () => {
    const next = !get().sfxEnabled;
    audioManager.setSfxEnabled(next);
    set({ sfxEnabled: next });
    if (next) audioManager.playNotification();
  },
  toggleVoice: () => {
    const curr = get().voiceMode;
    const next: VoiceMode = curr === 'OFF' ? 'FOCUS' : curr === 'FOCUS' ? 'ALL' : 'OFF';
    get().setVoiceMode(next);
  },
  setVoiceMode: (mode, opts) => {
    audioManager.setVoiceMode(mode);
    set({ voiceMode: mode, voiceEnabled: mode !== 'OFF' });
    if (opts?.silent) return;
    if (mode === 'FOCUS') {
      audioManager.speakVietnamese(
        'Đã bật giọng nói đa nhân vật: chế độ nghe Họp và Sếp giao việc, từng người nói lần lượt!',
        '@Secretary',
        'URGENT'
      );
    } else if (mode === 'ALL') {
      audioManager.speakVietnamese(
        'Đã bật chế độ Toàn văn phòng sống động: từng nhân sự sẽ lần lượt trao đổi rõ ràng!',
        '@CEO',
        'URGENT'
      );
    }
  },
  setSpeechSpeed: (speed) => {
    audioManager.setSpeechSpeed(speed);
    set({ speechSpeed: speed });
  },
  togglePauseSpeech: () => {
    audioManager.togglePauseSpeech();
  },
  stopAllSpeech: () => {
    audioManager.clearSpeechQueue();
    const st = get();
    if (st.meetingActive && st.ws && st.ws.readyState === WebSocket.OPEN) {
      st.ws.send(JSON.stringify({ type: 'COMMAND', text: '/endmeeting' }));
    }
  },
  skipSpeech: () => {
    audioManager.skipCurrentSpeech();
  },
  startMeetingWithVoice: (topic = 'STANDUP') => {
    startVoicedMeeting(topic, { forceEnableVoice: true, focusCamera: true });
  },
  toggleLofi: () => {
    const next = audioManager.toggleAmbientLofi();
    set({ lofiEnabled: next });
  },
  triggerCelebration: (reason) => {
    const until = Date.now() + 9000;
    set({ celebrationUntil: until, celebrationReason: reason });
    window.setTimeout(() => {
      if (get().celebrationUntil === until) {
        set({ celebrationUntil: 0, celebrationReason: '' });
      }
    }, 9200);
    audioManager.playCelebration();
    audioManager.speakVietnamese(`Chúc mừng toàn tập đoàn! ${reason}`, '@CEO', 'URGENT');
    get().addNotification('success', reason);
    // Make key leaders celebrate in 3D
    (['@CEO', '@Sales', '@CFO', '@CMO'] as AgentRole[]).forEach((role) => {
      get().setAgentMood(role, 'Hào hứng');
      get().dispatchAutonomousAction({
        kind: 'DESK_WORK',
        agent: role,
        speech: '🎉 Chúc mừng chiến thắng! Vỗ tay nào cả nhà!',
        screen: '🎉 GOAL CELEBRATION!',
        animation: 'celebrate',
      });
    });
  },
  toggleKanban: () => set((s) => ({ showKanban: !s.showKanban })),
  toggleTelemetry: () => set((s) => ({ showTelemetry: !s.showTelemetry })),
  toggleLiveChat: () => set((s) => ({ showLiveChat: !s.showLiveChat })),
  openDailyReport: () => set({ showDailyReport: true }),
  closeDailyReport: () => set({ showDailyReport: false }),
  pushLocalOfficeChat: (entry) =>
    set((s) => ({
      officeChat: [
        {
          ...entry,
          id: `local-${Date.now()}-${Math.random()}`,
          time: s.officeTime,
        },
        ...s.officeChat,
      ].slice(0, 60),
    })),

  adjustAgentEnergy: (role, delta) =>
    set((s) => {
      const cur = s.agentVitals[role];
      if (!cur) return s;
      const nextEnergy = Math.max(25, Math.min(100, Math.round(cur.energy + delta)));
      const nextMood: AgentMood =
        nextEnergy < 40
          ? 'Mệt mỏi'
          : cur.mood === 'Mệt mỏi' && nextEnergy >= 60
          ? 'Tập trung'
          : cur.mood;
      return {
        agentVitals: {
          ...s.agentVitals,
          [role]: { ...cur, energy: nextEnergy, mood: nextMood },
        },
      };
    }),

  rechargeAllAgents: () =>
    set((s) => {
      const next: Record<AgentRole, AgentVital> = { ...s.agentVitals };
      (Object.keys(next) as AgentRole[]).forEach((role, idx) => {
        next[role] = {
          ...next[role],
          energy: 92 + (idx % 9),
          mood: 'Hào hứng',
        };
      });
      return { agentVitals: next };
    }),

  setAgentMood: (role, mood) =>
    set((s) => {
      const cur = s.agentVitals[role];
      if (!cur) return s;
      return {
        agentVitals: {
          ...s.agentVitals,
          [role]: { ...cur, mood },
        },
      };
    }),

  recordAgentAction: (role, text) =>
    set((s) => {
      const cur = s.agentVitals[role];
      if (!cur) return s;
      const entry = { time: s.officeTime, text };
      return {
        agentVitals: {
          ...s.agentVitals,
          [role]: {
            ...cur,
            history: [entry, ...cur.history].slice(0, 5),
          },
        },
      };
    }),

  setStudioState: (patch) =>
    set((s) => {
      if (patch.activeStudioVideoUrl && patch.activeStudioVideoUrl !== s.activeStudioVideoUrl) {
        pushZaloAutoNotification(
          'video',
          '🎬 AI VIDEO STUDIO VỪA XUẤT XONG VIDEO MỚI!',
          `Phòng Marketing (@CMO) vừa hoàn tất ghép video AI (.MP4).\nTrạng thái: ${patch.studioStatusText || 'Sẵn sàng đăng TikTok @nocvuong06'}.`
        );
      }
      return { ...s, ...patch };
    }),

  cycleGraphicsQuality: () =>
    set((s) => {
      const order: ('ECO' | 'BALANCED' | 'ULTRA')[] = ['ECO', 'BALANCED', 'ULTRA'];
      const next = order[(order.indexOf(s.graphicsQuality) + 1) % order.length];
      return { graphicsQuality: next };
    }),

  setActiveFloor: (floor) =>
    set((s) => {
      if (floor === 0) {
        return { activeFloor: 0, cameraMode: 'ORBIT', focusZone: null, focusPoint: null, followAgent: null };
      }
      const gap = s.explodedView ? EXPLODED_FLOOR_GAP : 0;
      const floorY = (floor - 1) * (4.4 + gap);
      return {
        activeFloor: floor,
        cameraMode: 'POINT',
        focusZone: null,
        followAgent: null,
        focusPoint: { x: 0, y: floorY + 1.2, z: 2 },
      };
    }),

  toggleExplodedView: () =>
    set((s) => {
      const next = !s.explodedView;
      return {
        explodedView: next,
        activeFloor: next ? 0 : s.activeFloor,
        cameraMode: next ? 'ORBIT' : s.cameraMode,
        focusZone: next ? null : s.focusZone,
        focusPoint: next ? null : s.focusPoint,
      };
    }),

  toggleHeatmapMode: () => set((s) => ({ heatmapMode: !s.heatmapMode })),

  toggleCleanMode: () => set((s) => ({ cleanMode: !s.cleanMode })),

  setCleanMode: (val) => set({ cleanMode: val }),

  triggerScreenshot: () => set((s) => ({ screenshotNonce: s.screenshotNonce + 1 })),

  rewardAgent: (role) => {
    audioManager.playCelebration();
    get().adjustAgentEnergy(role, 20);
    get().setAgentMood(role, 'Hào hứng');
    get().recordAgentAction(role, '🏆 Nhận thưởng nóng từ Chủ tịch (+20% năng lượng)');
    get().addNotification('success', `🏆 Đã thưởng nóng cho ${role}! Năng lượng & tinh thần tăng vọt.`);
    get().dispatchAutonomousAction({
      kind: 'DESK_WORK',
      agent: role,
      speech: '🏆 Cảm ơn Chủ tịch thưởng nóng! Em sẽ bứt phá KPI ngay!',
      screen: '🏆 BONUS AWARDED · +20% ENERGY',
      animation: 'celebrate',
    });
    audioManager.speakVietnamese('Em cảm ơn Chủ tịch đã thưởng nóng ạ! Em sẽ bứt phá KPI ngay hôm nay!', role, 'URGENT');
  },
}));

// Sync active speaking 3D agent from AudioManager -> Zustand (fires only on turn start/end, 0 setState in useFrame!)
audioManager.setSpeakerListener((speaker) => {
  useOfficeStore.setState({ activeSpeaker: speaker });
});
