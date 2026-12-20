import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import {
  AGENTS,
  AgentAnimation,
  AgentRole,
  AgentStatus,
  AgentTelemetry,
  AutonomousActionPayload,
  KanbanTask,
  LOUNGE_SPOTS,
  MEETING_SEATS,
  OfficeChatMessage,
  Vec3,
  WAREHOUSE_SPOTS,
  ZoneId,
  ZONES,
} from '../src/shared/officeData.ts';
import { findPath } from '../src/shared/pathfinding.ts';

// Local dev uses 3001; Netlify Server injects process.env.PORT
const PORT = Number(process.env.PORT) || 3001;

interface ScheduledReturn {
  at: number;
  onArrive?: () => void;
}

interface HumanPlayerState {
  id: string;
  name: string;
  role: string;
  color: string;
  position: Vec3;
  facingAngle: number;
  voiceRoom: string | null;
  screenSharing: boolean;
  updatedAt: number;
}

const agentMap = new Map<AgentRole, AgentTelemetry>();
const pendingActions = new Map<AgentRole, ScheduledReturn>();
const returnTimers = new Map<AgentRole, number>();
const humanPlayers = new Map<WebSocket, HumanPlayerState>();
const PLAYER_COLORS = ['#38bdf8', '#f59e0b', '#10b981', '#ec4899', '#8b5cf6', '#06b6d4'];

let crisisActive = false;
let meetingActive = false;
let autoPilotEnabled = true;
let simSpeed: 1 | 2 | 5 = 1;
let officeMinutes = 9 * 60 + 15;
const chairmanLockUntil = new Map<AgentRole, number>();

let kanbanTasks: KanbanTask[] = [
  { id: 'T-101', title: 'Thiết kế Banner AI & Studio Marketing v3', assignee: '@Designer', status: 'DONE', priority: 'P1' },
  { id: 'T-102', title: 'Tối ưu A* NavMesh trụ sở 66x42m', assignee: '@Dev', status: 'IN_PROGRESS', priority: 'P0' },
  { id: 'T-103', title: 'Kiểm soát công nợ POS & Sổ quỹ', assignee: '@CFO', status: 'REVIEW', priority: 'P1' },
  { id: 'T-104', title: 'Test đồng bộ Kho 3D xanh/đỏ', assignee: '@QA', status: 'IN_PROGRESS', priority: 'P1', overdue: true },
  { id: 'T-105', title: 'Lên chiến dịch Remarketing khách cũ', assignee: '@CMO', status: 'BACKLOG', priority: 'P2' },
  { id: 'T-106', title: 'Tối ưu WebSocket Auto-Pilot Engine', assignee: '@Dev', status: 'BACKLOG', priority: 'P1' },
];

const telemetryLogs: string[] = [];
const officeChat: OfficeChatMessage[] = [];

