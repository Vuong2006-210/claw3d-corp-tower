import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { AgentRole, CustomZoneDefinition } from '../shared/officeData';
import { generateProductArtworkUrl } from '../utils/productArtwork';

export type ModuleKey = 'SALES' | 'CRM' | 'MARKETING' | 'FINANCE' | 'HR' | 'TECH';
export type SalesBoostMode = 'NORMAL' | 'PEAK' | 'TURBO';

export type LLMProviderType = 'AUTO' | 'GEMINI' | 'OPENAI' | 'GROQ' | 'OPENROUTER' | 'OLLAMA' | 'OFFLINE';

export interface AIBrainLiveStatus {
  connected: boolean;
  activeId: string;
  activeLabel: string;
  activeTier: string;
  latencyMs: number | null;
  totalQueries: number;
  hasSavedKey: boolean;
  keyPreview: string;
  detected: {
    gemini: boolean;
    openai: boolean;
    groq: boolean;
    openrouter: boolean;
    smartEngine: boolean;
  };
}

export interface CompanyProfile {
  name: string;
  industry: string;
  sprintGoal: string;
  revenueTarget: number;
  openingCash: number;
  llmProvider: LLMProviderType;
  llmApiKey: string;
  llmModel?: string;
  llmBaseUrl?: string;
  llmAutoVoiceReply?: boolean;
}

export interface ProductItem {
  id: string;
  sku: string;
  name: string;
  price: number;
  cost: number;
  stock: number;
  category: 'Phần mềm & AI' | 'Phần cứng & Thiết bị' | 'Dịch vụ Triển khai' | 'Phụ kiện & Mở rộng';
  imageUrl?: string;
}

export interface InventoryLog {
  id: string;
  sku: string;
  productName: string;
  type: 'NHẬP KHO' | 'XUẤT BÁN' | 'KIỂM KHO';
  qtyChange: number;
  note: string;
  time: string;
}

export interface CustomerItem {
  id: string;
  name: string;
  phone: string;
  company: string;
  stage: 'Mới' | 'Đang tư vấn' | 'Báo giá' | 'Chốt';
  debt: number;
  dueDate?: string;
  debtStatus?: 'Quá hạn' | 'Sắp đến hạn' | 'Đã thu';
  lastContact: string;
  note: string;
  remarketed?: boolean;
}

export type OrderShippingStatus = 'Đang đóng gói' | 'Đang giao hàng' | 'Hoàn thành' | 'Hủy / Hoàn trả';

export interface SalesOrder {
  id: string;
  customerId: string;
  customerName: string;
  items: { productId: string; name: string; qty: number; price: number }[];
  discountPercent: number;
  voucherCode?: string;
  voucherDiscount?: number;
  paymentMethod: 'Chuyển khoản' | 'Tiền mặt' | 'Công nợ';
  total: number;
  paid: number;
  debt: number;
  type: 'POS' | 'Báo giá' | 'Hóa đơn';
  shippingStatus: OrderShippingStatus;
  createdAt: string;
  exported?: boolean;
}

export interface OmnichannelMessage {
  id: string;
  channel: 'Facebook' | 'Zalo' | 'Web';
  customerName: string;
  phone: string;
  messages: { sender: 'Khách' | 'Agent'; text: string; time: string }[];
  assignedTo: AgentRole;
  status: 'Chờ trả lời' | 'Đang xử lý' | 'Đã chốt';
}

export interface MarketingCampaign {
  id: string;
  title: string;
  format: 'Bài quảng cáo' | 'Video ngắn' | 'Carousel';
  channel: 'Facebook' | 'TikTok' | 'LinkedIn';
  scheduleTime: string;
  content: string;
  imagePrompt: string;
  status: 'Nháp' | 'Đã lên lịch' | 'Đã đăng';
}

export interface MarketingVideo {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  style: 'Review' | 'Bắt trend' | 'Flash Sale';
  aspect: '9:16' | '16:9' | '1:1';
  durationSec?: number;
  script: {
    hook: string;
    intro: string;
    features?: [string, string, string];
    offer: string;
    cta: string;
  };
  blobUrl: string;
  fileName: string;
  views: number;
  likes: number;
  leadsGenerated: number;
  createdBy: AgentRole;
  createdAt: string;
  status: 'Đã đăng' | 'Đang viral';
}

export interface CashEntry {
  id: string;
  type: 'THU' | 'CHI';
  amount: number;
  category: string;
  note: string;
  date: string;
}

export interface TechTicket {
  id: string;
  title: string;
  assignee: AgentRole;
  severity: 'P0' | 'P1' | 'P2';
  status: 'Mở' | 'Đang xử lý' | 'Chờ Review' | 'Hoàn thành';
  createdAt: string;
}

export interface TechLogEntry {
  id: string;
  level: 'INFO' | 'PASS' | 'WARN' | 'DEPLOY';
  text: string;
  time: string;
}

export interface OpsNodeMetrics {
  id: string;
  name: string;
  host: string;
  role: 'WORKSTATION' | 'RACK' | string;
  status: 'ONLINE' | 'OFFLINE' | 'DEGRADED' | 'CHECKING' | string;
  cpuPct: number | null;
  cpuBrand?: string;
  cpuCores?: number;
  ramUsedGB: number | null;
  ramTotalGB: number | null;
  ramPct?: number | null;
  diskUsedGB?: number | null;
  diskTotalGB?: number | null;
  diskUsedTB: number | null;
  diskTotalTB: number | null;
  diskPct?: number | null;
  gpuName?: string;
  gpuLoadPct: number | null;
  gpuTempC: number | null;
  gpuVramUsedMB?: number | null;
  gpuVramTotalMB?: number | null;
  gpuSource?: string;
  activeJobs?: number;
  totalProcesses?: number;
  uptimeHours?: number;
  latencyMs: number | null;
  missedPings?: number;
  lastSeen: string | null;
}

export interface OpsIncident {
  id: string;
  key: string;
  severity: 'P0' | 'P1' | 'P2';
  nodeId: string;
  title: string;
  detail: string;
  status: 'OPEN' | 'RESOLVED';
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface OpsDelta24h {
  samples: number;
  cpuAvgPct: number;
  cpuDeltaPct: number;
  ramAvgGiB: number;
  ramDeltaGiB: number;
  diskDeltaGB: number;
  windowHours: number;
}

export interface OpsProcessInfo {
  pid: number;
  name: string;
  cpuPct: number;
  memPct: number;
  memMB: number;
  state: string;
}

export interface OpsMetricsPayload {
  type: 'OPS_METRICS';
  verdict: 'OK' | 'WARNING' | 'CRITICAL';
  onlineCount: number;
  totalNodes: number;
  p0Count: number;
  p1Count: number;
  nodes: OpsNodeMetrics[];
  incidents: OpsIncident[];
  openIncidents: OpsIncident[];
  delta24h: OpsDelta24h;
  topProcesses: OpsProcessInfo[];
  updatedAt: string;
  timestamp: number;
  telegramReady: boolean;
}

export interface OpsLiveState {
  connected: boolean;
  verdict: 'OK' | 'WARNING' | 'CRITICAL';
  onlineCount: number;
  totalNodes: number;
  p0Count: number;
  p1Count: number;
  nodes: OpsNodeMetrics[];
  incidents: OpsIncident[];
  delta24h: OpsDelta24h;
  topProcesses: OpsProcessInfo[];
  updatedAt: string;
  telegramReady: boolean;
  cpuHist: number[];
  ramHist: number[];
  gpuHist: number[];
  diskHist: number[];
}

export interface StaffPayroll {
  role: AgentRole;
  name: string;
  title: string;
  department: string;
  baseSalary: number;
  workDays: number;
  otDays: number;
  kpiBonus: number;
  penalty: number;
  kpiPercent: number;
}

export function calcStaffNetSalary(st: StaffPayroll): {
  basePart: number;
  otPay: number;
  net: number;
} {
  const daily = st.baseSalary / 26;
  const basePart = Math.round(daily * Math.min(26, st.workDays));
  const otPay = Math.round(daily * 1.5 * (st.otDays || 0));
  const net = Math.max(0, basePart + otPay + (st.kpiBonus || 0) - (st.penalty || 0));
  return { basePart, otPay, net };
}

export const DEFAULT_CATALOG_16: ProductItem[] = (
  [
    // Phần mềm & AI (5)
    { id: 'P1', sku: 'CLAW-ENT', name: 'Gói CLAW3D Enterprise HQ (Năm)', price: 15000000, cost: 4000000, stock: 18, category: 'Phần mềm & AI' as const },
    { id: 'P2', sku: 'AI-AGENT-5', name: 'Gói Mở rộng 5 AI Agents', price: 4500000, cost: 1200000, stock: 4, category: 'Phần mềm & AI' as const },
    { id: 'P5', sku: 'CRM-SYNC', name: 'Module Đồng bộ Zalo/FB OA', price: 3200000, cost: 800000, stock: 14, category: 'Phần mềm & AI' as const },
    { id: 'P6', sku: 'VID-PRO', name: 'AI Video Studio Pro License', price: 5900000, cost: 1500000, stock: 11, category: 'Phần mềm & AI' as const },
    { id: 'P7', sku: 'BOT-CS247', name: 'Hệ thống Chatbot CSKH 24/7', price: 3800000, cost: 950000, stock: 22, category: 'Phần mềm & AI' as const },

    // Phần cứng & Thiết bị (5)
    { id: 'P3', sku: 'POS-TERM', name: 'Thiết bị POS Cảm Ứng 3D', price: 6800000, cost: 4200000, stock: 3, category: 'Phần cứng & Thiết bị' as const },
    { id: 'P8', sku: 'LED-4K', name: 'Màn hình LED Dashboard 4K', price: 12500000, cost: 7800000, stock: 7, category: 'Phần cứng & Thiết bị' as const },
    { id: 'P9', sku: 'SCAN-AI', name: 'Máy quét mã vạch không dây AI', price: 2150000, cost: 1200000, stock: 16, category: 'Phần cứng & Thiết bị' as const },
    { id: 'P10', sku: 'NODE-X1', name: 'Server Rack Mini ClawNode X1', price: 24000000, cost: 15500000, stock: 4, category: 'Phần cứng & Thiết bị' as const },
    { id: 'P11', sku: 'FACE-CAM', name: 'Camera AI Điểm danh Khuôn mặt', price: 4900000, cost: 2700000, stock: 9, category: 'Phần cứng & Thiết bị' as const },

    // Dịch vụ Triển khai (3)
    { id: 'P4', sku: 'SETUP-PRO', name: 'Dịch vụ Triển khai & Training', price: 8000000, cost: 2500000, stock: 25, category: 'Dịch vụ Triển khai' as const },
    { id: 'P12', sku: 'HQ-CUSTOM', name: 'Gói Tùy biến Văn phòng 3D Riêng', price: 18500000, cost: 6500000, stock: 10, category: 'Dịch vụ Triển khai' as const },
    { id: 'P13', sku: 'VIP-CARE', name: 'Bảo trì & Hỗ trợ VIP 24/7', price: 3500000, cost: 1000000, stock: 30, category: 'Dịch vụ Triển khai' as const },

    // Phụ kiện & Mở rộng (3)
    { id: 'P14', sku: 'KB-DEV', name: 'Bàn phím cơ Dev Edition', price: 2450000, cost: 1350000, stock: 15, category: 'Phụ kiện & Mở rộng' as const },
    { id: 'P15', sku: 'HS-PRO', name: 'Tai nghe Chống ồn CSKH', price: 1850000, cost: 950000, stock: 3, category: 'Phụ kiện & Mở rộng' as const },
    { id: 'P16', sku: 'RING-KIT', name: 'Bộ Đèn Studio Quay Video', price: 3100000, cost: 1650000, stock: 12, category: 'Phụ kiện & Mở rộng' as const },
  ] satisfies ProductItem[]
).map((p) => ({ ...p, imageUrl: generateProductArtworkUrl(p.sku, p.name, p.category) }));

interface BusinessState {
  companyProfile: CompanyProfile;
  products: ProductItem[];
  inventoryLogs: InventoryLog[];
  customers: CustomerItem[];
  orders: SalesOrder[];
  chats: OmnichannelMessage[];
  campaigns: MarketingCampaign[];
  marketingVideos: MarketingVideo[];
  externalVideoApiKey: string;
  cashbook: CashEntry[];
  techTickets: TechTicket[];
  techLogs: TechLogEntry[];
  ciCdStage: 0 | 1 | 2 | 3 | 4;
  opsLive: OpsLiveState;
  aiBrainStatus: AIBrainLiveStatus;
  setAiBrainStatus: (patch: Partial<AIBrainLiveStatus>) => void;
  staff: StaffPayroll[];
  dismissedRoles: AgentRole[];
  customZones: CustomZoneDefinition[];
  moduleAutoWork: Record<ModuleKey, boolean>;
  moduleLastAction: Record<ModuleKey, { agent: string; text: string; time: string }>;
  salesBoostMode: SalesBoostMode;

