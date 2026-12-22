export const FLOOR_HEIGHT = 4.4;
export const TOTAL_FLOORS = 4;

export type ZoneId =
  | 'ZONE_EXEC'
  | 'ZONE_MEETING'
  | 'ZONE_MARKETING'
  | 'ZONE_TECH'
  | 'ZONE_SALES'
  | 'ZONE_CRM'
  | 'ZONE_FINANCE'
  | 'ZONE_HR'
  | 'ZONE_GARDEN'
  // Floor 2 (Y = 4.4)
  | 'ZONE_AI_LAB'
  | 'ZONE_ACADEMY'
  // Floor 3 (Y = 8.8)
  | 'ZONE_CLOUD_NOC'
  | 'ZONE_MEDIA_HUB'
  // Floor 4 (Y = 13.2)
  | 'ZONE_BOARDROOM'
  | 'ZONE_SKY_VIP';

export type LightingMode = 'DAY' | 'SUNSET' | 'NIGHT';

export type AgentStatus =
  | 'WORKING'
  | 'WALKING'
  | 'MEETING'
  | 'HANDOFF'
  | 'REVIEWING'
  | 'IDLE_LOUNGE'
  | 'BLOCKED';

export type AgentAnimation =
  | 'typing'
  | 'walking'
  | 'talking'
  | 'presenting'
  | 'pointing_screen'
  | 'drinking_coffee'
  | 'thinking'
  | 'celebrate';

export type AgentMood = 'Hào hứng' | 'Tập trung' | 'Căng thẳng' | 'Mệt mỏi';

export type AgentRole =
  | '@CEO'
  | '@COO'
  | '@Secretary'
  | '@PM'
  | '@Designer'
  | '@CTO'
  | '@Dev'
  | '@QA'
  | '@DevOps'
  | '@Frontend'
  | '@Backend'
  | '@AI_Eng'
  | '@SecOps'
  | '@CMO'
  | '@VideoEditor'
  | '@Content'
  | '@Sales'
  | '@Sales_B2B'
  | '@Sales_Online'
  | '@Warehouse'
  | '@CS'
  | '@CS_VIP'
  | '@Telesale'
  | '@CFO'
  | '@Accountant'
  | '@HR'
  | '@Recruiter'
  | '@Legal'
  // Floor 2 — AI Lab & Academy (11)
  | '@AI_Lead'
  | '@DataSci'
  | '@ML_Ops'
  | '@PromptEng'
  | '@NLP_Eng'
  | '@Vision_AI'
  | '@Trainer'
  | '@Partner_Mgr'
  | '@Mentor_AI'
  | '@Curriculum'
  | '@Alliance'
  // Floor 3 — Cloud NOC & Media Hub (11)
  | '@CloudArch'
  | '@NOC_Ops'
  | '@NetSec'
  | '@SRE_Lead'
  | '@DBA_Admin'
  | '@Livestreamer'
  | '@PodcastHost'
  | '@Cameraman'
  | '@SoundEng'
  | '@LightingDir'
  | '@SocialLive'
  // Floor 4 — Boardroom & Sky VIP (10)
  | '@InvestorRel'
  | '@StrategyDir'
  | '@ChiefAdvisor'
  | '@Fund_Mgr'
  | '@BoardSec'
  | '@VIP_Concierge'
  | '@GlobalBiz'
  | '@SkyHost'
  | '@LuxuryCRM'
  | '@ExportMgr';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ZoneDefinition {
  id: ZoneId;
  name: string;
  subtitle: string;
  color: string;
  floor?: 1 | 2 | 3 | 4;
  moduleKey?: 'SALES' | 'CRM' | 'MARKETING' | 'FINANCE' | 'HR' | 'TECH';
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  center: Vec3;
  cameraPos: Vec3;
  floorStyle: 'wood' | 'carpet' | 'tile' | 'deck' | 'tech';
  isGlass?: boolean;
}

export interface CustomZoneDefinition {
  id: string;
  name: string;
  subtitle: string;
  color: string;
  center: Vec3;
  agentName: string;
  placement?: 'NORTH' | 'WING_EAST' | 'WING_WEST' | 'FLOOR_2';
}

export interface AgentDefinition {
  id: AgentRole;
  name: string;
  title: string;
  department: 'EXEC' | 'PRODUCT' | 'TECH' | 'GROWTH' | 'BACKOFFICE';
  zone: ZoneId;
  floor?: 1 | 2 | 3 | 4;
  deskId: string;
  deskPos: Vec3;
  chairPos: Vec3;
  standPos: Vec3;
  facingAngle: number;
  defaultScreen: string;
  screenDetail: string[];
  appearance: {
    shirtColor: string;
    pantsColor: string;
    skinColor: string;
    hairColor: string;
    accessory:
      | 'suit'
      | 'tablet'
      | 'headset'
      | 'polo'
      | 'headphones'
      | 'hoodie'
      | 'coffee'
      | 'glasses'
      | 'bomber'
      | 'blazer'
      | 'tie';
    monitors: 1 | 2 | 3 | 'vertical';
  };
  bio: string;
}

export interface AgentTelemetry {
  agent: AgentRole;
  status: AgentStatus;
  location: string;
  zone: ZoneId;
  movement: string;
  animation: AgentAnimation;
  screen_display: string;
  speech_bubble: string;
  talkingTo?: AgentRole | null;
  position: Vec3;
  targetPosition: Vec3;
  path: Vec3[];
  facingAngle: number;
  currentTask: string;
  updatedAt: number;
}

export interface KanbanTask {
  id: string;
  title: string;
  assignee: AgentRole;
  status: 'BACKLOG' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';
  priority: 'P0' | 'P1' | 'P2';
  deadline?: string;
  overdue?: boolean;
  unassigned?: boolean;
}

export interface ApprovalRequest {
  id: string;
  proposer: AgentRole;
  category: 'RESTOCK_BULK' | 'ADS_BUDGET' | 'DEEP_DISCOUNT' | 'PROD_DEPLOY';
  title: string;
  description: string;
  amount?: number;
  payload?: Record<string, unknown>;
  createdAt: string;
}

export type AutonomousActionPayload =
  | {
      kind: 'CROSS_DIALOGUE';
      from: AgentRole;
      to: AgentRole;
      line1: string;
      line2: string;
      screen?: string;
    }
  | {
      kind: 'WALK_TO_ZONE';
      agent: AgentRole;
      targetPos: Vec3;
      location: string;
      zone: ZoneId;
      animation: AgentAnimation;
      status: AgentStatus;
      speech: string;
      screen?: string;
      stayMs?: number;
    }
  | {
      kind: 'DESK_WORK';
      agent: AgentRole;
      speech: string;
      screen: string;
      animation?: AgentAnimation;
    }
  | {
      kind: 'GARDEN_BREAK';
      agent: AgentRole;
    }
  | {
      kind: 'STANDUP';
      topic: string;
    }
  | {
      kind: 'CRISIS';
      issue: string;
    };

export interface WallSegment {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  isGlass?: boolean;
}

export interface OfficeChatMessage {
  id: string;
  category: 'DIALOGUE' | 'ALERT' | 'CHAIRMAN' | 'SYSTEM';
  sender: string;
  target?: string;
  text: string;
  time: string;
  actionType?: 'OPEN_DAILY_REPORT';
}

export const OFFICE_BOUNDS = {
  minX: -33,
  maxX: 33,
  minZ: -21,
  maxZ: 21,
};

export const ZONES: Record<ZoneId, ZoneDefinition> = {
  ZONE_EXEC: {
    id: 'ZONE_EXEC',
    name: 'Phòng Chủ Tịch & Điều Hành',
    subtitle: 'Executive Glass Suite & VIP KPI',
    color: '#F59E0B',
    moduleKey: 'HR',
    bounds: { minX: -32, maxX: -17, minZ: -20, maxZ: -3.5 },
    center: { x: -24.5, y: 0, z: -11.5 },
    cameraPos: { x: -24.5, y: 14, z: 3 },
    floorStyle: 'wood',
    isGlass: true,
  },
  ZONE_MEETING: {
    id: 'ZONE_MEETING',
    name: 'Phòng Họp Trung Tâm',
    subtitle: '20-Seat Conference & Standup',
    color: '#6366F1',
    bounds: { minX: -16, maxX: 0, minZ: -20, maxZ: -3.5 },
    center: { x: -8, y: 0, z: -11.5 },
    cameraPos: { x: -8, y: 15, z: 4 },
    floorStyle: 'carpet',
    isGlass: true,
  },
  ZONE_MARKETING: {
    id: 'ZONE_MARKETING',
    name: 'Phòng Marketing & Studio AI',
    subtitle: 'Content, AI Studio & Research',
    color: '#EC4899',
    moduleKey: 'MARKETING',
    bounds: { minX: 1, maxX: 16, minZ: -20, maxZ: -3.5 },
    center: { x: 8.5, y: 0, z: -11.5 },
    cameraPos: { x: 8.5, y: 14, z: 3 },
    floorStyle: 'wood',
  },
  ZONE_GARDEN: {
    id: 'ZONE_GARDEN',
    name: 'Sân Vườn & Pantry Xanh',
    subtitle: 'Sky Garden, Koi Pond & Espresso',
    color: '#22c55e',
    bounds: { minX: 17, maxX: 32, minZ: -20, maxZ: 3 },
    center: { x: 24.5, y: 0, z: -8.5 },
    cameraPos: { x: 24.5, y: 14, z: 8 },
    floorStyle: 'deck',
    isGlass: true,
  },
  ZONE_TECH: {
    id: 'ZONE_TECH',
    name: 'Phòng Kỹ Thuật',
    subtitle: '3-Screen Dev Hub & Server Rack',
    color: '#06b6d4',
    moduleKey: 'TECH',
    bounds: { minX: -32, maxX: -16, minZ: 3.5, maxZ: 20 },
    center: { x: -24, y: 0, z: 11.5 },
    cameraPos: { x: -24, y: 15, z: 27 },
    floorStyle: 'tech',
  },
  ZONE_SALES: {
    id: 'ZONE_SALES',
    name: 'Phòng Bán Hàng & Kho Vận',
    subtitle: 'POS Counter & Live 3D Warehouse',
    color: '#10b981',
    moduleKey: 'SALES',
    bounds: { minX: -15, maxX: -1, minZ: 3.5, maxZ: 20 },
    center: { x: -8, y: 0, z: 11.5 },
    cameraPos: { x: -8, y: 15, z: 27 },
    floorStyle: 'tile',
  },
  ZONE_CRM: {
    id: 'ZONE_CRM',
    name: 'Phòng Khách Hàng & CSKH',
    subtitle: 'Omnichannel Inbox & CRM Pipeline',
    color: '#3b82f6',
    moduleKey: 'CRM',
    bounds: { minX: 0, maxX: 12, minZ: 3.5, maxZ: 20 },
    center: { x: 6, y: 0, z: 11.5 },
    cameraPos: { x: 6, y: 14, z: 27 },
    floorStyle: 'wood',
  },
  ZONE_FINANCE: {
    id: 'ZONE_FINANCE',
    name: 'Phòng Tài Chính & Báo Cáo',
    subtitle: 'Cashflow, P&L & Công nợ',
    color: '#8B5CF6',
    moduleKey: 'FINANCE',
    bounds: { minX: 13, maxX: 23, minZ: 3.5, maxZ: 20 },
    center: { x: 18, y: 0, z: 11.5 },
    cameraPos: { x: 18, y: 14, z: 26 },
    floorStyle: 'carpet',
  },
  ZONE_HR: {
    id: 'ZONE_HR',
    name: 'Phòng Nhân Sự & Việc',
    subtitle: 'Attendance, Payroll & Kanban',
    color: '#F97316',
    floor: 1,
    moduleKey: 'HR',
    bounds: { minX: 24, maxX: 32, minZ: 3.5, maxZ: 20 },
    center: { x: 28, y: 0, z: 11.5 },
    cameraPos: { x: 28, y: 14, z: 26 },
    floorStyle: 'wood',
  },
  // ==================== FLOOR 2 (Y = 4.4) ====================
  ZONE_AI_LAB: {
    id: 'ZONE_AI_LAB',
    name: 'Tầng 2 · Phòng R&D & AI Lab',
    subtitle: 'Quantum AI Research & Data Science',
    color: '#06b6d4',
    floor: 2,
    moduleKey: 'TECH',
    bounds: { minX: -29, maxX: -3, minZ: -17, maxZ: 17 },
    center: { x: -16, y: 4.4, z: 0 },
    cameraPos: { x: -16, y: 17, z: 24 },
    floorStyle: 'tech',
    isGlass: true,
  },
  ZONE_ACADEMY: {
    id: 'ZONE_ACADEMY',
    name: 'Tầng 2 · Trung Tâm Đào Tạo & Hợp Tác',
    subtitle: 'Enterprise Academy & Strategic Partners',
    color: '#10b981',
    floor: 2,
    moduleKey: 'HR',
    bounds: { minX: 3, maxX: 29, minZ: -17, maxZ: 17 },
    center: { x: 16, y: 4.4, z: 0 },
    cameraPos: { x: 16, y: 17, z: 24 },
    floorStyle: 'wood',
    isGlass: true,
  },
  // ==================== FLOOR 3 (Y = 8.8) ====================
  ZONE_CLOUD_NOC: {
    id: 'ZONE_CLOUD_NOC',
    name: 'Tầng 3 · Trung Tâm Cloud & NOC 24/7',
    subtitle: 'Global Infrastructure & Zero-Downtime Ops',
    color: '#6366f1',
    floor: 3,
    moduleKey: 'TECH',
    bounds: { minX: -29, maxX: -3, minZ: -17, maxZ: 17 },
    center: { x: -16, y: 8.8, z: 0 },
    cameraPos: { x: -16, y: 21.5, z: 24 },
    floorStyle: 'tech',
    isGlass: true,
  },
  ZONE_MEDIA_HUB: {
    id: 'ZONE_MEDIA_HUB',
    name: 'Tầng 3 · Phòng Livestream & Media Hub',
    subtitle: 'Multi-Channel Livestream & Podcast Studio',
    color: '#f43f5e',
    floor: 3,
    moduleKey: 'MARKETING',
    bounds: { minX: 3, maxX: 29, minZ: -17, maxZ: 17 },
    center: { x: 16, y: 8.8, z: 0 },
    cameraPos: { x: 16, y: 21.5, z: 24 },
    floorStyle: 'wood',
    isGlass: true,
  },
  // ==================== FLOOR 4 (Y = 13.2) ====================
  ZONE_BOARDROOM: {
    id: 'ZONE_BOARDROOM',
    name: 'Tầng 4 · Hội Đồng Quản Trị & Đầu Tư',
    subtitle: 'Boardroom, Investor Relations & Strategy',
    color: '#f59e0b',
    floor: 4,
    moduleKey: 'FINANCE',
    bounds: { minX: -29, maxX: -3, minZ: -17, maxZ: 17 },
    center: { x: -16, y: 13.2, z: 0 },
    cameraPos: { x: -16, y: 26, z: 24 },
    floorStyle: 'carpet',
    isGlass: true,
  },
  ZONE_SKY_VIP: {
    id: 'ZONE_SKY_VIP',
    name: 'Tầng 4 · Sky Observatory & Tiếp Khách VIP',
    subtitle: 'Panoramic Sky Lounge & Global Deal Desk',
    color: '#ec4899',
    floor: 4,
    moduleKey: 'SALES',
    bounds: { minX: 3, maxX: 29, minZ: -17, maxZ: 17 },
    center: { x: 16, y: 13.2, z: 0 },
    cameraPos: { x: 16, y: 26, z: 24 },
    floorStyle: 'deck',
    isGlass: true,
  },
};