function formatOfficeTime(): string {
  const hh = Math.floor(officeMinutes / 60) % 24;
  const mm = officeMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function formatTelemetryYaml(t: AgentTelemetry): string {
  return `[3D_TELEMETRY]
agent: "${t.agent}"
status: "${t.status}"
location: "${t.zone} / ${t.location}"
movement: "${t.movement}"
animation: "${t.animation}"
screen_display: "${t.screen_display}"
speech_bubble: "${t.speech_bubble}"`;
}

function pushTelemetryLog(t: AgentTelemetry) {
  telemetryLogs.unshift(formatTelemetryYaml(t));
  if (telemetryLogs.length > 40) telemetryLogs.pop();
}

function pushOfficeChat(
  category: OfficeChatMessage['category'],
  sender: string,
  text: string,
  target?: string
) {
  const entry: OfficeChatMessage = {
    id: `${Date.now()}-${Math.random()}`,
    category,
    sender,
    target,
    text,
    time: formatOfficeTime(),
  };
  officeChat.unshift(entry);
  if (officeChat.length > 60) officeChat.pop();
  broadcast({ type: 'OFFICE_CHAT_MSG', entry });
}

function initAgents() {
  for (const def of AGENTS) {
    const t: AgentTelemetry = {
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
    agentMap.set(def.id, t);
  }
}

initAgents();

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  if (req.url === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        ok: true,
        agents: agentMap.size,
        playersOnline: humanPlayers.size,
        crisisActive,
        meetingActive,
      })
    );
    return;
  }
  if (req.url === '/api/players') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, players: Array.from(humanPlayers.values()) }));
    return;
  }
  if (req.url === '/api/remote-command' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
      if (body.length > 64_000) req.destroy();
    });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body || '{}') as {
          action?: string;
          role?: string;
          title?: string;
          priority?: 'P0' | 'P1' | 'P2';
          text?: string;
        };
        const action = String(parsed.action || '').toLowerCase();

        if (action === 'meeting') {
          const topic = String(parsed.text || 'Họp Standup từ Zalo Chủ tịch').trim();
          triggerMeeting(topic);
          pushOfficeChat('CHAIRMAN', 'Chairman (Zalo)', `Triệu tập họp: ${topic}`);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, action: 'meeting', topic }));
          return;
        }

        if (action === 'assign') {
          const rawRole = String(parsed.role || '@CEO').trim();
          const matchedDef = AGENTS.find((a) => a.id.toLowerCase() === rawRole.toLowerCase());
          if (!matchedDef) {
            res.writeHead(404, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                ok: false,
                error: `Không tìm thấy nhân sự "${rawRole}". Ví dụ hợp lệ: @CEO, @CTO, @CMO, @CFO, @Dev, @Sales...`,
              })
            );
            return;
          }
          const role = matchedDef.id;
          const title = String(parsed.title || '').trim();
          if (!title) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Thiếu nội dung công việc cần giao.' }));
            return;
          }
          const priority = parsed.priority === 'P0' || parsed.priority === 'P2' ? parsed.priority : 'P1';
          const taskId = `Z-${Math.floor(200 + Math.random() * 800)}`;
          kanbanTasks.unshift({ id: taskId, title, assignee: role, status: 'IN_PROGRESS', priority });
          if (kanbanTasks.length > 15) kanbanTasks.pop();

          const speech = `Nhận lệnh Zalo: ${title.slice(0, 46)}!`;
          pushOfficeChat('CHAIRMAN', 'Chairman (Zalo)', `Giao việc [${priority}] ${taskId}: ${title}`, role);
          pushOfficeChat('DIALOGUE', role, speech, 'Chairman');

          const t = agentMap.get(role);
          if (t) {
            chairmanLockUntil.set(role, Date.now() + 25000);
            returnTimers.delete(role);
            pendingActions.delete(role);
            t.currentTask = title;
            moveAgentTo(role, matchedDef.chairPos, {
              arrivalStatus: 'WORKING',
              arrivalAnimation: 'typing',
              arrivalLocation: matchedDef.deskId,
              arrivalZone: matchedDef.zone,
              arrivalFacing: matchedDef.facingAngle,
              speech,
              screen: `📱 Zalo ${taskId}: ${title}`,
              movementLabel: `WALK_TO(${matchedDef.deskId})`,
            });
          }
          broadcast({
            type: 'SYSTEM_EVENT',
            level: 'info',
            message: `📱 Lệnh Zalo → ${role} (${taskId}): ${title}`,
          });
          broadcastState();
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, action: 'assign', role, taskId, title }));
          return;
        }

        if (parsed.text) {
          handleChairmanCommand(String(parsed.text), parsed.role as AgentRole | undefined);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, action: 'command' }));
          return;
        }

        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Thiếu action hoặc text.' }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: (err as Error)?.message || 'Invalid JSON' }));
      }
    });
    return;
  }
  res.writeHead(404);
  res.end('Not found');
});

const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(payload: unknown) {
  const raw = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(raw);
    }
  }
}

function broadcastState() {
  broadcast({
    type: 'STATE_SYNC',
    agents: Array.from(agentMap.values()),
    kanban: kanbanTasks,
    telemetryLogs: telemetryLogs.slice(0, 20),
    officeChat: officeChat.slice(0, 40),
    crisisActive,
    meetingActive,
    officeTime: formatOfficeTime(),
  });
}

function getZoneFromPos(pos: Vec3): ZoneId {
  const py = pos.y ?? 0;
  for (const z of Object.values(ZONES)) {
    const zy = z.center.y ?? 0;
    if (
      Math.abs(zy - py) < 2.2 &&
      pos.x >= z.bounds.minX &&
      pos.x <= z.bounds.maxX &&
      pos.z >= z.bounds.minZ &&
      pos.z <= z.bounds.maxZ
    ) {
      return z.id;
    }
  }
  return 'ZONE_MEETING';
}

