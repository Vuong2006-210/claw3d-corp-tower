import {
  AGENTS,
  AgentAnimation,
  AgentRole,
  FLOOR_HEIGHT,
  STUDIO_SPOT,
  WAREHOUSE_SPOTS,
  ZoneId,
} from '../shared/officeData';
import { useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';
import {
  renderMarketingVideo,
  VideoAspect,
  VideoStyle,
} from './VideoGenerator';
import { audioManager } from './AudioManager';
import { speakAutonomousDialogue } from './MeetingVoiceDirector';

const ALL_ROLES: AgentRole[] = AGENTS.map((a) => a.id);

const RANDOM_LEAD_NAMES = [
  ['Nguyễn Hoàng Minh', 'Tập đoàn Sao Việt'],
  ['Lê Thảo Nhi', 'Chuỗi Spa Lumina'],
  ['Phạm Quốc Khánh', 'Nội thất An Gia'],
  ['Vũ Minh Châu', 'Công ty XNK Đại Dương'],
  ['Đặng Thành Đạt', 'Hệ thống Retail Pro'],
];

const LUNCH_BANTER = [
  'Trưa nay ăn gì thế mọi người? Ra Pantry nghỉ chút!',
  'Video Marketing sáng nay kéo nhiều khách hỏi quá!',
  'Uống ly cà phê đá rồi chiều chạy nốt Sprint nhé!',
  'Ngắm hồ cá Koi ở Sky Garden thư giãn thật sự.',
];

interface RoamDestination {
  x: number;
  y: number;
  z: number;
  zone: ZoneId;
  location: string;
  animation: AgentAnimation;
  speech: string;
  screen: string;
}

// 20 company-wide roaming destinations across all 4 floors, Main Lobby Automatic Doors & Luxury Rooftop Sky-Deck
const COMPANY_ROAM_DESTINATIONS: RoamDestination[] = [
  // Floor 1 — Main Lobby & Sliding Doors (walk right through the automatic glass entrance!)
  { x: 0, y: 0, z: 22.8, zone: 'ZONE_CRM', location: 'MAIN_LOBBY_PLAZA', animation: 'thinking', speech: 'Ra trước cửa kính sảnh chính hóng gió & đón khách VIP!', screen: 'Đi dạo Sảnh chính' },
  { x: 0.8, y: 0, z: 16.8, zone: 'ZONE_CRM', location: 'LOBBY_RECEPTION', animation: 'talking', speech: 'Ghé sảnh lễ tân kiểm tra lịch khách hàng ghé công ty!', screen: 'Giao lưu Sảnh Lễ tân' },
  // Floor 1 — All Departments & Sky Garden
  { x: 21.5, y: 0, z: -13.2, zone: 'ZONE_GARDEN', location: 'PANTRY_ESPRESSO', animation: 'drinking_coffee', speech: 'Đang rảnh, ra Pantry pha ly Espresso thơm phức!', screen: 'Giải lao Pantry' },
  { x: 26.5, y: 0, z: -6.5, zone: 'ZONE_GARDEN', location: 'SKY_GARDEN_KOI', animation: 'drinking_coffee', speech: 'Ra Sân Vườn ngắm hồ cá Koi cho tỉnh táo!', screen: 'Thư giãn Sân Vườn' },
  { x: -8.0, y: 0, z: -8.5, zone: 'ZONE_MEETING', location: 'HOLOGRAM_HALL', animation: 'thinking', speech: 'Ghé Phòng Họp Trung Tâm xem biểu đồ Hologram mới!', screen: 'Tham quan Phòng Họp' },
  { x: 8.5, y: 0, z: -8.2, zone: 'ZONE_MARKETING', location: 'MARKETING_STUDIO', animation: 'talking', speech: 'Sang Phòng Marketing xem team dựng Video AI thế nào rồi!', screen: 'Ghé thăm Marketing' },
  { x: -8.0, y: 0, z: 8.2, zone: 'ZONE_SALES', location: 'SALES_FLOOR', animation: 'talking', speech: 'Qua Phòng Bán Hàng xem hôm nay nổ bao nhiêu đơn VIP!', screen: 'Giao lưu Team Sales' },
  { x: -22.5, y: 0, z: 8.2, zone: 'ZONE_TECH', location: 'TECH_SERVER_LAB', animation: 'pointing_screen', speech: 'Sang Phòng Kỹ Thuật kiểm tra hệ thống cùng anh em Dev!', screen: 'Ghé thăm Phòng Tech' },
  { x: 18.0, y: 0, z: 8.2, zone: 'ZONE_FINANCE', location: 'FINANCE_DESK', animation: 'talking', speech: 'Ghé Phòng Tài Chính cập nhật nhanh chỉ số doanh thu!', screen: 'Trao đổi Tài Chính' },
  { x: 27.5, y: 0, z: 8.2, zone: 'ZONE_HR', location: 'HR_LOUNGE', animation: 'talking', speech: 'Qua Phòng Nhân Sự chào hỏi mọi người chút!', screen: 'Giao lưu Nhân Sự' },
  // Floor 2 — AI Lab & Academy
  { x: -16.5, y: FLOOR_HEIGHT * 1, z: -8.5, zone: 'ZONE_AI_LAB', location: 'T2_AI_CORE', animation: 'pointing_screen', speech: 'Lên Tầng 2 AI Lab xem cánh tay robot & mô hình AI mới!', screen: 'Tham quan T2 AI Lab' },
  { x: 16.5, y: FLOOR_HEIGHT * 1, z: 8.5, zone: 'ZONE_ACADEMY', location: 'T2_ACADEMY_LOUNGE', animation: 'talking', speech: 'Lên Học viện Tầng 2 giao lưu chia sẻ kinh nghiệm!', screen: 'Giao lưu T2 Học viện' },
  // Floor 3 — Cloud NOC & Media Hub
  { x: -16.5, y: FLOOR_HEIGHT * 2, z: -7.5, zone: 'ZONE_CLOUD_NOC', location: 'T3_CLOUD_WALL', animation: 'thinking', speech: 'Lên Tầng 3 Cloud NOC ngắm bức tường màn hình giám sát 24/7!', screen: 'Tham quan T3 Cloud NOC' },
  { x: 16.5, y: FLOOR_HEIGHT * 2, z: -7.5, zone: 'ZONE_MEDIA_HUB', location: 'T3_LIVESTREAM_STAGE', animation: 'celebrate', speech: 'Lên Tầng 3 Media Hub xem trường quay Livestream cực cháy!', screen: 'Ghé thăm T3 Media Hub' },
  // Floor 4 — Boardroom & Sky VIP
  { x: -16.5, y: FLOOR_HEIGHT * 3, z: -7.5, zone: 'ZONE_BOARDROOM', location: 'T4_BOARD_LOUNGE', animation: 'thinking', speech: 'Lên Tầng 4 Hội đồng Quản trị ngắm tầm nhìn toàn thành phố!', screen: 'Tham quan T4 HĐQT' },
  { x: 16.5, y: FLOOR_HEIGHT * 3, z: 8.5, zone: 'ZONE_SKY_VIP', location: 'T4_SKY_VIP_BAR', animation: 'drinking_coffee', speech: 'Lên Sky VIP Lounge Tầng 4 thưởng trà & ngắm cảnh!', screen: 'Thư giãn T4 Sky VIP' },
  // Rooftop Sky-Deck (Y = 17.6)
  { x: 0, y: FLOOR_HEIGHT * 4, z: -7.5, zone: 'ZONE_SKY_VIP', location: 'ROOFTOP_OBSERVATORY', animation: 'thinking', speech: 'Lên Tầng Thượng ngắm Đài Quan Sát quả cầu Hologram!', screen: 'Tầng Thượng · Đài Quan Sát' },
  { x: -12.5, y: FLOOR_HEIGHT * 4, z: 11.8, zone: 'ZONE_GARDEN', location: 'ROOFTOP_INFINITY_POOL', animation: 'drinking_coffee', speech: 'Lên Hồ bơi Vô cực & chòi Cabana Tầng Thượng thư giãn!', screen: 'Tầng Thượng · Hồ Bơi VIP' },
  { x: 15.8, y: FLOOR_HEIGHT * 4, z: 10.2, zone: 'ZONE_GARDEN', location: 'ROOFTOP_SKY_BAR', animation: 'drinking_coffee', speech: 'Lên Sky Bar Pergola Tầng Thượng làm ly cà phê chill!', screen: 'Tầng Thượng · Sky Bar' },
  { x: -11.5, y: FLOOR_HEIGHT * 4, z: -4.5, zone: 'ZONE_SKY_VIP', location: 'ROOFTOP_HELIPAD', animation: 'pointing_screen', speech: 'Lên Sân Đáp Tầng Thượng xem trực thăng VIP CLAW3D!', screen: 'Tầng Thượng · Sân Trực Thăng' },
];

export class DialogueHistoryBuffer {
  private entries: { key: string; ts: number }[] = [];
  private readonly maxSize = 15;
  private readonly repeatBlockMs = 5 * 60 * 1000; // 5 minutes strict anti-repeat

  public canSpeak(key: string, now = Date.now()): boolean {
    // Prune expired older than 5 minutes
    this.entries = this.entries.filter((e) => now - e.ts < this.repeatBlockMs);
    return !this.entries.some((e) => e.key === key);
  }

  public record(key: string, now = Date.now()) {
    this.entries = this.entries.filter((e) => e.key !== key && now - e.ts < this.repeatBlockMs);
    this.entries.push({ key, ts: now });
    if (this.entries.length > this.maxSize) {
      this.entries = this.entries.slice(-this.maxSize);
    }
  }
}

export class AutonomousEngine {
  private timerId: number | null = null;
  private agentCooldowns = new Map<AgentRole, number>();
  private dialogueHistory = new DialogueHistoryBuffer();
  private roundRobinIndex = 0;

  private didStandupForClock = false;
  private didAttendanceForClock = false;
  private didEodReportForClock = false;
  private didLunchNotice = false;
  private isRenderingVideo = false;
  private videoCycleCounter = 0;
  private activeDebtCollections = new Set<string>();
  private ciCdRunning = false;
  private lastIncomingChatAt = 0;
  private techCycleCounter = 0;
  private salesBoostTimerId: number | null = null;
  private salesCycleCounter = 0;
  private lastCashSfxAt = 0;

  public start() {
    if (this.timerId === null) {
      this.scheduleNextTick();
    }
    if (this.salesBoostTimerId === null) {
      this.scheduleSalesBoostTick();
    }
  }

  public stop() {
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.salesBoostTimerId !== null) {
      window.clearTimeout(this.salesBoostTimerId);
      this.salesBoostTimerId = null;
    }
  }

  public restartInterval() {
    this.stop();
    this.scheduleNextTick();
    this.scheduleSalesBoostTick();
  }

  public restartSalesBoostLoop() {
    if (this.salesBoostTimerId !== null) {
      window.clearTimeout(this.salesBoostTimerId);
      this.salesBoostTimerId = null;
    }
    this.scheduleSalesBoostTick();
  }

  private scheduleSalesBoostTick() {
    const mode = useBusinessStore.getState().salesBoostMode;
    const delayMs =
      mode === 'TURBO'
        ? 4000 + Math.round(Math.random() * 2000) // 4–6s
        : mode === 'PEAK'
        ? 8000 + Math.round(Math.random() * 4000) // 8–12s
        : 25000 + Math.round(Math.random() * 15000); // 25–40s

    this.salesBoostTimerId = window.setTimeout(() => {
      try {
        if (typeof document !== 'undefined' && document.hidden) {
          this.scheduleSalesBoostTick();
          return;
        }
        const office = useOfficeStore.getState();
        const biz = useBusinessStore.getState();
        if (office.autoPilotEnabled && biz.moduleAutoWork.SALES && !office.crisisActive) {
          this.runSalesBoostOrder();
        }
      } catch {
        // resilient loop
      }
      this.scheduleSalesBoostTick();
    }, delayMs);
  }

  private playCashRegisterThrottled() {
    const now = Date.now();
    if (now - this.lastCashSfxAt >= 3000) {
      this.lastCashSfxAt = now;
      audioManager.playCashRegister();
    }
  }

  private autoRestockLowSkus() {
    const biz = useBusinessStore.getState();
    const office = useOfficeStore.getState();
    const lowItems = biz.products.filter((p) => p.stock < 5);
    if (lowItems.length === 0) return;

    for (const item of lowItems) {
      biz.restockProduct(item.id, 20, true);
    }
    const skusLabel = lowItems.map((p) => p.sku).slice(0, 3).join(', ');
    biz.setModuleLastAction('SALES', '@Warehouse', `Auto-Restock +20 SP cho ${skusLabel} (chống đứt hàng)`);
    office.recordAgentAction('@Warehouse', `Tự động nhập kho +20 cho ${skusLabel} khi tồn < 5`);
    office.pushLocalOfficeChat({
      category: 'SYSTEM',
      sender: '@Warehouse',
      target: '@Sales',
      text: `📦 Đã tự động nhập thêm +20 sản phẩm cho ${skusLabel} để đội Sales bán liên tục không đứt hàng!`,
    });
    office.dispatchAutonomousAction({
      kind: 'DESK_WORK',
      agent: '@Warehouse',
      speech: `Đã tự nhập +20 ${skusLabel} lên kệ kho 3D!`,
      screen: `Auto-Restock: +20 ${skusLabel}`,
    });
  }

  public runSalesBoostOrder(forcedRole?: '@Sales_B2B' | '@Sales_Online' | '@Sales' | '@CS_VIP' | '@Telesale') {
    const biz = useBusinessStore.getState();
    const office = useOfficeStore.getState();
    if (biz.products.length === 0 || biz.customers.length === 0) return null;

    // 1. @Warehouse Auto-Restock guardrail so inventory never hits 0!
    this.autoRestockLowSkus();
    const freshBiz = useBusinessStore.getState();

    const mode = freshBiz.salesBoostMode;
    const roleCycle: ('@Sales_B2B' | '@Sales_Online' | '@Sales' | '@CS_VIP' | '@Telesale')[] =
      mode === 'TURBO'
        ? ['@Sales_B2B', '@Sales_Online', '@Sales_B2B', '@Sales', '@CS_VIP', '@Telesale']
        : mode === 'PEAK'
        ? ['@Sales_Online', '@Sales_B2B', '@Sales', '@CS_VIP', '@Telesale']
        : ['@Sales', '@Sales_Online', '@Sales_B2B', '@Telesale', '@CS_VIP'];

    const closer = forcedRole ?? roleCycle[this.salesCycleCounter % roleCycle.length];
    this.salesCycleCounter++;

    const findProd = (sku: string) => freshBiz.products.find((p) => p.sku === sku && p.stock > 0);
    const inStock = freshBiz.products.filter((p) => p.stock > 0);
    if (inStock.length === 0) return null;

    let cart: { productId: string; qty: number }[] = [];
    let customer = freshBiz.customers[this.salesCycleCounter % freshBiz.customers.length];
    let orderType: 'POS' | 'Báo giá' | 'Hóa đơn' = 'POS';
    let voucherCode: string | undefined;
    let voucherDiscount = 0;
    let channelNote = 'POS';

    if (closer === '@Sales_B2B') {
      // High-value B2B enterprise deals: 30M – 120M VND
      const ent = findProd('CLAW-ENT') ?? inStock[0];
      const rack = findProd('NODE-X1') ?? inStock[Math.min(1, inStock.length - 1)];
      const custom = findProd('HQ-CUSTOM') ?? findProd('SETUP-PRO') ?? inStock[0];
      const qtyEnt = mode === 'TURBO' ? 2 + (this.salesCycleCounter % 2) : 1 + (this.salesCycleCounter % 2);
      cart = [{ productId: ent.id, qty: Math.min(qtyEnt, ent.stock) }];
      if (rack.id !== ent.id && rack.stock >= 1) {
        cart.push({ productId: rack.id, qty: Math.min(mode === 'TURBO' ? 2 : 1, rack.stock) });
      }
      if (custom.id !== ent.id && custom.id !== rack.id && custom.stock >= 1 && (mode === 'TURBO' || this.salesCycleCounter % 2 === 0)) {
        cart.push({ productId: custom.id, qty: 1 });
      }
      orderType = 'Hóa đơn';
      channelNote = 'Hợp đồng B2B VIP';
    } else if (closer === '@Sales_Online') {
      // Online TikTok @nocvuong06 / Facebook / /shop orders: 5M – 25M VND
      const midPool = inStock.filter((p) => p.price >= 3_000_000 && p.price <= 15_000_000);
      const p1 = (midPool.length > 0 ? midPool : inStock)[this.salesCycleCounter % (midPool.length || inStock.length)];
      const p2 = inStock[(this.salesCycleCounter + 3) % inStock.length];
      cart = [{ productId: p1.id, qty: Math.min(2, p1.stock) }];
      if (p2.id !== p1.id && p2.stock >= 1) {
        cart.push({ productId: p2.id, qty: 1 });
      }
      voucherCode = 'CLAW10';
      const rawSub = cart.reduce((s, c) => {
        const pr = freshBiz.products.find((x) => x.id === c.productId);
        return s + (pr ? pr.price * c.qty : 0);
      }, 0);
      voucherDiscount = Math.round(rawSub * 0.1);
      orderType = 'POS';
      channelNote = 'TikTok @nocvuong06 & /shop';
    } else if (closer === '@Sales') {
      // Close CRM "Báo giá" lead
      const quoted = freshBiz.customers.find((c) => c.stage === 'Báo giá');
      if (quoted) customer = quoted;
      const p1 = findProd('CLAW-ENT') ?? findProd('LED-4K') ?? inStock[0];
      const p2 = findProd('SETUP-PRO') ?? inStock[Math.min(2, inStock.length - 1)];
      cart = [{ productId: p1.id, qty: 1 }];
      if (p2.id !== p1.id && p2.stock >= 1) cart.push({ productId: p2.id, qty: 1 });
      orderType = 'Hóa đơn';
      channelNote = 'CRM Báo giá → Chốt';
    } else {
      // @CS_VIP & @Telesale upselling existing customers for repeat orders
      const existingVip = freshBiz.customers.find((c) => c.stage === 'Chốt') ?? customer;
      customer = existingVip;
      const addOns = inStock.filter((p) => p.price >= 3_000_000 && p.price <= 12_500_000);
      const pick = (addOns.length > 0 ? addOns : inStock)[this.salesCycleCounter % (addOns.length || inStock.length)];
      cart = [{ productId: pick.id, qty: Math.min(mode === 'NORMAL' ? 1 : 2, pick.stock) }];
      orderType = 'POS';
      channelNote = closer === '@CS_VIP' ? 'Upsell Khách VIP' : 'Remarketing Khách Cũ';
    }

    const estSubtotal = cart.reduce((s, c) => {
      const pr = freshBiz.products.find((x) => x.id === c.productId);
      return s + (pr ? pr.price * c.qty : 0);
    }, 0);
    const estTotal = Math.max(0, estSubtotal - voucherDiscount);
    // 80% paid immediately into Tab 4 Cashbook, 20% receivable for @CFO & @Accountant!
    const paidNow = Math.round(estTotal * 0.8);

    const ord = freshBiz.createOrder(
      customer.id,
      cart,
      paidNow,
      orderType,
      0,
      'Chuyển khoản',
      voucherCode,
      voucherDiscount
    );
    if (!ord) return null;

    // Immediately verify post-order stock and trigger @Warehouse Auto-Restock if any SKU < 5
    this.autoRestockLowSkus();

    const totalStr = `${Math.round(ord.total).toLocaleString('vi-VN')}đ`;
    const msg = `💰 ${closer} vừa chốt đơn ${ord.id} (${channelNote}) cho ${customer.name} — ${totalStr} (Thu ngay 80% · Nợ 20%)!`;

    freshBiz.setModuleLastAction('SALES', closer, `Chốt đơn ${ord.id} (${totalStr} · ${channelNote})`);
    freshBiz.setModuleLastAction('FINANCE', '@Accountant', `Ghi nhận phiếu thu 80% đơn ${ord.id} (+${Math.round(ord.paid).toLocaleString('vi-VN')}đ)`);

    office.recordAgentAction(closer, `Chốt đơn ${ord.id} (${totalStr}) cho ${customer.name}`);
    office.setAgentMood(closer, 'Hào hứng');
    office.pushLocalOfficeChat({
      category: 'DIALOGUE',
      sender: closer,
      target: '@CFO',
      text: msg,
    });
    office.addNotification('success', msg);
    this.playCashRegisterThrottled();

    office.dispatchAutonomousAction({
      kind: 'DESK_WORK',
      agent: closer,
      speech: `Chốt nóng ${ord.id}: ${totalStr}!`,
      screen: `${channelNote} · ${ord.id}`,
      animation: 'celebrate',
    });

    // Spawn 3D VIP Customer or Shipper walking into Warehouse
    if (this.salesCycleCounter % 2 === 0) {
      office.spawnVisitor('CUSTOMER', `Khách: ${customer.name}`, ord.id);
    } else {
      office.spawnVisitor('SHIPPER', `Shipper giao ${ord.id}`, ord.id);
    }

    // Check Revenue Milestone progression (500M -> 1B -> 2B -> 5B -> 10B) + 3D Fireworks!
    const milestone = useBusinessStore.getState().advanceRevenueTargetIfReached();
    if (milestone.crossed) {
      const hitLabel =
        milestone.reachedMilestone >= 1_000_000_000
          ? `${(milestone.reachedMilestone / 1_000_000_000).toFixed(1).replace('.0', '')} TỶ`
          : `${Math.round(milestone.reachedMilestone / 1_000_000)} TRIỆU`;
      const nextLabel =
        milestone.nextTarget >= 1_000_000_000
          ? `${(milestone.nextTarget / 1_000_000_000).toFixed(1).replace('.0', '')} TỶ`
          : `${Math.round(milestone.nextTarget / 1_000_000)} TRIỆU`;
      office.triggerCelebration(`🎆 VƯỢT MỐC DOANH THU ${hitLabel} VNĐ! MỤC TIÊU MỚI: ${nextLabel}!`);
      office.pushLocalOfficeChat({
        category: 'SYSTEM',
        sender: '@CEO',
        text: `🎆 CHÚC MỪNG TOÀN TẬP ĐOÀN VƯỢT MỐC ${hitLabel} VNĐ! Tự động nâng mục tiêu mới lên ${nextLabel} VNĐ!`,
      });
    }

    return ord;
  }

  /**
   * 1-Click Demo Blitz: Triggers 5 staggered VIP orders across the entire Sales & CSKH team!
   */
  public triggerSalesBlitz5Vip() {
    const office = useOfficeStore.getState();
    const blitzRoles: ('@Sales_B2B' | '@Sales_Online' | '@Sales' | '@CS_VIP' | '@Telesale')[] = [
      '@Sales_B2B',
      '@Sales_Online',
      '@Sales',
      '@CS_VIP',
      '@Telesale',
    ];
    office.addNotification('success', '⚡ ĐÃ KÍCH HOẠT CHIẾN DỊCH ĐẨY SỐ (+5 ĐƠN VIP LIÊN HOÀN)!');
    office.pushLocalOfficeChat({
      category: 'SYSTEM',
      sender: '@Sales',
      text: '⚡ Toàn đội @Sales_B2B, @Sales_Online, @CS_VIP, @Telesale đồng loạt bung lực chốt +5 Đơn VIP ngay!',
    });

    blitzRoles.forEach((role, idx) => {
      window.setTimeout(() => {
        this.runSalesBoostOrder(role);
      }, idx * 850);
    });
  }

  private scheduleNextTick() {
    const speed = useOfficeStore.getState().simSpeed;
    const delay = Math.max(1200, Math.round(5200 / speed));
    this.timerId = window.setTimeout(() => {
      try {
        if (typeof document === 'undefined' || !document.hidden) {
          this.tick();
        }
      } catch {
        // Keep loop resilient
      }
      this.scheduleNextTick();
    }, delay);
  }

  private parseClockMinutes(clock: string): number {
    const [hh, mm] = clock.split(':').map(Number);
    return (hh || 9) * 60 + (mm || 0);
  }

  private isAgentReady(role: AgentRole, now: number): boolean {
    const biz = useBusinessStore.getState();
    if (biz.dismissedRoles.includes(role)) return false;

    const office = useOfficeStore.getState();
    const lockUntil = office.chairmanPriorityUntil[role] ?? 0;
    if (now < lockUntil) return false;

    const cd = this.agentCooldowns.get(role) ?? 0;
    if (now < cd) return false;

    const tel = office.agents[role];
    if (!tel) return false;
    return tel.status === 'WORKING' && tel.path.length === 0 && !tel.talkingTo;
  }

  private setCooldown(role: AgentRole, baseMs = 20000) {
    const speed = useOfficeStore.getState().simSpeed;
    const scaled = Math.max(3600, Math.round(baseMs / speed));
    this.agentCooldowns.set(role, Date.now() + scaled);
  }

  private countActiveWalkers(): number {
    const agents = useOfficeStore.getState().agents;
    let count = 0;
    for (const a of Object.values(agents)) {
      if (a.path.length > 0 || a.status === 'WALKING' || a.status === 'HANDOFF') {
        count++;
      }
    }
    return count;
  }

  private triggerDialogueSafe(
    from: AgentRole,
    to: AgentRole,
    line1: string,
    line2: string,
    screen?: string,
    scenarioKey?: string
  ): boolean {
    const key = scenarioKey ?? `${from}->${to}:${line1.slice(0, 28)}`;
    const now = Date.now();
    if (!this.dialogueHistory.canSpeak(key, now)) return false;
    this.dialogueHistory.record(key, now);

    const office = useOfficeStore.getState();
    this.setCooldown(from, 20000);
    this.setCooldown(to, 16000);
    office.recordAgentAction(from, `Trao đổi cùng ${to}: "${line1.slice(0, 48)}"`);
    office.recordAgentAction(to, `Phản hồi ${from}: "${line2.slice(0, 48)}"`);
    office.dispatchAutonomousAction({
      kind: 'CROSS_DIALOGUE',
      from,
      to,
      line1,
      line2,
      screen,
    });
    speakAutonomousDialogue(from, to, line1, line2);
    return true;
  }

  private updateEnergyAndMood() {
    const office = useOfficeStore.getState();
    const crisis = office.crisisActive;

    for (const role of ALL_ROLES) {
      const tel = office.agents[role];
      const vital = office.agentVitals[role];
      if (!tel || !vital) continue;

      if (tel.status === 'IDLE_LOUNGE' || tel.zone === 'ZONE_GARDEN') {
        office.adjustAgentEnergy(role, 22);
      } else if (vital.energy < 42) {
        // Automatic micro coffee-break recharge so agents never get stuck exhausted in Cloud/standalone mode
        office.adjustAgentEnergy(role, 32 + Math.floor(Math.random() * 14));
      } else if ((tel.status === 'WORKING' || tel.status === 'REVIEWING') && Math.random() < 0.35) {
        office.adjustAgentEnergy(role, -Math.floor(1 + Math.random() * 2));
      }

      if (crisis && (role === '@DevOps' || role === '@CTO' || role === '@Dev' || role === '@QA')) {
        office.setAgentMood(role, 'Căng thẳng');
      }
    }
  }

  /**
   * 4-Step Auto Video Production Pipeline (can be triggered by @CMO Auto-Pilot or manually from Studio UI)
   */
  public async produceMarketingVideo(options?: {
    productId?: string;
    style?: VideoStyle;
    aspect?: VideoAspect;
  }): Promise<boolean> {
    if (this.isRenderingVideo) return false;
    const biz = useBusinessStore.getState();
    const office = useOfficeStore.getState();

    const product =
      biz.products.find((p) => p.id === options?.productId) ??
      [...biz.products].sort((a, b) => b.stock - a.stock)[0];
    if (!product) return false;

    const styles: VideoStyle[] = ['Review', 'Bắt trend', 'Flash Sale'];
    const style = options?.style ?? styles[this.videoCycleCounter % styles.length];
    const aspect: VideoAspect = options?.aspect ?? '9:16';
    this.videoCycleCounter++;

    this.isRenderingVideo = true;
    this.setCooldown('@CMO', 30000);
    this.setCooldown('@Designer', 24000);

    // Step 1 & 2: Walk to 3D Marketing Studio & Turn on REC light
    office.setStudioState({
      studioRecording: true,
      studioStatusText: `Đang quay ${product.sku} (${style})`,
      studioRenderProgress: 5,
    });
    office.setAgentMood('@CMO', 'Hào hứng');
    office.recordAgentAction('@CMO', `Bắt đầu quay video AI (${style}) cho ${product.name}`);
    office.addNotification('info', `🎬 @CMO vào Studio quay video quảng cáo (${style}) cho ${product.name}...`);

    office.dispatchAutonomousAction({
      kind: 'WALK_TO_ZONE',
      agent: '@CMO',
      targetPos: STUDIO_SPOT,
      location: 'AI_VIDEO_STUDIO',
      zone: 'ZONE_MARKETING',
      animation: 'presenting',
      status: 'WORKING',
      speech: `Đang quay video quảng cáo cho ${product.name}...`,
      screen: `🔴 REC: ${product.sku} (${style})`,
      stayMs: 11000,
    });

    try {
      // Step 3: Real HTML5 Canvas + MediaRecorder .webm render
      const rendered = await renderMarketingVideo({
        product,
        companyName: biz.companyProfile.name,
        style,
        aspect,
        externalApiKey: biz.externalVideoApiKey || undefined,
        onProgress: (pct) => {
          useOfficeStore.getState().setStudioState({ studioRenderProgress: pct });
        },
      });

      const saved = useBusinessStore.getState().addMarketingVideo({
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        style,
        aspect,
        script: rendered.script,
        blobUrl: rendered.blobUrl,
        fileName: rendered.fileName,
        createdBy: '@CMO',
      });

      useBusinessStore.getState().addCampaign({
        title: `🎬 Video AI (${style}): ${product.name}`,
        format: 'Video ngắn',
        channel: aspect === '9:16' ? 'TikTok' : 'Facebook',
        scheduleTime: `Vừa xuất bản (${useOfficeStore.getState().officeTime})`,
        content: `${rendered.script.hook}\n${rendered.script.offer}\n${rendered.script.cta}`,
        imagePrompt: `Auto-rendered WebM video (${rendered.width}x${rendered.height})`,
        status: 'Đã đăng',
      });

      useOfficeStore.getState().setStudioState({
        studioRecording: false,
        studioStatusText: `Đã xuất bản ${saved.id}`,
        activeStudioVideoUrl: rendered.blobUrl,
        studioRenderProgress: 100,
      });

      useOfficeStore.getState().recordAgentAction('@CMO', `Xuất bản video ${saved.id} (${rendered.fileName}) lên TV Studio & Social`);
      audioManager.playNotification();
      useOfficeStore.getState().addNotification(
        'success',
        `🎬 Video ${saved.id} (${product.sku}) đã xuất bản & phát trên TV 3D Marketing! Có thể xem & tải .webm ngay.`
      );

      // Celebrate animation!
      useOfficeStore.getState().dispatchAutonomousAction({
        kind: 'DESK_WORK',
        agent: '@CMO',
        speech: `🎉 Video ${product.sku} đã lên sóng cực mượt!`,
        screen: `LIVE VIDEO: ${rendered.fileName}`,
        animation: 'celebrate',
      });

      // Step 4: Closed-loop Organic Lead Generation after 10–15s (scaled by simSpeed)
      const leadDelayMs = Math.max(4500, Math.round(12000 / useOfficeStore.getState().simSpeed));
      window.setTimeout(() => {
        const curBiz = useBusinessStore.getState();
        const curOffice = useOfficeStore.getState();
        const addedViews = 950 + Math.floor(Math.random() * 1400);
        const addedLikes = Math.floor(addedViews * 0.14);
        curBiz.updateVideoMetrics(saved.id, addedViews, addedLikes, 1);

        const [leadName, leadCompany] =
          RANDOM_LEAD_NAMES[Math.floor(Math.random() * RANDOM_LEAD_NAMES.length)];
        const phone = `09${Math.floor(10 + Math.random() * 89)} ${Math.floor(100 + Math.random() * 899)} ${Math.floor(100 + Math.random() * 899)}`;

        curBiz.addCustomer(
          leadName,
          phone,
          leadCompany,
          `Khách mới từ Video AI ${saved.id} (${product.sku}) — muốn mua ngay!`
        );
        curBiz.receiveCustomerMessage(
          aspect === '9:16' ? 'Facebook' : 'Zalo',
          leadName,
          `Mình vừa xem video "${style}" về ${product.name}, tư vấn chốt đơn giúp mình nhé!`
        );

        curOffice.addNotification(
          'success',
          `🔥 Video ${saved.id} đạt +${addedViews} views! Khách mới ${leadName} vừa nhắn tin hỏi mua ${product.sku}!`
        );
        curOffice.setAgentMood('@CMO', 'Hào hứng');
        curOffice.recordAgentAction('@CMO', `Video ${saved.id} kéo được khách mới ${leadName} (+${addedViews} views)`);
        // Wake @CS so they immediately reply & handoff to @Sales!
        this.agentCooldowns.delete('@CS');
      }, leadDelayMs);

      return true;
    } catch {
      useOfficeStore.getState().setStudioState({
        studioRecording: false,
        studioStatusText: 'Sẵn sàng quay video AI',
        studioRenderProgress: 0,
      });
      return false;
    } finally {
      this.isRenderingVideo = false;
    }
  }

  /**
   * 3D + CRM + Finance Automated Debt Collection by @CFO & @Sales
   */
  public dispatchDebtCollection(customerId: string): boolean {
    if (this.activeDebtCollections.has(customerId)) return false;
    const biz = useBusinessStore.getState();
    const office = useOfficeStore.getState();
    const cust = biz.customers.find((c) => c.id === customerId);
    if (!cust || cust.debt <= 0) return false;

    this.activeDebtCollections.add(customerId);
    const amount = cust.debt;
    const amtStr = `${amount.toLocaleString('vi-VN')}đ`;

    this.setCooldown('@CFO', 20000);
    this.setCooldown('@Sales', 18000);

    // Step 1: @CFO walks to @Sales to coordinate
    office.recordAgentAction('@CFO', `Đi thu nợ ${amtStr} từ khách ${cust.name} (${cust.company})`);
    office.recordAgentAction('@Sales', `Phối hợp @CFO gọi nhắc công nợ ${cust.name}`);
    office.addNotification(
      'info',
      `⚡ @CFO đang sang bàn @Sales phối hợp đi thu công nợ ${amtStr} của ${cust.name}!`
    );

    office.dispatchAutonomousAction({
      kind: 'CROSS_DIALOGUE',
      from: '@CFO',
      to: '@Sales',
      line1: `Khách ${cust.name} đang nợ ${amtStr} quá hạn, phối hợp đòi ngay nhé!`,
      line2: 'Rõ anh @CFO! Ra khu tổng đài gọi nhắc chuyển khoản ngay!',
      screen: `Thu nợ: ${cust.name} (${amtStr})`,
    });

    // Step 2: Log professional reminder in CRM chat + walk to ZONE_CRM calling area
    const reminderText = `[Nhắc thanh toán từ Phòng Tài chính ${biz.companyProfile.name}] Kính gửi anh/chị ${cust.name} (${cust.company}), hệ thống ghi nhận khoản công nợ ${amtStr} (hạn ${cust.dueDate ?? 'hôm nay'}). Kính mong anh/chị sớm hoàn tất chuyển khoản để dịch vụ luôn thông suốt ạ!`;
    biz.logDebtReminderToChat(cust.name, cust.phone, reminderText);

    window.setTimeout(() => {
      const curOffice = useOfficeStore.getState();
      curOffice.dispatchAutonomousAction({
        kind: 'WALK_TO_ZONE',
        agent: '@CFO',
        targetPos: { x: 4.2, y: 0, z: 12.8 },
        location: 'CALLING_DESK',
        zone: 'ZONE_CRM',
        animation: 'talking',
        status: 'WORKING',
        speech: `Đang gọi nhắc thanh toán công nợ (${cust.name})...`,
        screen: `Đang gọi thu nợ: ${amtStr}`,
        stayMs: 5500,
      });
      curOffice.dispatchAutonomousAction({
        kind: 'WALK_TO_ZONE',
        agent: '@Sales',
        targetPos: { x: 7.4, y: 0, z: 12.8 },
        location: 'CALLING_DESK',
        zone: 'ZONE_CRM',
        animation: 'talking',
        status: 'WORKING',
        speech: `Đang gọi nhắc thanh toán công nợ...`,
        screen: `Hỗ trợ @CFO thu nợ ${cust.name}`,
        stayMs: 5500,
      });
    }, 2200);

    // Step 3: After 6.5s customer transfers payment -> update Cashbook & celebrate!
    window.setTimeout(() => {
      const curBiz = useBusinessStore.getState();
      const curOffice = useOfficeStore.getState();
      const latestCust = curBiz.customers.find((c) => c.id === customerId);
      if (latestCust && latestCust.debt > 0) {
        const collected = latestCust.debt;
        curBiz.collectCustomerDebt(customerId, collected);
        curBiz.logDebtReminderToChat(
          latestCust.name,
          latestCust.phone,
          `✅ Khách ${latestCust.name} đã chuyển khoản đủ ${collected.toLocaleString('vi-VN')}đ! Sổ quỹ đã tự động cộng tiền.`
        );
        curOffice.setAgentMood('@CFO', 'Hào hứng');
        curOffice.setAgentMood('@Sales', 'Hào hứng');
        audioManager.playCashRegister();
        curOffice.recordAgentAction('@CFO', `Thu thành công ${collected.toLocaleString('vi-VN')}đ từ ${latestCust.name} → Đã cộng Sổ quỹ`);
        curOffice.addNotification(
          'success',
          `🎉 THU NỢ THÀNH CÔNG: ${latestCust.name} đã chuyển khoản ${collected.toLocaleString('vi-VN')}đ! Đã cộng vào Sổ Quỹ.`
        );
        curOffice.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@CFO',
          speech: `🎉 Đã thu đủ ${collected.toLocaleString('vi-VN')}đ vào Sổ Quỹ!`,
          screen: `ĐÃ THU NỢ: +${collected.toLocaleString('vi-VN')}đ`,
          animation: 'celebrate',
        });
      }
      this.activeDebtCollections.delete(customerId);
    }, 6800);

    return true;
  }

  /**
   * 4-Stage CI/CD Deployment Pipeline Visualizer + Live Logs (@Dev -> @CTO -> @QA -> @DevOps)
   */
  public runCiCdPipeline(label = 'CLAW3D v6.0 Production'): boolean {
    if (this.ciCdRunning) return false;
    this.ciCdRunning = true;

    const biz = useBusinessStore.getState();
    const office = useOfficeStore.getState();
    const commitHash = Math.floor(480 + Math.random() * 400);

    biz.setCiCdStage(1);
    biz.addTechLog('INFO', `@Dev: Pushed commit #${commitHash} — ${label}`);
    biz.setModuleLastAction('TECH', '@Dev', `Đẩy commit #${commitHash} vào CI/CD Pipeline`);
    office.dispatchAutonomousAction({
      kind: 'DESK_WORK',
      agent: '@Dev',
      speech: `Đẩy commit #${commitHash}, chuyển @CTO review PR!`,
      screen: `Git Push #${commitHash}`,
    });

    window.setTimeout(() => {
      const b = useBusinessStore.getState();
      b.setCiCdStage(2);
      b.addTechLog('INFO', `@CTO: Reviewing PR #${commitHash} — Architecture & 60 FPS check OK`);
      b.setModuleLastAction('TECH', '@CTO', `Đã duyệt PR #${commitHash}`);
      useOfficeStore.getState().dispatchAutonomousAction({
        kind: 'DESK_WORK',
        agent: '@CTO',
        speech: `PR #${commitHash} APPROVED! Sang bước @QA Auto Test.`,
        screen: `PR #${commitHash} APPROVED`,
      });
    }, 1800);

    window.setTimeout(() => {
      const b = useBusinessStore.getState();
      b.setCiCdStage(3);
      b.addTechLog('PASS', `@QA: 52/52 Automated E2E tests passed (0 console errors)`);
      b.setModuleLastAction('TECH', '@QA', `52/52 Auto Tests PASS cho #${commitHash}`);
      useOfficeStore.getState().dispatchAutonomousAction({
        kind: 'DESK_WORK',
        agent: '@QA',
        speech: `52/52 tests PASS xanh! Bàn giao @DevOps Deploy!`,
        screen: `E2E PASS 52/52`,
      });
    }, 3600);

    window.setTimeout(() => {
      const b = useBusinessStore.getState();
      const o = useOfficeStore.getState();
      b.setCiCdStage(4);
      b.addTechLog('DEPLOY', `@DevOps: ${label} (#${commitHash}) live on Edge · Latency 11ms`);
      b.setModuleLastAction('TECH', '@DevOps', `Deploy thành công ${label} (#${commitHash})`);
      o.addNotification('success', `🚀 CI/CD Pipeline hoàn tất 4/4 bước: ${label} (#${commitHash}) đã lên Production!`);
      o.setAgentMood('@DevOps', 'Hào hứng');
      o.dispatchAutonomousAction({
        kind: 'DESK_WORK',
        agent: '@DevOps',
        speech: `🚀 Deploy Production #${commitHash} thành công 100%!`,
        screen: `LIVE PROD #${commitHash}`,
        animation: 'celebrate',
      });
      this.ciCdRunning = false;
    }, 5400);

    return true;
  }

  public tick() {
    const office = useOfficeStore.getState();
    if (!office.autoPilotEnabled || !office.connected) return;

    this.updateEnergyAndMood();

    if (office.meetingActive || office.crisisActive) return;

    const now = Date.now();
    const time = office.officeTime;
    const mins = this.parseClockMinutes(time);

    // Periodic realistic incoming Omnichannel message when CRM Auto-Work is ON (every ~20s / simSpeed)
    const bizNow = useBusinessStore.getState();
    const chatInterval = Math.max(8000, Math.round(20000 / office.simSpeed));
    if (bizNow.moduleAutoWork.CRM && now - this.lastIncomingChatAt > chatInterval) {
      this.lastIncomingChatAt = now;
      const pool: [string, string, 'Facebook' | 'Zalo' | 'Web'][] = [
        ['Trần Gia Huy', 'Công ty Minh Phát', 'Facebook'],
        ['Lê Khánh Vy', 'Chuỗi Cafe Sáng Tạo', 'Zalo'],
        ['Ngô Quang Vinh', 'Logistics Miền Nam', 'Web'],
        ['Phạm Thanh Trúc', 'Mỹ Phẩm Glow', 'Facebook'],
        ['Bùi Đức Mạnh', 'Nội Thất Hiện Đại', 'Zalo'],
      ];
      const [cname, ccomp, ch] = pool[Math.floor(Math.random() * pool.length)];
      const sampleProd = bizNow.products[Math.floor(Math.random() * bizNow.products.length)];
      bizNow.addCustomer(cname, `09${Math.floor(10 + Math.random() * 89)} ${Math.floor(100 + Math.random() * 899)} ${Math.floor(100 + Math.random() * 899)}`, ccomp, `Hỏi mua ${sampleProd?.name ?? 'CLAW3D'} qua ${ch}`);
      bizNow.receiveCustomerMessage(
        ch,
        cname,
        `Chào shop, bên mình muốn tư vấn báo giá "${sampleProd?.name ?? 'Gói CLAW3D'}" cho công ty ạ!`
      );
      bizNow.setModuleLastAction('CRM', '@CS', `Nhận tin nhắn mới từ ${cname} (${ch})`);
      audioManager.playNotification();
    }

    // Reset daily triggers at morning
    if (mins <= 9 * 60) {
      this.didStandupForClock = false;
      this.didEodReportForClock = false;
      this.didLunchNotice = false;
    }
    if (mins >= 9 * 60 + 25 && mins < 10 * 60) {
      this.didAttendanceForClock = false;
    }

    // 1. Workday Schedule Phase: 08:30–09:00 Check-in & Attendance
    if (mins >= 8 * 60 + 30 && mins <= 9 * 60 + 5 && !this.didAttendanceForClock && this.isAgentReady('@HR', now)) {
      this.didAttendanceForClock = true;
      useBusinessStore.getState().recordDailyAttendance();
      this.setCooldown('@HR', 24000);
      office.recordAgentAction('@HR', `Tự động chấm công đầu ngày cho ${ALL_ROLES.length}/${ALL_ROLES.length} nhân sự`);
      office.addNotification('info', `🕘 09:00 Check-in: @HR đã chấm công đầu ngày cho toàn công ty 3D (${ALL_ROLES.length} nhân sự)!`);
      office.dispatchAutonomousAction({
        kind: 'DESK_WORK',
        agent: '@HR',
        speech: `Đã chấm công sáng cho ${ALL_ROLES.length}/${ALL_ROLES.length} nhân sự!`,
        screen: `Chấm công 09:00: ${ALL_ROLES.length}/${ALL_ROLES.length} Có mặt`,
      });
      return;
    }

    // 2. Workday Schedule Phase: 09:05–09:20 Daily Standup
    if (mins >= 9 * 60 + 10 && mins <= 9 * 60 + 20 && !this.didStandupForClock && this.isAgentReady('@COO', now)) {
      this.didStandupForClock = true;
      this.setCooldown('@COO', 28000);
      office.recordAgentAction('@COO', 'Triệu tập họp Daily Standup toàn tập đoàn');
      office.dispatchAutonomousAction({
        kind: 'STANDUP',
        topic: 'Daily Standup 09:15 (Nhịp sinh học)',
      });
      return;
    }

    // 3. Workday Schedule Phase: 12:00–13:15 Lunch Break in Sky Garden & Pantry
    if (mins >= 12 * 60 && mins <= 13 * 60 + 15) {
      if (!this.didLunchNotice) {
        this.didLunchNotice = true;
        office.addNotification('info', '🍱 12:00 Giờ nghỉ trưa: Nhân sự rủ nhau ra Sky Garden & Pantry ăn trưa, hồi năng lượng!');
      }
      if (this.countActiveWalkers() < 4) {
        const pick = ALL_ROLES[Math.floor(Math.random() * ALL_ROLES.length)];
        if (this.isAgentReady(pick, now)) {
          this.setCooldown(pick, 22000);
          const banter = LUNCH_BANTER[Math.floor(Math.random() * LUNCH_BANTER.length)];
          office.recordAgentAction(pick, `Nghỉ trưa tại Sky Garden: "${banter}"`);
          office.dispatchAutonomousAction({
            kind: 'GARDEN_BREAK',
            agent: pick,
          });
          return;
        }
      }
      return;
    }

    // 4. Workday Schedule Phase: 17:15–17:35 End-of-Day Summary
    if (mins >= 17 * 60 + 15 && mins <= 17 * 60 + 40 && !this.didEodReportForClock && this.isAgentReady('@Secretary', now)) {
      this.didEodReportForClock = true;
      this.runSecretaryEodReport();
      return;
    }

    const maxWalkers = 14;
    const canWalk = this.countActiveWalkers() < maxWalkers;

    // 4.5 Free Company-Wide Roaming: idle staff freely walk across all 4 floors, Lobby Doors & Rooftop!
    if (canWalk && Math.random() < 0.72) {
      this.dispatchIdleRoamers(now, maxWalkers);
    }

    // 5. Energy Guardrail: Any tired agent (< 30% energy) automatically takes a coffee break!
    if (canWalk) {
      for (const role of ALL_ROLES) {
        const vital = office.agentVitals[role];
        if (vital && vital.energy < 30 && this.isAgentReady(role, now)) {
          this.setCooldown(role, 24000);
          office.setAgentMood(role, 'Mệt mỏi');
          office.recordAgentAction(role, `Năng lượng còn ${vital.energy}%, ra Sky Garden pha cà phê hồi sức`);
          office.dispatchAutonomousAction({
            kind: 'WALK_TO_ZONE',
            agent: role,
            targetPos: { x: 20.5 + (Math.random() * 2 - 1), y: 0, z: -13.5 + (Math.random() * 2 - 1) },
            location: 'PANTRY_ESPRESSO',
            zone: 'ZONE_GARDEN',
            animation: 'drinking_coffee',
            status: 'IDLE_LOUNGE',
            speech: 'Mệt quá, ra làm ly cà phê đã...',
            screen: 'Đang nghỉ giải lao hồi năng lượng',
            stayMs: 12000,
          });
          return;
        }
      }
    }

    // 6. Round-Robin O-T-A-H Cycle across all 15 Agents
    for (let step = 0; step < ALL_ROLES.length; step++) {
      const idx = (this.roundRobinIndex + step) % ALL_ROLES.length;
      const role = ALL_ROLES[idx];
      if (!this.isAgentReady(role, now)) continue;

      const acted = this.runAgentOTAH(role, canWalk);
      if (acted) {
        this.roundRobinIndex = (idx + 1) % ALL_ROLES.length;
        return;
      }
    }
  }

  private dispatchIdleRoamers(now: number, maxWalkers: number): number {
    const office = useOfficeStore.getState();
    const biz = useBusinessStore.getState();
    let activeWalkers = this.countActiveWalkers();
    if (activeWalkers >= maxWalkers) return 0;

    // Pick up to 2 idle/free agents per tick to freely stroll anywhere across all 4 floors + lobby + rooftop
    const candidates = ALL_ROLES.filter((role) => {
      if (biz.dismissedRoles.includes(role)) return false;
      if (!this.isAgentReady(role, now)) return false;
      const ag = office.agents[role];
      if (!ag) return false;
      return ag.status === 'WORKING' || ag.status === 'IDLE_LOUNGE';
    });
    if (candidates.length === 0) return 0;

    const toSend = Math.min(2, maxWalkers - activeWalkers, candidates.length);
    let sent = 0;
    for (let i = 0; i < toSend; i++) {
      const pickIdx = Math.floor(Math.random() * candidates.length);
      const role = candidates.splice(pickIdx, 1)[0];
      const def = AGENTS.find((a) => a.id === role);
      const curZone = office.agents[role]?.zone ?? def?.zone;

      // Prefer a different room/floor so staff genuinely explore the whole company!
      const diffSpots = COMPANY_ROAM_DESTINATIONS.filter((d) => d.zone !== curZone);
      const pool = diffSpots.length > 0 ? diffSpots : COMPANY_ROAM_DESTINATIONS;
      const dest = pool[Math.floor(Math.random() * pool.length)];

      // Slight personal jitter so 2 roamers never stand on the exact same pixel
      const jx = (Math.random() - 0.5) * 1.8;
      const jz = (Math.random() - 0.5) * 1.6;
      this.setCooldown(role, 18000 + Math.floor(Math.random() * 10000));
      office.recordAgentAction(role, `Tranh thủ rảnh đi dạo khám phá: ${dest.screen}`);
      office.dispatchAutonomousAction({
        kind: 'WALK_TO_ZONE',
        agent: role,
        zone: dest.zone,
        location: dest.location,
        targetPos: { x: dest.x + jx, y: dest.y, z: dest.z + jz },
        status: 'IDLE_LOUNGE',
        animation: dest.animation,
        speech: dest.speech,
        screen: dest.screen,
        stayMs: 9000 + Math.floor(Math.random() * 6000),
      });
      activeWalkers++;
      sent++;
    }
    return sent;
  }

  private runSecretaryEodReport() {
    const biz = useBusinessStore.getState();
    const office = useOfficeStore.getState();
    const totalThu = biz.cashbook.filter((c) => c.type === 'THU').reduce((s, c) => s + c.amount, 0);
    const doneTasks = office.kanban.filter((t) => t.status === 'DONE').length;
    const activeCount = biz.staff.filter((s) => !biz.dismissedRoles.includes(s.role)).length;
    const chatMsg = `Đã tổng hợp xong báo cáo công việc cả ngày của ${activeCount} nhân sự! Chủ tịch có thể xem và tải file Excel ngay.`;
    const summaryLine = `📑 BÁO CÁO CUỐI NGÀY (@Secretary): Thu ${totalThu.toLocaleString('vi-VN')}đ · ${biz.orders.length} đơn · ${biz.marketingVideos.length} video AI · ${doneTasks} task DONE!`;

    this.setCooldown('@Secretary', 30000);
    office.recordAgentAction('@Secretary', `Tổng hợp báo cáo cuối ngày của ${activeCount} nhân sự & xuất sẵn file Excel`);
    office.pushLocalOfficeChat({
      category: 'SYSTEM',
      sender: '@Secretary',
      target: 'Chairman',
      text: chatMsg,
      actionType: 'OPEN_DAILY_REPORT',
    });
    office.addNotification('success', `📊 @Secretary: ${chatMsg}`);
    audioManager.playNotification();
    if (!audioManager.isBusySpeaking()) {
      audioManager.speakVietnamese(
        `Báo cáo cuối ngày cho Chủ tịch: Đã tổng hợp xong báo cáo công việc của ${activeCount} nhân sự, thu được ${totalThu.toLocaleString('vi-VN')} đồng. Chủ tịch có thể mở xem và tải file Excel ngay.`,
        '@Secretary',
        'AMBIENT'
      );
    }
    office.dispatchAutonomousAction({
      kind: 'DESK_WORK',
      agent: '@Secretary',
      speech: `Đã tổng hợp báo cáo ${activeCount} nhân sự — sẵn sàng tải Excel!`,
      screen: summaryLine,
    });
  }

  private runAgentOTAH(role: AgentRole, canWalk: boolean): boolean {
    const biz = useBusinessStore.getState();
    const office = useOfficeStore.getState();

    switch (role) {
      case '@CMO': {
        if (!biz.moduleAutoWork.MARKETING) break;
        // Trigger real AI Video Studio automatically if < 2 videos rendered or periodic schedule!
        if (!this.isRenderingVideo && canWalk && (biz.marketingVideos.length < 2 || Math.random() < 0.35)) {
          void this.produceMarketingVideo();
          return true;
        }
        const scheduledCount = biz.campaigns.filter((c) => c.status === 'Đã lên lịch').length;
        if (scheduledCount < 2) {
          const topProd = [...biz.products].sort((a, b) => b.stock - a.stock)[0] ?? biz.products[0];
          biz.addCampaign({
            title: `Chiến dịch Social: ${topProd?.name ?? 'CLAW3D'}`,
            format: 'Carousel',
            channel: 'Facebook',
            scheduleTime: '20:30 Hôm nay',
            content: `Tự động hóa doanh nghiệp 3D cùng ${biz.companyProfile.name}!`,
            imagePrompt: 'Modern corporate 3D HQ banner',
            status: 'Đã lên lịch',
          });
          this.setCooldown('@CMO', 24000);
          office.recordAgentAction('@CMO', `Lên lịch bài viết mới cho ${topProd?.sku ?? 'CLAW3D'}`);
          office.dispatchAutonomousAction({
            kind: 'DESK_WORK',
            agent: '@CMO',
            speech: 'Đã lên lịch bài Social mới cho tuần này!',
            screen: `Scheduled: ${topProd?.sku ?? 'CLAW3D'}`,
          });
          return true;
        }
        break;
      }

      case '@CS': {
        if (!biz.moduleAutoWork.CRM) break;
        // 1. Auto-reply unread omnichannel messages with real product context
        const unread = biz.chats.find((ch) => ch.status === 'Chờ trả lời');
        if (unread) {
          const prod = biz.products[Math.floor(Math.random() * Math.min(6, biz.products.length))];
          const autoReply = `Dạ chào ${unread.customerName}! ${biz.companyProfile.name} gửi anh/chị thông tin "${prod?.name ?? 'CLAW3D'}" giá ${prod ? prod.price.toLocaleString('vi-VN') : '15.000.000'}đ (tồn sẵn ${prod?.stock ?? 10}). Em lên báo giá gửi anh/chị chốt ưu đãi hôm nay nhé!`;
          biz.replyChat(unread.id, autoReply);
          office.recordAgentAction('@CS', `Tự trả lời khách ${unread.customerName} (${unread.channel})`);
          office.addNotification('info', `💬 @CS đã tự động tư vấn khách ${unread.customerName} trên ${unread.channel}!`);

          // Advance matching customer from Mới -> Đang tư vấn
          const matchedCust = biz.customers.find(
            (c) => c.name.trim().toLowerCase() === unread.customerName.trim().toLowerCase()
          );
          if (matchedCust && matchedCust.stage === 'Mới') {
            biz.moveCustomerStage(matchedCust.id, 'Đang tư vấn');
          }
          this.setCooldown('@CS', 12000);
          office.dispatchAutonomousAction({
            kind: 'DESK_WORK',
            agent: '@CS',
            speech: `Đang tư vấn cho ${unread.customerName} (${unread.channel})!`,
            screen: `Replied [${unread.channel}]: ${unread.customerName}`,
          });
          return true;
        }

        // 2. Progress pipeline step-by-step: Mới -> Đang tư vấn -> Báo giá -> Chốt (auto POS order + Finance!)
        const inQuote = biz.customers.find((c) => c.stage === 'Báo giá');
        if (inQuote && Math.random() < 0.55) {
          const prod = biz.products.find((p) => p.stock > 2) ?? biz.products[0];
          if (prod) {
            const ord = biz.createOrder(inQuote.id, [{ productId: prod.id, qty: 1 }], prod.price, 'POS', 0, 'Chuyển khoản');
            if (ord) {
              audioManager.playCashRegister();
              office.spawnVisitor('CUSTOMER', `Khách: ${inQuote.name}`, ord.id);
              biz.setModuleLastAction('CRM', '@CS', `Chốt thành công ${inQuote.name} → đẩy đơn ${ord.id} sang @Sales`);
              office.setAgentMood('@CS', 'Hào hứng');
              if (ord.total >= 30_000_000) {
                office.triggerCelebration(`🎉 CHỐT ĐƠN VIP ${ord.total.toLocaleString('vi-VN')} đ (${inQuote.name})!`);
              } else {
                const nowTotalThu = useBusinessStore
                  .getState()
                  .cashbook.filter((c) => c.type === 'THU')
                  .reduce((s, c) => s + c.amount, 0);
                if (nowTotalThu >= biz.companyProfile.revenueTarget && !office.celebratedGoalHit) {
                  office.triggerCelebration(`🏆 CHẠM MỐC DOANH THU ${biz.companyProfile.revenueTarget.toLocaleString('vi-VN')} đ!`);
                }
              }
              office.recordAgentAction('@CS', `Đẩy khách ${inQuote.name} sang "Chốt" & tự tạo đơn ${ord.id}`);
              office.addNotification(
                'success',
                `🤝 @CS chốt thành công ${inQuote.name} → Tự động tạo đơn ${ord.id} (${ord.total.toLocaleString('vi-VN')}đ) ở Tab 1 & cộng Sổ quỹ Tab 4!`
              );
              if (canWalk) {
                return this.triggerDialogueSafe(
                  '@CS',
                  '@Sales',
                  `Khách ${inQuote.name} vừa chốt đơn ${ord.id} (${ord.total.toLocaleString('vi-VN')}đ), xuất kho giúp nhé!`,
                  `Đã nhận đơn ${ord.id} từ @CS, kho & tài chính đã tự đồng bộ!`
                );
              }
            }
          }
          this.setCooldown('@CS', 16000);
          return true;
        }

        const inConsult = biz.customers.find((c) => c.stage === 'Đang tư vấn');
        if (inConsult) {
          biz.moveCustomerStage(inConsult.id, 'Báo giá');
          this.setCooldown('@CS', 14000);
          office.recordAgentAction('@CS', `Gửi báo giá & đẩy ${inConsult.name} sang cột "Báo giá"`);
          office.dispatchAutonomousAction({
            kind: 'DESK_WORK',
            agent: '@CS',
            speech: `Đã gửi báo giá cho ${inConsult.name}!`,
            screen: `CRM: ${inConsult.name} → Báo giá`,
          });
          return true;
        }

        const freshLead = biz.customers.find((c) => c.stage === 'Mới');
        if (freshLead) {
          biz.moveCustomerStage(freshLead.id, 'Đang tư vấn');
          this.setCooldown('@CS', 14000);
          office.recordAgentAction('@CS', `Mở hồ sơ tư vấn khách mới ${freshLead.name}`);
          return true;
        }
        break;
      }

      case '@Sales': {
        if (!biz.moduleAutoWork.SALES) break;
        // 1. Unexported order -> walk to ZONE_SALES warehouse shelf
        const pendingOrder = biz.orders.find((o) => !o.exported && o.type !== 'Báo giá');
        if (pendingOrder && canWalk) {
          biz.markOrderExported(pendingOrder.id);
          biz.logStockAudit();
          this.setCooldown('@Sales', 18000);
          office.recordAgentAction('@Sales', `Kiểm kho 3D & xuất hàng đơn ${pendingOrder.id}`);
          const shelf = WAREHOUSE_SPOTS[Math.floor(Math.random() * WAREHOUSE_SPOTS.length)];
          office.dispatchAutonomousAction({
            kind: 'WALK_TO_ZONE',
            agent: '@Sales',
            targetPos: shelf,
            location: 'WAREHOUSE_SHELF',
            zone: 'ZONE_SALES',
            animation: 'pointing_screen',
            status: 'WORKING',
            speech: `Đang kiểm kho xuất đơn ${pendingOrder.id}...`,
            screen: `Xuất kho: ${pendingOrder.id}`,
            stayMs: 6000,
          });
          return true;
        }

        // 2. Low stock (< 6) -> notify @CFO & Approval Gate (blocked for 5 mins per SKU by DialogueHistoryBuffer)
        const lowProd = biz.products.find((p) => p.stock <= 5);
        if (lowProd && canWalk) {
          const ok = this.triggerDialogueSafe(
            '@Sales',
            '@CFO',
            `Mã ${lowProd.sku} (${lowProd.name}) chỉ còn ${lowProd.stock} tồn, anh duyệt nhập thêm 15 suất nhé!`,
            `Đã nhận đề xuất cho ${lowProd.sku}, gửi phiếu xin Chairman duyệt ngay!`,
            `Low Stock: ${lowProd.sku}`,
            `LOW_STOCK:${lowProd.sku}`
          );
          if (ok) {
            office.addApproval({
              proposer: '@Sales',
              category: 'RESTOCK_BULK',
              title: `Nhập lô +15 ${lowProd.sku} (${lowProd.name})`,
              description: `Tồn kho chỉ còn ${lowProd.stock}. Đề xuất Chairman duyệt nhập lô 15 cái.`,
              amount: lowProd.cost * 15,
              payload: { productId: lowProd.id, qty: 15 },
            });
            return true;
          }
        }
        break;
      }

      case '@CFO': {
        if (!biz.moduleAutoWork.FINANCE) break;
        const overdueDebtor = biz.customers.find((c) => c.debt > 0 && c.debtStatus === 'Quá hạn');
        if (overdueDebtor && canWalk && !this.activeDebtCollections.has(overdueDebtor.id)) {
          return this.dispatchDebtCollection(overdueDebtor.id);
        }
        const debtor = biz.customers.find((c) => c.debt > 0);
        if (debtor && canWalk) {
          return this.triggerDialogueSafe(
            '@CFO',
            '@Sales',
            `Khách ${debtor.name} (${debtor.company}) còn công nợ ${debtor.debt.toLocaleString('vi-VN')}đ, nhắc thu giúp anh nhé!`,
            `Rõ anh @CFO! Em gửi thông báo nhắc ${debtor.name} thanh toán ngay.`,
            `Debt: ${debtor.name}`,
            `DEBT_REMIND:${debtor.id}`
          );
        }
        break;
      }

      case '@COO': {
        if (!biz.moduleAutoWork.HR) break;
        const backlogTask = office.kanban.find((t) => t.status === 'BACKLOG');
        if (backlogTask && canWalk) {
          const ok = this.triggerDialogueSafe(
            '@COO',
            backlogTask.assignee,
            `Giao bạn task ${backlogTask.id}: "${backlogTask.title}" nhé!`,
            `Đã nhận ${backlogTask.id}, mình bắt tay xử lý ngay!`,
            `Assign: ${backlogTask.id}`,
            `ASSIGN_TASK:${backlogTask.id}`
          );
          if (ok) {
            office.assignKanbanTask(backlogTask.id, backlogTask.assignee, 'IN_PROGRESS');
            return true;
          }
        }
        const overdue = office.kanban.find((t) => t.overdue && t.status !== 'DONE');
        if (overdue && canWalk) {
          const ok = this.triggerDialogueSafe(
            '@COO',
            overdue.assignee,
            `Nhắc tiến độ task quá hạn ${overdue.id} ("${overdue.title}"), cần hỗ trợ đẩy sang Review không?`,
            `Em đang dồn lực chốt ${overdue.id} để bàn giao sớm nhất ạ!`,
            `Overdue: ${overdue.id}`,
            `OVERDUE_TASK:${overdue.id}`
          );
          if (ok) {
            office.setAgentMood(overdue.assignee, 'Căng thẳng');
            return true;
          }
        }
        // Dynamic live-data coordination if no backlog/overdue
        if (canWalk) {
          const totalThu = biz.cashbook.filter((c) => c.type === 'THU').reduce((s, c) => s + c.amount, 0);
          const openTicket = biz.techTickets.find((t) => t.status !== 'Hoàn thành');
          if (openTicket) {
            return this.triggerDialogueSafe(
              '@COO',
              '@CTO',
              `Tiến độ ticket ${openTicket.id} ("${openTicket.title}") ổn không anh? Doanh thu nay đạt ${totalThu.toLocaleString('vi-VN')}đ rồi!`,
              `Rất mượt @COO, team Tech đang bám sát ${openTicket.id} và giữ Uptime 99.99%!`,
              `Sync: ${openTicket.id}`,
              `COO_CTO_SYNC:${openTicket.id}`
            );
          }
        }
        break;
      }

      case '@CEO': {
        if (!canWalk) break;
        const totalThu = biz.cashbook.filter((c) => c.type === 'THU').reduce((s, c) => s + c.amount, 0);
        const topProd = [...biz.products].sort((a, b) => b.price - a.price)[0];
        if (totalThu < biz.companyProfile.revenueTarget && Math.random() < 0.55) {
          const gap = Math.max(0, biz.companyProfile.revenueTarget - totalThu);
          return this.triggerDialogueSafe(
            '@CEO',
            '@CMO',
            `Doanh thu hiện đạt ${totalThu.toLocaleString('vi-VN')}đ (còn thiếu ${gap.toLocaleString('vi-VN')}đ), đẩy thêm Video AI cho ${topProd?.name ?? 'CLAW3D'} nhé!`,
            `Rõ thưa @CEO! Em lên kịch bản đẩy số cho ${topProd?.sku ?? 'CLAW3D'} ngay!`,
            `KPI Push: ${topProd?.sku ?? 'CLAW3D'}`,
            `CEO_CMO_PUSH:${Math.floor(totalThu / 10_000_000)}`
          );
        }
        const hotCust = biz.customers[Math.floor(Math.random() * biz.customers.length)];
        const targets: { role: AgentRole; line1: string; line2: string; key: string }[] = [
          {
            role: '@Sales',
            line1: `Kho ${biz.products.length} SKU và đơn của ${hotCust?.name ?? 'khách VIP'} hôm nay chốt tốt chứ @Sales?`,
            line2: `Báo cáo @CEO, phòng đã chốt ${biz.orders.length} đơn và đang theo sát ${hotCust?.name ?? 'khách hàng'}!`,
            key: `CEO_SALES:${biz.orders.length}`,
          },
          {
            role: '@CS',
            line1: `Tỷ lệ phản hồi khách trên ${biz.customers.length} hồ sơ CRM hôm nay thế nào @CS?`,
            line2: `Dạ @CEO, em đang chăm sóc đa kênh FB/Zalo và đẩy lead nóng sang @Sales liên tục ạ!`,
            key: `CEO_CS:${biz.customers.length}`,
          },
          {
            role: '@CFO',
            line1: `Dòng tiền và quỹ hiện tại của ${biz.companyProfile.name} vẫn an toàn chứ @CFO?`,
            line2: `Rất vững thưa @CEO, tổng thu đạt ${totalThu.toLocaleString('vi-VN')}đ, sổ quỹ cập nhật realtime!`,
            key: `CEO_CFO:${Math.floor(totalThu / 5_000_000)}`,
          },
          {
            role: '@Dev',
            line1: `Hiệu năng trụ sở 3D và hệ thống Business OS hôm nay ổn định 60 FPS chứ @Dev?`,
            line2: `Ổn định tuyệt đối thưa @CEO, CI/CD đang ở mức ${biz.ciCdStage}/4 và 0 lỗi nghiêm trọng!`,
            key: `CEO_DEV:${biz.techTickets.length}`,
          },
        ];
        const pick = targets[Math.floor(Math.random() * targets.length)];
        return this.triggerDialogueSafe('@CEO', pick.role, pick.line1, pick.line2, undefined, pick.key);
      }

      case '@Dev': {
        if (!biz.moduleAutoWork.TECH) break;
        // Periodically advance Tech Tickets & run CI/CD!
        const openTicket = biz.techTickets.find((t) => t.status !== 'Hoàn thành');
        if (openTicket) {
          biz.advanceTechTicket(openTicket.id);
          this.setCooldown('@Dev', 18000);
          office.recordAgentAction('@Dev', `Xử lý ticket kỹ thuật ${openTicket.id}: ${openTicket.title}`);
          office.dispatchAutonomousAction({
            kind: 'DESK_WORK',
            agent: '@Dev',
            speech: `Đang tối ưu & cập nhật ticket ${openTicket.id}!`,
            screen: `Tech Ticket: ${openTicket.id}`,
          });
          return true;
        }
        this.techCycleCounter++;
        const autoTitles = [
          'Tối ưu InstancedMesh giữ 60 FPS toàn trụ sở',
          'Giảm độ trễ WebSocket EventBus xuống < 10ms',
          'Nén bộ đệm Video Canvas HD tiết kiệm RAM',
          'Tăng tốc truy vấn đồng bộ Kho 16 SKU',
        ];
        const title = autoTitles[this.techCycleCounter % autoTitles.length];
        biz.addTechTicket(title, '@Dev', 'P1');
        if (this.techCycleCounter % 2 === 0) {
          this.runCiCdPipeline(`Auto-Release v6.${this.techCycleCounter}`);
        }
        this.setCooldown('@Dev', 22000);
        return true;
      }

      case '@QA': {
        if (!biz.moduleAutoWork.TECH) break;
        const reviewTask = office.kanban.find((t) => t.status === 'REVIEW');
        if (reviewTask && canWalk) {
          const pass = Math.random() < 0.8;
          if (pass) {
            office.moveKanbanTask(reviewTask.id, 'DONE');
            biz.addTechLog('PASS', `@QA: Verified ${reviewTask.id} (${reviewTask.title}) — 100% PASS`);
            office.setAgentMood('@QA', 'Hào hứng');
            return this.triggerDialogueSafe(
              '@QA',
              '@DevOps',
              `Ticket ${reviewTask.id} đã PASS 100%, chuyển Done & sẵn sàng Deploy!`,
              'Tuyệt vời! Đang chuẩn bị đẩy lên Edge Production.'
            );
          } else {
            office.assignKanbanTask(reviewTask.id, '@Dev', 'IN_PROGRESS');
            biz.addTechLog('WARN', `@QA: Found minor edge case in ${reviewTask.id}, assigned back to @Dev`);
            return this.triggerDialogueSafe(
              '@QA',
              '@Dev',
              `Phát hiện bug ở ${reviewTask.id}, @Dev fix lại giúp mình nhé!`,
              'Đã nhận log lỗi, mình sửa ngay!'
            );
          }
        }
        break;
      }

      case '@DevOps': {
        if (!biz.moduleAutoWork.TECH) break;
        if (Math.random() < 0.12 && canWalk) {
          this.setCooldown('@DevOps', 35000);
          audioManager.playAlert();
          biz.addTechLog('WARN', '@DevOps: Traffic spike detected — scaling Edge workers');
          office.recordAgentAction('@DevOps', 'Phát hiện tải CPU tăng cao, gọi @CTO tối ưu server');
          office.dispatchAutonomousAction({
            kind: 'CRISIS',
            issue: 'Traffic tăng đột biến — Server CPU > 92%!',
          });
          return true;
        }
        break;
      }

      case '@Frontend': {
        if (!biz.moduleAutoWork.TECH) break;
        this.setCooldown('@Frontend', 24000);
        biz.addTechLog('INFO', '@Frontend: Tối ưu Glassmorphism HUD & Spotlight Command Bar (60 FPS)');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@Frontend',
          speech: 'Đã tinh chỉnh animation HUD 60 FPS cực mượt!',
          screen: 'Spatial OS UI · 60 FPS Verified',
        });
        return true;
      }

      case '@Backend': {
        if (!biz.moduleAutoWork.TECH) break;
        this.setCooldown('@Backend', 24000);
        biz.addTechLog('PASS', '@Backend: Đồng bộ WebSocket 28 nhân sự & LabOps API < 12ms');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@Backend',
          speech: 'API & WebSocket đồng bộ 28 nhân sự cực ổn định!',
          screen: 'Node WS & LabOps Sync: < 12ms',
        });
        return true;
      }

      case '@AI_Eng': {
        if (!biz.moduleAutoWork.TECH) break;
        this.setCooldown('@AI_Eng', 26000);
        biz.addTechLog('INFO', '@AI_Eng: Cập nhật prompt ngữ cảnh thật cho 28 AI Agents');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@AI_Eng',
          speech: 'Đang tối ưu bộ nhớ ngữ cảnh LLM cho toàn đội ngũ!',
          screen: 'AI Prompt Engine · 28 Agents',
        });
        return true;
      }

      case '@SecOps': {
        if (!biz.moduleAutoWork.TECH) break;
        this.setCooldown('@SecOps', 28000);
        biz.addTechLog('PASS', '@SecOps: Quét bảo mật Zero-Trust & tường lửa hoàn tất — 0 mối đe dọa');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@SecOps',
          speech: 'Tường lửa Zero-Trust & API Vault an toàn 100%!',
          screen: 'Security Shield · Score A+',
        });
        return true;
      }

      case '@Warehouse': {
        if (!biz.moduleAutoWork.SALES) break;
        if (canWalk) {
          const lowSku = biz.products.find((p) => p.stock <= 5) ?? biz.products[0];
          const shelf = WAREHOUSE_SPOTS[Math.floor(Math.random() * WAREHOUSE_SPOTS.length)];
          this.setCooldown('@Warehouse', 24000);
          office.dispatchAutonomousAction({
            kind: 'WALK_TO_ZONE',
            agent: '@Warehouse',
            targetPos: shelf,
            location: 'WAREHOUSE_SHELF',
            zone: 'ZONE_SALES',
            animation: 'pointing_screen',
            status: 'WORKING',
            speech: lowSku
              ? `Đang kiểm kệ ${lowSku.sku} (còn ${lowSku.stock}) & chuẩn bị giao Shipper!`
              : 'Đang quét mã vạch kiểm kê kho 3D!',
            screen: `Kho 3D: ${biz.products.length} SKU`,
            stayMs: 7000,
          });
          return true;
        }
        break;
      }

      case '@Sales_B2B': {
        if (!biz.moduleAutoWork.SALES) break;
        if (canWalk) {
          return this.triggerDialogueSafe(
            '@Sales_B2B',
            '@Legal',
            'Nhờ @Legal rà giúp hợp đồng gói Enterprise 28 Agents cho khách B2B nhé!',
            'Đã kiểm tra điều khoản chuẩn xác, @Sales_B2B gửi khách ký được rồi!',
            'Hợp đồng B2B Enterprise',
            `B2B_LEGAL:${biz.orders.length}`
          );
        }
        break;
      }

      case '@Sales_Online': {
        if (!biz.moduleAutoWork.SALES) break;
        this.setCooldown('@Sales_Online', 22000);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@Sales_Online',
          speech: 'Đang chốt đơn từ TikTok @nocvuong06 & đối soát VietQR!',
          screen: 'TikTok & /shop Orders Live',
        });
        return true;
      }

      case '@CS_VIP': {
        if (!biz.moduleAutoWork.CRM) break;
        const vip = biz.customers.find((c) => c.stage === 'Chốt') ?? biz.customers[0];
        this.setCooldown('@CS_VIP', 24000);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@CS_VIP',
          speech: vip ? `Đang hỗ trợ Onboarding VIP cho ${vip.name} (${vip.company})!` : 'Chăm sóc VIP SLA 24/7!',
          screen: 'VIP Account Care · 5★',
        });
        return true;
      }

      case '@Telesale': {
        if (!biz.moduleAutoWork.CRM) break;
        const lead = biz.customers.find((c) => c.stage !== 'Chốt');
        if (lead && canWalk) {
          return this.triggerDialogueSafe(
            '@Telesale',
            '@Sales_Online',
            `Khách ${lead.name} quan tâm mã CLAW10, chuyển nóng sang @Sales_Online chốt nhé!`,
            `Nhận ngay! Mình gửi mã VietQR cho ${lead.name} liền!`,
            `Lead: ${lead.name}`,
            `TELESALE_${lead.id}`
          );
        }
        break;
      }

      case '@VideoEditor': {
        if (!biz.moduleAutoWork.MARKETING) break;
        this.setCooldown('@VideoEditor', 25000);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@VideoEditor',
          speech: 'Đang dựng Timeline & tối ưu khung an toàn TikTok @nocvuong06!',
          screen: 'Pro AI Video Studio · 9:16',
        });
        return true;
      }

      case '@Content': {
        if (!biz.moduleAutoWork.MARKETING) break;
        if (canWalk) {
          const hot = biz.products[Math.floor(Math.random() * biz.products.length)];
          return this.triggerDialogueSafe(
            '@Content',
            '@VideoEditor',
            `Mình vừa xong kịch bản hook 3s cho ${hot?.name ?? 'sản phẩm mới'}, @VideoEditor dựng nhé!`,
            'Kịch bản cuốn quá! Mình đưa vào Pro Video Studio render ngay!',
            `Script: ${hot?.sku ?? 'VIRAL'}`,
            `CONTENT_${hot?.sku ?? 'NEW'}`
          );
        }
        break;
      }

      case '@Accountant': {
        if (!biz.moduleAutoWork.FINANCE) break;
        const debtor = biz.customers.find((c) => c.debt > 0);
        this.setCooldown('@Accountant', 25000);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@Accountant',
          speech: debtor
            ? `Đang đối soát VietQR & gửi nhắc công nợ cho ${debtor.name}!`
            : `Đã đối soát 100% phiếu thu chi & bảng lương ${biz.staff.length} nhân sự!`,
          screen: 'Sổ Quỹ & Hóa Đơn VAT',
        });
        return true;
      }

      case '@Recruiter': {
        if (!biz.moduleAutoWork.HR) break;
        this.setCooldown('@Recruiter', 26000);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@Recruiter',
          speech: `Đã kiểm tra chấm công & năng lượng ${biz.staff.length} nhân sự 4 tầng hôm nay!`,
          screen: `HR Pulse · ${biz.staff.length} Staff`,
        });
        return true;
      }

      // ─── FLOOR 2: AI LAB & ACADEMY (7 AGENTS) ─────────────────────────────
      case '@AI_Lead': {
        if (!biz.moduleAutoWork.TECH) break;
        if (canWalk && Math.random() < 0.6) {
          // Flexibly ride elevator down to T1 @CTO OR collaborate with T2 @DataSci
          if (Math.random() < 0.45) {
            return this.triggerDialogueSafe(
              '@AI_Lead',
              '@CTO',
              'Mình vừa đi thang máy từ AI Lab Tầng 2 xuống báo @CTO: mô hình AI v4.2 giảm độ trễ xuống 42ms rồi!',
              'Xuất sắc @AI_Lead! Cho triển khai ngay cho toàn bộ 60 nhân sự 4 tầng nhé!',
              'Cross-Floor Sync T2 -> T1',
              `XFLOOR_AILEAD_CTO_${biz.orders.length}`
            );
          }
          return this.triggerDialogueSafe(
            '@AI_Lead',
            '@DataSci',
            `Tầng 2: @DataSci tổng hợp xong bộ dataset tối ưu tỷ lệ chốt đơn (${biz.orders.length} đơn) chưa?`,
            'Xong rồi anh! Độ chính xác dự đoán nhu cầu khách hàng vừa tăng lên 94.8%!',
            'R&D AI Core · v4.2',
            `T2_AILEAD_DATASCI_${biz.orders.length}`
          );
        }
        this.setCooldown('@AI_Lead', 24000);
        const msg = `T2 AI Lab: Tối ưu mô hình AI bán hàng trên ${biz.orders.length} đơn thực tế`;
        biz.setModuleLastAction('TECH', '@AI_Lead', msg);
        office.recordAgentAction('@AI_Lead', msg);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@AI_Lead',
          speech: 'Đang tinh chỉnh lõi Neural Agent cho toàn bộ 48 nhân sự 4 tầng!',
          screen: 'AI Core · Loss 0.031',
        });
        return true;
      }

      case '@DataSci': {
        if (!biz.moduleAutoWork.TECH) break;
        const topProd = biz.products[0];
        this.setCooldown('@DataSci', 25000);
        const msg = `T2 Data Lab: Phân tích dự báo tồn kho mã ${topProd?.sku ?? 'CLAW-PRO'}`;
        biz.setModuleLastAction('TECH', '@DataSci', msg);
        office.recordAgentAction('@DataSci', msg);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@DataSci',
          speech: `Biểu đồ dự báo AI: ${topProd?.name ?? 'Sản phẩm chủ lực'} sẽ tăng 32% đơn tuần tới!`,
          screen: `Forecast · ${topProd?.sku ?? 'SKU'} +32%`,
        });
        return true;
      }

      case '@ML_Ops': {
        if (!biz.moduleAutoWork.TECH) break;
        if (canWalk && Math.random() < 0.45) {
          return this.triggerDialogueSafe(
            '@ML_Ops',
            '@PromptEng',
            'Cụm GPU H100 Tầng 2 vừa tối ưu độ trễ suy luận xuống 42ms, @PromptEng test bộ prompt mới nhé!',
            'Tuyệt vời! Tốc độ phản hồi khách CRM & Bot Zalo nhanh gấp đôi rồi!',
            'GPU Cluster · 42ms',
            `T2_MLOPS_PROMPT_${Math.floor(Date.now() / 300000)}`
          );
        }
        this.setCooldown('@ML_Ops', 26000);
        office.recordAgentAction('@ML_Ops', 'Giám sát cụm GPU AI Lab & tối ưu pipeline suy luận');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@ML_Ops',
          speech: 'Cụm GPU AI Lab đang chạy ổn định ở 64°C · Throughput 142 tok/s!',
          screen: 'MLOps · GPU 64°C OK',
        });
        return true;
      }

      case '@PromptEng': {
        if (!biz.moduleAutoWork.TECH) break;
        this.setCooldown('@PromptEng', 26000);
        const msg = `T2 AI Lab: Nâng cấp kịch bản Prompt CSKH & TikTok @nocvuong06`;
        biz.setModuleLastAction('TECH', '@PromptEng', msg);
        office.recordAgentAction('@PromptEng', msg);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@PromptEng',
          speech: 'Vừa cập nhật bộ Prompt v4 giúp @CS & @CMO tư vấn tự nhiên hơn 25%!',
          screen: 'Prompt Ops · v4.8',
        });
        return true;
      }

      case '@Trainer': {
        if (!biz.moduleAutoWork.HR) break;
        if (canWalk && Math.random() < 0.5) {
          return this.triggerDialogueSafe(
            '@Trainer',
            '@Mentor_AI',
            `Hội trường Tầng 2 chuẩn bị mở lớp đào tạo quy trình chốt đơn cho ${biz.staff.length} nhân sự nhé!`,
            'Đã chuẩn bị sẵn giáo trình AI thực chiến & bài test mô phỏng rồi ạ!',
            'Academy · Đào tạo AI',
            `T2_TRAINER_MENTOR_${biz.staff.length}`
          );
        }
        this.setCooldown('@Trainer', 25000);
        const msg = `T2 Học viện: Đào tạo nâng cấp kỹ năng cho ${biz.staff.length} nhân sự`;
        biz.setModuleLastAction('HR', '@Trainer', msg);
        office.recordAgentAction('@Trainer', msg);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@Trainer',
          speech: 'Đang tổ chức Workshop nâng cao năng suất bán hàng tại Học viện Tầng 2!',
          screen: 'Academy · Workshop Live',
          animation: 'presenting',
        });
        return true;
      }

      case '@Partner_Mgr': {
        if (!biz.moduleAutoWork.CRM) break;
        const vipCust = biz.customers.find((c) => c.stage === 'Chốt') ?? biz.customers[0];
        this.setCooldown('@Partner_Mgr', 26000);
        const msg = `T2 Đối tác: Làm việc mở rộng đại lý cùng ${vipCust?.company ?? 'đối tác chiến lược'}`;
        biz.setModuleLastAction('CRM', '@Partner_Mgr', msg);
        office.recordAgentAction('@Partner_Mgr', msg);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@Partner_Mgr',
          speech: `Đang trao đổi ký kết đối tác phân phối khu vực với ${vipCust?.company ?? 'đối tác VIP'}!`,
          screen: 'Partner Hub · B2B',
        });
        return true;
      }

      case '@Mentor_AI': {
        if (!biz.moduleAutoWork.HR) break;
        this.setCooldown('@Mentor_AI', 27000);
        office.recordAgentAction('@Mentor_AI', 'Đánh giá chứng chỉ & kèm cặp nhân sự mới tại Học viện T2');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@Mentor_AI',
          speech: 'Đã chấm xong bài đánh giá năng lực tuần — điểm trung bình toàn công ty đạt 96/100!',
          screen: 'AI Coach · Score 96%',
        });
        return true;
      }

      // ─── FLOOR 3: CLOUD NOC & MEDIA HUB (7 AGENTS) ────────────────────────
      case '@CloudArch': {
        if (!biz.moduleAutoWork.TECH) break;
        if (canWalk && Math.random() < 0.6) {
          if (Math.random() < 0.45) {
            return this.triggerDialogueSafe(
              '@CloudArch',
              '@DevOps',
              'Mình từ Cloud NOC Tầng 3 xuống kiểm tra cụm Server Tầng 1 cùng @DevOps — mọi node đều xanh 99.99%!',
              'Tuyệt vời @CloudArch! Cảm ơn đã xuống đồng bộ trực tiếp!',
              'Cross-Floor Sync T3 -> T1',
              `XFLOOR_CLOUD_DEVOPS_${Math.floor(Date.now() / 300000)}`
            );
          }
          return this.triggerDialogueSafe(
            '@CloudArch',
            '@NOC_Ops',
            'Tầng 3 NOC: Lưu lượng từ trang /shop & Bot Zalo đang tăng, @NOC_Ops bật Auto-Scale 3 node nhé!',
            'Đã bật Auto-Scale thành công! Uptime toàn hệ thống giữ vững 99.99%!',
            'Cloud NOC · Auto-Scale',
            `T3_CLOUD_NOC_${biz.orders.length}`
          );
        }
        this.setCooldown('@CloudArch', 24000);
        const msg = 'T3 Cloud NOC: Cân bằng tải Multi-Region & tối ưu chi phí Cloud';
        biz.setModuleLastAction('TECH', '@CloudArch', msg);
        office.recordAgentAction('@CloudArch', msg);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@CloudArch',
          speech: 'Hệ thống Multi-Region Cloud đang cân bằng tải mượt mà · Latency 18ms!',
          screen: 'Cloud Mesh · 99.99%',
        });
        return true;
      }

      case '@NOC_Ops': {
        if (!biz.moduleAutoWork.TECH) break;
        this.setCooldown('@NOC_Ops', 24000);
        const msg = 'T3 NOC 24/7: Quét trực chiến 12 cụm máy chủ & WebSocket Realtime';
        biz.setModuleLastAction('TECH', '@NOC_Ops', msg);
        office.recordAgentAction('@NOC_Ops', msg);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@NOC_Ops',
          speech: 'Trực chiến NOC 24/7: Toàn bộ API Bán hàng, Video Studio & Bot Zalo xanh 100%!',
          screen: 'NOC Wall · ALL GREEN',
          animation: 'pointing_screen',
        });
        return true;
      }

      case '@NetSec': {
        if (!biz.moduleAutoWork.TECH) break;
        if (canWalk && Math.random() < 0.45) {
          return this.triggerDialogueSafe(
            '@NetSec',
            '@CloudArch',
            'Lá chắn Zero-Trust Tầng 3 vừa chặn sạch 142 request quét cổng bất thường!',
            'Quá chuẩn @NetSec! Giữ tường lửa WAF ở mức bảo vệ cao nhất nhé!',
            'SOC Firewall · Active',
            `T3_NETSEC_CLOUD_${Math.floor(Date.now() / 300000)}`
          );
        }
        this.setCooldown('@NetSec', 26000);
        office.recordAgentAction('@NetSec', 'Giám sát lá chắn mạng Zero-Trust & tường lửa WAF tại T3');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@NetSec',
          speech: 'Hệ thống bảo mật SOC Tầng 3 an toàn tuyệt đối — 0 lỗ hổng nghiêm trọng!',
          screen: 'NetSec · 0 Threats',
        });
        return true;
      }

      case '@Livestreamer': {
        if (!biz.moduleAutoWork.MARKETING) break;
        const hotProd = biz.products[Math.floor(Math.random() * biz.products.length)] ?? biz.products[0];
        if (canWalk && Math.random() < 0.6) {
          if (Math.random() < 0.45) {
            return this.triggerDialogueSafe(
              '@Livestreamer',
              '@CMO',
              `Em vừa đi thang máy từ Studio Tầng 3 xuống báo @CMO: phiên Live @nocvuong06 chốt nóng mã ${hotProd?.sku ?? 'CLAW-ENT'}!`,
              'Quá đỉnh! Lên ngay video recap đẩy đơn tiếp nhé @Livestreamer!',
              'Cross-Floor Sync T3 -> T1',
              `XFLOOR_LIVE_CMO_${hotProd?.sku ?? 'HOT'}`
            );
          }
          return this.triggerDialogueSafe(
            '@Livestreamer',
            '@Cameraman',
            `Phiên Live TikTok @nocvuong06 đang chốt ${hotProd?.name ?? 'combo hot'}, @Cameraman zoom cận sản phẩm giúp mình!`,
            'Ok luôn! Đã đổi góc máy điện ảnh & bật đèn Ring Light sáng rực rồi!',
            'ON AIR · TikTok Live',
            `T3_LIVE_CAM_${hotProd?.sku ?? 'HOT'}`
          );
        }
        this.setCooldown('@Livestreamer', 22000);
        const msg = `T3 Media Hub: Đang Livestream bán ${hotProd?.name ?? 'sản phẩm'} trên @nocvuong06`;
        biz.setModuleLastAction('MARKETING', '@Livestreamer', msg);
        office.recordAgentAction('@Livestreamer', msg);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@Livestreamer',
          speech: `🔴 LIVE @nocvuong06: Săn ngay ${hotProd?.name ?? 'siêu phẩm'} ưu đãi độc quyền hôm nay!`,
          screen: '🔴 LIVE · 1.8K Viewers',
          animation: 'presenting',
        });
        return true;
      }

      case '@PodcastHost': {
        if (!biz.moduleAutoWork.MARKETING) break;
        if (canWalk && Math.random() < 0.45) {
          return this.triggerDialogueSafe(
            '@PodcastHost',
            '@SoundEng',
            'Tập Podcast "Tự động hóa Doanh nghiệp 3D" thu xong rồi, @SoundEng lọc tạp âm & master nhé!',
            'Nhận file ngay! Mình cân bằng EQ & xuất bản chuẩn Studio trong 2 phút!',
            'Podcast · Ep.12 REC',
            `T3_POD_SOUND_${Math.floor(Date.now() / 300000)}`
          );
        }
        this.setCooldown('@PodcastHost', 26000);
        const msg = 'T3 Media Hub: Ghi hình Podcast thương hiệu & chia sẻ khách hàng';
        biz.setModuleLastAction('MARKETING', '@PodcastHost', msg);
        office.recordAgentAction('@PodcastHost', msg);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@PodcastHost',
          speech: 'Đang thu Podcast chia sẻ hành trình xây dựng doanh nghiệp AI tự chủ!',
          screen: 'Podcast Studio · ON AIR',
          animation: 'talking',
        });
        return true;
      }

      case '@Cameraman': {
        if (!biz.moduleAutoWork.MARKETING) break;
        this.setCooldown('@Cameraman', 26000);
        office.recordAgentAction('@Cameraman', 'Điều khiển góc quay 4K & ánh sáng sân khấu Media Hub T3');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@Cameraman',
          speech: 'Đang căn góc máy 4K & ánh sáng Studio cho phiên Livestream @nocvuong06!',
          screen: 'Cinema Cam · 4K 60fps',
        });
        return true;
      }

      case '@SoundEng': {
        if (!biz.moduleAutoWork.MARKETING) break;
        this.setCooldown('@SoundEng', 26000);
        office.recordAgentAction('@SoundEng', 'Mix âm thanh phòng thu & kiểm tra tần số Equalizer T3');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@SoundEng',
          speech: 'Đang master âm thanh vòm & nhạc nền cho video AI và Podcast Tầng 3!',
          screen: 'Audio Mixer · -14 LUFS',
        });
        return true;
      }

      // ─── FLOOR 4: BOARDROOM PENTHOUSE & SKY VIP (6 AGENTS) ────────────────
      case '@InvestorRel': {
        if (!biz.moduleAutoWork.FINANCE) break;
        const rev = biz.cashbook.filter((c) => c.type === 'THU').reduce((s, c) => s + c.amount, 0);
        if (canWalk && Math.random() < 0.6) {
          if (Math.random() < 0.45) {
            return this.triggerDialogueSafe(
              '@InvestorRel',
              '@CFO',
              `Em vừa đi thang máy từ HĐQT Tầng 4 xuống đối soát doanh thu ${(rev / 1e6).toFixed(1)}tr với anh @CFO cho quỹ đầu tư!`,
              'Số liệu sạch 100%, anh vừa xuất báo cáo tài chính gửi lên Tầng 4 rồi!',
              'Cross-Floor Sync T4 -> T1',
              `XFLOOR_IR_CFO_${Math.floor(rev / 1e7)}`
            );
          }
          return this.triggerDialogueSafe(
            '@InvestorRel',
            '@StrategyDir',
            `Tầng 4 HĐQT: Doanh thu đã đạt ${(rev / 1e6).toFixed(1)} triệu, cập nhật slide gọi vốn Series A nhé!`,
            'Đang cập nhật biểu đồ tăng trưởng & định giá tập đoàn vào bộ Pitch Deck ngay!',
            'Series A · Pitch Deck',
            `T4_IR_STRAT_${Math.floor(rev / 1e7)}`
          );
        }
        this.setCooldown('@InvestorRel', 25000);
        const msg = `T4 HĐQT: Cập nhật báo cáo quỹ đầu tư (Doanh thu ${(rev / 1e6).toFixed(1)}tr)`;
        biz.setModuleLastAction('FINANCE', '@InvestorRel', msg);
        office.recordAgentAction('@InvestorRel', msg);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@InvestorRel',
          speech: `Đang gửi bản tin tăng trưởng doanh thu ${(rev / 1e6).toFixed(1)} triệu tới các quỹ đầu tư!`,
          screen: 'IR Portal · Growth +28%',
        });
        return true;
      }

      case '@StrategyDir': {
        if (!biz.moduleAutoWork.FINANCE) break;
        this.setCooldown('@StrategyDir', 25000);
        const msg = 'T4 HĐQT: Hoạch định lộ trình doanh thu Q4 & mở rộng 4 tầng';
        biz.setModuleLastAction('FINANCE', '@StrategyDir', msg);
        office.recordAgentAction('@StrategyDir', msg);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@StrategyDir',
          speech: 'Đang tối ưu lộ trình mở rộng thị trường Đông Nam Á cho CLAW3D Corp!',
          screen: 'Strategy · Roadmap 2027',
          animation: 'presenting',
        });
        return true;
      }

      case '@ChiefAdvisor': {
        if (!biz.moduleAutoWork.FINANCE) break;
        this.setCooldown('@ChiefAdvisor', 27000);
        office.recordAgentAction('@ChiefAdvisor', 'Cố vấn quản trị rủi ro & tối ưu biên lợi nhuận cho HĐQT T4');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@ChiefAdvisor',
          speech: 'Đã thẩm định cấu trúc chi phí 4 tầng — biên lợi nhuận đang duy trì rất khỏe!',
          screen: 'Board Advisory · KPI OK',
        });
        return true;
      }

      case '@VIP_Concierge': {
        if (!biz.moduleAutoWork.SALES) break;
        const vip = biz.customers[0];
        if (canWalk && Math.random() < 0.5) {
          return this.triggerDialogueSafe(
            '@VIP_Concierge',
            '@GlobalBiz',
            `Khách VIP ${vip?.name ?? 'Đối tác Vàng'} vừa lên Sky Lounge Tầng 4, mời @GlobalBiz ra đón tiếp nhé!`,
            'Mình ra đón ngay! Đã chuẩn bị gói hợp đồng Enterprise Quốc tế sẵn sàng ký!',
            'Sky VIP · Welcoming',
            `T4_VIP_GLOBAL_${vip?.id ?? 'VIP'}`
          );
        }
        this.setCooldown('@VIP_Concierge', 24000);
        const msg = `T4 Sky VIP: Tiếp đón khách hạng sang ${vip?.name ?? 'VIP'} tại Penthouse Lounge`;
        biz.setModuleLastAction('SALES', '@VIP_Concierge', msg);
        office.recordAgentAction('@VIP_Concierge', msg);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@VIP_Concierge',
          speech: `Đang tiếp đón đối tác VIP ${vip?.company ?? 'Enterprise'} tại Sky Lounge Tầng 4!`,
          screen: 'VIP Lounge · 5★ Service',
        });
        return true;
      }

      case '@GlobalBiz': {
        if (!biz.moduleAutoWork.SALES) break;
        this.setCooldown('@GlobalBiz', 25000);
        const msg = 'T4 Quốc tế: Đàm phán hợp đồng xuất khẩu giải pháp AI sang Singapore & Nhật';
        biz.setModuleLastAction('SALES', '@GlobalBiz', msg);
        office.recordAgentAction('@GlobalBiz', msg);
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@GlobalBiz',
          speech: 'Đang đàm phán mở rộng đối tác CLAW3D tại thị trường Singapore & Tokyo!',
          screen: 'Global Biz · APAC Deal',
        });
        return true;
      }

      case '@SkyHost': {
        if (!biz.moduleAutoWork.SALES) break;
        this.setCooldown('@SkyHost', 26000);
        office.recordAgentAction('@SkyHost', 'Phục vụ tiệc trà & trải nghiệm Sky Bar Tầng 4 cho khách VIP');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@SkyHost',
          speech: 'Chào mừng Quý đối tác tới Sky VIP Bar Tầng 4 — tầm nhìn toàn cảnh thành phố!',
          screen: 'Sky Bar · VIP Hospitality',
          animation: 'drinking_coffee',
        });
        return true;
      }

      // ─── +12 NEW UPPER-FLOOR SPECIALISTS (60 AGENTS TOTAL) ────────────────
      case '@NLP_Eng': {
        if (!biz.moduleAutoWork.TECH) break;
        this.setCooldown('@NLP_Eng', 25000);
        office.recordAgentAction('@NLP_Eng', 'Tối ưu mô hình giọng đọc tiếng Việt & hiểu ngữ cảnh CRM tại T2');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@NLP_Eng',
          speech: 'Giọng đọc AI tiếng Việt vừa tăng độ tự nhiên lên 98.4% trên Video Studio!',
          screen: 'NLP Voice Core · v5.1',
        });
        return true;
      }

      case '@Vision_AI': {
        if (!biz.moduleAutoWork.TECH) break;
        this.setCooldown('@Vision_AI', 26000);
        office.recordAgentAction('@Vision_AI', 'Chạy Camera AI kiểm kê SKU kho hàng & nâng nét ảnh 4K');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@Vision_AI',
          speech: `Camera Vision AI vừa quét kiểm kê chuẩn 100% ${biz.products.length} mã sản phẩm!`,
          screen: `Vision AI · ${biz.products.length} SKUs OK`,
        });
        return true;
      }

      case '@Curriculum': {
        if (!biz.moduleAutoWork.HR) break;
        this.setCooldown('@Curriculum', 26000);
        office.recordAgentAction('@Curriculum', 'Biên soạn giáo trình Workshop AI cho Học viện Tầng 2');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@Curriculum',
          speech: 'Đã hoàn thiện bộ giáo trình chuyển giao CLAW3D 4 tầng cho đối tác mới!',
          screen: 'Academy Docs · 18 Modules',
        });
        return true;
      }

      case '@Alliance': {
        if (!biz.moduleAutoWork.CRM) break;
        this.setCooldown('@Alliance', 25000);
        office.recordAgentAction('@Alliance', 'Hỗ trợ mở rộng mạng lưới đại lý phân phối tại T2');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@Alliance',
          speech: 'Vừa kết nối thêm 2 đại lý phân phối POS 3D tại Hà Nội & TP.HCM!',
          screen: 'Partner Network · 60 Đại lý',
        });
        return true;
      }

      case '@SRE_Lead': {
        if (!biz.moduleAutoWork.TECH) break;
        this.setCooldown('@SRE_Lead', 24000);
        office.recordAgentAction('@SRE_Lead', 'Giám sát SLA 99.999% & tự phục hồi cụm máy chủ T3');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@SRE_Lead',
          speech: 'Cụm SRE Auto-Healing Tầng 3 đang trực chiến — độ trễ WebSocket chỉ 11ms!',
          screen: 'SRE · 99.999% SLA',
        });
        return true;
      }

      case '@DBA_Admin': {
        if (!biz.moduleAutoWork.TECH) break;
        this.setCooldown('@DBA_Admin', 26000);
        office.recordAgentAction('@DBA_Admin', 'Sao lưu mã hóa CSDL đơn hàng & tối ưu truy vấn kho tại T3');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@DBA_Admin',
          speech: `Đã sao lưu an toàn toàn bộ ${biz.orders.length} đơn hàng sang 3 vùng lưu trữ!`,
          screen: 'DB Cluster · Backup OK',
        });
        return true;
      }

      case '@LightingDir': {
        if (!biz.moduleAutoWork.MARKETING) break;
        this.setCooldown('@LightingDir', 25000);
        office.recordAgentAction('@LightingDir', 'Điều chỉnh ánh sáng sân khấu Truss & bối cảnh 3D tại T3');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@LightingDir',
          speech: 'Đã bật preset ánh sáng Flash Sale rực rỡ cho sân khấu Livestream Tầng 3!',
          screen: 'DMX Studio Lights · ON',
        });
        return true;
      }

      case '@SocialLive': {
        if (!biz.moduleAutoWork.MARKETING) break;
        this.setCooldown('@SocialLive', 23000);
        office.recordAgentAction('@SocialLive', 'Ghim giỏ hàng & chốt bình luận nóng trên Livestream @nocvuong06');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@SocialLive',
          speech: 'Đang ghim mã CLAW10 trên sóng Live @nocvuong06 — khách đặt hàng liên tục!',
          screen: 'Live Cart · @nocvuong06',
        });
        return true;
      }

      case '@Fund_Mgr': {
        if (!biz.moduleAutoWork.FINANCE) break;
        this.setCooldown('@Fund_Mgr', 26000);
        office.recordAgentAction('@Fund_Mgr', 'Phân tích định giá Series A & phân bổ vốn tập đoàn tại T4');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@Fund_Mgr',
          speech: 'Chỉ số ROI quý này tăng 34% — hồ sơ định giá Series A sẵn sàng trình HĐQT!',
          screen: 'Valuation · ROI +34%',
        });
        return true;
      }

      case '@BoardSec': {
        if (!biz.moduleAutoWork.HR) break;
        this.setCooldown('@BoardSec', 26000);
        office.recordAgentAction('@BoardSec', 'Tổng hợp nghị quyết HĐQT & điều phối lịch cấp cao tại T4');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@BoardSec',
          speech: 'Đã chuẩn bị xong bộ tài liệu họp Hội đồng Quản trị 15 phòng ban!',
          screen: 'Board Minutes · Ready',
        });
        return true;
      }

      case '@LuxuryCRM': {
        if (!biz.moduleAutoWork.CRM) break;
        this.setCooldown('@LuxuryCRM', 25000);
        office.recordAgentAction('@LuxuryCRM', 'Chăm sóc 1-1 khách hàng Kim Cương tại Sky Lounge T4');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@LuxuryCRM',
          speech: 'Đã gửi thiệp mời tiệc trà VIP Sky Lounge Tầng 4 tới các đối tác Kim Cương!',
          screen: 'Diamond CRM · 99% Retain',
        });
        return true;
      }

      case '@ExportMgr': {
        if (!biz.moduleAutoWork.SALES) break;
        this.setCooldown('@ExportMgr', 25000);
        office.recordAgentAction('@ExportMgr', 'Đàm phán mở rộng đối tác xuất khẩu APAC tại T4');
        office.dispatchAutonomousAction({
          kind: 'DESK_WORK',
          agent: '@ExportMgr',
          speech: 'Đối tác tại Singapore & Seoul vừa chốt lịch ký hợp đồng CLAW3D Enterprise!',
          screen: 'APAC Export · 3 Deals',
        });
        return true;
      }

      default:
        break;
    }

    if (canWalk && Math.random() < 0.45) {
      this.setCooldown(role, 20000);
      const curZone = office.agents[role]?.zone;
      const diffSpots = COMPANY_ROAM_DESTINATIONS.filter((d) => d.zone !== curZone);
      const dest = (diffSpots.length > 0 ? diffSpots : COMPANY_ROAM_DESTINATIONS)[
        Math.floor(Math.random() * (diffSpots.length || COMPANY_ROAM_DESTINATIONS.length))
      ];
      office.recordAgentAction(role, `Rảnh việc — đi dạo sang ${dest.screen}`);
      office.dispatchAutonomousAction({
        kind: 'WALK_TO_ZONE',
        agent: role,
        zone: dest.zone,
        location: dest.location,
        targetPos: { x: dest.x + (Math.random() - 0.5) * 1.4, y: dest.y, z: dest.z + (Math.random() - 0.5) * 1.4 },
        status: 'IDLE_LOUNGE',
        animation: dest.animation,
        speech: dest.speech,
        screen: dest.screen,
        stayMs: 10000,
      });
      return true;
    }

    return false;
  }

  public triggerRandomEvent() {
    const biz = useBusinessStore.getState();
    const office = useOfficeStore.getState();
    const roll = Math.floor(Math.random() * 5);

    if (roll === 0) {
      // Trigger live AI Video Studio immediately!
      void this.produceMarketingVideo({ style: 'Flash Sale', aspect: '9:16' });
    } else if (roll === 1) {
      const cust = biz.customers[0];
      const prod = biz.products[0];
      if (cust && prod) {
        const ord = biz.createOrder(cust.id, [{ productId: prod.id, qty: 2 }], prod.price, 'POS', 0, 'Chuyển khoản');
        if (ord) {
          office.setAgentMood('@Sales', 'Hào hứng');
          office.addNotification('success', `🎲 SỰ KIỆN VIP: ${cust.name} đặt đơn lớn ${ord.total.toLocaleString('vi-VN')}đ!`);
          office.triggerBusinessEvent('ORDER_CREATED', {
            orderId: ord.id,
            customerName: ord.customerName,
            total: ord.total,
            debt: ord.debt,
          });
        }
      }
    } else if (roll === 2) {
      biz.receiveCustomerMessage('Facebook', 'Hoàng Gia Bảo', 'Bên mình cần báo giá gấp gói 30 tài khoản AI trong hôm nay!');
      biz.receiveCustomerMessage('Zalo', 'Trần Ngọc Ánh', 'Cho mình hỏi chi phí triển khai hệ thống bán hàng & kho 3D!');
      office.addNotification('info', '🎲 SỰ KIỆN INBOX: Đột biến 2 tin nhắn khách mới trên FB & Zalo!');
      this.agentCooldowns.delete('@CS');
    } else if (roll === 3) {
      const hot = biz.products[0];
      if (hot) {
        const dropTo = Math.max(0, hot.stock - 2);
        if (dropTo > 0) {
          biz.createOrder(biz.customers[2]?.id ?? biz.customers[0].id, [{ productId: hot.id, qty: dropTo }], 0, 'POS', 0, 'Công nợ');
        }
        office.addNotification('crisis', `🎲 SỰ KIỆN KHO: Mã ${hot.sku} vừa bán cạn chỉ còn <= 2 tồn!`);
        office.addApproval({
          proposer: '@Sales',
          category: 'RESTOCK_BULK',
          title: `Nhập khẩn +20 ${hot.sku}`,
          description: `Sự kiện cháy hàng ${hot.name}. Cần Chairman duyệt nhập khẩn 20 suất.`,
          amount: hot.cost * 20,
          payload: { productId: hot.id, qty: 20 },
        });
        this.agentCooldowns.delete('@Sales');
      }
    } else {
      audioManager.playAlert();
      office.dispatchAutonomousAction({
        kind: 'CRISIS',
        issue: '🎲 SỰ KIỆN SERVER: Đột biến Traffic 10x từ Video Viral, CPU đạt 96%!',
      });
    }
  }
}

export const autonomousEngine = new AutonomousEngine();