// Perimeter glass walls & internal partitions with doorway openings along central corridor (Z = -3.5 to +3.5)
export const OFFICE_WALLS: WallSegment[] = [
  // Floor-to-ceiling perimeter glass walls (South facade split cleanly at X = -3.5..+3.5 for Automatic Sliding Lobby Doors!)
  { x: 0, z: -20.2, w: 64.4, d: 0.3, h: 3.6, isGlass: true },
  { x: -17.85, z: 20.2, w: 28.7, d: 0.3, h: 3.6, isGlass: true },
  { x: 17.85, z: 20.2, w: 28.7, d: 0.3, h: 3.6, isGlass: true },
  { x: -32.2, z: 0, w: 0.3, d: 40.4, h: 3.6, isGlass: true },
  { x: 32.2, z: 0, w: 0.3, d: 40.4, h: 3.6, isGlass: true },

  // North corridor walls (Z = -3.5) with doorways
  // ZONE_EXEC (-32 to -17), door at -25..-22
  { x: -28.5, z: -3.5, w: 7, d: 0.25, h: 3.0, isGlass: true },
  { x: -19.5, z: -3.5, w: 5, d: 0.25, h: 3.0, isGlass: true },
  // ZONE_MEETING (-16 to 0), door at -9..-6
  { x: -12.5, z: -3.5, w: 7, d: 0.25, h: 3.0, isGlass: true },
  { x: -3, z: -3.5, w: 6, d: 0.25, h: 3.0, isGlass: true },
  // ZONE_MARKETING (1 to 16), door at 7..10
  { x: 4, z: -3.5, w: 6, d: 0.25, h: 3.0 },
  { x: 13, z: -3.5, w: 6, d: 0.25, h: 3.0 },

  // North dividers
  { x: -16.5, z: -11.75, w: 0.25, d: 16.5, h: 3.0, isGlass: true },
  { x: 0.5, z: -11.75, w: 0.25, d: 16.5, h: 3.0, isGlass: true },
  { x: 16.5, z: -11.75, w: 0.25, d: 16.5, h: 3.0, isGlass: true },

  // South corridor walls (Z = +3.5) with doorways
  // ZONE_TECH (-32 to -16), door at -25..-22
  { x: -28.5, z: 3.5, w: 7, d: 0.25, h: 2.8 },
  { x: -19, z: 3.5, w: 6, d: 0.25, h: 2.8 },
  // ZONE_SALES (-15 to -1), door at -9..-6
  { x: -12, z: 3.5, w: 6, d: 0.25, h: 2.8 },
  { x: -3.5, z: 3.5, w: 5, d: 0.25, h: 2.8 },
  // ZONE_CRM (0 to 12), door at 5..8
  { x: 2.5, z: 3.5, w: 5, d: 0.25, h: 2.8 },
  { x: 10, z: 3.5, w: 4, d: 0.25, h: 2.8 },
  // ZONE_FINANCE (13 to 23), door at 17..20
  { x: 15, z: 3.5, w: 4, d: 0.25, h: 2.8 },
  { x: 21.5, z: 3.5, w: 3, d: 0.25, h: 2.8 },
  // ZONE_HR (24 to 32), door at 26..29
  { x: 25, z: 3.5, w: 2, d: 0.25, h: 2.8 },
  { x: 30.5, z: 3.5, w: 3, d: 0.25, h: 2.8 },

  // South dividers
  { x: -15.5, z: 11.75, w: 0.25, d: 16.5, h: 2.8 },
  { x: -0.5, z: 11.75, w: 0.25, d: 16.5, h: 2.8 },
  { x: 12.5, z: 11.75, w: 0.25, d: 16.5, h: 2.8 },
  { x: 23.5, z: 11.75, w: 0.25, d: 16.5, h: 2.8 },
];