function moveAgentTo(
  role: AgentRole,
  target: Vec3,
  opts: {
    statusDuringWalk?: AgentStatus;
    arrivalStatus: AgentStatus;
    arrivalAnimation: AgentAnimation;
    arrivalLocation: string;
    arrivalZone?: ZoneId;
    arrivalFacing?: number;
    speech?: string;
    screen?: string;
    movementLabel: string;
    stayDurationMs?: number;
    onArrive?: () => void;
  }
) {
  const t = agentMap.get(role);
  if (!t) return;

  t.talkingTo = null;
  const path = findPath(t.position, target);
  t.status = opts.statusDuringWalk ?? 'WALKING';
  t.animation = 'walking';
  t.movement = opts.movementLabel;
  t.targetPosition = { ...target };
  t.path = path;
  if (opts.speech) t.speech_bubble = opts.speech;
  if (opts.screen) t.screen_display = opts.screen;
  t.updatedAt = Date.now();

  pushTelemetryLog(t);

  pendingActions.set(role, {
    at: Date.now(),
    onArrive: () => {
      t.status = opts.arrivalStatus;
      t.animation = opts.arrivalAnimation;
      t.location = opts.arrivalLocation;
      t.zone = opts.arrivalZone ?? getZoneFromPos(target);
      t.movement = 'STAY';
      if (opts.arrivalFacing !== undefined) t.facingAngle = opts.arrivalFacing;
      t.updatedAt = Date.now();
      pushTelemetryLog(t);
      opts.onArrive?.();

      if (opts.stayDurationMs && opts.stayDurationMs > 0) {
        returnTimers.set(role, Date.now() + opts.stayDurationMs);
      }
      broadcastState();
    },
  });

  broadcastState();
}

function sendAgentHome(role: AgentRole, speech = 'Quay lại bàn tiếp tục xử lý việc.') {
  const def = AGENTS.find((a) => a.id === role);
  if (!def) return;
  returnTimers.delete(role);
  const t = agentMap.get(role);
  if (t) t.talkingTo = null;
  moveAgentTo(role, def.chairPos, {
    arrivalStatus: 'WORKING',
    arrivalAnimation: 'typing',
    arrivalLocation: def.deskId,
    arrivalZone: def.zone,
    arrivalFacing: def.facingAngle,
    speech,
    screen: def.defaultScreen,
    movementLabel: `WALK_TO(${def.deskId})`,
  });
}

// Multi-turn Cross-Department Dialogue
function triggerCrossDialogue(
  fromRole: AgentRole,
  toRole: AgentRole,
  line1: string,
  line2: string,
  onComplete?: () => void
) {
  const toDef = AGENTS.find((a) => a.id === toRole);
  if (!toDef || fromRole === toRole) return;

  const dx = toDef.deskPos.x - toDef.standPos.x;
  const dz = toDef.deskPos.z - toDef.standPos.z;
  const faceDesk = Math.atan2(dx, dz);

  moveAgentTo(fromRole, toDef.standPos, {
    statusDuringWalk: 'HANDOFF',
    arrivalStatus: 'HANDOFF',
    arrivalAnimation: 'talking',
    arrivalLocation: toDef.deskId,
    arrivalZone: toDef.zone,
    arrivalFacing: faceDesk,
    speech: `Đang sang gặp ${toRole}...`,
    movementLabel: `WALK_TO(${toDef.deskId})`,
    stayDurationMs: 10500,
    onArrive: () => {
      const agA = agentMap.get(fromRole);
      const agB = agentMap.get(toRole);
      if (agA && agB) {
        agA.talkingTo = toRole;
        agB.talkingTo = fromRole;
        agA.speech_bubble = line1;
        agB.status = 'REVIEWING';
        agB.animation = 'talking';
        pushOfficeChat('DIALOGUE', fromRole, line1, toRole);

        setTimeout(() => {
          const curB = agentMap.get(toRole);
          const curA = agentMap.get(fromRole);
          if (curB && curA) {
            curB.speech_bubble = line2;
            pushOfficeChat('DIALOGUE', toRole, line2, fromRole);
            broadcastState();
          }
        }, 3200);

        setTimeout(() => {
          const curB = agentMap.get(toRole);
          const curA = agentMap.get(fromRole);
          if (curA) curA.talkingTo = null;
          if (curB) {
            curB.talkingTo = null;
            curB.status = 'WORKING';
            curB.animation = 'typing';
          }
          onComplete?.();
          broadcastState();
        }, 9000);
      }
    },
  });
}

const MEETING_LEADER_ROLES = new Set<AgentRole>([
  '@CEO',
  '@COO',
  '@Secretary',
  '@Sales',
  '@CMO',
  '@CFO',
  '@CTO',
  '@HR',
  '@CS',
  '@PM',
  '@Designer',
  '@Warehouse',
  '@Dev',
  '@DevOps',
  '@AI_Lead',
  '@CloudArch',
  '@Livestreamer',
  '@BoardSec',
]);

