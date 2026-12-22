import { BACKEND_ORIGIN } from '../config/api';
import { AGENTS, AgentRole, FLOOR_HEIGHT, ZONES, ZoneId } from '../shared/officeData';
import { useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';
import { audioManager } from './AudioManager';

export interface DemoDirectorState {
  active: boolean;
  paused: boolean;
  stageIndex: number;
  totalStages: number;
  stageTitle: string;
  floorLabel: string;
  presenterRole: AgentRole;
  subtitle: string;
  aiComposed: boolean;
  composing: boolean;
  stageElapsedSec: number;
  stageDurationSec: number;
  stagesPreview: { title: string; floorLabel: string }[];
}

interface TourStopDef {
  id: string;
  title: string;
  floorLabel: string;
  floor: 0 | 1 | 2 | 3 | 4;
  zoneId?: ZoneId;
  rooftop?: boolean;
  presenterRole: AgentRole;
  focusHighlight: string;
  durationSec: number;
  onEnter?: () => void;
}

type Listener = (state: DemoDirectorState) => void;

const ALL_TOUR_STOPS: TourStopDef[] = [
  {
    id: 'OVERVIEW',
    title: 'Toàn cảnh Trụ sở Tập đoàn 4 Tầng',
    floorLabel: 'Toàn tòa',
    floor: 0,
    presenterRole: '@CEO',
    focusHighlight: 'Tổng quan kiến trúc 4 tầng, 15 phòng ban, 60 nhân sự AI tự chủ, cửa kính sảnh tự động và thang máy kính toàn cảnh.',
    durationSec: 18,
  },
  // ─── TẦNG 1 (9 PHÒNG BAN) ───
  {
    id: 'ZONE_EXEC',
    title: 'Phòng Chủ Tịch & Điều Hành',
    floorLabel: 'Tầng 1',
    floor: 1,
    zoneId: 'ZONE_EXEC',
    presenterRole: '@CEO',
    focusHighlight: 'Trung tâm ra quyết định tối cao, điều phối KPI toàn tập đoàn, phê duyệt ngân sách và chiến lược tăng trưởng.',
    durationSec: 18,
  },
  {
    id: 'ZONE_MEETING',
    title: 'Phòng Họp Trung Tâm Hologram',
    floorLabel: 'Tầng 1',
    floor: 1,
    zoneId: 'ZONE_MEETING',
    presenterRole: '@COO',
    focusHighlight: 'Hội trường 20 chỗ tích hợp quả cầu Hologram 3D, nơi diễn ra họp giao ban Daily Standup và họp mic trực tiếp với Chủ tịch.',
    durationSec: 18,
  },
  {
    id: 'ZONE_MARKETING',
    title: 'Phòng Marketing & Studio AI',
    floorLabel: 'Tầng 1',
    floor: 1,
    zoneId: 'ZONE_MARKETING',
    presenterRole: '@CMO',
    focusHighlight: 'Phim trường AI Video Studio với MC thuyết trình, tự động viết kịch bản, lồng tiếng Việt và đẩy video lên kênh @nocvuong06.',
    durationSec: 19,
  },
  {
    id: 'ZONE_GARDEN',
    title: 'Sân Vườn & Pantry Xanh',
    floorLabel: 'Tầng 1',
    floor: 1,
    zoneId: 'ZONE_GARDEN',
    presenterRole: '@Secretary',
    focusHighlight: 'Không gian xanh tái tạo năng lượng với hồ cá Koi, quầy pha Espresso và khu giải lao cho 60 nhân sự AI.',
    durationSec: 17,
  },
  {
    id: 'ZONE_TECH',
    title: 'Phòng Kỹ Thuật & LabOps',
    floorLabel: 'Tầng 1',
    floor: 1,
    zoneId: 'ZONE_TECH',
    presenterRole: '@CTO',
    focusHighlight: 'Trung tâm lập trình đa màn hình, tủ Server giám sát phần cứng thực tế và xử lý tự động các sự cố P0 trong vài giây.',
    durationSec: 19,
  },
  {
    id: 'ZONE_SALES',
    title: 'Phòng Bán Hàng POS & Kho 3D',
    floorLabel: 'Tầng 1',
    floor: 1,
    zoneId: 'ZONE_SALES',
    presenterRole: '@Sales',
    focusHighlight: 'Quầy bán hàng POS, đội chốt đơn B2B và Online đa kênh kết nối trực tiếp kệ kho 3D cùng Shipper tự động giao nhận.',
    durationSec: 19,
  },
  {
    id: 'ZONE_CRM',
    title: 'Phòng Khách Hàng & CSKH',
    floorLabel: 'Tầng 1',
    floor: 1,
    zoneId: 'ZONE_CRM',
    presenterRole: '@CS',
    focusHighlight: 'Tổng đài đa kênh Facebook, Zalo, /shop tự động tư vấn sản phẩm, phân loại phễu CRM và chăm sóc khách hàng VIP.',
    durationSec: 18,
  },
  {
    id: 'ZONE_FINANCE',
    title: 'Phòng Tài Chính & Báo Cáo',
    floorLabel: 'Tầng 1',
    floor: 1,
    zoneId: 'ZONE_FINANCE',
    presenterRole: '@CFO',
    focusHighlight: 'Quản trị sổ quỹ thu chi realtime, thanh toán VietQR tự động, thu hồi công nợ và xuất báo cáo Excel tổng hợp mỗi ngày.',
    durationSec: 18,
  },
  {
    id: 'ZONE_HR',
    title: 'Phòng Nhân Sự & Điều Phối Việc',
    floorLabel: 'Tầng 1',
    floor: 1,
    zoneId: 'ZONE_HR',
    presenterRole: '@HR',
    focusHighlight: 'Chấm công tự động, tính bảng lương 60 nhân sự, giám sát chỉ số năng lượng và quản trị bảng Kanban xuyên suốt công ty.',
    durationSec: 18,
  },
  // ─── TẦNG 2 (2 PHÒNG BAN) ───
  {
    id: 'ZONE_AI_LAB',
    title: 'Phòng R&D & AI Lab',
    floorLabel: 'Tầng 2',
    floor: 2,
    zoneId: 'ZONE_AI_LAB',
    presenterRole: '@AI_Lead',
    focusHighlight: 'Phòng thí nghiệm AI lõi GPU, huấn luyện mô hình ngôn ngữ tiếng Việt, thị giác máy tính kiểm kho và cánh tay robot thử nghiệm.',
    durationSec: 19,
  },
  {
    id: 'ZONE_ACADEMY',
    title: 'Trung Tâm Đào Tạo & Hợp Tác',
    floorLabel: 'Tầng 2',
    floor: 2,
    zoneId: 'ZONE_ACADEMY',
    presenterRole: '@Trainer',
    focusHighlight: 'Học viện chuyển giao công nghệ AI doanh nghiệp, tổ chức Workshop định kỳ và mở rộng mạng lưới đại lý chiến lược.',
    durationSec: 18,
  },
  // ─── TẦNG 3 (2 PHÒNG BAN) ───
  {
    id: 'ZONE_CLOUD_NOC',
    title: 'Trung Tâm Cloud & NOC 24/7',
    floorLabel: 'Tầng 3',
    floor: 3,
    zoneId: 'ZONE_CLOUD_NOC',
    presenterRole: '@CloudArch',
    focusHighlight: 'Đài giám sát hạ tầng đám mây toàn cầu với bức tường màn hình NOC, cụm tủ Server kính và cam kết Uptime 99.999%.',
    durationSec: 19,
  },
  {
    id: 'ZONE_MEDIA_HUB',
    title: 'Phòng Livestream & Media Hub',
    floorLabel: 'Tầng 3',
    floor: 3,
    zoneId: 'ZONE_MEDIA_HUB',
    presenterRole: '@Livestreamer',
    focusHighlight: 'Sân khấu Livestream thương mại điện tử, phòng thu Podcast chuyên nghiệp và hệ thống ánh sáng DMX bùng nổ đơn hàng.',
    durationSec: 19,
  },
  // ─── TẦNG 4 (2 PHÒNG BAN) ───
  {
    id: 'ZONE_BOARDROOM',
    title: 'Hội Đồng Quản Trị & Đầu Tư',
    floorLabel: 'Tầng 4',
    floor: 4,
    zoneId: 'ZONE_BOARDROOM',
    presenterRole: '@InvestorRel',
    focusHighlight: 'Phòng họp Hội đồng Quản trị cấp cao với bản đồ mở rộng toàn cầu, phân tích định giá Series A và quản trị quỹ đầu tư.',
    durationSec: 19,
  },
  {
    id: 'ZONE_SKY_VIP',
    title: 'Sky Observatory & Tiếp Khách VIP',
    floorLabel: 'Tầng 4',
    floor: 4,
    zoneId: 'ZONE_SKY_VIP',
    presenterRole: '@VIP_Concierge',
    focusHighlight: 'Penthouse tiếp đón đối tác quốc tế hạng sang, Sky Bar ngắm toàn cảnh thành phố và chốt hợp đồng xuất khẩu APAC.',
    durationSec: 19,
  },
  // ─── TẦNG THƯỢNG SKY-DECK ───
  {
    id: 'ROOFTOP',
    title: 'Tầng Thượng Sky-Deck & Sân Đáp Trực Thăng',
    floorLabel: 'Tầng Mái',
    floor: 0,
    rooftop: true,
    presenterRole: '@CEO',
    focusHighlight: 'Đỉnh cao kiến trúc với sân đáp trực thăng VIP, Đài quan sát quả cầu Hologram, Hồ bơi vô cực có chòi Cabana và Sky Bar Pergola.',
    durationSec: 20,
  },
];

function buildRoomLiveSnapshot(stop: TourStopDef) {
  const biz = useBusinessStore.getState();
  const office = useOfficeStore.getState();
  const totalThu = biz.cashbook.filter((c) => c.type === 'THU').reduce((s, c) => s + c.amount, 0);
  const doneTasks = office.kanban.filter((t) => t.status === 'DONE').length;
  const openP0 = biz.techTickets.filter((t) => t.status !== 'Hoàn thành' && t.severity === 'P0').length;
  const roomAgents = stop.zoneId
    ? AGENTS.filter((a) => a.zone === stop.zoneId)
    : AGENTS.slice(0, 6);
  const agentNames = roomAgents
    .slice(0, 6)
    .map((a) => `${a.name} (${a.id})`)
    .join(', ');

  return {
    companyName: biz.companyProfile.name || 'CLAW3D CORP HQ',
    industry: biz.companyProfile.industry || 'Công nghệ AI & Giải pháp Doanh nghiệp',
    revenue: totalThu,
    revenueStr: `${(totalThu / 1_000_000).toFixed(1)} triệu đồng`,
    orderCount: biz.orders.length,
    customerCount: biz.customers.length,
    productCount: biz.products.length,
    videoCount: biz.marketingVideos.length,
    doneTasks,
    totalTasks: office.kanban.length,
    openP0,
    staffCount: roomAgents.length,
    agentNames,
    totalStaff: AGENTS.length,
  };
}

function buildSmartFallbackScript(stop: TourStopDef): string {
  const snap = buildRoomLiveSnapshot(stop);
  if (stop.id === 'OVERVIEW') {
    return `Chào mừng quý vị đến với trụ sở 4 tầng ${snap.companyName}! Hệ thống đang vận hành tự chủ với ${snap.totalStaff} nhân sự AI tại 15 phòng ban, tổng doanh thu đạt ${snap.revenueStr} cùng ${snap.orderCount} đơn hàng đã chốt. Ngay bây giờ, tôi sẽ đưa quý vị vào tham quan trực tiếp từng phòng ban!`;
  }
  if (stop.rooftop) {
    return `Điểm dừng cuối cùng là Tầng Thượng Sky-Deck của ${snap.companyName} — nơi quy tụ sân đáp trực thăng VIP, Đài quan sát quả cầu Hologram, hồ bơi vô cực cùng Sky Bar sang trọng. Xin cảm ơn quý vị đã đồng hành xuyên suốt hành trình khám phá đủ 15 phòng ban và 4 tầng công nghệ!`;
  }
  const zoneInfo = stop.zoneId ? ZONES[stop.zoneId] : null;
  const zoneName = zoneInfo?.name ?? stop.title;
  const metricHint =
    stop.zoneId === 'ZONE_SALES'
      ? `Hiện phòng đã xử lý ${snap.orderCount} đơn hàng và quản lý ${snap.productCount} mã sản phẩm trên kệ kho 3D.`
      : stop.zoneId === 'ZONE_MARKETING' || stop.zoneId === 'ZONE_MEDIA_HUB'
      ? `Đội ngũ đã xuất bản ${snap.videoCount} video AI và kéo khách hàng trực tiếp về hệ thống CRM.`
      : stop.zoneId === 'ZONE_CRM'
      ? `Đang chăm sóc ${snap.customerCount} khách hàng đa kênh với tốc độ phản hồi tự động theo thời gian thực.`
      : stop.zoneId === 'ZONE_FINANCE' || stop.zoneId === 'ZONE_BOARDROOM'
      ? `Tổng doanh thu ghi nhận ${snap.revenueStr}, dòng tiền minh bạch và sẵn sàng xuất báo cáo Excel bất cứ lúc nào.`
      : stop.zoneId === 'ZONE_TECH' || stop.zoneId === 'ZONE_CLOUD_NOC' || stop.zoneId === 'ZONE_AI_LAB'
      ? `Hệ thống đang trực chiến ổn định với ${snap.openP0 === 0 ? '0 sự cố nghiêm trọng' : `${snap.openP0} cảnh báo đang xử lý`}.`
      : `Hiện có ${snap.staffCount} nhân sự AI chuyên trách (${snap.agentNames || stop.presenterRole}) đang làm việc đồng bộ.`;
  return `Chúng ta đang có mặt tại ${zoneName}. ${stop.focusHighlight} ${metricHint}`;
}

class DemoDirector {
  private listeners = new Set<Listener>();
  private tickId: number | null = null;
  private runSeq = 0;
  private speechDoneAtSec: number | null = null;
  private scriptCache = new Map<string, { text: string; aiComposed: boolean }>();
  private prefetching = new Set<string>();

  private state: DemoDirectorState = {
    active: false,
    paused: false,
    stageIndex: 0,
    totalStages: ALL_TOUR_STOPS.length,
    stageTitle: '',
    floorLabel: 'Toàn tòa',
    presenterRole: '@CEO',
    subtitle: '',
    aiComposed: false,
    composing: false,
    stageElapsedSec: 0,
    stageDurationSec: 18,
    stagesPreview: ALL_TOUR_STOPS.map((s) => ({ title: s.title, floorLabel: s.floorLabel })),
  };

  public getState(): DemoDirectorState {
    return this.state;
  }

  public subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    const snap = { ...this.state };
    this.listeners.forEach((fn) => fn(snap));
  }

  private async composeScriptWithAI(stop: TourStopDef): Promise<{ text: string; aiComposed: boolean }> {
    const cached = this.scriptCache.get(stop.id);
    if (cached) return cached;

    const snap = buildRoomLiveSnapshot(stop);
    const prompt = [
      `Bạn là MC AI dẫn tour tham quan trực tiếp tại trụ sở 3D ${snap.companyName} (${snap.industry}).`,
      `Hiện camera vừa bay vào: ${stop.floorLabel} — ${stop.title}.`,
      `Điểm nhấn phòng: ${stop.focusHighlight}`,
      `Số liệu thật hiện tại: Doanh thu ${snap.revenueStr}, ${snap.orderCount} đơn hàng, ${snap.customerCount} khách CRM, ${snap.productCount} sản phẩm kho, ${snap.videoCount} video AI, ${snap.doneTasks}/${snap.totalTasks} việc đã xong, ${snap.openP0} cảnh báo P0.`,
      snap.agentNames ? `Nhân sự đang trực tại phòng (${snap.staffCount} người): ${snap.agentNames}.` : '',
      `YÊU CẦU: Hãy tự biên soạn ĐÚNG 1 đoạn lời thuyết trình tiếng Việt tự nhiên, hào hứng, chuyên nghiệp dài khoảng 45 đến 65 từ (2-3 câu) để đọc trực tiếp bằng giọng nói cho khách tham quan. KHÔNG dùng markdown, KHÔNG dùng dấu sao *, KHÔNG dùng gạch đầu dòng hay emoji.`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 6500);
      const res = await fetch(`${BACKEND_ORIGIN}/api/ai-brain/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          prompt,
          agentRole: stop.presenterRole,
          temperature: 0.72,
          companyContext: {
            companyName: snap.companyName,
            revenue: snap.revenue,
            orders: snap.orderCount,
            customers: snap.customerCount,
            videos: snap.videoCount,
            products: snap.productCount,
            doneTasks: snap.doneTasks,
            openP0: snap.openP0,
            currentRoom: `${stop.floorLabel} - ${stop.title}`,
          },
        }),
      });
      window.clearTimeout(timeout);
      if (res.ok) {
        const data = await res.json();
        const raw = String(data?.reply || data?.text || data?.answer || '').trim();
        const cleaned = raw
          .replace(/[*_`#>-]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 420);
        if (cleaned.length >= 35) {
          const result = { text: cleaned, aiComposed: !Boolean(data?.fallback) };
          this.scriptCache.set(stop.id, result);
          return result;
        }
      }
    } catch {
      // Fall through cleanly to real-time data fallback
    }

    const fallback = { text: buildSmartFallbackScript(stop), aiComposed: false };
    this.scriptCache.set(stop.id, fallback);
    return fallback;
  }

  private prefetchNext(nextIdx: number) {
    const nextStop = ALL_TOUR_STOPS[nextIdx];
    if (!nextStop || this.scriptCache.has(nextStop.id) || this.prefetching.has(nextStop.id)) return;
    this.prefetching.add(nextStop.id);
    void this.composeScriptWithAI(nextStop).finally(() => {
      this.prefetching.delete(nextStop.id);
    });
  }

  public start() {
    this.stop(true);
    this.scriptCache.clear();
    this.prefetching.clear();
    const o = useOfficeStore.getState();

    // Ensure voice & SFX are turned on for live AI tour narration
    if (!o.sfxEnabled) o.toggleSfx();
    if (!o.voiceEnabled) {
      audioManager.setVoiceEnabled(true);
      useOfficeStore.setState({ voiceEnabled: true, voiceMode: audioManager.getVoiceMode() });
    }

    this.state = {
      ...this.state,
      active: true,
      paused: false,
      stageIndex: 0,
      totalStages: ALL_TOUR_STOPS.length,
      stageElapsedSec: 0,
    };
    this.enterStage(0);
    this.tickId = window.setInterval(() => this.tick(), 500);
  }

  private enterStage(idx: number) {
    const stop = ALL_TOUR_STOPS[idx];
    if (!stop) {
      this.stop();
      return;
    }

    const mySeq = ++this.runSeq;
    this.speechDoneAtSec = null;

    // 1. Move camera directly into the room & automatically slice building to the right floor!
    const o = useOfficeStore.getState();
    o.closeBusinessOS();
    if (o.showKanban) o.toggleKanban();
    if (o.showApprovals) o.toggleApprovals();
    if (o.explodedView) o.toggleExplodedView();

    if (stop.id === 'OVERVIEW') {
      o.setWeatherMode('SUNNY');
      o.setActiveFloor(0);
      o.setCameraTour();
    } else if (stop.rooftop) {
      o.setActiveFloor(0);
      o.setFocusPoint({ x: 0, y: FLOOR_HEIGHT * 4, z: 0 });
      const biz = useBusinessStore.getState();
      const totalThu = biz.cashbook.filter((c) => c.type === 'THU').reduce((s, c) => s + c.amount, 0);
      o.triggerCelebration(
        `🏆 HOÀN TẤT TOUR 15 PHÒNG BAN & SÂN THƯỢNG — Doanh thu ${(totalThu / 1e6).toFixed(1)}tr!`
      );
    } else if (stop.zoneId) {
      o.setFocusZone(stop.zoneId);
    }

    stop.onEnter?.();

    const cached = this.scriptCache.get(stop.id);
    this.state = {
      ...this.state,
      active: true,
      paused: false,
      stageIndex: idx,
      totalStages: ALL_TOUR_STOPS.length,
      stageTitle: stop.title,
      floorLabel: stop.floorLabel,
      presenterRole: stop.presenterRole,
      subtitle: cached ? cached.text : `✨ AI đang phân tích dữ liệu phòng ${stop.title} để biên soạn lời thuyết trình...`,
      aiComposed: cached ? cached.aiComposed : false,
      composing: !cached,
      stageElapsedSec: 0,
      stageDurationSec: stop.durationSec,
    };
    this.emit();

    // Pre-fetch the next room's AI presentation in parallel so transitions feel instant!
    this.prefetchNext(idx + 1);

    // Stop any previous narration so speakers never overlap
    audioManager.clearSpeechQueue();

    void this.composeScriptWithAI(stop).then(({ text, aiComposed }) => {
      if (!this.state.active || this.runSeq !== mySeq) return;

      // Estimate dynamic duration so long AI speeches never get cut off
      const estReadSec = Math.max(11, Math.min(28, Math.ceil(text.split(/\s+/).length * 0.42) + 4));
      this.state = {
        ...this.state,
        subtitle: text,
        aiComposed,
        composing: false,
        stageDurationSec: Math.max(stop.durationSec, estReadSec),
      };
      this.emit();

      // Also display presenter speech bubble in the 3D room!
      useOfficeStore.getState().dispatchAutonomousAction({
        kind: 'DESK_WORK',
        agent: stop.presenterRole,
        speech: text.slice(0, 110) + (text.length > 110 ? '...' : ''),
        screen: `🎙️ Thuyết trình: ${stop.title}`,
        animation: 'presenting',
      });

      // Speak the AI-composed script and advance cleanly after narration finishes!
      audioManager.enqueueSpeech({
        role: stop.presenterRole,
        text,
        priority: 'URGENT',
        pauseAfterMs: 600,
        onEnd: () => {
          if (this.state.active && this.runSeq === mySeq) {
            this.speechDoneAtSec = this.state.stageElapsedSec;
          }
        },
      });
    });
  }

  private tick() {
    if (!this.state.active || this.state.paused) return;
    this.state.stageElapsedSec += 0.5;

    // Advance smoothly 2.0s after AI finishes speaking (provided we stayed at least 7s in the room)
    const finishedSpeaking =
      this.speechDoneAtSec !== null &&
      this.state.stageElapsedSec - this.speechDoneAtSec >= 2.0 &&
      this.state.stageElapsedSec >= 7.0;

    // Or safety timeout if muted / speech never returned onEnd
    const timedOut = !this.state.composing && this.state.stageElapsedSec >= this.state.stageDurationSec;

    if (finishedSpeaking || timedOut) {
      if (this.state.stageIndex + 1 < ALL_TOUR_STOPS.length) {
        this.enterStage(this.state.stageIndex + 1);
      } else {
        this.stop();
      }
      return;
    }
    this.emit();
  }

  public togglePause() {
    if (!this.state.active) return;
    this.state.paused = !this.state.paused;
    audioManager.togglePauseSpeech();
    this.emit();
  }

  public prevStage() {
    if (!this.state.active) return;
    const prev = Math.max(0, this.state.stageIndex - 1);
    this.enterStage(prev);
  }

  public nextStage() {
    if (!this.state.active) return;
    const next = this.state.stageIndex + 1;
    if (next < this.state.totalStages) {
      this.enterStage(next);
    } else {
      this.stop();
    }
  }

  public jumpToStage(index: number) {
    if (!this.state.active) return;
    if (index >= 0 && index < ALL_TOUR_STOPS.length) {
      this.enterStage(index);
    }
  }

  public stop(silent = false) {
    this.runSeq += 1;
    if (this.tickId !== null) {
      window.clearInterval(this.tickId);
      this.tickId = null;
    }
    const wasActive = this.state.active;
    audioManager.clearSpeechQueue();
    this.state = {
      ...this.state,
      active: false,
      paused: false,
      composing: false,
      stageElapsedSec: 0,
    };
    this.emit();
    if (wasActive && !silent) {
      const o = useOfficeStore.getState();
      o.setWeatherMode('SUNNY');
      o.setActiveFloor(0);
      o.setCameraOrbit();
      o.addNotification('success', '✅ Đã kết thúc Tour Auto-Demo AI Thuyết trình toàn bộ tòa nhà.');
    }
  }
}

export const demoDirector = new DemoDirector();