export const AGENTS: AgentDefinition[] = [
  // ZONE_EXEC
  {
    id: '@CEO',
    name: 'Alex Trần',
    title: 'Chủ Tịch / CEO',
    department: 'EXEC',
    zone: 'ZONE_EXEC',
    deskId: 'DESK_EXEC_01',
    deskPos: { x: -27.5, y: 0, z: -15.5 },
    chairPos: { x: -27.5, y: 0, z: -16.8 },
    standPos: { x: -25.4, y: 0, z: -15.5 },
    facingAngle: 0,
    defaultScreen: 'Enterprise OKR & Revenue Dashboard',
    screenDetail: [
      'Doanh thu tháng: 1.48 tỷ VNĐ (+24%)',
      'Active Business OS Modules: 6/6 Online',
      'Trạng thái tập đoàn: Tăng trưởng ổn định',
      'Mục tiêu Q4: Mở rộng quy mô đa chi nhánh',
    ],
    appearance: {
      shirtColor: '#1e293b',
      pantsColor: '#0f172a',
      skinColor: '#f1c27d',
      hairColor: '#1e1b18',
      accessory: 'suit',
      monitors: 3,
    },
    bio: 'Chốt chiến lược tập đoàn, tiếp nhận chỉ đạo từ Chairman, điều hành liên phòng ban.',
  },
  {
    id: '@COO',
    name: 'Minh Khôi',
    title: 'Giám Đốc Vận Hành / Bot Trưởng',
    department: 'EXEC',
    zone: 'ZONE_EXEC',
    deskId: 'DESK_EXEC_02',
    deskPos: { x: -21.5, y: 0, z: -15.5 },
    chairPos: { x: -21.5, y: 0, z: -16.8 },
    standPos: { x: -23.6, y: 0, z: -15.5 },
    facingAngle: 0,
    defaultScreen: 'Executive Summary & Ops Control',
    screenDetail: [
      'Bot Trưởng: Giám sát 6 phân hệ Business OS',
      'Tồn kho cảnh báo: 2 SKU sắp hết hàng',
      'Hiệu suất đội ngũ: 96% đúng deadline',
      'Sẵn sàng triệu tập Standup 20 ghế',
    ],
    appearance: {
      shirtColor: '#e2e8f0',
      pantsColor: '#334155',
      skinColor: '#e0ac69',
      hairColor: '#27272a',
      accessory: 'tablet',
      monitors: 2,
    },
    bio: 'Trợ lý điều hành cấp cao đọc dữ liệu toàn công ty, tóm tắt báo cáo và phân việc tự động.',
  },
  {
    id: '@Secretary',
    name: 'Linh Chi',
    title: 'Thư Ký Điều Hành',
    department: 'EXEC',
    zone: 'ZONE_EXEC',
    deskId: 'DESK_RECEPTION',
    deskPos: { x: -24.5, y: 0, z: -8.5 },
    chairPos: { x: -24.5, y: 0, z: -9.8 },
    standPos: { x: -22.5, y: 0, z: -8.5 },
    facingAngle: 0,
    defaultScreen: 'Lịch Họp & Biên Bản Tập Đoàn',
    screenDetail: [
      '09:15 - Daily Standup toàn tập đoàn',
      '14:00 - Review Doanh số & Kho vận',
      '17:30 - Báo cáo tổng kết gửi Chairman',
      'Action Items: Đã đồng bộ Kanban',
    ],
    appearance: {
      shirtColor: '#f8fafc',
      pantsColor: '#1e293b',
      skinColor: '#ffdbac',
      hairColor: '#3f2e21',
      accessory: 'headset',
      monitors: 2,
    },
    bio: 'Ghi biên bản họp, đi theo @CEO trong các cuộc họp lớn và tổng hợp báo cáo cuối ngày.',
  },

  // ZONE_MARKETING (5 desks: @CMO, @Designer, @PM, @Content, @VideoEditor — >=1.2m aisles, clear of Studio at x=13.8,z=-15.6)
  {
    id: '@CMO',
    name: 'Gia Hân',
    title: 'Giám Đốc Marketing',
    department: 'GROWTH',
    zone: 'ZONE_MARKETING',
    deskId: 'DESK_MKT_01',
    deskPos: { x: 4.0, y: 0, z: -15.5 },
    chairPos: { x: 4.0, y: 0, z: -16.65 },
    standPos: { x: 5.8, y: 0, z: -15.5 },
    facingAngle: 0,
    defaultScreen: 'AI Marketing & Campaign Analytics',
    screenDetail: [
      'Chiến dịch Viral: +18.5K Reach hôm nay',
      'AI Research: Khung giờ vàng 20:00 - 21:30',
      'Remarketing: Đã lên kịch bản 5 khách cũ',
      'ROAS hiện tại: 4.6x',
    ],
    appearance: {
      shirtColor: '#f43f5e',
      pantsColor: '#0f172a',
      skinColor: '#ffdbac',
      hairColor: '#78350f',
      accessory: 'blazer',
      monitors: 2,
    },
    bio: 'Viết bài quảng cáo, kịch bản video ngắn, AI Research và chiến dịch Remarketing.',
  },
  {
    id: '@Designer',
    name: 'Thảo Vy',
    title: 'Creative & AI Studio Lead',
    department: 'PRODUCT',
    zone: 'ZONE_MARKETING',
    deskId: 'DESK_MKT_02',
    deskPos: { x: 8.2, y: 0, z: -15.5 },
    chairPos: { x: 8.2, y: 0, z: -16.65 },
    standPos: { x: 6.4, y: 0, z: -15.5 },
    facingAngle: 0,
    defaultScreen: 'Ảnh AI Banner & Figma Studio',
    screenDetail: [
      'AI Image Gen: Banner Flash Sale Q4 Ready',
      'Carousel Social: 8 slides đã xuất PNG',
      'Studio Chụp Sản Phẩm: Lighting Preset #3',
      'Design System: Glass Enterprise v3.0',
    ],
    appearance: {
      shirtColor: '#db2777',
      pantsColor: '#1e293b',
      skinColor: '#ffdbac',
      hairColor: '#4c1d95',
      accessory: 'headphones',
      monitors: 2,
    },
    bio: 'Tạo ảnh AI sản phẩm, banner quảng cáo, thiết kế UI/UX cho toàn hệ thống.',
  },
  {
    id: '@PM',
    name: 'Hải Đăng',
    title: 'Product & Growth Manager',
    department: 'PRODUCT',
    zone: 'ZONE_MARKETING',
    deskId: 'DESK_MKT_03',
    deskPos: { x: 4.0, y: 0, z: -9.8 },
    chairPos: { x: 4.0, y: 0, z: -10.95 },
    standPos: { x: 5.8, y: 0, z: -9.8 },
    facingAngle: 0,
    defaultScreen: 'Roadmap Sản Phẩm & Lịch Đăng Bài',
    screenDetail: [
      'Product Launch: Combo Enterprise HQ',
      'Lịch đăng bài tuần: 14/14 bài đã duyệt',
      'Feedback khách hàng từ @CS: Đang ưu tiên',
      'Backlog Sprint: 8 tính năng mới',
    ],
    appearance: {
      shirtColor: '#0284c7',
      pantsColor: '#1e293b',
      skinColor: '#e0ac69',
      hairColor: '#18181b',
      accessory: 'polo',
      monitors: 2,
    },
    bio: 'Quản lý lộ trình sản phẩm, lịch nội dung và phối hợp giữa Marketing, Sales và Tech.',
  },
  {
    id: '@Content',
    name: 'Minh Thư',
    title: 'Copywriter & SEO Specialist',
    department: 'GROWTH',
    zone: 'ZONE_MARKETING',
    deskId: 'DESK_MKT_04',
    deskPos: { x: 8.2, y: 0, z: -9.8 },
    chairPos: { x: 8.2, y: 0, z: -10.95 },
    standPos: { x: 10.0, y: 0, z: -9.8 },
    facingAngle: 0,
    defaultScreen: 'Kịch Bản Video, SEO & Caption Viral',
    screenDetail: [
      'Script TikTok @nocvuong06: 6 kịch bản sẵn sàng',
      'SEO Blog: Top 3 từ khóa "Văn phòng 3D AI"',
      'Hook CTR: 6.4% (+1.8% tuần này)',
      'Caption Flash Sale: Đã gửi @CMO duyệt',
    ],
    appearance: {
      shirtColor: '#f472b6',
      pantsColor: '#1e293b',
      skinColor: '#ffdbac',
      hairColor: '#5c2d16',
      accessory: 'glasses',
      monitors: 2,
    },
    bio: 'Viết kịch bản video, bài bán hàng, caption TikTok và tối ưu SEO thu hút khách.',
  },
  {
    id: '@VideoEditor',
    name: 'Khải Phong',
    title: 'Dựng Video AI & Studio Producer',
    department: 'GROWTH',
    zone: 'ZONE_MARKETING',
    deskId: 'DESK_MKT_05',
    deskPos: { x: 12.4, y: 0, z: -9.8 },
    chairPos: { x: 12.4, y: 0, z: -10.95 },
    standPos: { x: 13.8, y: 0, z: -12.5 },
    facingAngle: 0,
    defaultScreen: 'Pro AI Video Studio · Render 9:16',
    screenDetail: [
      'Timeline: Video 3 phút Review CLAW3D PRO',
      'TikTok Safe Zone @nocvuong06: Verified',
      'Render Queue: 60fps HD + Synth Audio',
      'Studio Ring Light: Ready',
    ],
    appearance: {
      shirtColor: '#be185d',
      pantsColor: '#0f172a',
      skinColor: '#e0ac69',
      hairColor: '#18181b',
      accessory: 'headphones',
      monitors: 3,
    },
    bio: 'Trực Studio AI, dựng & xuất video ngắn TikTok @nocvuong06 và video dài 1-5 phút.',
  },

  // ZONE_TECH (8 desks in 2 clean 4-desk cluster rows — >=1.35m aisles, Server Rack at x=-30.5, z=18.2)
  {
    id: '@CTO',
    name: 'Quốc Bảo',
    title: 'Chief Technology Officer',
    department: 'TECH',
    zone: 'ZONE_TECH',
    deskId: 'DESK_TECH_01',
    deskPos: { x: -29.2, y: 0, z: 7.8 },
    chairPos: { x: -29.2, y: 0, z: 6.65 },
    standPos: { x: -27.6, y: 0, z: 7.8 },
    facingAngle: Math.PI,
    defaultScreen: 'System Architecture & PR Review',
    screenDetail: [
      '3D Engine: 60 FPS InstancedMesh (28 Agents)',
      'WebSocket Sync: < 12ms latency',
      'PR #512 Spatial OS HUD [APPROVED]',
      'Security Audit: Passed 100%',
    ],
    appearance: {
      shirtColor: '#18181b',
      pantsColor: '#09090b',
      skinColor: '#f1c27d',
      hairColor: '#09090b',
      accessory: 'hoodie',
      monitors: 3,
    },
    bio: 'Kiến trúc hệ thống 3D & Business OS, review code và xử lý sự cố kỹ thuật cấp cao.',
  },
  {
    id: '@Dev',
    name: 'Tuấn Anh',
    title: 'Lead Fullstack & 3D Engineer',
    department: 'TECH',
    zone: 'ZONE_TECH',
    deskId: 'DESK_TECH_02',
    deskPos: { x: -26.0, y: 0, z: 7.8 },
    chairPos: { x: -26.0, y: 0, z: 6.65 },
    standPos: { x: -24.1, y: 0, z: 7.8 },
    facingAngle: Math.PI,
    defaultScreen: 'VS Code · Three.js & Business OS',
    screenDetail: [
      'Editing: OfficeScene.tsx & 28-Agent Cluster',
      'State Sync: Zustand + localStorage active',
      'Build Status: Vite 0 errors',
      'Tickets Assigned: 3 active',
    ],
    appearance: {
      shirtColor: '#0891b2',
      pantsColor: '#1e293b',
      skinColor: '#e0ac69',
      hairColor: '#1e1b18',
      accessory: 'coffee',
      monitors: 3,
    },
    bio: 'Phát triển tính năng 3D, tích hợp API và xử lý ticket kỹ thuật từ các phòng ban.',
  },
  {
    id: '@Frontend',
    name: 'Gia Bảo',
    title: 'Frontend / 3D UI Dev',
    department: 'TECH',
    zone: 'ZONE_TECH',
    deskId: 'DESK_TECH_05',
    deskPos: { x: -22.2, y: 0, z: 7.8 },
    chairPos: { x: -22.2, y: 0, z: 6.65 },
    standPos: { x: -24.0, y: 0, z: 7.8 },
    facingAngle: Math.PI,
    defaultScreen: 'Spatial OS Glass HUD & R3F Shaders',
    screenDetail: [
      'UI System: Linear/macOS Glassmorphism v4',
      'Spotlight Command Bar: 28-Agent Tag Picker',
      'FPS Profiler: 60.0 FPS steady',
      'Tailwind v4 + Lucide Icons synced',
    ],
    appearance: {
      shirtColor: '#0284c7',
      pantsColor: '#0f172a',
      skinColor: '#ffdbac',
      hairColor: '#27272a',
      accessory: 'headphones',
      monitors: 2,
    },
    bio: 'Tối ưu giao diện 2D HUD, Spotlight Bar và hiệu ứng tương tác web 3D.',
  },
  {
    id: '@Backend',
    name: 'Trung Kiên',
    title: 'Backend API Engineer',
    department: 'TECH',
    zone: 'ZONE_TECH',
    deskId: 'DESK_TECH_06',
    deskPos: { x: -19.0, y: 0, z: 7.8 },
    chairPos: { x: -19.0, y: 0, z: 6.65 },
    standPos: { x: -20.6, y: 0, z: 7.8 },
    facingAngle: Math.PI,
    defaultScreen: 'Node.js WebSocket & LabOps API',
    screenDetail: [
      'LabOps Real Server :4000 Connected',
      'Office WS :3001: 28 Agents Telemetry OK',
      'Database Pool: 99.98% Query Cache Hit',
      'Webhook & Telegram API Ready',
    ],
    appearance: {
      shirtColor: '#0f766e',
      pantsColor: '#1e293b',
      skinColor: '#e0ac69',
      hairColor: '#18181b',
      accessory: 'glasses',
      monitors: 2,
    },
    bio: 'Xử lý API, database, WebSocket đồng bộ thời gian thực và kết nối LabOps.',
  },
  {
    id: '@QA',
    name: 'Ngọc Mai',
    title: 'QA Automation Lead',
    department: 'TECH',
    zone: 'ZONE_TECH',
    deskId: 'DESK_TECH_03',
    deskPos: { x: -29.2, y: 0, z: 13.8 },
    chairPos: { x: -29.2, y: 0, z: 12.65 },
    standPos: { x: -27.6, y: 0, z: 13.8 },
    facingAngle: Math.PI,
    defaultScreen: 'E2E Test Suite & WebGL Inspector',
    screenDetail: [
      'Pathfinding Check: 28 Agents · 0 clipping',
      'POS -> Finance Sync Test: PASSED',
      'WebGL Memory: 148MB (Optimal)',
      'Regression Suite: 82/82 Green',
    ],
    appearance: {
      shirtColor: '#7c3aed',
      pantsColor: '#1e293b',
      skinColor: '#ffdbac',
      hairColor: '#27272a',
      accessory: 'glasses',
      monitors: 2,
    },
    bio: 'Kiểm thử tự động toàn bộ luồng Business OS và va chạm 3D.',
  },
  {
    id: '@DevOps',
    name: 'Hoàng Nam',
    title: 'DevOps & SRE Lead',
    department: 'TECH',
    zone: 'ZONE_TECH',
    deskId: 'DESK_TECH_04',
    deskPos: { x: -26.0, y: 0, z: 13.8 },
    chairPos: { x: -26.0, y: 0, z: 12.65 },
    standPos: { x: -24.1, y: 0, z: 13.8 },
    facingAngle: Math.PI,
    defaultScreen: 'Server Rack Metrics & LabOps Live',
    screenDetail: [
      'LabOps Real Hardware: Syncing :4000',
      'Server Rack #1-#4: All Green (99.99%)',
      'Telegram Bot Daily Brief: 08:00 & 17:00',
      'Auto-backup Database: 03:00 AM OK',
    ],
    appearance: {
      shirtColor: '#365314',
      pantsColor: '#1c1917',
      skinColor: '#c68642',
      hairColor: '#09090b',
      accessory: 'bomber',
      monitors: 'vertical',
    },
    bio: 'Giám sát tủ Server thật, uptime hệ thống và xử lý cảnh báo P0.',
  },
  {
    id: '@AI_Eng',
    name: 'Nhật Minh',
    title: 'AI / ML Engineer',
    department: 'TECH',
    zone: 'ZONE_TECH',
    deskId: 'DESK_TECH_07',
    deskPos: { x: -22.2, y: 0, z: 13.8 },
    chairPos: { x: -22.2, y: 0, z: 12.65 },
    standPos: { x: -24.0, y: 0, z: 13.8 },
    facingAngle: Math.PI,
    defaultScreen: 'LLM Prompt Engine & Autonomous O-T-A-H',
    screenDetail: [
      'Gemini / OpenAI Brain Connector: Ready',
      'Dialogue Anti-Loop Buffer: 100% Fresh',
      'Multi-Agent Orchestration: 28 Roles',
      'Voice Intent Parser vi-VN: 98.4% Acc',
    ],
    appearance: {
      shirtColor: '#4f46e5',
      pantsColor: '#0f172a',
      skinColor: '#f1c27d',
      hairColor: '#1e1b18',
      accessory: 'hoodie',
      monitors: 3,
    },
    bio: 'Huấn luyện model, tối ưu prompt AI Brain và động cơ tự chủ cho 28 nhân sự.',
  },
  {
    id: '@SecOps',
    name: 'Đình Quân',
    title: 'Security & SecOps Engineer',
    department: 'TECH',
    zone: 'ZONE_TECH',
    deskId: 'DESK_TECH_08',
    deskPos: { x: -19.0, y: 0, z: 13.8 },
    chairPos: { x: -19.0, y: 0, z: 12.65 },
    standPos: { x: -20.6, y: 0, z: 13.8 },
    facingAngle: Math.PI,
    defaultScreen: 'Zero-Trust Firewall & Threat Radar',
    screenDetail: [
      'WAF & DDoS Shield: 0 Intrusion Detected',
      'API Key Encryption: Local Vault Active',
      'SSH & Node Ping Integrity: Verified',
      'Compliance Score: A+ (99/100)',
    ],
    appearance: {
      shirtColor: '#334155',
      pantsColor: '#020617',
      skinColor: '#c68642',
      hairColor: '#09090b',
      accessory: 'bomber',
      monitors: 'vertical',
    },
    bio: 'Giám sát bảo mật, chống tấn công DDoS, bảo vệ dữ liệu CRM & API Keys.',
  },

  // ZONE_SALES (4 desks: @Sales, @Sales_B2B, @Sales_Online, @Warehouse — clear of shelves at z=17.5)
  {
    id: '@Sales',
    name: 'Đức Thịnh',
    title: 'Trưởng Phòng Bán Hàng & Kho',
    department: 'GROWTH',
    zone: 'ZONE_SALES',
    deskId: 'DESK_SALES_01',
    deskPos: { x: -11.4, y: 0, z: 7.6 },
    chairPos: { x: -11.4, y: 0, z: 6.45 },
    standPos: { x: -9.4, y: 0, z: 7.6 },
    facingAngle: Math.PI,
    defaultScreen: 'POS Bán Hàng & Kệ Kho 3D',
    screenDetail: [
      'Quầy POS: Sẵn sàng xuất đơn & báo giá',
      'Kệ Kho Xanh: Đủ hàng | Kệ Đỏ: Sắp hết',
      'Doanh số hôm nay: Đang đồng bộ Tài chính',
      'Kiểm kho định kỳ: Phối hợp @Warehouse',
    ],
    appearance: {
      shirtColor: '#10b981',
      pantsColor: '#1e293b',
      skinColor: '#e0ac69',
      hairColor: '#18181b',
      accessory: 'blazer',
      monitors: 2,
    },
    bio: 'Vận hành quầy POS, tạo báo giá/hóa đơn, kiểm kho 3D và báo doanh số cho @CFO.',
  },
  {
    id: '@Sales_B2B',
    name: 'Anh Khoa',
    title: 'Kinh Doanh B2B & Hợp Đồng Lớn',
    department: 'GROWTH',
    zone: 'ZONE_SALES',
    deskId: 'DESK_SALES_02',
    deskPos: { x: -5.4, y: 0, z: 7.6 },
    chairPos: { x: -5.4, y: 0, z: 6.45 },
    standPos: { x: -7.4, y: 0, z: 7.6 },
    facingAngle: Math.PI,
    defaultScreen: 'Pipeline Hợp Đồng Doanh Nghiệp B2B',
    screenDetail: [
      'Deal VIP TechCorp: 45.000.000 đ (Chờ ký)',
      'Đề xuất gói Enterprise 28 Agents',
      'Lịch Demo khách B2B: 15:00 hôm nay',
      'Tỷ lệ chốt tháng: 38% (+6%)',
    ],
    appearance: {
      shirtColor: '#059669',
      pantsColor: '#0f172a',
      skinColor: '#f1c27d',
      hairColor: '#18181b',
      accessory: 'suit',
      monitors: 2,
    },
    bio: 'Phụ trách đàm phán, gửi báo giá và chốt các hợp đồng doanh nghiệp giá trị lớn.',
  },
  {
    id: '@Sales_Online',
    name: 'Thùy Dương',
    title: 'Chốt Đơn Online & TikTok Shop',
    department: 'GROWTH',
    zone: 'ZONE_SALES',
    deskId: 'DESK_SALES_03',
    deskPos: { x: -11.4, y: 0, z: 11.8 },
    chairPos: { x: -11.4, y: 0, z: 10.65 },
    standPos: { x: -9.4, y: 0, z: 11.8 },
    facingAngle: Math.PI,
    defaultScreen: 'Đơn Hàng TikTok @nocvuong06 & /shop',
    screenDetail: [
      'TikTok Live Orders: 14 đơn mới hôm nay',
      'Mã giảm giá CLAW10: 9 lượt áp dụng',
      'Chuyển khoản VietQR: Tự động xác nhận',
      'Đẩy vận đơn sang @Warehouse tức thì',
    ],
    appearance: {
      shirtColor: '#34d399',
      pantsColor: '#1e293b',
      skinColor: '#ffdbac',
      hairColor: '#451a03',
      accessory: 'headset',
      monitors: 2,
    },
    bio: 'Xử lý nhanh đơn hàng từ kênh TikTok @nocvuong06, Facebook và trang bán hàng online.',
  },
  {
    id: '@Warehouse',
    name: 'Văn Tùng',
    title: 'Thủ Kho & Điều Vận 3D',
    department: 'GROWTH',
    zone: 'ZONE_SALES',
    deskId: 'DESK_SALES_04',
    deskPos: { x: -5.4, y: 0, z: 11.8 },
    chairPos: { x: -5.4, y: 0, z: 10.65 },
    standPos: { x: -7.4, y: 0, z: 14.0 },
    facingAngle: Math.PI,
    defaultScreen: 'Quản Lý Kệ Kho 3D & Bàn Giao Shipper',
    screenDetail: [
      'Kệ Kho 3D: 16 SKU theo dõi thời gian thực',
      'Đóng gói & Xuất kho: Đã sẵn sàng cho Shipper',
      'Cảnh báo tồn thấp: Đề xuất nhập tự động',
      'Độ chính xác kiểm kê: 99.8%',
    ],
    appearance: {
      shirtColor: '#047857',
      pantsColor: '#1c1917',
      skinColor: '#c68642',
      hairColor: '#18181b',
      accessory: 'tablet',
      monitors: 2,
    },
    bio: 'Trực khu kệ hàng 3D, quét mã vạch kiểm kho, đóng gói và bàn giao cho Shipper.',
  },

  // ZONE_CRM (3 desks: @CS, @CS_VIP, @Telesale)
  {
    id: '@CS',
    name: 'Phương Uyên',
    title: 'Trưởng Phòng Khách Hàng & CSKH',
    department: 'GROWTH',
    zone: 'ZONE_CRM',
    deskId: 'DESK_CRM_01',
    deskPos: { x: 3.5, y: 0, z: 8.2 },
    chairPos: { x: 3.5, y: 0, z: 7.05 },
    standPos: { x: 5.5, y: 0, z: 8.2 },
    facingAngle: Math.PI,
    defaultScreen: 'Omnichannel Chat (FB / Zalo / Web)',
    screenDetail: [
      'Inbox Đa Kênh: 4 hội thoại đang chờ',
      'Pipeline CRM: 12 cơ hội đang tư vấn',
      'AI Gợi ý trả lời: Đã bật tự động',
      'Remarketing: Phối hợp @Telesale & @CMO',
    ],
    appearance: {
      shirtColor: '#2563eb',
      pantsColor: '#334155',
      skinColor: '#ffdbac',
      hairColor: '#27272a',
      accessory: 'headset',
      monitors: 2,
    },
    bio: 'Quản lý CRM Pipeline, hộp chat đa kênh (Facebook, Zalo, Web) và chăm sóc khách cũ.',
  },
  {
    id: '@CS_VIP',
    name: 'Thanh Trúc',
    title: 'CSKH VIP & Doanh Nghiệp',
    department: 'GROWTH',
    zone: 'ZONE_CRM',
    deskId: 'DESK_CRM_02',
    deskPos: { x: 8.5, y: 0, z: 8.2 },
    chairPos: { x: 8.5, y: 0, z: 7.05 },
    standPos: { x: 6.5, y: 0, z: 8.2 },
    facingAngle: Math.PI,
    defaultScreen: 'VIP Account Care & SLA 24/7',
    screenDetail: [
      'Khách VIP Enterprise: 100% hài lòng 5 sao',
      'SLA Phản hồi: Trung bình 1 phút 20 giây',
      'Onboarding khách TechCorp VN: Đang chạy',
      'Gia hạn hợp đồng Q4: 4 khách tiềm năng',
    ],
    appearance: {
      shirtColor: '#3b82f6',
      pantsColor: '#1e293b',
      skinColor: '#ffdbac',
      hairColor: '#3f2e21',
      accessory: 'blazer',
      monitors: 2,
    },
    bio: 'Hỗ trợ riêng khách hàng doanh nghiệp VIP, theo sát đơn lớn và giữ chân khách hàng.',
  },
  {
    id: '@Telesale',
    name: 'Hữu Phước',
    title: 'Chuyên Viên Remarketing & Telesale',
    department: 'GROWTH',
    zone: 'ZONE_CRM',
    deskId: 'DESK_CRM_03',
    deskPos: { x: 6.0, y: 0, z: 13.8 },
    chairPos: { x: 6.0, y: 0, z: 12.65 },
    standPos: { x: 4.0, y: 0, z: 13.8 },
    facingAngle: Math.PI,
    defaultScreen: 'Remarketing Call Center & Lead Nurturing',
    screenDetail: [
      'Cuộc gọi hôm nay: 32/40 khách hỏi chưa mua',
      'Tỷ lệ kích hoạt lại khách cũ: 22%',
      'Chuyển nóng 3 khách sang @Sales_Online',
      'Gửi ưu đãi VIP500K qua Zalo OA',
    ],
    appearance: {
      shirtColor: '#60a5fa',
      pantsColor: '#1e293b',
      skinColor: '#e0ac69',
      hairColor: '#18181b',
      accessory: 'headset',
      monitors: 2,
    },
    bio: 'Gọi điện chăm sóc lại khách cũ, follow-up khách đã hỏi giá nhưng chưa chốt đơn.',
  },

  // ZONE_FINANCE (3 desks: @CFO, @Accountant, @Legal)
  {
    id: '@CFO',
    name: 'Thành Long',
    title: 'Giám Đốc Tài Chính',
    department: 'BACKOFFICE',
    zone: 'ZONE_FINANCE',
    deskId: 'DESK_FIN_01',
    deskPos: { x: 15.8, y: 0, z: 8.2 },
    chairPos: { x: 15.8, y: 0, z: 7.05 },
    standPos: { x: 17.8, y: 0, z: 8.2 },
    facingAngle: Math.PI,
    defaultScreen: 'Sổ Quỹ, Thu Chi & Công Nợ',
    screenDetail: [
      'Tồn quỹ hiện tại: Đồng bộ realtime POS',
      'Công nợ phải thu: Tự động cập nhật từ đơn hàng',
      'Lãi gộp ước tính: 42.5%',
      'Kiểm soát chi phí vận hành chặt chẽ',
    ],
    appearance: {
      shirtColor: '#f1f5f9',
      pantsColor: '#0f172a',
      skinColor: '#f1c27d',
      hairColor: '#334155',
      accessory: 'tie',
      monitors: 2,
    },
    bio: 'Quản lý sổ quỹ, phiếu thu/chi, công nợ khách hàng và báo cáo lãi lỗ.',
  },
  {
    id: '@Accountant',
    name: 'Thu Hà',
    title: 'Kế Toán Công Nợ & Thu Chi',
    department: 'BACKOFFICE',
    zone: 'ZONE_FINANCE',
    deskId: 'DESK_FIN_03',
    deskPos: { x: 20.2, y: 0, z: 8.2 },
    chairPos: { x: 20.2, y: 0, z: 7.05 },
    standPos: { x: 18.2, y: 0, z: 8.2 },
    facingAngle: Math.PI,
    defaultScreen: 'Đối Soát VietQR, Hóa Đơn & Thu Nợ',
    screenDetail: [
      'Phiếu thu hôm nay: Đã đối soát 100% VietQR',
      'Hóa đơn VAT điện tử: Sẵn sàng xuất PDF',
      'Nhắc nợ quá hạn: Phối hợp @CFO thu hồi',
      'Bảng lương 28 nhân sự: Đã kiểm tra công',
    ],
    appearance: {
      shirtColor: '#8b5cf6',
      pantsColor: '#1e293b',
      skinColor: '#ffdbac',
      hairColor: '#27272a',
      accessory: 'glasses',
      monitors: 2,
    },
    bio: 'Ghi sổ quỹ thu chi, xuất hóa đơn VAT, đối soát VietQR và hỗ trợ @CFO thu nợ.',
  },
  {
    id: '@Legal',
    name: 'Văn Hùng',
    title: 'Pháp Chế & Kiểm Toán',
    department: 'BACKOFFICE',
    zone: 'ZONE_FINANCE',
    deskId: 'DESK_FIN_02',
    deskPos: { x: 18.0, y: 0, z: 14.4 },
    chairPos: { x: 18.0, y: 0, z: 13.25 },
    standPos: { x: 16.0, y: 0, z: 14.4 },
    facingAngle: Math.PI,
    defaultScreen: 'Hợp Đồng, Hóa Đơn VAT & Pháp Lý',
    screenDetail: [
      'Hóa đơn điện tử: Hợp lệ 100%',
      'Hợp đồng B2B: 3 bản chờ ký',
      'Tuân thủ thuế & bảo mật dữ liệu CRM',
      'Rà soát điều khoản khuyến mãi Marketing',
    ],
    appearance: {
      shirtColor: '#334155',
      pantsColor: '#0f172a',
      skinColor: '#e0ac69',
      hairColor: '#18181b',
      accessory: 'suit',
      monitors: 1,
    },
    bio: 'Rà soát hóa đơn, hợp đồng bán hàng và rủi ro pháp lý doanh nghiệp.',
  },

  // ZONE_HR (2 desks: @HR, @Recruiter)
  {
    id: '@HR',
    name: 'Khánh Linh',
    title: 'Trưởng Phòng Nhân Sự & Việc',
    department: 'BACKOFFICE',
    zone: 'ZONE_HR',
    deskId: 'DESK_HR_01',
    deskPos: { x: 28.0, y: 0, z: 8.6 },
    chairPos: { x: 28.0, y: 0, z: 7.45 },
    standPos: { x: 26.0, y: 0, z: 8.6 },
    facingAngle: Math.PI,
    defaultScreen: 'Chấm Công, Bảng Lương 28 Nhân Sự',
    screenDetail: [
      'Chấm công hôm nay: 28/28 Đúng giờ',
      'Quỹ lương tháng: Tự động tính theo công',
      'Kanban Việc: Theo dõi deadline toàn công ty',
      'Đề xuất khen thưởng nhân sự xuất sắc',
    ],
    appearance: {
      shirtColor: '#f97316',
      pantsColor: '#1e293b',
      skinColor: '#ffdbac',
      hairColor: '#451a03',
      accessory: 'tablet',
      monitors: 2,
    },
    bio: 'Quản lý hồ sơ nhân sự, chấm công, bảng lương tự động và bảng Kanban công việc.',
  },
  {
    id: '@Recruiter',
    name: 'Bảo Ngọc',
    title: 'Tuyển Dụng & Đào Tạo (L&D)',
    department: 'BACKOFFICE',
    zone: 'ZONE_HR',
    deskId: 'DESK_HR_02',
    deskPos: { x: 28.0, y: 0, z: 14.4 },
    chairPos: { x: 28.0, y: 0, z: 13.25 },
    standPos: { x: 26.0, y: 0, z: 14.4 },
    facingAngle: Math.PI,
    defaultScreen: 'Hồ Sơ Ứng Viên & Sức Khỏe Đội Ngũ',
    screenDetail: [
      'Onboarding đợt mới: +13 nhân sự đã vào bàn',
      'Chỉ số năng lượng đội ngũ: 86% Khỏe mạnh',
      'Lịch đào tạo AI Prompt nội bộ: Thứ 6',
      'Đánh giá KPI quý: Đang đồng bộ @HR',
    ],
    appearance: {
      shirtColor: '#fb923c',
      pantsColor: '#1e293b',
      skinColor: '#ffdbac',
      hairColor: '#3f2e21',
      accessory: 'blazer',
      monitors: 2,
    },
    bio: 'Tuyển dụng nhân sự mới, chấm công, theo dõi năng lượng & đào tạo đội ngũ.',
  },
  // ==================== FLOOR 2 AGENTS (Y = 4.4) ====================
  {
    id: '@AI_Lead',
    name: 'Minh Quân',
    title: 'Trưởng Phòng R&D AI (Tầng 2)',
    department: 'TECH',
    zone: 'ZONE_AI_LAB',
    floor: 2,
    deskId: 'F2-AI-01',
    deskPos: { x: -18, y: 4.4, z: -8 },
    chairPos: { x: -18, y: 4.4, z: -9.1 },
    standPos: { x: -18, y: 4.4, z: -6.4 },
    facingAngle: 0,
    defaultScreen: '🧠 AI Lab: LLM Multi-Agent v4.0',
    screenDetail: ['Huấn luyện mô hình tự chủ 40 nhân sự', 'Độ chính xác hội thoại: 99.2%', 'Tối ưu độ trễ phản hồi < 350ms'],
    appearance: { shirtColor: '#06b6d4', pantsColor: '#0f172a', skinColor: '#f1c27d', hairColor: '#1e293b', accessory: 'glasses', monitors: 3 },
    bio: 'Dẫn dắt nghiên cứu R&D AI, huấn luyện Agent và nâng cấp năng lực tự chủ.',
  },
  {
    id: '@DataSci',
    name: 'Bảo Châu',
    title: 'Chuyên Gia Dữ Liệu & BI (Tầng 2)',
    department: 'TECH',
    zone: 'ZONE_AI_LAB',
    floor: 2,
    deskId: 'F2-AI-02',
    deskPos: { x: -11, y: 4.4, z: 8 },
    chairPos: { x: -11, y: 4.4, z: 9.1 },
    standPos: { x: -11, y: 4.4, z: 6.4 },
    facingAngle: Math.PI,
    defaultScreen: '📊 Dự báo Doanh thu & BI Realtime',
    screenDetail: ['Dự báo doanh số tháng tới: +38%', 'Phân khúc khách VIP tái mua: 74%', 'Đồng bộ BigQuery & Dashboard'],
    appearance: { shirtColor: '#22d3ee', pantsColor: '#1e293b', skinColor: '#ffdbac', hairColor: '#291c14', accessory: 'tablet', monitors: 2 },
    bio: 'Phân tích dữ liệu lớn, dự báo nhu cầu kho và tối ưu tỷ lệ chuyển đổi.',
  },
  {
    id: '@Trainer',
    name: 'Thu Hà',
    title: 'Giám Đốc Đào Tạo & Academy (Tầng 2)',
    department: 'BACKOFFICE',
    zone: 'ZONE_ACADEMY',
    floor: 2,
    deskId: 'F2-AC-01',
    deskPos: { x: 11, y: 4.4, z: -8 },
    chairPos: { x: 11, y: 4.4, z: -9.1 },
    standPos: { x: 11, y: 4.4, z: -6.4 },
    facingAngle: 0,
    defaultScreen: '🎓 Học viện CLAW3D Enterprise',
    screenDetail: ['Khóa Onboarding khách Enterprise: 18 lớp', 'Tỷ lệ hoàn thành chứng chỉ: 96%', 'Workshop AI ứng dụng mỗi Thứ 5'],
    appearance: { shirtColor: '#10b981', pantsColor: '#1e293b', skinColor: '#ffdbac', hairColor: '#3f2e21', accessory: 'blazer', monitors: 2 },
    bio: 'Tổ chức đào tạo nhân sự nội bộ và chuyển giao vận hành cho khách hàng.',
  },
  {
    id: '@Partner_Mgr',
    name: 'Hoàng Nam',
    title: 'Quản Lý Đối Tác Chiến Lược (Tầng 2)',
    department: 'GROWTH',
    zone: 'ZONE_ACADEMY',
    floor: 2,
    deskId: 'F2-AC-02',
    deskPos: { x: 18, y: 4.4, z: 8 },
    chairPos: { x: 18, y: 4.4, z: 9.1 },
    standPos: { x: 18, y: 4.4, z: 6.4 },
    facingAngle: Math.PI,
    defaultScreen: '🤝 Hệ sinh thái 45 Đại lý & Đối tác',
    screenDetail: ['Mở rộng 12 đại lý phân phối toàn quốc', 'Doanh thu kênh đối tác: 185 triệu', 'Hội nghị đối tác quý IV'],
    appearance: { shirtColor: '#34d399', pantsColor: '#0f172a', skinColor: '#e0ac69', hairColor: '#1e293b', accessory: 'suit', monitors: 2 },
    bio: 'Phát triển mạng lưới đại lý, đối tác tích hợp và kênh phân phối B2B.',
  },
  // ==================== FLOOR 3 AGENTS (Y = 8.8) ====================
  {
    id: '@CloudArch',
    name: 'Quốc Bảo',
    title: 'Kiến Trúc Sư Cloud (Tầng 3)',
    department: 'TECH',
    zone: 'ZONE_CLOUD_NOC',
    floor: 3,
    deskId: 'F3-NOC-01',
    deskPos: { x: -18, y: 8.8, z: -8 },
    chairPos: { x: -18, y: 8.8, z: -9.1 },
    standPos: { x: -18, y: 8.8, z: -6.4 },
    facingAngle: 0,
    defaultScreen: '☁️ Multi-Region Cloud Cluster',
    screenDetail: ['Uptime toàn cầu: 99.995%', 'Auto-scale Kubernetes: 16 nodes', 'Độ trễ CDN châu Á: 14ms'],
    appearance: { shirtColor: '#6366f1', pantsColor: '#0f172a', skinColor: '#f1c27d', hairColor: '#111827', accessory: 'headphones', monitors: 3 },
    bio: 'Thiết kế hạ tầng đám mây siêu chịu tải và tối ưu chi phí vận hành máy chủ.',
  },
  {
    id: '@NOC_Ops',
    name: 'Hữu Thắng',
    title: 'Kỹ Sư Giám Sát NOC 24/7 (Tầng 3)',
    department: 'TECH',
    zone: 'ZONE_CLOUD_NOC',
    floor: 3,
    deskId: 'F3-NOC-02',
    deskPos: { x: -11, y: 8.8, z: 8 },
    chairPos: { x: -11, y: 8.8, z: 9.1 },
    standPos: { x: -11, y: 8.8, z: 6.4 },
    facingAngle: Math.PI,
    defaultScreen: '🛰️ NOC Radar: 0 Cảnh báo P0',
    screenDetail: ['Theo dõi trực tiếp phần cứng LabOps', 'Sao lưu tự động 4 bản/ngày', 'Phản ứng sự cố < 60 giây'],
    appearance: { shirtColor: '#818cf8', pantsColor: '#1e293b', skinColor: '#e0ac69', hairColor: '#1e293b', accessory: 'headset', monitors: 3 },
    bio: 'Trực chiến trung tâm NOC 24/7 đảm bảo hệ thống và đường truyền luôn thông suốt.',
  },
  {
    id: '@Livestreamer',
    name: 'Ngọc Ánh',
    title: 'Host Livestream Chốt Đơn (Tầng 3)',
    department: 'GROWTH',
    zone: 'ZONE_MEDIA_HUB',
    floor: 3,
    deskId: 'F3-MED-01',
    deskPos: { x: 11, y: 8.8, z: -8 },
    chairPos: { x: 11, y: 8.8, z: -9.1 },
    standPos: { x: 11, y: 8.8, z: -6.4 },
    facingAngle: 0,
    defaultScreen: '🔴 LIVE TikTok @nocvuong06 · 4.2K mắt xem',
    screenDetail: ['Phiên Mega Live đang chốt 68 đơn/giờ', 'Tương tác bình luận: 98% tích cực', 'Flash Sale Voucher CLAW10'],
    appearance: { shirtColor: '#f43f5e', pantsColor: '#1e293b', skinColor: '#ffdbac', hairColor: '#451a03', accessory: 'headset', monitors: 2 },
    bio: 'Dẫn phiên Livestream bán hàng trực tiếp đa nền tảng TikTok, Facebook, YouTube.',
  },
  {
    id: '@PodcastHost',
    name: 'Gia Huy',
    title: 'Đạo Diễn Media & Podcast (Tầng 3)',
    department: 'PRODUCT',
    zone: 'ZONE_MEDIA_HUB',
    floor: 3,
    deskId: 'F3-MED-02',
    deskPos: { x: 18, y: 8.8, z: 8 },
    chairPos: { x: 18, y: 8.8, z: 9.1 },
    standPos: { x: 18, y: 8.8, z: 6.4 },
    facingAngle: Math.PI,
    defaultScreen: '🎙️ Studio Podcast & AI Video 4K',
    screenDetail: ['Tập Podcast Doanh nghiệp AI #24', 'Đạo diễn hình ảnh & âm thanh 30 FPS', 'Lịch phát sóng hàng tuần'],
    appearance: { shirtColor: '#fb7185', pantsColor: '#0f172a', skinColor: '#f1c27d', hairColor: '#1e293b', accessory: 'headphones', monitors: 2 },
    bio: 'Sản xuất chuỗi Podcast thương hiệu, kịch bản viral và phim giới thiệu doanh nghiệp.',
  },
  // ==================== FLOOR 4 AGENTS (Y = 13.2) ====================
  {
    id: '@InvestorRel',
    name: 'Khánh Linh',
    title: 'Giám Đốc Quan Hệ Cổ Đông (Tầng 4)',
    department: 'EXEC',
    zone: 'ZONE_BOARDROOM',
    floor: 4,
    deskId: 'F4-BD-01',
    deskPos: { x: -18, y: 13.2, z: -8 },
    chairPos: { x: -18, y: 13.2, z: -9.1 },
    standPos: { x: -18, y: 13.2, z: -6.4 },
    facingAngle: 0,
    defaultScreen: '💼 Hồ sơ Gọi vốn Series A & KPI Cổ đông',
    screenDetail: ['Định giá công ty tăng +240% YoY', 'Báo cáo tài chính minh bạch hàng quý', 'Lịch họp quỹ đầu tư tuần này'],
    appearance: { shirtColor: '#f59e0b', pantsColor: '#0f172a', skinColor: '#ffdbac', hairColor: '#291c14', accessory: 'blazer', monitors: 2 },
    bio: 'Phụ trách báo cáo nhà đầu tư, quản trị cổ đông và chiến lược nguồn vốn.',
  },
  {
    id: '@StrategyDir',
    name: 'Đức Anh',
    title: 'Giám Đốc Chiến Lược Toàn Cầu (Tầng 4)',
    department: 'EXEC',
    zone: 'ZONE_BOARDROOM',
    floor: 4,
    deskId: 'F4-BD-02',
    deskPos: { x: -11, y: 13.2, z: 8 },
    chairPos: { x: -11, y: 13.2, z: 9.1 },
    standPos: { x: -11, y: 13.2, z: 6.4 },
    facingAngle: Math.PI,
    defaultScreen: '🌐 Bản đồ Mở rộng Thị trường 2027',
    screenDetail: ['Mục tiêu 1,000 doanh nghiệp dùng CLAW3D', 'Lộ trình mở văn phòng Singapore & Tokyo', 'Tối ưu biên lợi nhuận ròng 42%'],
    appearance: { shirtColor: '#d97706', pantsColor: '#0f172a', skinColor: '#f1c27d', hairColor: '#111827', accessory: 'suit', monitors: 2 },
    bio: 'Hoạch định tầm nhìn dài hạn, mở rộng quy mô tập đoàn và liên minh chiến lược.',
  },
  {
    id: '@VIP_Concierge',
    name: 'Thanh Thảo',
    title: 'Quản Lý Trải Nghiệm VIP (Tầng 4)',
    department: 'GROWTH',
    zone: 'ZONE_SKY_VIP',
    floor: 4,
    deskId: 'F4-VIP-01',
    deskPos: { x: 11, y: 13.2, z: -8 },
    chairPos: { x: 11, y: 13.2, z: -9.1 },
    standPos: { x: 11, y: 13.2, z: -6.4 },
    facingAngle: 0,
    defaultScreen: '🥂 Sky Lounge VIP & Ký kết Hợp đồng',
    screenDetail: ['Đón tiếp 3 phái đoàn đối tác VIP hôm nay', 'Chuẩn bị tiệc trà & trình diễn 3D', 'Điểm hài lòng khách VIP: 5.0/5.0'],
    appearance: { shirtColor: '#ec4899', pantsColor: '#1e293b', skinColor: '#ffdbac', hairColor: '#3f2e21', accessory: 'blazer', monitors: 1 },
    bio: 'Đón tiếp khách hàng chiến lược tại Sky Observatory Tầng 4 và chăm sóc đặc quyền VIP.',
  },
  {
    id: '@GlobalBiz',
    name: 'Minh Khôi',
    title: 'Giám Đốc Phát Triển Quốc Tế (Tầng 4)',
    department: 'GROWTH',
    zone: 'ZONE_SKY_VIP',
    floor: 4,
    deskId: 'F4-VIP-02',
    deskPos: { x: 18, y: 13.2, z: 8 },
    chairPos: { x: 18, y: 13.2, z: 9.1 },
    standPos: { x: 18, y: 13.2, z: 6.4 },
    facingAngle: Math.PI,
    defaultScreen: '✈️ Hợp đồng Quốc tế & Xuất khẩu SaaS',
    screenDetail: ['Đàm phán 5 khách hàng khu vực APAC', 'Hỗ trợ đa ngôn ngữ & thanh toán quốc tế', 'Doanh số xuất khẩu tăng 180%'],
    appearance: { shirtColor: '#db2777', pantsColor: '#0f172a', skinColor: '#e0ac69', hairColor: '#1e293b', accessory: 'tie', monitors: 2 },
    bio: 'Phụ trách phát triển thị trường nước ngoài và ký kết hợp đồng quốc tế.',
  },
  // ==================== +8 UPPER-FLOOR SPECIALISTS (48 TOTAL AI AGENTS) ====================
  {
    id: '@ML_Ops',
    name: 'Tuấn Kiệt',
    title: 'Kỹ Sư MLOps & GPU (Tầng 2)',
    department: 'TECH',
    zone: 'ZONE_AI_LAB',
    floor: 2,
    deskId: 'F2-AI-03',
    deskPos: { x: -18, y: 4.4, z: 5.0 },
    chairPos: { x: -18, y: 4.4, z: 6.1 },
    standPos: { x: -18, y: 4.4, z: 3.4 },
    facingAngle: Math.PI,
    defaultScreen: '⚡ MLOps: Cluster GPU Inference 99.8%',
    screenDetail: ['Tối ưu batch inference AI Video & LLM', 'Tự động lượng tử hóa model nhẹ 2x', 'Theo dõi độ trễ API thời gian thực'],
    appearance: { shirtColor: '#0284c7', pantsColor: '#0f172a', skinColor: '#f1c27d', hairColor: '#111827', accessory: 'hoodie', monitors: 3 },
    bio: 'Triển khai và tối ưu hạ tầng huấn luyện AI & mô hình suy luận tốc độ cao tại Tầng 2.',
  },
  {
    id: '@PromptEng',
    name: 'Mỹ Linh',
    title: 'Chuyên Gia Prompt & Kịch Bản AI (Tầng 2)',
    department: 'PRODUCT',
    zone: 'ZONE_AI_LAB',
    floor: 2,
    deskId: 'F2-AI-04',
    deskPos: { x: -18, y: 4.4, z: -15.5 },
    chairPos: { x: -18, y: 4.4, z: -16.6 },
    standPos: { x: -18, y: 4.4, z: -13.9 },
    facingAngle: 0,
    defaultScreen: '✨ Prompt Studio: Hệ 48 Agent Tự Chủ',
    screenDetail: ['Tối ưu độ chuẩn xác trả lời 48 nhân sự', 'Thiết kế luồng hội thoại chốt đơn CRM', 'Kiểm thử kịch bản tự động O-T-A-H'],
    appearance: { shirtColor: '#38bdf8', pantsColor: '#1e293b', skinColor: '#ffdbac', hairColor: '#3f2e21', accessory: 'glasses', monitors: 2 },
    bio: 'Thiết kế hệ thống prompt thông minh giúp 48 nhân sự AI phối hợp mượt mà không lặp thoại.',
  },
  {
    id: '@Mentor_AI',
    name: 'Phương Anh',
    title: 'Giảng Viên Học Viện Doanh Nghiệp (Tầng 2)',
    department: 'BACKOFFICE',
    zone: 'ZONE_ACADEMY',
    floor: 2,
    deskId: 'F2-AC-03',
    deskPos: { x: 11, y: 4.4, z: -15.5 },
    chairPos: { x: 11, y: 4.4, z: -16.6 },
    standPos: { x: 11, y: 4.4, z: -13.9 },
    facingAngle: 0,
    defaultScreen: '📚 Giáo Trình Workshop AI Doanh Nghiệp',
    screenDetail: ['Hướng dẫn triển khai CLAW3D cho 25 đối tác', 'Hài lòng học viên: 4.95/5.0 sao', 'Xây dựng thư viện video bài giảng'],
    appearance: { shirtColor: '#059669', pantsColor: '#1e293b', skinColor: '#ffdbac', hairColor: '#291c14', accessory: 'blazer', monitors: 2 },
    bio: 'Đứng lớp Workshop đào tạo AI thực chiến và chuyển giao quy trình vận hành tự động.',
  },
  {
    id: '@NetSec',
    name: 'Văn Hùng',
    title: 'Chuyên Gia An Ninh Mạng NOC (Tầng 3)',
    department: 'TECH',
    zone: 'ZONE_CLOUD_NOC',
    floor: 3,
    deskId: 'F3-NOC-03',
    deskPos: { x: -18, y: 8.8, z: -15.5 },
    chairPos: { x: -18, y: 8.8, z: -16.6 },
    standPos: { x: -18, y: 8.8, z: -13.9 },
    facingAngle: 0,
    defaultScreen: '🛡️ Zero-Trust Firewall & Anti-DDoS 24/7',
    screenDetail: ['Chặn 100% truy cập bất thường API', 'Mã hóa dữ liệu khách hàng AES-256', 'Kiểm toán bảo mật định kỳ hằng tuần'],
    appearance: { shirtColor: '#4f46e5', pantsColor: '#0f172a', skinColor: '#e0ac69', hairColor: '#111827', accessory: 'glasses', monitors: 3 },
    bio: 'Trực chiến bảo mật hạ tầng đám mây và bảo vệ toàn bộ dữ liệu doanh nghiệp tại Tầng 3.',
  },
  {
    id: '@Cameraman',
    name: 'Khánh Duy',
    title: 'Đạo Diễn Hình Ảnh & Quay Phim (Tầng 3)',
    department: 'PRODUCT',
    zone: 'ZONE_MEDIA_HUB',
    floor: 3,
    deskId: 'F3-MED-03',
    deskPos: { x: 11, y: 8.8, z: -15.5 },
    chairPos: { x: 11, y: 8.8, z: -16.6 },
    standPos: { x: 11, y: 8.8, z: -13.9 },
    facingAngle: 0,
    defaultScreen: '🎥 Multi-Cam 4K Virtual Stage Control',
    screenDetail: ['Điều khiển góc máy & ánh sáng Softbox', 'Đồng bộ phông nền LED Virtual Studio', 'Xuất footage 60 FPS cho AI Video Studio'],
    appearance: { shirtColor: '#e11d48', pantsColor: '#0f172a', skinColor: '#f1c27d', hairColor: '#1e293b', accessory: 'bomber', monitors: 2 },
    bio: 'Đạo diễn hình ảnh, setup ánh sáng sân khấu Livestream và điều phối góc quay 4K.',
  },
  {
    id: '@SoundEng',
    name: 'Đình Phong',
    title: 'Kỹ Sư Âm Thanh & Mixing (Tầng 3)',
    department: 'PRODUCT',
    zone: 'ZONE_MEDIA_HUB',
    floor: 3,
    deskId: 'F3-MED-04',
    deskPos: { x: 18, y: 8.8, z: 15.2 },
    chairPos: { x: 18, y: 8.8, z: 16.3 },
    standPos: { x: 18, y: 8.8, z: 13.6 },
    facingAngle: Math.PI,
    defaultScreen: '🎛️ Audio Mastering: TTS + Nhạc Nền Studio',
    screenDetail: ['Cân bằng giọng đọc AI & nhạc nền -14 LUFS', 'Khử nhiễu phòng thu Podcast chuẩn Broadcast', 'Thư viện hiệu ứng âm thanh SFX động'],
    appearance: { shirtColor: '#be185d', pantsColor: '#1e293b', skinColor: '#f1c27d', hairColor: '#27272a', accessory: 'headphones', monitors: 2 },
    bio: 'Xử lý âm thanh chuyên nghiệp cho chuỗi Podcast, Livestream và các video quảng cáo AI.',
  },
  {
    id: '@ChiefAdvisor',
    name: 'Trọng Nghĩa',
    title: 'Cố Vấn Cao Cấp HĐQT (Tầng 4)',
    department: 'EXEC',
    zone: 'ZONE_BOARDROOM',
    floor: 4,
    deskId: 'F4-BD-03',
    deskPos: { x: -18, y: 13.2, z: -15.5 },
    chairPos: { x: -18, y: 13.2, z: -16.6 },
    standPos: { x: -18, y: 13.2, z: -13.9 },
    facingAngle: 0,
    defaultScreen: '🏛️ Hội Đồng Cố Vấn & M&A Tập Đoàn',
    screenDetail: ['Thẩm định kế hoạch mở rộng 5 chi nhánh', 'Đánh giá rủi ro tài chính & pháp lý quốc tế', 'Cố vấn trực tiếp cho Chủ tịch'],
    appearance: { shirtColor: '#b45309', pantsColor: '#0f172a', skinColor: '#e0ac69', hairColor: '#475569', accessory: 'suit', monitors: 2 },
    bio: 'Cố vấn chiến lược cấp cao đồng hành cùng Chủ tịch và Hội đồng Quản trị tại Tầng 4.',
  },
  {
    id: '@SkyHost',
    name: 'Nhã Uyên',
    title: 'Quản Lý Sky Lounge & Đối Ngoại (Tầng 4)',
    department: 'GROWTH',
    zone: 'ZONE_SKY_VIP',
    floor: 4,
    deskId: 'F4-VIP-03',
    deskPos: { x: 11, y: 13.2, z: -15.5 },
    chairPos: { x: 11, y: 13.2, z: -16.6 },
    standPos: { x: 11, y: 13.2, z: -13.9 },
    facingAngle: 0,
    defaultScreen: '🥂 Lịch Đón Tiếp Đối Tác VIP Tầng 4',
    screenDetail: ['Chuẩn bị tiệc trà Sky Bar & Đài quan sát', 'Đón tiếp đoàn đầu tư Nhật Bản & Singapore', 'Điều phối trải nghiệm tham quan tòa nhà 4 tầng'],
    appearance: { shirtColor: '#f472b6', pantsColor: '#1e293b', skinColor: '#ffdbac', hairColor: '#3f2e21', accessory: 'blazer', monitors: 1 },
    bio: 'Quản lý không gian Sky Lounge Tầng 4 và chăm sóc chu đáo các đối tác chiến lược VIP.',
  },
  // ==================== +12 UPPER-FLOOR AGENTS (60 TOTAL AI AGENTS) ====================
  // Floor 2 (+4 -> 11 Agents)
  {
    id: '@NLP_Eng',
    name: 'Hoàng Phúc',
    title: 'Kỹ Sư Ngôn Ngữ NLP & Voice (Tầng 2)',
    department: 'TECH',
    zone: 'ZONE_AI_LAB',
    floor: 2,
    deskId: 'F2-AI-05',
    deskPos: { x: -14.2, y: 4.4, z: -15.5 },
    chairPos: { x: -14.2, y: 4.4, z: -16.6 },
    standPos: { x: -14.2, y: 4.4, z: -13.9 },
    facingAngle: 0,
    defaultScreen: '🗣️ Vietnamese Voice & NLP Core v5',
    screenDetail: ['Huấn luyện giọng đọc tiếng Việt tự nhiên', 'Nhận diện ý định khách CRM đạt 98.4%', 'Giảm nhiễu âm thanh phòng họp thời gian thực'],
    appearance: { shirtColor: '#0ea5e9', pantsColor: '#0f172a', skinColor: '#f1c27d', hairColor: '#1e293b', accessory: 'headphones', monitors: 3 },
    bio: 'Phát triển công nghệ xử lý ngôn ngữ tiếng Việt và giọng nói AI tự nhiên cho toàn hệ thống.',
  },
  {
    id: '@Vision_AI',
    name: 'Khánh Vy',
    title: 'Chuyên Gia Thị Giác Máy Tính (Tầng 2)',
    department: 'TECH',
    zone: 'ZONE_AI_LAB',
    floor: 2,
    deskId: 'F2-AI-06',
    deskPos: { x: -7.5, y: 4.4, z: 14.5 },
    chairPos: { x: -7.5, y: 4.4, z: 15.6 },
    standPos: { x: -7.5, y: 4.4, z: 12.9 },
    facingAngle: Math.PI,
    defaultScreen: '👁️ Computer Vision & Quét Kho 3D',
    screenDetail: ['Tự động nhận diện SKU tồn kho bằng Camera AI', 'Nâng cấp độ phân giải ảnh sản phẩm 4K', 'Kiểm soát an toàn khu vực Drone Port'],
    appearance: { shirtColor: '#14b8a6', pantsColor: '#1e293b', skinColor: '#ffdbac', hairColor: '#291c14', accessory: 'glasses', monitors: 3 },
    bio: 'Xây dựng hệ thống thị giác máy tính hỗ trợ kiểm kê kho thông minh và tạo ảnh sản phẩm AI.',
  },
  {
    id: '@Curriculum',
    name: 'Ngọc Trâm',
    title: 'Chuyên Gia Học Liệu AI (Tầng 2)',
    department: 'BACKOFFICE',
    zone: 'ZONE_ACADEMY',
    floor: 2,
    deskId: 'F2-AC-04',
    deskPos: { x: 7.2, y: 4.4, z: -15.5 },
    chairPos: { x: 7.2, y: 4.4, z: -16.6 },
    standPos: { x: 7.2, y: 4.4, z: -13.9 },
    facingAngle: 0,
    defaultScreen: '📖 Giáo Trình CLAW3D Enterprise 2027',
    screenDetail: ['Biên soạn 18 chuyên đề đào tạo vận hành', 'Thiết kế bộ bài thực hành cho khách B2B', 'Cập nhật thư viện video hướng dẫn tự động'],
    appearance: { shirtColor: '#10b981', pantsColor: '#1e293b', skinColor: '#ffdbac', hairColor: '#3f2e21', accessory: 'tablet', monitors: 2 },
    bio: 'Biên soạn tài liệu đào tạo và chuẩn hóa quy trình chuyển giao cho khách hàng doanh nghiệp.',
  },
  {
    id: '@Alliance',
    name: 'Thành Trung',
    title: 'Chuyên Viên Phát Triển Đại Lý (Tầng 2)',
    department: 'GROWTH',
    zone: 'ZONE_ACADEMY',
    floor: 2,
    deskId: 'F2-AC-05',
    deskPos: { x: 23.5, y: 4.4, z: 7.5 },
    chairPos: { x: 23.5, y: 4.4, z: 8.6 },
    standPos: { x: 23.5, y: 4.4, z: 5.9 },
    facingAngle: Math.PI,
    defaultScreen: '🌐 Mạng Lưới 60 Đại Lý Toàn Quốc',
    screenDetail: ['Chăm sóc chính sách chiết khấu đại lý cấp 1', 'Hỗ trợ khai trương điểm bán POS 3D mới', 'Kết nối đối tác tích hợp phần mềm'],
    appearance: { shirtColor: '#059669', pantsColor: '#0f172a', skinColor: '#e0ac69', hairColor: '#111827', accessory: 'polo', monitors: 2 },
    bio: 'Mở rộng và đồng hành cùng hệ thống đại lý phân phối sản phẩm CLAW3D trên toàn quốc.',
  },
  // Floor 3 (+4 -> 11 Agents)
  {
    id: '@SRE_Lead',
    name: 'Anh Dũng',
    title: 'Kỹ Sư Độ Tin Cậy Hệ Thống SRE (Tầng 3)',
    department: 'TECH',
    zone: 'ZONE_CLOUD_NOC',
    floor: 3,
    deskId: 'F3-NOC-04',
    deskPos: { x: -10.5, y: 8.8, z: -15.5 },
    chairPos: { x: -10.5, y: 8.8, z: -16.6 },
    standPos: { x: -10.5, y: 8.8, z: -13.9 },
    facingAngle: 0,
    defaultScreen: '⚡ SRE Auto-Healing · 99.999% SLA',
    screenDetail: ['Tự động chuyển mạch khi node quá tải', 'Diễn tập chống sự cố P0 mỗi tuần', 'Theo dõi độ trễ WebSocket < 12ms'],
    appearance: { shirtColor: '#6366f1', pantsColor: '#0f172a', skinColor: '#f1c27d', hairColor: '#1e293b', accessory: 'hoodie', monitors: 3 },
    bio: 'Đảm bảo hệ thống đạt độ ổn định tối đa và tự động phục hồi sự cố trong vài giây.',
  },
  {
    id: '@DBA_Admin',
    name: 'Mạnh Cường',
    title: 'Quản Trị Cơ Sở Dữ Liệu (Tầng 3)',
    department: 'TECH',
    zone: 'ZONE_CLOUD_NOC',
    floor: 3,
    deskId: 'F3-NOC-05',
    deskPos: { x: -7.5, y: 8.8, z: 14.5 },
    chairPos: { x: -7.5, y: 8.8, z: 15.6 },
    standPos: { x: -7.5, y: 8.8, z: 12.9 },
    facingAngle: Math.PI,
    defaultScreen: '🗄️ Cluster Database & Backup Realtime',
    screenDetail: ['Tối ưu tốc độ truy vấn đơn hàng & kho', 'Sao lưu mã hóa 3 vùng dữ liệu độc lập', 'Giám sát IOPS & dung lượng lưu trữ'],
    appearance: { shirtColor: '#4338ca', pantsColor: '#1e293b', skinColor: '#e0ac69', hairColor: '#111827', accessory: 'glasses', monitors: 3 },
    bio: 'Quản trị và bảo vệ toàn bộ dữ liệu kinh doanh, đơn hàng và kho hàng theo thời gian thực.',
  },
  {
    id: '@LightingDir',
    name: 'Việt Hoàng',
    title: 'Đạo Diễn Ánh Sáng Studio (Tầng 3)',
    department: 'PRODUCT',
    zone: 'ZONE_MEDIA_HUB',
    floor: 3,
    deskId: 'F3-MED-05',
    deskPos: { x: 7.2, y: 8.8, z: -15.5 },
    chairPos: { x: 7.2, y: 8.8, z: -16.6 },
    standPos: { x: 7.2, y: 8.8, z: -13.9 },
    facingAngle: 0,
    defaultScreen: '💡 DMX Stage Lighting & Virtual Scene',
    screenDetail: ['Điều khiển hệ thống đèn Truss & Ring Light', 'Cân bằng màu sắc 3D backdrop theo sản phẩm', 'Chuyển cảnh ánh sáng Flash Sale tự động'],
    appearance: { shirtColor: '#f43f5e', pantsColor: '#0f172a', skinColor: '#f1c27d', hairColor: '#27272a', accessory: 'bomber', monitors: 2 },
    bio: 'Thiết lập ánh sáng sân khấu Livestream và bối cảnh quay phim chuyên nghiệp tại Tầng 3.',
  },
  {
    id: '@SocialLive',
    name: 'Tường Vi',
    title: 'Điều Phối Kênh Live & TikTok (Tầng 3)',
    department: 'GROWTH',
    zone: 'ZONE_MEDIA_HUB',
    floor: 3,
    deskId: 'F3-MED-06',
    deskPos: { x: 14.2, y: 8.8, z: 15.8 },
    chairPos: { x: 14.2, y: 8.8, z: 16.9 },
    standPos: { x: 14.2, y: 8.8, z: 14.2 },
    facingAngle: Math.PI,
    defaultScreen: '📱 TikTok @nocvuong06 · Live Orders',
    screenDetail: ['Ghim giỏ hàng & mã giảm giá CLAW10 trên Live', 'Đẩy khách bình luận nóng sang @Sales_Online', 'Theo dõi tỷ lệ giữ chân mắt xem trực tiếp'],
    appearance: { shirtColor: '#ec4899', pantsColor: '#1e293b', skinColor: '#ffdbac', hairColor: '#451a03', accessory: 'headset', monitors: 2 },
    bio: 'Điều phối giỏ hàng, bình luận và chốt đơn trực tiếp cho các phiên Livestream @nocvuong06.',
  },
  // Floor 4 (+4 -> 10 Agents)
  {
    id: '@Fund_Mgr',
    name: 'Quang Minh',
    title: 'Giám Đốc Quỹ & Định Giá (Tầng 4)',
    department: 'EXEC',
    zone: 'ZONE_BOARDROOM',
    floor: 4,
    deskId: 'F4-BD-04',
    deskPos: { x: -25.5, y: 13.2, z: -6.8 },
    chairPos: { x: -25.5, y: 13.2, z: -5.7 },
    standPos: { x: -25.5, y: 13.2, z: -8.4 },
    facingAngle: Math.PI,
    defaultScreen: '💎 Series A Valuation & Capital Plan',
    screenDetail: ['Phân bổ ngân sách mở rộng 4 tầng trụ sở', 'Tối ưu chỉ số ROI & dòng tiền tập đoàn', 'Làm việc với quỹ đầu tư khu vực'],
    appearance: { shirtColor: '#d97706', pantsColor: '#0f172a', skinColor: '#f1c27d', hairColor: '#1e293b', accessory: 'tie', monitors: 2 },
    bio: 'Quản trị cấu trúc vốn, định giá doanh nghiệp và làm việc trực tiếp cùng các quỹ đầu tư.',
  },
  {
    id: '@BoardSec',
    name: 'Hồng Nhung',
    title: 'Thư Ký Hội Đồng Quản Trị (Tầng 4)',
    department: 'EXEC',
    zone: 'ZONE_BOARDROOM',
    floor: 4,
    deskId: 'F4-BD-05',
    deskPos: { x: -7.5, y: 13.2, z: 14.5 },
    chairPos: { x: -7.5, y: 13.2, z: 15.6 },
    standPos: { x: -7.5, y: 13.2, z: 12.9 },
    facingAngle: Math.PI,
    defaultScreen: '📜 Nghị Quyết HĐQT & Lịch Họp Cấp Cao',
    screenDetail: ['Chuẩn bị tài liệu họp Hội đồng Quản trị', 'Lưu trữ biên bản & nghị quyết chiến lược', 'Điều phối lịch tiếp đối tác cùng Chủ tịch'],
    appearance: { shirtColor: '#f59e0b', pantsColor: '#1e293b', skinColor: '#ffdbac', hairColor: '#291c14', accessory: 'blazer', monitors: 2 },
    bio: 'Phụ trách thư ký Hội đồng Quản trị, điều phối lịch cấp cao và tổng hợp nghị quyết tập đoàn.',
  },
  {
    id: '@LuxuryCRM',
    name: 'Minh Thư',
    title: 'Chuyên Viên Chăm Sóc VIP (Tầng 4)',
    department: 'GROWTH',
    zone: 'ZONE_SKY_VIP',
    floor: 4,
    deskId: 'F4-VIP-04',
    deskPos: { x: 7.2, y: 13.2, z: -15.5 },
    chairPos: { x: 7.2, y: 13.2, z: -16.6 },
    standPos: { x: 7.2, y: 13.2, z: -13.9 },
    facingAngle: 0,
    defaultScreen: '👑 Đặc Quyền Khách Hàng Kim Cương',
    screenDetail: ['Chăm sóc 1-1 nhóm khách Enterprise trên 100tr', 'Thiết kế quà tặng & sự kiện tri ân tại Sky Bar', 'Duy trì tỷ lệ gia hạn hợp đồng 99%'],
    appearance: { shirtColor: '#db2777', pantsColor: '#1e293b', skinColor: '#ffdbac', hairColor: '#3f2e21', accessory: 'blazer', monitors: 2 },
    bio: 'Chăm sóc đặc quyền nhóm khách hàng hạng sang và tổ chức trải nghiệm ký kết tại Sky Lounge.',
  },
  {
    id: '@ExportMgr',
    name: 'Hải Đăng',
    title: 'Quản Lý Xuất Khẩu APAC (Tầng 4)',
    department: 'GROWTH',
    zone: 'ZONE_SKY_VIP',
    floor: 4,
    deskId: 'F4-VIP-05',
    deskPos: { x: 23.5, y: 13.2, z: 7.2 },
    chairPos: { x: 23.5, y: 13.2, z: 8.3 },
    standPos: { x: 23.5, y: 13.2, z: 5.6 },
    facingAngle: Math.PI,
    defaultScreen: '🌏 APAC Expansion: Singapore · Tokyo · Seoul',
    screenDetail: ['Ký kết đối tác phân phối tại Singapore & Nhật', 'Chuẩn hóa hợp đồng quốc tế đa tiền tệ', 'Hỗ trợ triển khai chi nhánh nước ngoài'],
    appearance: { shirtColor: '#be185d', pantsColor: '#0f172a', skinColor: '#e0ac69', hairColor: '#111827', accessory: 'suit', monitors: 2 },
    bio: 'Phát triển thị trường xuất khẩu công nghệ AI sang Singapore, Nhật Bản và Hàn Quốc.',
  },
];