function triggerMeeting(topic = 'Daily Standup Tập Đoàn') {
  meetingActive = true;
  crisisActive = false;

  const attendees = AGENTS.filter((a) => MEETING_LEADER_ROLES.has(a.id) && Boolean(MEETING_SEATS[a.id]));

  for (const def of attendees) {
    const seat = MEETING_SEATS[def.id];
    if (!seat) continue;
    const isHost = def.id === '@CEO' || def.id === '@COO';
    moveAgentTo(def.id, seat.pos, {
      statusDuringWalk: 'WALKING',
      arrivalStatus: 'MEETING',
      arrivalAnimation: def.id === '@CEO' ? 'presenting' : 'talking',
      arrivalLocation: def.id === '@CEO' ? 'STANDING_WHITEBOARD' : 'MEETING_TABLE',
      arrivalZone: 'ZONE_MEETING',
      arrivalFacing: seat.facing,
      speech: isHost ? `Mời mọi người vào ${topic}!` : 'Đang vào Phòng Họp Trung Tâm.',
      screen: topic,
      movementLabel: 'WALK_TO(ZONE_MEETING)',
      stayDurationMs: 120000,
    });
  }

  pushOfficeChat(
    'SYSTEM',
    '@COO',
    `Triệu tập Ban Lãnh Đạo & Trưởng các Phòng Ban (${attendees.length} nhân sự) về Phòng Họp Trung Tâm (${topic}).`
  );
  broadcast({
    type: 'SYSTEM_EVENT',
    level: 'info',
    message: `@COO triệu tập họp lãnh đạo (${attendees.length} nhân sự) tại Phòng Họp Trung Tâm (${topic}).`,
  });
}

function endMeetingNow() {
  meetingActive = false;
  for (const [role, ag] of agentMap.entries()) {
    if (ag.zone === 'ZONE_MEETING' || ag.status === 'MEETING') {
      sendAgentHome(role, 'Kết thúc họp — quay lại bàn triển khai ngay!');
    }
  }
  broadcastState();
}

function triggerCrisis(issue = 'P0: Production Server Overload!') {
  crisisActive = true;
  meetingActive = false;

  const devOpsDef = AGENTS.find((a) => a.id === '@DevOps')!;
  const devOps = agentMap.get('@DevOps')!;
  devOps.status = 'BLOCKED';
  devOps.animation = 'pointing_screen';
  devOps.screen_display = `🚨 ALERT: ${issue}`;
  devOps.speech_bubble = 'Cảnh báo P0! Tủ Server đang báo đỏ!';
  pushTelemetryLog(devOps);
  pushOfficeChat('ALERT', '@DevOps', `🚨 ${issue} — Cần @CTO & @Dev hỗ trợ gấp!`);

  const responders: AgentRole[] = ['@CTO', '@Dev', '@QA'];
  responders.forEach((r, idx) => {
    const offsetPos = {
      x: devOpsDef.standPos.x + (idx - 1) * 1.0,
      y: 0,
      z: devOpsDef.standPos.z + (idx === 1 ? 0.9 : 0),
    };
    moveAgentTo(r, offsetPos, {
      statusDuringWalk: 'WALKING',
      arrivalStatus: 'REVIEWING',
      arrivalAnimation: 'pointing_screen',
      arrivalLocation: 'DESK_TECH_04',
      arrivalZone: 'ZONE_TECH',
      arrivalFacing: Math.PI,
      speech: r === '@CTO' ? 'Kiểm tra log ngay, rollback nếu cần!' : 'Đang chạy tới bàn @DevOps hỗ trợ!',
      screen: `CRISIS DEBUG: ${issue}`,
      movementLabel: 'WALK_TO(DESK_TECH_04)',
      stayDurationMs: 14000,
    });
  });

  broadcast({
    type: 'SYSTEM_EVENT',
    level: 'crisis',
    message: `🚨 CRISIS_REACTION: ${issue} — @CTO, @Dev, @QA đang chạy sang ZONE_TECH!`,
  });

  setTimeout(() => {
    if (crisisActive) {
      crisisActive = false;
      const dOps = agentMap.get('@DevOps');
      if (dOps) {
        dOps.status = 'WORKING';
        dOps.animation = 'typing';
        dOps.screen_display = devOpsDef.defaultScreen;
        dOps.speech_bubble = 'Sự cố P0 đã khắc phục, Server xanh trở lại!';
      }
      pushOfficeChat('SYSTEM', '@DevOps', '✅ Sự cố P0 đã được xử lý xong, uptime 99.99%.');
      broadcast({
        type: 'SYSTEM_EVENT',
        level: 'success',
        message: '✅ Sự cố P0 đã được đội Kỹ thuật xử lý xong.',
      });
      broadcastState();
    }
  }, 14500);
}