  updateCompanyProfile: (patch: Partial<CompanyProfile>) => void;
  toggleModuleAutoWork: (key: ModuleKey) => void;
  setModuleLastAction: (key: ModuleKey, agent: string, text: string) => void;
  setSalesBoostMode: (mode: SalesBoostMode) => void;
  advanceRevenueTargetIfReached: () => { crossed: boolean; reachedMilestone: number; nextTarget: number };

  // Sales & Warehouse
  createOrder: (
    customerId: string,
    cart: { productId: string; qty: number }[],
    paidAmount: number,
    type: SalesOrder['type'],
    discountPercent?: number,
    paymentMethod?: SalesOrder['paymentMethod'],
    voucherCode?: string,
    voucherDiscount?: number
  ) => SalesOrder | null;
  updateOrderShippingStatus: (orderId: string, status: OrderShippingStatus) => void;
  cancelOrder: (orderId: string) => boolean;
  restockProduct: (productId: string, qty: number, recordExpense?: boolean) => void;
  bulkRestockLowStock: () => { count: number; totalCost: number };
  addProduct: (
    sku: string,
    name: string,
    price: number,
    cost: number,
    stock: number,
    category: ProductItem['category'],
    imageUrl?: string
  ) => void;
  updateProduct: (id: string, patch: Partial<Pick<ProductItem, 'price' | 'stock' | 'name' | 'imageUrl'>>) => void;
  deleteProduct: (id: string) => void;
  logStockAudit: () => void;
  markOrderExported: (orderId: string) => void;

  // CRM & Omnichannel
  moveCustomerStage: (customerId: string, stage: CustomerItem['stage']) => void;
  addCustomer: (name: string, phone: string, company: string, note?: string) => CustomerItem;
  deleteCustomer: (customerId: string) => void;
  collectCustomerDebt: (customerId: string, amount: number) => void;
  replyChat: (chatId: string, text: string) => void;
  assignChatAgent: (chatId: string, agent: AgentRole) => void;
  markCustomerRemarketed: (customerId: string) => void;
  receiveCustomerMessage: (channel: OmnichannelMessage['channel'], customerName: string, text: string) => void;
  logDebtReminderToChat: (customerName: string, phone: string, text: string) => void;

  // Marketing
  addCampaign: (c: Omit<MarketingCampaign, 'id'>) => void;
  cycleCampaignStatus: (id: string) => void;
  addMarketingVideo: (
    v: Omit<MarketingVideo, 'id' | 'createdAt' | 'views' | 'likes' | 'leadsGenerated' | 'status'>
  ) => MarketingVideo;
  updateVideoMetrics: (id: string, addViews: number, addLikes: number, addLeads: number) => void;
  setExternalVideoApiKey: (key: string) => void;

  // Finance
  addCashEntry: (entry: Omit<CashEntry, 'id' | 'date'>) => void;
  payMonthlyPayroll: () => number;

  // Tech
  addTechTicket: (title: string, assignee: AgentRole, severity: TechTicket['severity']) => void;
  advanceTechTicket: (id: string) => void;
  deleteTechTicket: (id: string) => void;
  addTechLog: (level: TechLogEntry['level'], text: string) => void;
  setCiCdStage: (stage: 0 | 1 | 2 | 3 | 4) => void;

  // HR & HQ Expansion
  adjustStaffWorkDays: (role: AgentRole, delta: number) => void;
  adjustStaffOtDays: (role: AgentRole, delta: number) => void;
  setStaffAttendanceTotals: (role: AgentRole, workDays: number, otDays: number) => void;
  adjustStaffBonus: (role: AgentRole, bonus: number) => void;
  rewardStaffHot: (role: AgentRole, amount: number) => void;
  updateStaffProfile: (
    role: AgentRole,
    patch: Partial<Pick<StaffPayroll, 'name' | 'title' | 'department' | 'baseSalary' | 'kpiBonus' | 'kpiPercent'>>
  ) => void;
  removeStaff: (role: AgentRole) => boolean;
  recordDailyAttendance: () => void;
  addCustomZone: (
    name: string,
    subtitle: string,
    color: string,
    agentName: string,
    placement?: 'NORTH' | 'WING_EAST' | 'WING_WEST' | 'FLOOR_2'
  ) => CustomZoneDefinition;
  removeCustomZone: (id: string) => void;