// Conference Table seats in ZONE_MEETING (center at -8, -11.5) supporting all 28 agents
export const MEETING_SEATS: Record<AgentRole, { pos: Vec3; facing: number }> = {
  '@CEO': { pos: { x: -8.0, y: 0, z: -15.8 }, facing: 0 },
  '@COO': { pos: { x: -11.2, y: 0, z: -14.2 }, facing: Math.PI / 2 },
  '@Secretary': { pos: { x: -4.8, y: 0, z: -14.2 }, facing: -Math.PI / 2 },
  '@PM': { pos: { x: -11.2, y: 0, z: -12.7 }, facing: Math.PI / 2 },
  '@Designer': { pos: { x: -11.2, y: 0, z: -11.2 }, facing: Math.PI / 2 },
  '@CTO': { pos: { x: -4.8, y: 0, z: -12.7 }, facing: -Math.PI / 2 },
  '@Dev': { pos: { x: -4.8, y: 0, z: -11.2 }, facing: -Math.PI / 2 },
  '@QA': { pos: { x: -11.2, y: 0, z: -9.7 }, facing: Math.PI / 2 },
  '@DevOps': { pos: { x: -4.8, y: 0, z: -9.7 }, facing: -Math.PI / 2 },
  '@CMO': { pos: { x: -11.2, y: 0, z: -8.2 }, facing: Math.PI / 2 },
  '@Sales': { pos: { x: -4.8, y: 0, z: -8.2 }, facing: -Math.PI / 2 },
  '@CS': { pos: { x: -9.8, y: 0, z: -6.8 }, facing: Math.PI },
  '@CFO': { pos: { x: -8.0, y: 0, z: -6.8 }, facing: Math.PI },
  '@HR': { pos: { x: -6.2, y: 0, z: -6.8 }, facing: Math.PI },
  '@Legal': { pos: { x: -13.0, y: 0, z: -11.2 }, facing: Math.PI / 2 },
  '@Frontend': { pos: { x: -3.0, y: 0, z: -13.4 }, facing: -Math.PI / 2 },
  '@Backend': { pos: { x: -3.0, y: 0, z: -11.8 }, facing: -Math.PI / 2 },
  '@AI_Eng': { pos: { x: -3.0, y: 0, z: -10.2 }, facing: -Math.PI / 2 },
  '@SecOps': { pos: { x: -3.0, y: 0, z: -8.6 }, facing: -Math.PI / 2 },
  '@Sales_B2B': { pos: { x: -13.0, y: 0, z: -13.4 }, facing: Math.PI / 2 },
  '@Sales_Online': { pos: { x: -13.0, y: 0, z: -9.4 }, facing: Math.PI / 2 },
  '@Warehouse': { pos: { x: -13.0, y: 0, z: -7.6 }, facing: Math.PI / 2 },
  '@CS_VIP': { pos: { x: -11.2, y: 0, z: -5.4 }, facing: Math.PI },
  '@Telesale': { pos: { x: -9.2, y: 0, z: -5.4 }, facing: Math.PI },
  '@VideoEditor': { pos: { x: -7.2, y: 0, z: -5.4 }, facing: Math.PI },
  '@Content': { pos: { x: -5.2, y: 0, z: -5.4 }, facing: Math.PI },
  '@Accountant': { pos: { x: -3.0, y: 0, z: -7.0 }, facing: -Math.PI / 2 },
  '@Recruiter': { pos: { x: -14.4, y: 0, z: -11.2 }, facing: Math.PI / 2 },
  // Floor 2-4 executive representatives join via elevator or upper-floor briefing seats
  '@AI_Lead': { pos: { x: -14.4, y: 0, z: -13.0 }, facing: Math.PI / 2 },
  '@DataSci': { pos: { x: -14.4, y: 0, z: -9.4 }, facing: Math.PI / 2 },
  '@Trainer': { pos: { x: -14.4, y: 0, z: -7.6 }, facing: Math.PI / 2 },
  '@Partner_Mgr': { pos: { x: -1.8, y: 0, z: -13.4 }, facing: -Math.PI / 2 },
  '@CloudArch': { pos: { x: -1.8, y: 0, z: -11.8 }, facing: -Math.PI / 2 },
  '@NOC_Ops': { pos: { x: -1.8, y: 0, z: -10.2 }, facing: -Math.PI / 2 },
  '@Livestreamer': { pos: { x: -1.8, y: 0, z: -8.6 }, facing: -Math.PI / 2 },
  '@PodcastHost': { pos: { x: -1.8, y: 0, z: -7.0 }, facing: -Math.PI / 2 },
  '@InvestorRel': { pos: { x: -9.8, y: 0, z: -15.8 }, facing: 0 },
  '@StrategyDir': { pos: { x: -6.2, y: 0, z: -15.8 }, facing: 0 },
  '@VIP_Concierge': { pos: { x: -12.6, y: 0, z: -5.4 }, facing: Math.PI },
  '@GlobalBiz': { pos: { x: -3.6, y: 0, z: -5.4 }, facing: Math.PI },
  '@ML_Ops': { pos: { x: -14.4, y: 0, z: -14.8 }, facing: Math.PI / 2 },
  '@PromptEng': { pos: { x: -14.4, y: 0, z: -6.0 }, facing: Math.PI / 2 },
  '@Mentor_AI': { pos: { x: -1.8, y: 0, z: -14.8 }, facing: -Math.PI / 2 },
  '@NetSec': { pos: { x: -1.8, y: 0, z: -5.4 }, facing: -Math.PI / 2 },
  '@Cameraman': { pos: { x: -11.4, y: 0, z: -15.8 }, facing: 0 },
  '@SoundEng': { pos: { x: -4.6, y: 0, z: -15.8 }, facing: 0 },
  '@ChiefAdvisor': { pos: { x: -8.0, y: 0, z: -17.2 }, facing: 0 },
  '@SkyHost': { pos: { x: -8.0, y: 0, z: -5.4 }, facing: Math.PI },
  '@NLP_Eng': { pos: { x: -13.0, y: 0, z: -15.8 }, facing: 0 },
  '@Vision_AI': { pos: { x: -14.4, y: 0, z: -11.2 }, facing: Math.PI / 2 },
  '@Curriculum': { pos: { x: -3.0, y: 0, z: -15.8 }, facing: 0 },
  '@Alliance': { pos: { x: -1.8, y: 0, z: -16.4 }, facing: -Math.PI / 2 },
  '@SRE_Lead': { pos: { x: -14.4, y: 0, z: -4.2 }, facing: Math.PI / 2 },
  '@DBA_Admin': { pos: { x: -11.4, y: 0, z: -4.2 }, facing: Math.PI },
  '@LightingDir': { pos: { x: -9.4, y: 0, z: -4.2 }, facing: Math.PI },
  '@SocialLive': { pos: { x: -7.4, y: 0, z: -4.2 }, facing: Math.PI },
  '@Fund_Mgr': { pos: { x: -5.4, y: 0, z: -4.2 }, facing: Math.PI },
  '@BoardSec': { pos: { x: -3.4, y: 0, z: -4.2 }, facing: Math.PI },
  '@LuxuryCRM': { pos: { x: -1.8, y: 0, z: -4.2 }, facing: -Math.PI / 2 },
  '@ExportMgr': { pos: { x: -6.2, y: 0, z: -17.2 }, facing: 0 },
};