function triggerGardenSocial(role1: AgentRole, role2?: AgentRole) {
  const spot1 = LOUNGE_SPOTS[Math.floor(Math.random() * LOUNGE_SPOTS.length)];
  moveAgentTo(role1, spot1.pos, {
    statusDuringWalk: 'WALKING',
    arrivalStatus: 'IDLE_LOUNGE',
    arrivalAnimation: spot1.animation,
    arrivalLocation: 'SKY_GARDEN',
    arrivalZone: 'ZONE_GARDEN',
    arrivalFacing: spot1.facing,
    speech: spot1.label,
    movementLabel: 'WALK_TO(ZONE_GARDEN)',
    stayDurationMs: 11000,
  });

  if (role2) {
    const spot2 = LOUNGE_SPOTS[(LOUNGE_SPOTS.indexOf(spot1) + 1) % LOUNGE_SPOTS.length];
    moveAgentTo(role2, spot2.pos, {
      statusDuringWalk: 'WALKING',
      arrivalStatus: 'IDLE_LOUNGE',
      arrivalAnimation: 'talking',
      arrivalLocation: 'SKY_GARDEN',
      arrivalZone: 'ZONE_GARDEN',
      arrivalFacing: spot2.facing,
      speech: `Ra Sky Garden uống cà phê cùng ${role1}!`,
      movementLabel: 'WALK_TO(ZONE_GARDEN)',
      stayDurationMs: 11000,
    });
  }
}

// Simulation tick
setInterval(() => {
  const now = Date.now();
  let changed = false;
  const dt = 0.1;
  const speedMultiplier = simSpeed === 5 ? 2.2 : simSpeed === 2 ? 1.5 : 1;
  const speed = 3.6 * speedMultiplier;

  for (const [role, t] of agentMap.entries()) {
    if (t.path.length > 0) {
      const next = t.path[0];
      const dx = next.x - t.position.x;
      const dy = (next.y ?? 0) - (t.position.y ?? 0);
      const dz = next.z - t.position.z;
      const dist = Math.hypot(dx, dy, dz);
      // Smooth express elevator vertical travel speed (5.4 m/s) when riding between Floors 1..4 & Rooftop
      const isElevatorRide = Math.abs(dy) > 0.4 && Math.hypot(dx, dz) < 0.5;
      const stepSpeed = isElevatorRide ? 5.4 * speedMultiplier : speed;
      if (isElevatorRide) {
        t.animation = 'thinking';
        t.facingAngle = 0; // Face panoramic front glass while riding elevator
      } else if (t.animation !== 'walking') {
        t.animation = 'walking';
      }

      if (dist <= stepSpeed * dt) {
        t.position.x = next.x;
        t.position.y = next.y ?? 0;
        t.position.z = next.z;
        t.path.shift();
        if (t.path.length === 0) {
          const pending = pendingActions.get(role);
          pendingActions.delete(role);
          pending?.onArrive?.();
        }
      } else {
        t.position.x += (dx / dist) * stepSpeed * dt;
        t.position.y = (t.position.y ?? 0) + (dy / dist) * stepSpeed * dt;
        t.position.z += (dz / dist) * stepSpeed * dt;
        if (!isElevatorRide && Math.hypot(dx, dz) > 0.05) {
          t.facingAngle = Math.atan2(dx, dz);
        }
      }
      changed = true;
    }

    const retAt = returnTimers.get(role);
    if (retAt && now >= retAt) {
      returnTimers.delete(role);
      if (meetingActive) meetingActive = false;
      sendAgentHome(role);
      changed = true;
    }
  }

  if (changed) {
    broadcast({
      type: 'POSITIONS_TICK',
      agents: Array.from(agentMap.values()),
    });
  }
}, 100);

// Office Clock advancement (5m per tick, scaled by simSpeed)
setInterval(() => {
  officeMinutes = (officeMinutes + 5 * simSpeed) % (24 * 60);
  if (officeMinutes < 8 * 60 + 30 || officeMinutes > 18 * 60) {
    officeMinutes = 9 * 60;
  }
  broadcast({ type: 'CLOCK_TICK', officeTime: formatOfficeTime() });
}, 7500);

function handleAutonomousAction(action: AutonomousActionPayload) {
  if (!autoPilotEnabled) return;
  const now = Date.now();
  const isLocked = (r: AgentRole) => (chairmanLockUntil.get(r) ?? 0) > now;

  if (action.kind === 'STANDUP') {
    if (!meetingActive && !crisisActive) triggerMeeting(action.topic);
    return;
  }
  if (action.kind === 'CRISIS') {
    if (!crisisActive) triggerCrisis(action.issue);
    return;
  }
  if (action.kind === 'DESK_WORK') {
    if (isLocked(action.agent)) return;
    const t = agentMap.get(action.agent);
    if (t) {
      t.speech_bubble = action.speech;
      t.screen_display = action.screen;
      if (action.animation) t.animation = action.animation;
      t.updatedAt = now;
      pushTelemetryLog(t);
      broadcastState();
    }
    return;
  }

  // Multi-floor traffic guardrail: up to 12 agents walking & riding elevators across 4 floors + Rooftop simultaneously
  let activeWalkers = 0;
  for (const ag of agentMap.values()) {
    if (ag.path.length > 0 || ag.status === 'WALKING') activeWalkers++;
  }
  if (activeWalkers >= 12) return;

  if (action.kind === 'GARDEN_BREAK') {
    if (isLocked(action.agent)) return;
    triggerGardenSocial(action.agent);
    return;
  }
  if (action.kind === 'WALK_TO_ZONE') {
    if (isLocked(action.agent)) return;
    moveAgentTo(action.agent, action.targetPos, {
      arrivalStatus: action.status,
      arrivalAnimation: action.animation,
      arrivalLocation: action.location,
      arrivalZone: action.zone,
      speech: action.speech,
      screen: action.screen,
      movementLabel: `WALK_TO(${action.zone})`,
      stayDurationMs: Math.round((action.stayMs ?? 6000) / (simSpeed === 5 ? 2 : 1)),
    });
    return;
  }
  if (action.kind === 'CROSS_DIALOGUE') {
    if (isLocked(action.from) || isLocked(action.to)) return;
    triggerCrossDialogue(action.from, action.to, action.line1, action.line2);
  }
}