  // Real Hardware LabOps WebSocket State
  setOpsConnected: (connected: boolean) => void;
  setOpsMetrics: (payload: OpsMetricsPayload) => void;
}

const nowTime = () => new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

function normalizeName(s: string) {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}

export const DEFAULT_STAFF_28: StaffPayroll[] = [
  // Khối Điều Hành (3)
  { role: '@CEO', name: 'Alex Trần', title: 'Chủ Tịch / CEO', department: 'Điều hành', baseSalary: 45000000, workDays: 26, otDays: 2, kpiBonus: 12000000, penalty: 0, kpiPercent: 98 },
  { role: '@COO', name: 'Minh Khôi', title: 'Giám Đốc Vận Hành', department: 'Điều hành', baseSalary: 35000000, workDays: 26, otDays: 1, kpiBonus: 8000000, penalty: 0, kpiPercent: 95 },
  { role: '@Secretary', name: 'Linh Chi', title: 'Thư Ký Điều Hành', department: 'Điều hành', baseSalary: 16000000, workDays: 26, otDays: 1, kpiBonus: 3200000, penalty: 0, kpiPercent: 94 },
  // Phòng Kỹ Thuật (8)
  { role: '@CTO', name: 'Quốc Bảo', title: 'Giám Đốc Công Nghệ', department: 'Kỹ thuật', baseSalary: 38000000, workDays: 26, otDays: 3, kpiBonus: 9000000, penalty: 0, kpiPercent: 96 },
  { role: '@Dev', name: 'Tuấn Anh', title: 'Lead Fullstack & 3D Engineer', department: 'Kỹ thuật', baseSalary: 28000000, workDays: 26, otDays: 4, kpiBonus: 6500000, penalty: 0, kpiPercent: 95 },
  { role: '@QA', name: 'Ngọc Mai', title: 'QA Automation Lead', department: 'Kỹ thuật', baseSalary: 21000000, workDays: 26, otDays: 1, kpiBonus: 4200000, penalty: 0, kpiPercent: 93 },
  { role: '@DevOps', name: 'Hoàng Nam', title: 'DevOps & SRE Lead', department: 'Kỹ thuật', baseSalary: 27000000, workDays: 26, otDays: 2, kpiBonus: 5500000, penalty: 0, kpiPercent: 96 },
  { role: '@Frontend', name: 'Gia Bảo', title: 'Frontend / 3D UI Dev', department: 'Kỹ thuật', baseSalary: 24000000, workDays: 26, otDays: 2, kpiBonus: 4800000, penalty: 0, kpiPercent: 94 },
  { role: '@Backend', name: 'Trung Kiên', title: 'Backend API Engineer', department: 'Kỹ thuật', baseSalary: 25000000, workDays: 26, otDays: 2, kpiBonus: 5000000, penalty: 0, kpiPercent: 93 },
  { role: '@AI_Eng', name: 'Nhật Minh', title: 'AI / ML Engineer', department: 'Kỹ thuật', baseSalary: 31000000, workDays: 26, otDays: 3, kpiBonus: 7200000, penalty: 0, kpiPercent: 97 },
  { role: '@SecOps', name: 'Đình Quân', title: 'Security & SecOps Engineer', department: 'Kỹ thuật', baseSalary: 26000000, workDays: 26, otDays: 1, kpiBonus: 4600000, penalty: 0, kpiPercent: 95 },
  // Phòng Bán Hàng & Kho Vận (4)
  { role: '@Sales', name: 'Đức Thịnh', title: 'Trưởng Phòng Bán Hàng & Kho', department: 'Kinh doanh', baseSalary: 22000000, workDays: 26, otDays: 2, kpiBonus: 11500000, penalty: 0, kpiPercent: 95 },
  { role: '@Sales_B2B', name: 'Anh Khoa', title: 'Kinh Doanh B2B', department: 'Kinh doanh', baseSalary: 19000000, workDays: 26, otDays: 2, kpiBonus: 8500000, penalty: 0, kpiPercent: 94 },
  { role: '@Sales_Online', name: 'Thùy Dương', title: 'Chốt Đơn Online & TikTok', department: 'Kinh doanh', baseSalary: 15500000, workDays: 26, otDays: 1, kpiBonus: 6200000, penalty: 0, kpiPercent: 93 },
  { role: '@Warehouse', name: 'Văn Tùng', title: 'Thủ Kho & Điều Vận 3D', department: 'Kho vận', baseSalary: 14500000, workDays: 26, otDays: 2, kpiBonus: 3500000, penalty: 0, kpiPercent: 92 },
  // Phòng Khách Hàng & CSKH (3)
  { role: '@CS', name: 'Phương Uyên', title: 'Trưởng Phòng CSKH', department: 'Khách hàng', baseSalary: 18000000, workDays: 25, otDays: 1, kpiBonus: 4500000, penalty: 0, kpiPercent: 92 },
  { role: '@CS_VIP', name: 'Thanh Trúc', title: 'CSKH VIP Doanh Nghiệp', department: 'Khách hàng', baseSalary: 17000000, workDays: 26, otDays: 1, kpiBonus: 4200000, penalty: 0, kpiPercent: 95 },
  { role: '@Telesale', name: 'Hữu Phước', title: 'Chuyên Viên Remarketing', department: 'Khách hàng', baseSalary: 14500000, workDays: 26, otDays: 0, kpiBonus: 5100000, penalty: 0, kpiPercent: 91 },
  // Phòng Marketing & Studio AI (5)
  { role: '@CMO', name: 'Gia Hân', title: 'Giám Đốc Marketing', department: 'Marketing', baseSalary: 28000000, workDays: 26, otDays: 2, kpiBonus: 7500000, penalty: 0, kpiPercent: 97 },
  { role: '@Designer', name: 'Thảo Vy', title: 'Creative & AI Studio Lead', department: 'Marketing', baseSalary: 21000000, workDays: 26, otDays: 2, kpiBonus: 4800000, penalty: 0, kpiPercent: 94 },
  { role: '@PM', name: 'Hải Đăng', title: 'Product & Growth Manager', department: 'Marketing', baseSalary: 26000000, workDays: 26, otDays: 1, kpiBonus: 5800000, penalty: 0, kpiPercent: 93 },
  { role: '@VideoEditor', name: 'Khải Phong', title: 'Dựng Video AI & Studio', department: 'Marketing', baseSalary: 18500000, workDays: 26, otDays: 3, kpiBonus: 5200000, penalty: 0, kpiPercent: 96 },
  { role: '@Content', name: 'Minh Thư', title: 'Copywriter & SEO', department: 'Marketing', baseSalary: 16500000, workDays: 26, otDays: 1, kpiBonus: 3900000, penalty: 0, kpiPercent: 93 },
  // Phòng Tài Chính & Pháp Lý (3)
  { role: '@CFO', name: 'Thành Long', title: 'Giám Đốc Tài Chính', department: 'Tài chính', baseSalary: 32000000, workDays: 26, otDays: 1, kpiBonus: 6000000, penalty: 0, kpiPercent: 95 },
  { role: '@Accountant', name: 'Thu Hà', title: 'Kế Toán Công Nợ & Thu Chi', department: 'Tài chính', baseSalary: 17500000, workDays: 26, otDays: 1, kpiBonus: 3600000, penalty: 0, kpiPercent: 94 },
  { role: '@Legal', name: 'Văn Hùng', title: 'Pháp Chế & Kiểm Toán', department: 'Pháp lý', baseSalary: 23000000, workDays: 26, otDays: 0, kpiBonus: 4000000, penalty: 0, kpiPercent: 92 },
  // Phòng Nhân Sự & Hành Chính (2)
  { role: '@HR', name: 'Khánh Linh', title: 'Trưởng Phòng Nhân Sự', department: 'Nhân sự', baseSalary: 20000000, workDays: 26, otDays: 0, kpiBonus: 4000000, penalty: 0, kpiPercent: 91 },
  { role: '@Recruiter', name: 'Bảo Ngọc', title: 'Tuyển Dụng & Đào Tạo', department: 'Nhân sự', baseSalary: 16000000, workDays: 26, otDays: 1, kpiBonus: 3400000, penalty: 0, kpiPercent: 93 },
  // Tầng 2 — R&D AI Lab & Học viện (4)
  { role: '@AI_Lead', name: 'Minh Quân', title: 'Trưởng Phòng R&D AI (T2)', department: 'R&D & AI Lab', baseSalary: 36000000, workDays: 26, otDays: 2, kpiBonus: 8200000, penalty: 0, kpiPercent: 98 },
  { role: '@DataSci', name: 'Bảo Châu', title: 'Chuyên Gia Dữ Liệu & BI (T2)', department: 'R&D & AI Lab', baseSalary: 29000000, workDays: 26, otDays: 1, kpiBonus: 5800000, penalty: 0, kpiPercent: 96 },
  { role: '@Trainer', name: 'Thu Hà', title: 'Giám Đốc Đào Tạo Academy (T2)', department: 'Đào tạo & Đối tác', baseSalary: 24000000, workDays: 26, otDays: 1, kpiBonus: 4900000, penalty: 0, kpiPercent: 95 },
  { role: '@Partner_Mgr', name: 'Hoàng Nam', title: 'Quản Lý Đối Tác Chiến Lược (T2)', department: 'Đào tạo & Đối tác', baseSalary: 25000000, workDays: 26, otDays: 2, kpiBonus: 7400000, penalty: 0, kpiPercent: 94 },
  // Tầng 3 — Cloud NOC & Media Hub (4)
  { role: '@CloudArch', name: 'Quốc Bảo', title: 'Kiến Trúc Sư Cloud (T3)', department: 'Cloud & NOC', baseSalary: 35000000, workDays: 26, otDays: 2, kpiBonus: 6800000, penalty: 0, kpiPercent: 97 },
  { role: '@NOC_Ops', name: 'Hữu Thắng', title: 'Kỹ Sư Giám Sát NOC 24/7 (T3)', department: 'Cloud & NOC', baseSalary: 23000000, workDays: 26, otDays: 3, kpiBonus: 4600000, penalty: 0, kpiPercent: 96 },
  { role: '@Livestreamer', name: 'Ngọc Ánh', title: 'Host Livestream Chốt Đơn (T3)', department: 'Livestream & Media', baseSalary: 21000000, workDays: 26, otDays: 3, kpiBonus: 9500000, penalty: 0, kpiPercent: 97 },
  { role: '@PodcastHost', name: 'Gia Huy', title: 'Đạo Diễn Media & Podcast (T3)', department: 'Livestream & Media', baseSalary: 22000000, workDays: 26, otDays: 1, kpiBonus: 4800000, penalty: 0, kpiPercent: 94 },
  // Tầng 4 — Hội đồng Quản trị & Sky VIP (4)
  { role: '@InvestorRel', name: 'Khánh Linh', title: 'Giám Đốc Quan Hệ Cổ Đông (T4)', department: 'Hội đồng & Chiến lược', baseSalary: 34000000, workDays: 26, otDays: 1, kpiBonus: 7200000, penalty: 0, kpiPercent: 96 },
  { role: '@StrategyDir', name: 'Đức Anh', title: 'Giám Đốc Chiến Lược Toàn Cầu (T4)', department: 'Hội đồng & Chiến lược', baseSalary: 42000000, workDays: 26, otDays: 1, kpiBonus: 9800000, penalty: 0, kpiPercent: 98 },
  { role: '@VIP_Concierge', name: 'Thanh Thảo', title: 'Quản Lý Trải Nghiệm VIP (T4)', department: 'Sky VIP & Quốc tế', baseSalary: 20000000, workDays: 26, otDays: 2, kpiBonus: 5400000, penalty: 0, kpiPercent: 97 },
  { role: '@GlobalBiz', name: 'Minh Khôi', title: 'Giám Đốc Phát Triển Quốc Tế (T4)', department: 'Sky VIP & Quốc tế', baseSalary: 38000000, workDays: 26, otDays: 2, kpiBonus: 11200000, penalty: 0, kpiPercent: 96 },
  // +8 Chuyên gia mở rộng Tầng 2–4 (Tổng 48 nhân sự)
  { role: '@ML_Ops', name: 'Tuấn Kiệt', title: 'Kỹ Sư MLOps & GPU (T2)', department: 'R&D & AI Lab', baseSalary: 31000000, workDays: 26, otDays: 2, kpiBonus: 6200000, penalty: 0, kpiPercent: 97 },
  { role: '@PromptEng', name: 'Mỹ Linh', title: 'Chuyên Gia Prompt AI (T2)', department: 'R&D & AI Lab', baseSalary: 26000000, workDays: 26, otDays: 1, kpiBonus: 5100000, penalty: 0, kpiPercent: 96 },
  { role: '@Mentor_AI', name: 'Phương Anh', title: 'Giảng Viên Học Viện AI (T2)', department: 'Đào tạo & Đối tác', baseSalary: 22000000, workDays: 26, otDays: 1, kpiBonus: 4400000, penalty: 0, kpiPercent: 95 },
  { role: '@NetSec', name: 'Văn Hùng', title: 'Chuyên Gia An Ninh Mạng (T3)', department: 'Cloud & NOC', baseSalary: 32000000, workDays: 26, otDays: 2, kpiBonus: 6500000, penalty: 0, kpiPercent: 98 },
  { role: '@Cameraman', name: 'Khánh Duy', title: 'Đạo Diễn Hình Ảnh 4K (T3)', department: 'Livestream & Media', baseSalary: 21000000, workDays: 26, otDays: 2, kpiBonus: 4700000, penalty: 0, kpiPercent: 95 },
  { role: '@SoundEng', name: 'Đình Phong', title: 'Kỹ Sư Âm Thanh Studio (T3)', department: 'Livestream & Media', baseSalary: 20000000, workDays: 26, otDays: 1, kpiBonus: 4100000, penalty: 0, kpiPercent: 94 },
  { role: '@ChiefAdvisor', name: 'Trọng Nghĩa', title: 'Cố Vấn Cao Cấp HĐQT (T4)', department: 'Hội đồng & Chiến lược', baseSalary: 45000000, workDays: 26, otDays: 1, kpiBonus: 10500000, penalty: 0, kpiPercent: 99 },
  { role: '@SkyHost', name: 'Nhã Uyên', title: 'Quản Lý Sky Lounge VIP (T4)', department: 'Sky VIP & Quốc tế', baseSalary: 19500000, workDays: 26, otDays: 2, kpiBonus: 4900000, penalty: 0, kpiPercent: 97 },
  // +12 Chuyên gia mở rộng Tầng 2–4 (Tổng 60 nhân sự)
  { role: '@NLP_Eng', name: 'Hoàng Phúc', title: 'Kỹ Sư Ngôn Ngữ NLP (T2)', department: 'R&D & AI Lab', baseSalary: 31500000, workDays: 26, otDays: 2, kpiBonus: 6100000, penalty: 0, kpiPercent: 97 },
  { role: '@Vision_AI', name: 'Khánh Vy', title: 'Chuyên Gia Thị Giác AI (T2)', department: 'R&D & AI Lab', baseSalary: 32000000, workDays: 26, otDays: 1, kpiBonus: 6400000, penalty: 0, kpiPercent: 96 },
  { role: '@Curriculum', name: 'Ngọc Trâm', title: 'Chuyên Gia Học Liệu AI (T2)', department: 'Đào tạo & Đối tác', baseSalary: 21500000, workDays: 26, otDays: 1, kpiBonus: 4200000, penalty: 0, kpiPercent: 95 },
  { role: '@Alliance', name: 'Thành Trung', title: 'Phát Triển Đại Lý (T2)', department: 'Đào tạo & Đối tác', baseSalary: 23500000, workDays: 26, otDays: 2, kpiBonus: 6800000, penalty: 0, kpiPercent: 94 },
  { role: '@SRE_Lead', name: 'Anh Dũng', title: 'Kỹ Sư SRE 99.999% (T3)', department: 'Cloud & NOC', baseSalary: 34000000, workDays: 26, otDays: 2, kpiBonus: 6900000, penalty: 0, kpiPercent: 98 },
  { role: '@DBA_Admin', name: 'Mạnh Cường', title: 'Quản Trị CSDL Realtime (T3)', department: 'Cloud & NOC', baseSalary: 29500000, workDays: 26, otDays: 1, kpiBonus: 5400000, penalty: 0, kpiPercent: 96 },
  { role: '@LightingDir', name: 'Việt Hoàng', title: 'Đạo Diễn Ánh Sáng Studio (T3)', department: 'Livestream & Media', baseSalary: 20500000, workDays: 26, otDays: 2, kpiBonus: 4500000, penalty: 0, kpiPercent: 95 },
  { role: '@SocialLive', name: 'Tường Vi', title: 'Điều Phối Live TikTok (T3)', department: 'Livestream & Media', baseSalary: 19500000, workDays: 26, otDays: 3, kpiBonus: 7200000, penalty: 0, kpiPercent: 97 },
  { role: '@Fund_Mgr', name: 'Quang Minh', title: 'Giám Đốc Quỹ & Định Giá (T4)', department: 'Hội đồng & Chiến lược', baseSalary: 41000000, workDays: 26, otDays: 1, kpiBonus: 9200000, penalty: 0, kpiPercent: 98 },
  { role: '@BoardSec', name: 'Hồng Nhung', title: 'Thư Ký Hội Đồng Quản Trị (T4)', department: 'Hội đồng & Chiến lược', baseSalary: 24500000, workDays: 26, otDays: 1, kpiBonus: 5100000, penalty: 0, kpiPercent: 96 },
  { role: '@LuxuryCRM', name: 'Minh Thư', title: 'Chăm Sóc Khách VIP (T4)', department: 'Sky VIP & Quốc tế', baseSalary: 22500000, workDays: 26, otDays: 2, kpiBonus: 6600000, penalty: 0, kpiPercent: 97 },
  { role: '@ExportMgr', name: 'Hải Đăng', title: 'Quản Lý Xuất Khẩu APAC (T4)', department: 'Sky VIP & Quốc tế', baseSalary: 35000000, workDays: 26, otDays: 2, kpiBonus: 9400000, penalty: 0, kpiPercent: 96 },
];

const INITIAL_OPS_LIVE: OpsLiveState = {
  connected: false,
  verdict: 'OK',
  onlineCount: 0,
  totalNodes: 0,
  p0Count: 0,
  p1Count: 0,
  nodes: [],
  incidents: [],
  delta24h: {
    samples: 0,
    cpuAvgPct: 0,
    cpuDeltaPct: 0,
    ramAvgGiB: 0,
    ramDeltaGiB: 0,
    diskDeltaGB: 0,
    windowHours: 0,
  },
  topProcesses: [],
  updatedAt: '',
  telegramReady: false,
  cpuHist: [],
  ramHist: [],
  gpuHist: [],
  diskHist: [],
};

const INITIAL_AI_BRAIN_STATUS: AIBrainLiveStatus = {
  connected: true,
  activeId: 'AUTO',
  activeLabel: 'Auto-AI · Đang tự động kết nối...',
  activeTier: 'SMART_ENGINE',
  latencyMs: null,
  totalQueries: 0,
  hasSavedKey: false,
  keyPreview: '',
  detected: {
    gemini: false,
    openai: false,
    groq: false,
    openrouter: false,
    smartEngine: true,
  },
};

export const useBusinessStore = create<BusinessState>()(
  persist(
    (set, get) => ({
      opsLive: INITIAL_OPS_LIVE,
      aiBrainStatus: INITIAL_AI_BRAIN_STATUS,
      setAiBrainStatus: (patch) =>
        set((s) => ({ aiBrainStatus: { ...s.aiBrainStatus, ...patch } })),
      companyProfile: {
        name: 'CLAW3D CORP HQ',
        industry: 'Công nghệ AI & Giải pháp Doanh nghiệp',
        sprintGoal: 'Đồng bộ đa phòng ban 6 phân hệ & Đạt 500tr doanh thu tuần',
        revenueTarget: 500000000,
        openingCash: 120000000,
        llmProvider: 'AUTO',
        llmApiKey: '',
        llmModel: '',
        llmBaseUrl: 'http://127.0.0.1:11434/v1',
        llmAutoVoiceReply: true,
      },
      products: DEFAULT_CATALOG_16,
      inventoryLogs: [
        { id: 'INV-1', sku: 'CLAW-ENT', productName: 'Gói CLAW3D Enterprise HQ (Năm)', type: 'XUẤT BÁN', qtyChange: -1, note: 'Đơn ORD-1001', time: '08:30' },
        { id: 'INV-2', sku: 'POS-TERM', productName: 'Thiết bị POS Cảm Ứng 3D', type: 'NHẬP KHO', qtyChange: 5, note: 'Nhập bổ sung kho trung tâm', time: '08:10' },
      ],
      customers: [
        { id: 'C1', name: 'Nguyễn Minh Tuấn', phone: '0909 123 456', company: 'TechCorp VN', stage: 'Báo giá', debt: 8500000, dueDate: '12/12/2026', debtStatus: 'Sắp đến hạn', lastContact: 'Hôm nay 09:10', note: 'Đặt cọc triển khai, còn nợ 8.5tr sắp đến hạn' },
        { id: 'C2', name: 'Trần Thị Mai', phone: '0912 888 999', company: 'Mỹ Phẩm Aura', stage: 'Đang tư vấn', debt: 4500000, dueDate: '05/12/2026', debtStatus: 'Quá hạn', lastContact: 'Hôm qua', note: 'Đơn ORD-1002 quá hạn thanh toán 4.5tr' },
        { id: 'C3', name: 'Lê Hoàng Long', phone: '0988 456 789', company: 'Chuỗi F&B Sáng Tạo', stage: 'Chốt', debt: 0, dueDate: '08/12/2026', debtStatus: 'Đã thu', lastContact: '2 ngày trước', note: 'Khách VIP đã thanh toán đủ' },
        { id: 'C4', name: 'Phạm Quỳnh Anh', phone: '0933 222 111', company: 'Logistics Đất Việt', stage: 'Mới', debt: 0, dueDate: '-', debtStatus: 'Đã thu', lastContact: '10 phút trước', note: 'Để lại SĐT từ Facebook Ads' },
        { id: 'C5', name: 'Đỗ Hải Nam', phone: '0977 334 556', company: 'Nội Thất An Khang', stage: 'Đang tư vấn', debt: 0, dueDate: '-', debtStatus: 'Đã thu', lastContact: '30 phút trước', note: 'Quan tâm POS Cảm Ứng 3D & Camera AI' },
        { id: 'C6', name: 'Võ Minh Hằng', phone: '0918 654 321', company: 'Spa Thanh Xuân', stage: 'Mới', debt: 0, dueDate: '-', debtStatus: 'Đã thu', lastContact: '5 phút trước', note: 'Hỏi gói Chatbot CSKH 24/7 trên Zalo' },
      ],
      orders: [
        {
          id: 'ORD-1001',
          customerId: 'C3',
          customerName: 'Lê Hoàng Long',
          items: [{ productId: 'P1', name: 'Gói CLAW3D Enterprise HQ (Năm)', qty: 1, price: 15000000 }],
          discountPercent: 0,
          paymentMethod: 'Chuyển khoản',
          total: 15000000,
          paid: 15000000,
          debt: 0,
          type: 'Hóa đơn',
          shippingStatus: 'Hoàn thành',
          createdAt: '08/12 08:30',
          exported: true,
        },
        {
          id: 'ORD-1002',
          customerId: 'C2',
          customerName: 'Trần Thị Mai',
          items: [{ productId: 'P2', name: 'Gói Mở rộng 5 AI Agents', qty: 1, price: 4500000 }],
          discountPercent: 0,
          paymentMethod: 'Công nợ',
          total: 4500000,
          paid: 0,
          debt: 4500000,
          type: 'POS',
          shippingStatus: 'Đang đóng gói',
          createdAt: '08/12 08:50',
          exported: true,
        },
      ],
      chats: [
        {
          id: 'CH-1',
          channel: 'Facebook',
          customerName: 'Phạm Quỳnh Anh',
          phone: '0933 222 111',
          assignedTo: '@CS',
          status: 'Chờ trả lời',
          messages: [
            { sender: 'Khách', text: 'Chào công ty, bên mình muốn xem demo văn phòng 3D quản lý kho và POS cho 20 nhân sự thì giá sao ạ?', time: '09:05' },
          ],
        },
        {
          id: 'CH-2',
          channel: 'Zalo',
          customerName: 'Nguyễn Minh Tuấn',
          phone: '0909 123 456',
          assignedTo: '@Sales',
          status: 'Đang xử lý',
          messages: [
            { sender: 'Khách', text: 'Gửi giúp anh file báo giá gói 15 triệu có xuất hóa đơn VAT nhé.', time: '08:55' },
            { sender: 'Agent', text: 'Dạ vâng anh Tuấn, em đang xuất báo giá PDF gửi anh ngay ạ!', time: '08:57' },
          ],
        },
        {
          id: 'CH-3',
          channel: 'Web',
          customerName: 'Võ Minh Hằng',
          phone: '0918 654 321',
          assignedTo: '@CS',
          status: 'Chờ trả lời',
          messages: [
            { sender: 'Khách', text: 'Bên em có gói Chatbot CSKH 24/7 tự chốt đơn không ạ?', time: '09:12' },
          ],
        },
      ],
      campaigns: [
        {
          id: 'MKT-1',
          title: 'Video: Văn Phòng AI 3D Tự Vận Hành 24/7',
          format: 'Video ngắn',
          channel: 'TikTok',
          scheduleTime: '20:00 Hôm nay',
          content: 'Hook 3s: Bạn sẽ làm gì khi 15 nhân sự AI tự đi lại, kiểm kho và chốt đơn trong trụ sở 3D?',
          imagePrompt: 'Futuristic glass corporate 3D office isometric view, glowing cyan screens, 8k render',
          status: 'Đã lên lịch',
        },
        {
          id: 'MKT-2',
          title: 'Ưu đãi Remarketing Khách Hỏi Giá',
          format: 'Carousel',
          channel: 'Facebook',
          scheduleTime: '14:00 Ngày mai',
          content: 'Tặng ngay 3 tháng sử dụng Module AI CSKH khi nâng cấp gói Enterprise trong tuần này!',
          imagePrompt: 'Minimalist corporate promo banner emerald and dark slate glassmorphism',
          status: 'Nháp',
        },
      ],
      marketingVideos: [],
      externalVideoApiKey: '',
      cashbook: [
        { id: 'CF-1', type: 'THU', amount: 15000000, category: 'Bán hàng POS', note: 'Thu tiền đơn ORD-1001 (Lê Hoàng Long)', date: '08/12 08:30' },
        { id: 'CF-2', type: 'CHI', amount: 3200000, category: 'Hạ tầng Cloud & AI API', note: 'Thanh toán cụm GPU & WebSocket Server', date: '08/12 08:40' },
        { id: 'CF-3', type: 'THU', amount: 8000000, category: 'Dịch vụ triển khai', note: 'Đặt cọc triển khai TechCorp', date: '08/12 09:00' },
      ],
      techTickets: [
        { id: 'TECH-1', title: 'Tối ưu WebGL 60 FPS cho Tầng 2 & Cánh mở rộng', assignee: '@Dev', severity: 'P1', status: 'Đang xử lý', createdAt: '08:45' },
        { id: 'TECH-2', title: 'Review PR #482: EventBus đồng bộ 6 phân hệ OS', assignee: '@CTO', severity: 'P1', status: 'Chờ Review', createdAt: '08:30' },
        { id: 'TECH-3', title: 'Auto-Test WebSocket Latency < 15ms', assignee: '@QA', severity: 'P2', status: 'Hoàn thành', createdAt: '08:15' },
      ],
      techLogs: [
        { id: 'LOG-1', level: 'DEPLOY', text: '@DevOps: Build v6.0 live on Edge · Uptime 99.99%', time: '09:15' },
        { id: 'LOG-2', level: 'PASS', text: '@QA: 48/48 E2E integration tests passed (CRM → POS → Finance)', time: '09:12' },
        { id: 'LOG-3', level: 'INFO', text: '@Dev: Pushed commit #482 feat(hq): Floor 2 glass elevator & 16 SKUs', time: '09:08' },
      ],
      ciCdStage: 4,
      staff: DEFAULT_STAFF_28,
      dismissedRoles: [],
      customZones: [],
      moduleAutoWork: {
        SALES: true,
        CRM: true,
        MARKETING: true,
        FINANCE: true,
        HR: true,
        TECH: true,
      },
      moduleLastAction: {
        SALES: { agent: '@Sales', text: 'Đang theo dõi 16 mã hàng & đồng bộ kệ kho 3D', time: '09:15' },
        CRM: { agent: '@CS', text: 'Sẵn sàng tự trả lời Inbox FB/Zalo & đẩy Pipeline', time: '09:15' },
        MARKETING: { agent: '@CMO', text: 'Studio Video AI HD sẵn sàng sản xuất nội dung', time: '09:15' },
        FINANCE: { agent: '@CFO', text: 'Đang giám sát Sổ quỹ & Công nợ khách hàng', time: '09:15' },
        HR: { agent: '@HR', text: 'Đã chấm công chuẩn 26 ngày & theo dõi năng lượng 3D', time: '09:15' },
        TECH: { agent: '@CTO', text: 'CI/CD Pipeline xanh · Uptime 99.99%', time: '09:15' },
      },
      salesBoostMode: 'NORMAL',

      updateCompanyProfile: (patch) =>
        set((s) => ({ companyProfile: { ...s.companyProfile, ...patch } })),

      setSalesBoostMode: (mode) =>
        set((s) => ({
          salesBoostMode: mode,
          moduleLastAction: {
            ...s.moduleLastAction,
            SALES: {
              agent: '@Sales',
              text:
                mode === 'TURBO'
                  ? '🚀 Bật chế độ Bùng nổ KPI (Auto-Turbo: 1 đơn/4-6s)!'
                  : mode === 'PEAK'
                  ? '🔥 Bật chế độ Cao điểm / Flash Sale (1 đơn/8-12s)!'
                  : '🐢 Chuyển chế độ bán hàng Bình thường (1 đơn/25-40s).',
              time: nowTime(),
            },
          },
        })),

      advanceRevenueTargetIfReached: () => {
        const s = get();
        const totalThu = s.cashbook
          .filter((c) => c.type === 'THU')
          .reduce((sum, c) => sum + c.amount, 0);
        const currentTarget = s.companyProfile.revenueTarget || 500_000_000;
        if (totalThu < currentTarget) {
          return { crossed: false, reachedMilestone: 0, nextTarget: currentTarget };
        }
        const ladder = [
          500_000_000,
          1_000_000_000,
          2_000_000_000,
          5_000_000_000,
          10_000_000_000,
          20_000_000_000,
          50_000_000_000,
        ];
        const nextTarget =
          ladder.find((m) => m > totalThu) ?? Math.ceil((totalThu + 5_000_000_000) / 5_000_000_000) * 5_000_000_000;
        set({
          companyProfile: {
            ...s.companyProfile,
            revenueTarget: nextTarget,
          },
        });
        return { crossed: true, reachedMilestone: currentTarget, nextTarget };
      },

      toggleModuleAutoWork: (key) =>
        set((s) => ({
          moduleAutoWork: { ...s.moduleAutoWork, [key]: !s.moduleAutoWork[key] },
        })),

      setModuleLastAction: (key, agent, text) =>
        set((s) => ({
          moduleLastAction: {
            ...s.moduleLastAction,
            [key]: { agent, text, time: nowTime() },
          },
        })),

      createOrder: (
        customerId,
        cart,
        paidAmount,
        type,
        discountPercent = 0,
        paymentMethod = 'Chuyển khoản',
        voucherCode,
        voucherDiscount = 0
      ) => {
        const state = get();
        const customer = state.customers.find((c) => c.id === customerId);
        if (!customer || cart.length === 0) return null;

        const orderItems: SalesOrder['items'] = [];
        const newInvLogs: InventoryLog[] = [];
        let subtotal = 0;
        const tStr = nowTime();
        const orderId = `ORD-${Math.floor(1003 + Math.random() * 8900)}`;

        const nextProducts = state.products.map((p) => {
          const line = cart.find((c) => c.productId === p.id);
          if (!line || line.qty <= 0) return p;
          orderItems.push({ productId: p.id, name: p.name, qty: line.qty, price: p.price });
          subtotal += p.price * line.qty;
          newInvLogs.push({
            id: `INV-${Date.now()}-${p.sku}`,
            sku: p.sku,
            productName: p.name,
            type: 'XUẤT BÁN',
            qtyChange: -line.qty,
            note: `Xuất đơn ${orderId} (${customer.name})`,
            time: tStr,
          });
          return { ...p, stock: Math.max(0, p.stock - line.qty) };
        });

        const afterPct = Math.round(subtotal * (1 - Math.min(50, Math.max(0, discountPercent)) / 100));
        const total = Math.max(0, afterPct - Math.max(0, voucherDiscount));
        const paid = Math.min(total, Math.max(0, paidAmount));
        const debt = Math.max(0, total - paid);

        const newOrder: SalesOrder = {
          id: orderId,
          customerId,
          customerName: customer.name,
          items: orderItems,
          discountPercent,
          voucherCode: voucherCode || undefined,
          voucherDiscount: voucherDiscount > 0 ? voucherDiscount : undefined,
          paymentMethod,
          total,
          paid,
          debt,
          type,
          shippingStatus: 'Đang đóng gói',
          createdAt: `Hôm nay ${tStr}`,
        };

        const nextCustomers = state.customers.map((c) =>
          c.id === customerId
            ? {
                ...c,
                debt: c.debt + debt,
                debtStatus: c.debt + debt > 0 ? ('Sắp đến hạn' as const) : ('Đã thu' as const),
                dueDate: debt > 0 ? '15/12/2026' : c.dueDate,
                stage: 'Chốt' as const,
                lastContact: `Chốt đơn (${tStr})`,
              }
            : c
        );

        const nextCash =
          paid > 0
            ? [
                {
                  id: `CF-${Date.now()}`,
                  type: 'THU' as const,
                  amount: paid,
                  category: `${type} (${paymentMethod})`,
                  note: `Thu đơn ${orderId} — ${customer.name}`,
                  date: `Hôm nay ${tStr}`,
                },
                ...state.cashbook,
              ]
            : state.cashbook;

        set({
          products: nextProducts,
          inventoryLogs: [...newInvLogs, ...state.inventoryLogs].slice(0, 40),
          orders: [newOrder, ...state.orders].slice(0, 30),
          customers: nextCustomers,
          cashbook: nextCash,
          moduleLastAction: {
            ...state.moduleLastAction,
            SALES: { agent: '@Sales', text: `Vừa xuất đơn ${orderId} (${total.toLocaleString('vi-VN')}đ) cho ${customer.name}`, time: tStr },
            FINANCE: paid > 0
              ? { agent: '@CFO', text: `Đã ghi phiếu thu +${paid.toLocaleString('vi-VN')}đ từ đơn ${orderId}`, time: tStr }
              : state.moduleLastAction.FINANCE,
          },
        });

        return newOrder;
      },

      updateOrderShippingStatus: (orderId, status) =>
        set((s) => ({
          orders: s.orders.map((o) => (o.id === orderId ? { ...o, shippingStatus: status } : o)),
          moduleLastAction: {
            ...s.moduleLastAction,
            SALES: { agent: '@Sales', text: `Cập nhật vận chuyển đơn ${orderId} → ${status}`, time: nowTime() },
          },
        })),

      cancelOrder: (orderId) => {
        const s = get();
        const ord = s.orders.find((o) => o.id === orderId);
        if (!ord || ord.shippingStatus === 'Hủy / Hoàn trả') return false;
        const tStr = nowTime();

        // Restore inventory stock
        const returnLogs: InventoryLog[] = [];
        const nextProducts = s.products.map((p) => {
          const line = ord.items.find((it) => it.productId === p.id);
          if (!line) return p;
          returnLogs.push({
            id: `INV-RET-${Date.now()}-${p.sku}`,
            sku: p.sku,
            productName: p.name,
            type: 'NHẬP KHO',
            qtyChange: line.qty,
            note: `Hoàn kho hủy đơn ${ord.id}`,
            time: tStr,
          });
          return { ...p, stock: p.stock + line.qty };
        });

        // Refund paid cash in Tab 4 & reduce customer debt if any
        const nextCash =
          ord.paid > 0
            ? [
                {
                  id: `CF-REF-${Date.now()}`,
                  type: 'CHI' as const,
                  amount: ord.paid,
                  category: 'Hoàn tiền hủy đơn',
                  note: `Hoàn trả đơn hủy ${ord.id} — ${ord.customerName}`,
                  date: `Hôm nay ${tStr}`,
                },
                ...s.cashbook,
              ]
            : s.cashbook;

        const nextCustomers = s.customers.map((c) => {
          if (c.id !== ord.customerId || ord.debt <= 0) return c;
          const nextDebt = Math.max(0, c.debt - ord.debt);
          return {
            ...c,
            debt: nextDebt,
            debtStatus: nextDebt === 0 ? ('Đã thu' as const) : c.debtStatus,
          };
        });

        set({
          products: nextProducts,
          inventoryLogs: [...returnLogs, ...s.inventoryLogs].slice(0, 40),
          orders: s.orders.map((o) => (o.id === orderId ? { ...o, shippingStatus: 'Hủy / Hoàn trả' as const } : o)),
          cashbook: nextCash,
          customers: nextCustomers,
          moduleLastAction: {
            ...s.moduleLastAction,
            SALES: { agent: '@Sales', text: `Đã hủy đơn ${ord.id} & hoàn tồn kho tự động`, time: tStr },
            FINANCE: { agent: '@CFO', text: `Ghi nhận hoàn trả hủy đơn ${ord.id} (-${ord.paid.toLocaleString('vi-VN')}đ)`, time: tStr },
          },
        });
        return true;
      },

      restockProduct: (productId, qty, recordExpense = true) =>
        set((s) => {
          const prod = s.products.find((p) => p.id === productId);
          if (!prod || qty <= 0) return s;
          const tStr = nowTime();
          const expense = prod.cost * qty;
          return {
            products: s.products.map((p) => (p.id === productId ? { ...p, stock: p.stock + qty } : p)),
            inventoryLogs: [
              {
                id: `INV-${Date.now()}`,
                sku: prod.sku,
                productName: prod.name,
                type: 'NHẬP KHO' as const,
                qtyChange: qty,
                note: `Phiếu nhập +${qty} sản phẩm`,
                time: tStr,
              },
              ...s.inventoryLogs,
            ].slice(0, 40),
            cashbook: recordExpense
              ? [
                  {
                    id: `CF-${Date.now()}`,
                    type: 'CHI' as const,
                    amount: expense,
                    category: 'Nhập hàng kho',
                    note: `Nhập +${qty} ${prod.sku} (${prod.name})`,
                    date: `Hôm nay ${tStr}`,
                  },
                  ...s.cashbook,
                ]
              : s.cashbook,
            moduleLastAction: {
              ...s.moduleLastAction,
              SALES: { agent: '@Sales', text: `Vừa nhập +${qty} mã ${prod.sku} vào kho`, time: tStr },
              FINANCE: recordExpense
                ? { agent: '@CFO', text: `Ghi phiếu chi nhập kho -${expense.toLocaleString('vi-VN')}đ (${prod.sku})`, time: tStr }
                : s.moduleLastAction.FINANCE,
            },
          };
        }),

      bulkRestockLowStock: () => {
        const s = get();
        const lowItems = s.products.filter((p) => p.stock <= 5);
        if (lowItems.length === 0) return { count: 0, totalCost: 0 };

        const qtyAdd = 15;
        let totalCost = 0;
        const tStr = nowTime();
        const newLogs: InventoryLog[] = [];

        const nextProducts = s.products.map((p) => {
          if (p.stock > 5) return p;
          totalCost += p.cost * qtyAdd;
          newLogs.push({
            id: `INV-${Date.now()}-${p.sku}`,
            sku: p.sku,
            productName: p.name,
            type: 'NHẬP KHO',
            qtyChange: qtyAdd,
            note: 'Nhập lô hàng tự động (tồn <= 5)',
            time: tStr,
          });
          return { ...p, stock: p.stock + qtyAdd };
        });

        set({
          products: nextProducts,
          inventoryLogs: [...newLogs, ...s.inventoryLogs].slice(0, 40),
          cashbook: [
            {
              id: `CF-${Date.now()}`,
              type: 'CHI',
              amount: totalCost,
              category: 'Nhập lô hàng tự động',
              note: `Nhập tự động +${qtyAdd} cho ${lowItems.length} mã sắp hết (${lowItems.map((x) => x.sku).join(', ')})`,
              date: `Hôm nay ${tStr}`,
            },
            ...s.cashbook,
          ],
          moduleLastAction: {
            ...s.moduleLastAction,
            SALES: { agent: '@Sales', text: `Đã nhập lô tự động cho ${lowItems.length} mã hàng sắp hết`, time: tStr },
            FINANCE: { agent: '@CFO', text: `Đã ghi phiếu chi nhập lô -${totalCost.toLocaleString('vi-VN')}đ`, time: tStr },
          },
        });
        return { count: lowItems.length, totalCost };
      },

      addProduct: (sku, name, price, cost, stock, category, imageUrl) =>
        set((s) => {
          const cleanSku = sku.toUpperCase();
          return {
            products: [
              {
                id: `P-${Date.now()}`,
                sku: cleanSku,
                name,
                price,
                cost,
                stock,
                category,
                imageUrl: imageUrl || generateProductArtworkUrl(cleanSku, name, category),
              },
              ...s.products,
            ],
            inventoryLogs: [
              {
                id: `INV-${Date.now()}`,
                sku: cleanSku,
                productName: name,
                type: 'NHẬP KHO' as const,
                qtyChange: stock,
                note: 'Khởi tạo mã hàng mới',
                time: nowTime(),
              },
              ...s.inventoryLogs,
            ].slice(0, 40),
          };
        }),

      updateProduct: (id, patch) =>
        set((s) => ({
          products: s.products.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        })),

      deleteProduct: (id) =>
        set((s) => ({
          products: s.products.filter((p) => p.id !== id),
        })),

      logStockAudit: () =>
        set((s) => ({
          inventoryLogs: [
            {
              id: `INV-${Date.now()}`,
              sku: 'ALL-SKU',
              productName: `Kiểm kê ${s.products.length} mã hàng`,
              type: 'KIỂM KHO' as const,
              qtyChange: 0,
              note: `@Sales kiểm kho 3D khớp 100%`,
              time: nowTime(),
            },
            ...s.inventoryLogs,
          ].slice(0, 40),
        })),

      markOrderExported: (orderId) =>
        set((s) => ({
          orders: s.orders.map((o) => (o.id === orderId ? { ...o, exported: true } : o)),
        })),

      moveCustomerStage: (customerId, stage) =>
        set((s) => {
          const c = s.customers.find((x) => x.id === customerId);
          return {
            customers: s.customers.map((x) =>
              x.id === customerId ? { ...x, stage, lastContact: `Chuyển ${stage} (${nowTime()})` } : x
            ),
            moduleLastAction: c
              ? {
                  ...s.moduleLastAction,
                  CRM: { agent: '@CS', text: `Chuyển ${c.name} sang cột "${stage}"`, time: nowTime() },
                }
              : s.moduleLastAction,
          };
        }),

      addCustomer: (name, phone, company, note = 'Khách hàng mới từ CRM') => {
        const state = get();
        const normName = normalizeName(name);
        const normPhone = phone.replace(/\s+/g, '');
        const existing = state.customers.find(
          (c) => normalizeName(c.name) === normName || (normPhone.length >= 8 && c.phone.replace(/\s+/g, '') === normPhone)
        );
        if (existing) {
          // Deduplicate: update existing customer instead of adding a duplicate!
          set((s) => ({
            customers: s.customers.map((c) =>
              c.id === existing.id ? { ...c, lastContact: `Tương tác lại (${nowTime()})`, note } : c
            ),
          }));
          return existing;
        }
        const created: CustomerItem = {
          id: `C-${Date.now()}-${Math.floor(Math.random() * 900)}`,
          name: name.trim(),
          phone,
          company,
          stage: 'Mới',
          debt: 0,
          dueDate: '-',
          debtStatus: 'Đã thu',
          lastContact: `Vừa thêm (${nowTime()})`,
          note,
        };
        set((s) => ({
          customers: [created, ...s.customers],
          moduleLastAction: {
            ...s.moduleLastAction,
            CRM: { agent: '@CS', text: `Tiếp nhận khách mới ${created.name} (${company})`, time: nowTime() },
          },
        }));
        return created;
      },

      deleteCustomer: (customerId) =>
        set((s) => ({
          customers: s.customers.filter((c) => c.id !== customerId),
        })),

      collectCustomerDebt: (customerId, amount) =>
        set((s) => {
          const cust = s.customers.find((c) => c.id === customerId);
          if (!cust || amount <= 0) return s;
          const collect = Math.min(cust.debt, amount);
          if (collect <= 0) return s;
          const remain = Math.max(0, cust.debt - collect);
          const tStr = nowTime();
          return {
            customers: s.customers.map((c) =>
              c.id === customerId
                ? {
                    ...c,
                    debt: remain,
                    debtStatus: remain === 0 ? ('Đã thu' as const) : c.debtStatus,
                    lastContact: `Đã thu nợ (${tStr})`,
                  }
                : c
            ),
            cashbook: [
              {
                id: `CF-${Date.now()}`,
                type: 'THU',
                amount: collect,
                category: 'Thu công nợ khách hàng',
                note: `Thu công nợ từ ${cust.name} (${cust.company})`,
                date: `Hôm nay ${tStr}`,
              },
              ...s.cashbook,
            ],
            moduleLastAction: {
              ...s.moduleLastAction,
              FINANCE: { agent: '@CFO', text: `Thu đủ công nợ +${collect.toLocaleString('vi-VN')}đ từ ${cust.name}`, time: tStr },
            },
          };
        }),

      replyChat: (chatId, text) =>
        set((s) => {
          const target = s.chats.find((ch) => ch.id === chatId);
          const tStr = nowTime();
          return {
            chats: s.chats.map((ch) =>
              ch.id === chatId
                ? {
                    ...ch,
                    status: 'Đã chốt',
                    messages: [...ch.messages, { sender: 'Agent' as const, text, time: tStr }],
                  }
                : ch
            ),
            moduleLastAction: target
              ? {
                  ...s.moduleLastAction,
                  CRM: { agent: '@CS', text: `Vừa trả lời khách ${target.customerName} (${target.channel})`, time: tStr },
                }
              : s.moduleLastAction,
          };
        }),

      assignChatAgent: (chatId, agent) =>
        set((s) => ({
          chats: s.chats.map((ch) => (ch.id === chatId ? { ...ch, assignedTo: agent, status: 'Đang xử lý' } : ch)),
        })),

      markCustomerRemarketed: (customerId) =>
        set((s) => ({
          customers: s.customers.map((c) =>
            c.id === customerId ? { ...c, remarketed: true, lastContact: `Remarketing (${nowTime()})` } : c
          ),
        })),

      receiveCustomerMessage: (channel, customerName, text) =>
        set((s) => {
          const existing = s.chats.find((c) => normalizeName(c.customerName) === normalizeName(customerName));
          const tStr = nowTime();
          if (existing) {
            return {
              chats: s.chats.map((c) =>
                c.id === existing.id
                  ? {
                      ...c,
                      status: 'Chờ trả lời' as const,
                      messages: [...c.messages, { sender: 'Khách' as const, text, time: tStr }],
                    }
                  : c
              ),
            };
          }
          return {
            chats: [
              {
                id: `CH-${Date.now()}-${Math.floor(Math.random() * 900)}`,
                channel,
                customerName,
                phone: `09${Math.floor(10 + Math.random() * 89)} ${Math.floor(100 + Math.random() * 899)} ${Math.floor(100 + Math.random() * 899)}`,
                assignedTo: '@CS' as const,
                status: 'Chờ trả lời' as const,
                messages: [{ sender: 'Khách' as const, text, time: tStr }],
              },
              ...s.chats,
            ].slice(0, 18),
          };
        }),

      logDebtReminderToChat: (customerName, phone, text) =>
        set((s) => {
          const existing = s.chats.find((c) => normalizeName(c.customerName) === normalizeName(customerName));
          if (existing) {
            return {
              chats: s.chats.map((c) =>
                c.id === existing.id
                  ? {
                      ...c,
                      messages: [...c.messages, { sender: 'Agent' as const, text, time: nowTime() }],
                    }
                  : c
              ),
            };
          }
          return {
            chats: [
              {
                id: `CH-${Date.now()}`,
                channel: 'Zalo' as const,
                customerName,
                phone,
                assignedTo: '@CFO' as const,
                status: 'Đang xử lý' as const,
                messages: [{ sender: 'Agent' as const, text, time: nowTime() }],
              },
              ...s.chats,
            ].slice(0, 18),
          };
        }),

      addCampaign: (c) =>
        set((s) => ({
          campaigns: [{ ...c, id: `MKT-${Date.now()}` }, ...s.campaigns].slice(0, 20),
          moduleLastAction: {
            ...s.moduleLastAction,
            MARKETING: { agent: '@CMO', text: `Vừa tạo chiến dịch "${c.title}"`, time: nowTime() },
          },
        })),

      cycleCampaignStatus: (id) =>
        set((s) => ({
          campaigns: s.campaigns.map((c) => {
            if (c.id !== id) return c;
            const next = c.status === 'Nháp' ? 'Đã lên lịch' : c.status === 'Đã lên lịch' ? 'Đã đăng' : 'Nháp';
            return { ...c, status: next };
          }),
        })),

      addMarketingVideo: (v) => {
        const tStr = nowTime();
        const created: MarketingVideo = {
          ...v,
          id: `VID-${Math.floor(100 + Math.random() * 900)}`,
          views: 120 + Math.floor(Math.random() * 280),
          likes: 18 + Math.floor(Math.random() * 45),
          leadsGenerated: 0,
          createdAt: tStr,
          status: 'Đã đăng',
        };
        set((s) => ({
          marketingVideos: [created, ...s.marketingVideos].slice(0, 12),
          moduleLastAction: {
            ...s.moduleLastAction,
            MARKETING: { agent: '@CMO', text: `Xuất bản Video AI ${created.id} (${created.sku})`, time: tStr },
          },
        }));
        return created;
      },

      updateVideoMetrics: (id, addViews, addLikes, addLeads) =>
        set((s) => ({
          marketingVideos: s.marketingVideos.map((v) =>
            v.id === id
              ? {
                  ...v,
                  views: v.views + addViews,
                  likes: v.likes + addLikes,
                  leadsGenerated: v.leadsGenerated + addLeads,
                  status: v.views + addViews >= 1500 ? 'Đang viral' : v.status,
                }
              : v
          ),
        })),

      setExternalVideoApiKey: (key) => set({ externalVideoApiKey: key }),

      addCashEntry: (entry) =>
        set((s) => ({
          cashbook: [{ ...entry, id: `CF-${Date.now()}`, date: `Hôm nay ${nowTime()}` }, ...s.cashbook],
        })),

      payMonthlyPayroll: () => {
        const stList = get().staff;
        const total = stList.reduce((sum, st) => sum + calcStaffNetSalary(st).net, 0);
        const tStr = nowTime();
        set((s) => ({
          cashbook: [
            {
              id: `CF-${Date.now()}`,
              type: 'CHI',
              amount: total,
              category: 'Chi trả lương tháng',
              note: `Chốt & trả lương tháng cho ${stList.length} nhân sự (Lương + OT + KPI)`,
              date: `Hôm nay ${tStr}`,
            },
            ...s.cashbook,
          ],
          moduleLastAction: {
            ...s.moduleLastAction,
            FINANCE: { agent: '@CFO', text: `Đã chốt & trả lương tháng -${total.toLocaleString('vi-VN')}đ`, time: tStr },
          },
        }));
        return total;
      },

      addTechTicket: (title, assignee, severity) =>
        set((s) => {
          const id = `TECH-${Math.floor(100 + Math.random() * 900)}`;
          const tStr = nowTime();
          return {
            techTickets: [
              { id, title, assignee, severity, status: 'Mở' as const, createdAt: tStr },
              ...s.techTickets,
            ].slice(0, 20),
            techLogs: [
              { id: `LOG-${Date.now()}`, level: 'INFO' as const, text: `${assignee}: Created ${id} (${severity}) — ${title}`, time: tStr },
              ...s.techLogs,
            ].slice(0, 30),
            moduleLastAction: {
              ...s.moduleLastAction,
              TECH: { agent: assignee, text: `Nhận ticket ${id}: ${title}`, time: tStr },
            },
          };
        }),

      advanceTechTicket: (id) =>
        set((s) => {
          const target = s.techTickets.find((t) => t.id === id);
          const tStr = nowTime();
          const nextStatus =
            target?.status === 'Mở'
              ? ('Đang xử lý' as const)
              : target?.status === 'Đang xử lý'
              ? ('Chờ Review' as const)
              : ('Hoàn thành' as const);
          return {
            techTickets: s.techTickets.map((t) => (t.id === id ? { ...t, status: nextStatus } : t)),
            techLogs: target
              ? [
                  {
                    id: `LOG-${Date.now()}`,
                    level: nextStatus === 'Hoàn thành' ? ('PASS' as const) : ('INFO' as const),
                    text: `${target.assignee}: ${id} → ${nextStatus} (${target.title})`,
                    time: tStr,
                  },
                  ...s.techLogs,
                ].slice(0, 30)
              : s.techLogs,
            moduleLastAction: target
              ? {
                  ...s.moduleLastAction,
                  TECH: { agent: target.assignee, text: `Cập nhật ${id} → ${nextStatus}`, time: tStr },
                }
              : s.moduleLastAction,
          };
        }),

      deleteTechTicket: (id) =>
        set((s) => ({
          techTickets: s.techTickets.filter((t) => t.id !== id),
        })),

      addTechLog: (level, text) =>
        set((s) => ({
          techLogs: [{ id: `LOG-${Date.now()}-${Math.random()}`, level, text, time: nowTime() }, ...s.techLogs].slice(0, 35),
        })),

      setCiCdStage: (stage) => set({ ciCdStage: stage }),

      adjustStaffWorkDays: (role, delta) =>
        set((s) => ({
          staff: s.staff.map((st) =>
            st.role === role ? { ...st, workDays: Math.min(26, Math.max(0, st.workDays + delta)) } : st
          ),
        })),

      adjustStaffOtDays: (role, delta) =>
        set((s) => ({
          staff: s.staff.map((st) =>
            st.role === role ? { ...st, otDays: Math.min(15, Math.max(0, (st.otDays || 0) + delta)) } : st
          ),
        })),

      setStaffAttendanceTotals: (role, workDays, otDays) =>
        set((s) => ({
          staff: s.staff.map((st) =>
            st.role === role
              ? {
                  ...st,
                  workDays: Math.min(26, Math.max(0, Math.round(workDays * 10) / 10)),
                  otDays: Math.min(15, Math.max(0, Math.round(otDays * 10) / 10)),
                }
              : st
          ),
        })),

      adjustStaffBonus: (role, bonus) =>
        set((s) => ({
          staff: s.staff.map((st) => (st.role === role ? { ...st, kpiBonus: Math.max(0, bonus) } : st)),
        })),

      rewardStaffHot: (role, amount) =>
        set((s) => ({
          staff: s.staff.map((st) =>
            st.role === role
              ? { ...st, kpiBonus: (st.kpiBonus || 0) + amount, kpiPercent: Math.min(100, (st.kpiPercent || 90) + 3) }
              : st
          ),
          moduleLastAction: {
            ...s.moduleLastAction,
            HR: { agent: '@HR', text: `Ghi nhận thưởng nóng +${amount.toLocaleString('vi-VN')}đ cho ${role}`, time: nowTime() },
          },
        })),

      updateStaffProfile: (role, patch) =>
        set((s) => ({
          staff: s.staff.map((st) => {
            if (st.role !== role) return st;
            return {
              ...st,
              ...(patch.name !== undefined ? { name: patch.name.trim() || st.name } : {}),
              ...(patch.title !== undefined ? { title: patch.title.trim() || st.title } : {}),
              ...(patch.department !== undefined ? { department: patch.department.trim() || st.department } : {}),
              ...(patch.baseSalary !== undefined ? { baseSalary: Math.max(0, Number(patch.baseSalary) || 0) } : {}),
              ...(patch.kpiBonus !== undefined ? { kpiBonus: Math.max(0, Number(patch.kpiBonus) || 0) } : {}),
              ...(patch.kpiPercent !== undefined
                ? { kpiPercent: Math.max(0, Math.min(100, Math.round(Number(patch.kpiPercent) || 0))) }
                : {}),
            };
          }),
          moduleLastAction: {
            ...s.moduleLastAction,
            HR: {
              agent: '@HR',
              text: `Cập nhật hồ sơ & tên nhân sự ${role}${patch.name ? ` → ${patch.name}` : ''}`,
              time: nowTime(),
            },
          },
        })),

      removeStaff: (role) => {
        if (role === '@CEO') return false; // Protect @CEO
        set((s) => ({
          staff: s.staff.filter((st) => st.role !== role),
          dismissedRoles: s.dismissedRoles.includes(role) ? s.dismissedRoles : [...s.dismissedRoles, role],
          moduleLastAction: {
            ...s.moduleLastAction,
            HR: { agent: '@HR', text: `Đã hoàn tất thủ tục offboard nhân sự ${role}`, time: nowTime() },
          },
        }));
        return true;
      },

      recordDailyAttendance: () =>
        set((s) => ({
          staff: s.staff.map((st) => {
            if (st.workDays < 26) return { ...st, workDays: st.workDays + 1 };
            return { ...st, otDays: Math.min(15, (st.otDays || 0) + 1) };
          }),
          moduleLastAction: {
            ...s.moduleLastAction,
            HR: { agent: '@HR', text: `Đã tự động chấm công đầu ngày cho ${s.staff.length} nhân sự`, time: nowTime() },
          },
        })),

      addCustomZone: (name, subtitle, color, agentName, placement = 'FLOOR_2') => {
        const existing = get().customZones.filter((z) => (z.placement ?? 'NORTH') === placement);
        const idx = existing.length;
        let center = { x: -24 + idx * 14, y: 0, z: -28 };
        if (placement === 'FLOOR_2') {
          center = { x: -20 + (idx % 4) * 14, y: 4.2, z: -10 + Math.floor(idx / 4) * 14 };
        } else if (placement === 'WING_EAST') {
          center = { x: 40, y: 0, z: -12 + idx * 13 };
        } else if (placement === 'WING_WEST') {
          center = { x: -40, y: 0, z: -12 + idx * 13 };
        }

        const newZone: CustomZoneDefinition = {
          id: `ZONE_CUSTOM_${Date.now()}`,
          name,
          subtitle,
          color,
          agentName,
          center,
          placement,
        };
        set((s) => ({
          customZones: [...s.customZones, newZone],
          moduleLastAction: {
            ...s.moduleLastAction,
            HR: { agent: '@COO', text: `Mở rộng trụ sở: xây mới ${name} (${placement}) & tuyển ${agentName}`, time: nowTime() },
          },
        }));
        return newZone;
      },

      removeCustomZone: (id) =>
        set((s) => {
          const target = s.customZones.find((z) => z.id === id);
          return {
            customZones: s.customZones.filter((z) => z.id !== id),
            moduleLastAction: target
              ? {
                  ...s.moduleLastAction,
                  HR: { agent: '@COO', text: `Đã giải phóng mặt bằng & gỡ phòng ${target.name}`, time: nowTime() },
                }
              : s.moduleLastAction,
          };
        }),

      setOpsConnected: (connected) =>
        set((s) => ({
          opsLive: {
            ...s.opsLive,
            connected,
          },
        })),

      setOpsMetrics: (payload) =>
        set((s) => {
          const wsNode = payload.nodes.find((n) => n.role === 'WORKSTATION') || payload.nodes[0];
          const cpuVal = wsNode?.cpuPct ?? 0;
          const ramVal = wsNode?.ramUsedGB ?? 0;
          const gpuVal = wsNode?.gpuLoadPct ?? wsNode?.gpuTempC ?? 0;
          const diskVal = wsNode?.diskPct ?? 0;
          const pushHist = (arr: number[], val: number) =>
            arr.length === 0 ? Array(10).fill(val) : [...arr.slice(-19), val];

          return {
            opsLive: {
              connected: true,
              verdict: payload.verdict,
              onlineCount: payload.onlineCount,
              totalNodes: payload.totalNodes,
              p0Count: payload.p0Count,
              p1Count: payload.p1Count,
              nodes: payload.nodes,
              incidents: payload.incidents,
              delta24h: payload.delta24h,
              topProcesses: payload.topProcesses,
              updatedAt: payload.updatedAt,
              telegramReady: payload.telegramReady,
              cpuHist: pushHist(s.opsLive.cpuHist, cpuVal),
              ramHist: pushHist(s.opsLive.ramHist, ramVal),
              gpuHist: pushHist(s.opsLive.gpuHist, gpuVal),
              diskHist: pushHist(s.opsLive.diskHist, diskVal),
            },
          };
        }),
    }),
    {
      name: 'claw3d-business-os-v3',
      partialize: (state) => {
        const { opsLive: _omit, aiBrainStatus: _omitAi, ...persisted } = state;
        return persisted;
      },
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        state.opsLive = INITIAL_OPS_LIVE;
        state.aiBrainStatus = INITIAL_AI_BRAIN_STATUS;
        if (state.companyProfile && state.companyProfile.llmProvider === 'OFFLINE' && !state.companyProfile.llmApiKey) {
          state.companyProfile = { ...state.companyProfile, llmProvider: 'AUTO' };
        }

        // 1. Merge any missing SKUs from DEFAULT_CATALOG_16 so existing users get all 16 products!
        if (Array.isArray(state.products)) {
          const existingSkus = new Set(state.products.map((p) => p.sku));
          const missing = DEFAULT_CATALOG_16.filter((p) => !existingSkus.has(p.sku));
          const normalizedExisting = state.products.map((p) => {
            const cat =
              p.category === ('Phần mềm' as string) || p.category === ('AI Add-on' as string)
                ? ('Phần mềm & AI' as const)
                : p.category === ('Phần cứng' as string)
                ? ('Phần cứng & Thiết bị' as const)
                : p.category === ('Dịch vụ' as string)
                ? ('Dịch vụ Triển khai' as const)
                : p.category;
            return {
              ...p,
              category: cat,
              imageUrl: p.imageUrl || generateProductArtworkUrl(p.sku, p.name, cat),
            };
          });
          state.products = [...normalizedExisting, ...missing];
        } else {
          state.products = DEFAULT_CATALOG_16;
        }

        if (Array.isArray(state.orders)) {
          state.orders = state.orders.map((o) => ({
            ...o,
            shippingStatus: o.shippingStatus ?? (o.exported ? 'Hoàn thành' : 'Đang đóng gói'),
          }));
        }

        // 2. Deduplicate customers by normalized name (fixes duplicate "Đặng Thành Đạt" etc.)
        if (Array.isArray(state.customers)) {
          const seen = new Set<string>();
          state.customers = state.customers
            .filter((c) => {
              const k = normalizeName(c.name);
              if (seen.has(k)) return false;
              seen.add(k);
              return true;
            })
            .map((c) => ({
              ...c,
              dueDate: c.dueDate || (c.debt > 0 ? '05/12/2026' : '-'),
              debtStatus: c.debt > 0 ? (c.debtStatus && c.debtStatus !== 'Đã thu' ? c.debtStatus : 'Quá hạn') : 'Đã thu',
            }));

          // Ensure pipeline is not all lumped into "Chốt"
          const nonClosed = state.customers.filter((c) => c.stage !== 'Chốt').length;
          if (nonClosed < 2 && state.customers.length >= 4) {
            state.customers[0].stage = 'Mới';
            state.customers[1].stage = 'Đang tư vấn';
            state.customers[2].stage = 'Báo giá';
          }
        }

        // 3. Migrate old >26 workDays cleanly into standard 26 + otDays & auto-merge 28 default staff
        if (Array.isArray(state.staff)) {
          const dismissed = new Set(state.dismissedRoles || []);
          const existingRoles = new Set(state.staff.map((st) => st.role));
          const missingStaff = DEFAULT_STAFF_28.filter(
            (st) => !existingRoles.has(st.role) && !dismissed.has(st.role)
          );
          state.staff = [...state.staff, ...missingStaff].map((st) => {
            const overflow = Math.max(0, (st.workDays || 0) - 26);
            return {
              ...st,
              department: st.department || 'Tập đoàn',
              workDays: Math.min(26, st.workDays || 26),
              otDays: (st.otDays ?? 0) + overflow,
              penalty: st.penalty ?? 0,
              kpiPercent: st.kpiPercent ?? 92,
            };
          });
        } else {
          state.staff = DEFAULT_STAFF_28;
        }

        // 4. Clear expired session blob URLs on reload
        if (Array.isArray(state.marketingVideos)) {
          state.marketingVideos = state.marketingVideos.map((v) => ({
            ...v,
            blobUrl: v.blobUrl?.startsWith('blob:') ? '' : v.blobUrl,
          }));
        }

        // 5. Ensure new v6.0 & v7.0 fields exist
        if (state.companyProfile) {
          if (!state.companyProfile.llmProvider) state.companyProfile.llmProvider = 'OFFLINE';
          if (state.companyProfile.llmApiKey === undefined) state.companyProfile.llmApiKey = '';
        }
        if (!state.dismissedRoles) state.dismissedRoles = [];
        if (!state.techLogs) {
          state.techLogs = [
            { id: 'LOG-1', level: 'DEPLOY', text: '@DevOps: Build v6.0 live on Edge · Uptime 99.99%', time: '09:15' },
          ];
        }
        if (state.ciCdStage === undefined) state.ciCdStage = 4;
        if (!state.moduleAutoWork) {
          state.moduleAutoWork = { SALES: true, CRM: true, MARKETING: true, FINANCE: true, HR: true, TECH: true };
        }
        if (!state.salesBoostMode) {
          state.salesBoostMode = 'NORMAL';
        }
        if (!state.moduleLastAction) {
          state.moduleLastAction = {
            SALES: { agent: '@Sales', text: 'Đang đồng bộ 16 mã hàng & kệ kho 3D', time: '09:15' },
            CRM: { agent: '@CS', text: 'Sẵn sàng tự trả lời Inbox đa kênh', time: '09:15' },
            MARKETING: { agent: '@CMO', text: 'Studio Video AI sẵn sàng sản xuất', time: '09:15' },
            FINANCE: { agent: '@CFO', text: 'Đang theo dõi Sổ quỹ & Công nợ', time: '09:15' },
            HR: { agent: '@HR', text: 'Đã đồng bộ bảng công 26 ngày + OT', time: '09:15' },
            TECH: { agent: '@CTO', text: 'Hệ thống ổn định 99.99%', time: '09:15' },
          };
        }
      },
    }
  )
);