// Sky Garden & Pantry Lounge spots
export const LOUNGE_SPOTS: { pos: Vec3; facing: number; animation: AgentAnimation; label: string }[] = [
  { pos: { x: 20.5, y: 0, z: -14.0 }, facing: Math.PI / 2, animation: 'drinking_coffee', label: 'Pha Espresso tại quầy Bar' },
  { pos: { x: 22.0, y: 0, z: -12.0 }, facing: -Math.PI / 2, animation: 'talking', label: 'Trò chuyện bên quầy Pantry' },
  { pos: { x: 21.5, y: 0, z: -6.5 }, facing: 0, animation: 'drinking_coffee', label: 'Thư giãn tại Sky Garden' },
  { pos: { x: 26.5, y: 0, z: -7.0 }, facing: -Math.PI / 2, animation: 'thinking', label: 'Ngắm hồ cá Koi & suy nghĩ' },
  { pos: { x: 24.5, y: 0, z: -10.5 }, facing: Math.PI, animation: 'talking', label: 'Tán gẫu công việc cùng đồng nghiệp' },
];

// Warehouse shelf inspection spots inside ZONE_SALES
export const WAREHOUSE_SPOTS: Vec3[] = [
  { x: -12.2, y: 0, z: 14.5 },
  { x: -8.5, y: 0, z: 14.5 },
  { x: -4.8, y: 0, z: 14.5 },
];

// Marketing AI Video Studio shooting spot inside ZONE_MARKETING
export const STUDIO_SPOT: Vec3 = { x: 13.8, y: 0, z: -15.6 };