function handleBusinessEvent(event: string, payload: Record<string, unknown> = {}) {
  if (event === 'ORDER_CREATED') {
    const cust = String(payload.customerName ?? 'Khách hàng');
    const total = Number(payload.total ?? 0).toLocaleString('vi-VN');
    triggerCrossDialogue(
      '@Sales',
      '@CFO',
      `Chốt đơn ${total}đ cho ${cust}, anh cập nhật sổ quỹ & công nợ nhé!`,
      'Đã ghi nhận sổ quỹ! Em ra kệ kho kiểm xuất hàng luôn nhé.',
      () => {
        const shelf = WAREHOUSE_SPOTS[0];
        moveAgentTo('@Sales', shelf, {
          arrivalStatus: 'WORKING',
          arrivalAnimation: 'pointing_screen',
          arrivalLocation: 'WAREHOUSE_SHELF',
          arrivalZone: 'ZONE_SALES',
          speech: 'Đang xuất hàng từ kệ kho...',
          movementLabel: 'WALK_TO(WAREHOUSE)',
          stayDurationMs: 5000,
        });
      }
    );
    broadcast({
      type: 'SYSTEM_EVENT',
      level: 'success',
      message: `💰 Đơn mới (${total}đ - ${cust}): @Sales đang sang báo @CFO & kiểm kho!`,
    });
  } else if (event === 'STOCK_CHECK') {
    const shelf = WAREHOUSE_SPOTS[Math.floor(Math.random() * WAREHOUSE_SPOTS.length)];
    moveAgentTo('@Sales', shelf, {
      arrivalStatus: 'WORKING',
      arrivalAnimation: 'pointing_screen',
      arrivalLocation: 'WAREHOUSE_SHELF',
      arrivalZone: 'ZONE_SALES',
      speech: 'Đang kiểm kho 3D & đối chiếu tồn...',
      movementLabel: 'WALK_TO(WAREHOUSE)',
      stayDurationMs: 8000,
    });
    pushOfficeChat('SYSTEM', '@Sales', '🔍 Bắt đầu kiểm kê tồn kho tại ZONE_SALES.');
  } else if (event === 'REMARKETING_TRIGGERED') {
    triggerCrossDialogue(
      '@CS',
      '@CMO',
      'Có khách hỏi giá nhưng chưa chốt, nhờ @CMO chạy Remarketing!',
      'Ok @CS, tôi tạo ngay chiến dịch ưu đãi & ảnh AI Banner!'
    );
  }
}

function handleChairmanCommand(rawText: string, targetAgent?: AgentRole) {
  const text = rawText.trim();
  if (!text) return;

  pushOfficeChat('CHAIRMAN', 'Chairman', text, targetAgent);

  // Lock Chairman priority for 20s on target/mentioned agents
  const lockAt = Date.now() + 20000;
  if (targetAgent) chairmanLockUntil.set(targetAgent, lockAt);
  const rawMentions = text.match(/@\w+/g) as AgentRole[] | null;
  if (rawMentions) {
    for (const m of rawMentions) chairmanLockUntil.set(m, lockAt);
  }

  if (text.startsWith('/endmeeting') || text.startsWith('/dismiss')) {
    endMeetingNow();
    return;
  }
  if (text.startsWith('/standup') || text.startsWith('/meeting')) {
    triggerMeeting(text.replace(/^\/(standup|meeting)\s*/, '') || 'Daily Standup Tập Đoàn');
    return;
  }
  if (text.startsWith('/brief')) {
    const done = kanbanTasks.filter((t) => t.status === 'DONE').length;
    const active = kanbanTasks.filter((t) => t.status === 'IN_PROGRESS').length;
    broadcast({
      type: 'SYSTEM_EVENT',
      level: 'info',
      message: `📋 BRIEF TỪ @COO: ${done} task đã xong, ${active} task đang chạy. ${AGENTS.length}/${AGENTS.length} nhân sự hoạt động ổn định!`,
    });
    pushOfficeChat('SYSTEM', '@COO', `Brief nhanh Chairman: ${done} task DONE, ${active} task IN_PROGRESS.`);
    return;
  }
  if (text.startsWith('/crisis')) {
    triggerCrisis(text.replace(/^\/crisis\s*/, '') || 'P0: Production Server Overload!');
    return;
  }
  if (text.startsWith('/reset') || text.startsWith('/resume')) {
    meetingActive = false;
    crisisActive = false;
    for (const def of AGENTS) sendAgentHome(def.id, 'Đã nhận lệnh Chairman, quay lại bàn!');
    broadcast({ type: 'SYSTEM_EVENT', level: 'info', message: `🔄 Tất cả ${AGENTS.length} nhân sự đã quay về bàn.` });
    return;
  }
  if (text.startsWith('/lounge')) {
    const matches = text.match(/@\w+/g);
    triggerGardenSocial((matches?.[0] as AgentRole) || '@Dev');
    return;
  }

  // Parse "@AgentA bảo @AgentB làm [việc]" or "/handoff @A @B"
  const mentions = text.match(/@\w+/g);
  if (mentions && mentions.length >= 2) {
    const a = mentions[0] as AgentRole;
    const b = mentions[1] as AgentRole;
    triggerCrossDialogue(
      a,
      b,
      `Chairman chỉ đạo: "${text}"`,
      `Rõ rồi ${a}, mình bắt đầu xử lý ngay!`
    );
    return;
  }

  const mentioned = (mentions?.[0] as AgentRole | undefined) || targetAgent || '@CEO';
  const ag = agentMap.get(mentioned);
  if (ag) {
    ag.speech_bubble = `Rõ thưa Chairman! Đang xử lý ngay.`;
    ag.currentTask = text;
    ag.screen_display = `Chairman Task: ${text}`;
    ag.updatedAt = Date.now();
    pushTelemetryLog(ag);

    kanbanTasks.unshift({
      id: `T-${Math.floor(200 + Math.random() * 800)}`,
      title: text,
      assignee: mentioned,
      status: 'IN_PROGRESS',
      priority: 'P1',
    });
    if (kanbanTasks.length > 12) kanbanTasks.pop();

    broadcast({
      type: 'AGENT_REPLY',
      agent: mentioned,
      message: `Đã tiếp nhận chỉ đạo từ Chairman: "${text}". Đã cập nhật lên màn hình làm việc!`,
    });
    broadcastState();
  }
}

function broadcastPlayers() {
  broadcast({
    type: 'PLAYERS_SYNC',
    players: Array.from(humanPlayers.values()),
  });
}

wss.on('connection', (ws) => {
  ws.send(
    JSON.stringify({
      type: 'STATE_SYNC',
      agents: Array.from(agentMap.values()),
      kanban: kanbanTasks,
      telemetryLogs: telemetryLogs.slice(0, 20),
      officeChat: officeChat.slice(0, 40),
      crisisActive,
      meetingActive,
      officeTime: formatOfficeTime(),
    })
  );
  ws.send(JSON.stringify({ type: 'PLAYERS_SYNC', players: Array.from(humanPlayers.values()) }));

  ws.on('close', () => {
    if (humanPlayers.has(ws)) {
      humanPlayers.delete(ws);
      broadcastPlayers();
    }
  });

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'COMMAND') {
        handleChairmanCommand(msg.text, msg.targetAgent);
      } else if (msg.type === 'BUSINESS_EVENT') {
        handleBusinessEvent(msg.event, msg.payload);
      } else if (msg.type === 'AUTONOMOUS_ACTION') {
        handleAutonomousAction(msg.action as AutonomousActionPayload);
      } else if (msg.type === 'SET_AUTOPILOT') {
        autoPilotEnabled = Boolean(msg.enabled);
      } else if (msg.type === 'SET_SIM_SPEED') {
        if (msg.speed === 1 || msg.speed === 2 || msg.speed === 5) {
          simSpeed = msg.speed;
        }
      } else if (msg.type === 'KANBAN_MOVE') {
        const task = kanbanTasks.find((t) => t.id === msg.taskId);
        if (task) {
          task.status = msg.status;
          broadcastState();
        }
      } else if (msg.type === 'KANBAN_CREATE') {
        kanbanTasks.unshift({
          id: `T-${Math.floor(200 + Math.random() * 800)}`,
          title: String(msg.title),
          assignee: msg.assignee as AgentRole,
          status: msg.status ?? 'BACKLOG',
          priority: msg.priority ?? 'P1',
        });
        if (kanbanTasks.length > 15) kanbanTasks.pop();
        broadcastState();
      } else if (msg.type === 'ASSIGN_TASK') {
        const role = msg.role as AgentRole;
        const title = String(msg.title ?? '').trim();
        const priority = msg.priority === 'P0' || msg.priority === 'P2' ? msg.priority : 'P1';
        if (title) {
          const taskId = `T-${Math.floor(200 + Math.random() * 800)}`;
          kanbanTasks.unshift({ id: taskId, title, assignee: role, status: 'IN_PROGRESS', priority });
          if (kanbanTasks.length > 15) kanbanTasks.pop();

          const speech = `Đã nhận việc: ${title}!`;
          pushOfficeChat('CHAIRMAN', 'Chairman', `Giao việc [${priority}] ${taskId}: ${title}`, role);
          pushOfficeChat('DIALOGUE', role, speech, 'Chairman');

          const def = AGENTS.find((a) => a.id === role);
          const t = agentMap.get(role);
          if (def && t) {
            chairmanLockUntil.set(role, Date.now() + 20000);
            returnTimers.delete(role);
            pendingActions.delete(role);
            const atDesk =
              Math.hypot(t.position.x - def.chairPos.x, t.position.z - def.chairPos.z) < 0.4 &&
              Math.abs((t.position.y ?? 0) - (def.chairPos.y ?? 0)) < 0.5;
            if (atDesk) {
              t.path = [];
              t.status = 'WORKING';
              t.animation = 'typing';
              t.location = def.deskId;
              t.zone = def.zone;
              t.movement = 'STAY';
              t.talkingTo = null;
              t.facingAngle = def.facingAngle;
              t.speech_bubble = speech;
              t.screen_display = `📌 ${taskId}: ${title}`;
              t.currentTask = title;
              t.updatedAt = Date.now();
              pushTelemetryLog(t);
            } else {
              t.currentTask = title;
              moveAgentTo(role, def.chairPos, {
                arrivalStatus: 'WORKING',
                arrivalAnimation: 'typing',
                arrivalLocation: def.deskId,
                arrivalZone: def.zone,
                arrivalFacing: def.facingAngle,
                speech,
                screen: `📌 ${taskId}: ${title}`,
                movementLabel: `WALK_TO(${def.deskId})`,
              });
            }
          }
          broadcastState();
        }
      } else if (msg.type === 'PLAYER_JOIN') {
        const pid = String(msg.id || `P-${Date.now().toString().slice(-4)}`);
        const color = PLAYER_COLORS[humanPlayers.size % PLAYER_COLORS.length];
        humanPlayers.set(ws, {
          id: pid,
          name: String(msg.name || 'Thành viên').slice(0, 32),
          role: String(msg.role || 'Member').slice(0, 24),
          color,
          position: msg.position || { x: (Math.random() - 0.5) * 4, y: 0, z: 14 },
          facingAngle: Number(msg.facingAngle || 0),
          voiceRoom: null,
          screenSharing: false,
          updatedAt: Date.now(),
        });
        broadcastPlayers();
      } else if (msg.type === 'PLAYER_MOVE') {
        const p = humanPlayers.get(ws);
        if (p && msg.position) {
          p.position = {
            x: Number(msg.position.x || 0),
            y: Number(msg.position.y || 0),
            z: Number(msg.position.z || 0),
          };
          p.facingAngle = Number(msg.facingAngle ?? p.facingAngle);
          p.updatedAt = Date.now();
          broadcastPlayers();
        }
      } else if (msg.type === 'VOICE_STATE') {
        const p = humanPlayers.get(ws);
        if (p) {
          p.voiceRoom = msg.voiceRoom ? String(msg.voiceRoom) : null;
          p.screenSharing = Boolean(msg.screenSharing);
          p.updatedAt = Date.now();
          broadcastPlayers();
        }
      } else if (msg.type === 'WEBRTC_SIGNAL' && msg.targetPlayerId) {
        const sender = humanPlayers.get(ws);
        for (const [peerWs, peer] of humanPlayers.entries()) {
          if (peer.id === msg.targetPlayerId && peerWs.readyState === WebSocket.OPEN) {
            peerWs.send(
              JSON.stringify({
                type: 'WEBRTC_SIGNAL',
                fromPlayerId: sender?.id,
                signal: msg.signal,
              })
            );
          }
        }
      } else if (msg.type === 'KANBAN_ASSIGN') {
        const task = kanbanTasks.find((t) => t.id === msg.taskId);
        if (task) {
          task.assignee = msg.assignee as AgentRole;
          if (msg.status) task.status = msg.status;
          broadcastState();
        }
      }
    } catch {
      // Ignore
    }
  });
});

server.listen(PORT, () => {
  console.log(`[CLAW3D Enterprise HQ] WebSocket & API server running at http://localhost:${PORT}`);
});
