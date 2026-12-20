import { useOfficeStore } from '../store/officeStore';
import { useBusinessStore } from '../store/businessStore';
import { autonomousEngine } from './AutonomousEngine';
import { audioManager } from './AudioManager';

export interface DemoDirectorState {
  active: boolean;
  paused: boolean;
  stageIndex: number; // 0..4
  totalStages: number;
  stageTitle: string;
  subtitle: string;
  stageElapsedSec: number;
  stageDurationSec: number;
}

interface DemoStageDef {
  title: string;
  durationSec: number;
  subtitle: string;
  narration: string;
  onEnter: () => void;
  onMidpoint?: () => void;
}

type Listener = (state: DemoDirectorState) => void;

class DemoDirector {
  private listeners = new Set<Listener>();
  private tickId: number | null = null;
  private midpointFired = false;

  private state: DemoDirectorState = {
    active: false,
    paused: false,
    stageIndex: 0,
    totalStages: 5,
    stageTitle: '',
    subtitle: '',
    stageElapsedSec: 0,
    stageDurationSec: 28,
  };

  private getStages(): DemoStageDef[] {
    return [
      {
        title: 'Chặng 1: Tổng quan Trụ sở Tập đoàn 3D',
        durationSec: 26,
        subtitle:
          'Chào mừng đến với CLAW3D CORP HQ — Trụ sở Tập đoàn 3D tích hợp 9 phân khu, thời tiết động và 28 nhân sự AI tự chủ 24/7.',
        narration:
          'Chào mừng quý vị đến với trụ sở tập đoàn 3D CLAW3D. Hệ thống gồm 9 phân khu chức năng, cửa kính trượt tự động, bảng LED doanh thu trực tiếp và 28 nhân sự AI làm việc tự chủ theo thời gian thực.',
        onEnter: () => {
          const o = useOfficeStore.getState();
          o.closeBusinessOS();
          if (o.showKanban) o.toggleKanban();
          if (o.showApprovals) o.toggleApprovals();
          o.setWeatherMode('SUNNY');
          o.setCameraTour();
          o.addNotification('info', '🎬 AUTO-DEMO CHẶNG 1/5: Toàn cảnh 360° Trụ sở CLAW3D HQ!');
        },
        onMidpoint: () => {
          useOfficeStore.getState().setWeatherMode('RAIN');
          useOfficeStore.getState().addNotification('info', '🌧️ Minh họa Hệ thống Thời tiết 3D: Mưa nhẹ bên ngoài kính!');
        },
      },
      {
        title: 'Chặng 2: Phòng Marketing & Studio Video AI',
        durationSec: 28,
        subtitle:
          'Tại Phòng Marketing, @CMO tự bước ra góc Studio bật đèn REC, sản xuất video quảng cáo đa cảnh kèm nhạc nền và phát thẳng lên TV 3D.',
        narration:
          'Chặng hai: Phòng Marketing và Studio Video AI. Nhân sự CMO tự động bật đèn quay, sản xuất video quảng cáo trực tiếp trên trình duyệt và phát lên màn hình TV 3D để thu hút khách hàng mới về CRM.',
        onEnter: () => {
          const o = useOfficeStore.getState();
          o.setWeatherMode('SUNNY');
          o.setFocusZone('ZONE_MARKETING');
          o.addNotification('info', '🎬 AUTO-DEMO CHẶNG 2/5: Zoom Phòng Marketing — @CMO khởi quay Video AI!');
          void autonomousEngine.produceMarketingVideo({ style: 'Flash Sale', aspect: '9:16' });
        },
      },
      {
        title: 'Chặng 3: Bán hàng POS, Khách VIP 3D & Shipper Kho',
        durationSec: 30,
        subtitle:
          'Đơn hàng VIP vừa chốt → Khách hàng 3D bước vào ký hợp đồng cùng @Sales → Shipper 3D vào kệ kho nhận hàng → Bảng LED doanh thu cập nhật tức thì!',
        narration:
          'Chặng ba: Tự động hóa bán hàng và kho vận. Khi một đơn hàng VIP được chốt, khách hàng 3D bước vào phòng kinh doanh ký hợp đồng, đồng thời Shipper 3D tiến vào kệ kho lấy hàng đi giao và cập nhật doanh thu trực tiếp.',
        onEnter: () => {
          const o = useOfficeStore.getState();
          const biz = useBusinessStore.getState();
          o.setFocusZone('ZONE_SALES');
          const cust = biz.customers[0];
          const prod = biz.products[0];
          if (cust && prod) {
            const ord = biz.createOrder(
              cust.id,
              [{ productId: prod.id, qty: 2 }],
              prod.price * 2,
              'POS',
              0,
              'Chuyển khoản'
            );
            if (ord) {
              audioManager.playCashRegister();
              o.triggerBusinessEvent('ORDER_CREATED', {
                orderId: ord.id,
                customerName: ord.customerName,
                total: ord.total,
                debt: ord.debt,
              });
              o.spawnVisitor('CUSTOMER', `Khách VIP: ${cust.name}`, ord.id);
              o.addNotification(
                'success',
                `🎬 CHẶNG 3/5: Chốt đơn VIP ${ord.total.toLocaleString('vi-VN')}đ — Khách 3D đang vào ký hợp đồng!`
              );
            }
          }
        },
        onMidpoint: () => {
          const o = useOfficeStore.getState();
          const biz = useBusinessStore.getState();
          const latestOrd = biz.orders[0];
          if (latestOrd) {
            biz.updateOrderShippingStatus(latestOrd.id, 'Đang giao hàng');
            o.spawnVisitor('SHIPPER', `Shipper (${latestOrd.id})`, latestOrd.id);
            o.addNotification('info', `📦 Shipper 3D đang vào kệ kho nhận đơn ${latestOrd.id} đi giao!`);
          }
        },
      },
      {
        title: 'Chặng 4: Tài chính Thu Nợ & Diễn Tập Sự Cố Server P0',
        durationSec: 32,
        subtitle:
          '@CFO phối hợp @Sales tự động đi thu hồi công nợ quá hạn; sau đó diễn tập sự cố Server P0 để @CTO, @Dev và @DevOps ứng cứu khẩn cấp!',
        narration:
          'Chặng bốn: Tài chính và Kỹ thuật. Giám đốc tài chính tự động phối hợp phòng kinh doanh đi thu hồi công nợ quá hạn và cộng thẳng vào sổ quỹ. Ngay sau đó, đội kỹ thuật lập tức ứng cứu sự cố máy chủ khẩn cấp.',
        onEnter: () => {
          const o = useOfficeStore.getState();
          const biz = useBusinessStore.getState();
          o.setFocusZone('ZONE_FINANCE');
          const debtor = biz.customers.find((c) => c.debt > 0);
          if (debtor) {
            autonomousEngine.dispatchDebtCollection(debtor.id);
          } else {
            o.addNotification('info', '🎬 CHẶNG 4/5: @CFO kiểm toán dòng tiền & Sổ quỹ realtime!');
          }
        },
        onMidpoint: () => {
          const o = useOfficeStore.getState();
          o.setFocusZone('ZONE_TECH');
          o.sendCommand('/crisis');
          o.addNotification('crisis', '🚨 Diễn tập sự cố Server P0: @CTO, @Dev, @DevOps tập trung xử lý!');
        },
      },
      {
        title: 'Chặng 5: Tổng Kết Kinh Doanh & Pháo Hoa Ăn Mừng KPI',
        durationSec: 24,
        subtitle:
          'Hệ thống hồi phục 100% — Pháo hoa 3D ăn mừng vượt chỉ tiêu cùng báo cáo tổng kết cuối ngày từ @Secretary!',
        narration: (() => {
          const biz = useBusinessStore.getState();
          const totalThu = biz.cashbook.filter((c) => c.type === 'THU').reduce((s, c) => s + c.amount, 0);
          return `Chặng cuối: Chúc mừng tập đoàn hoàn tất xuất sắc ngày làm việc! Tổng doanh thu đạt ${Math.round(totalThu).toLocaleString('vi-VN')} đồng với ${biz.orders.length} đơn hàng và 16 mã sản phẩm sẵn sàng phục vụ. Cảm ơn quý vị đã theo dõi bản trình diễn CLAW3D!`;
        })(),
        onEnter: () => {
          const o = useOfficeStore.getState();
          const biz = useBusinessStore.getState();
          o.sendCommand('/reset');
          o.setWeatherMode('NEON_NIGHT');
          o.setCameraOrbit();
          const totalThu = biz.cashbook.filter((c) => c.type === 'THU').reduce((s, c) => s + c.amount, 0);
          o.triggerCelebration(
            `🏆 TỔNG KẾT AUTO-DEMO: Doanh thu ${Math.round(totalThu).toLocaleString('vi-VN')}đ · ${biz.orders.length} đơn hàng!`
          );
        },
      },
    ];
  }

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

  public start() {
    this.stop(true);
    const o = useOfficeStore.getState();
    // Enable SFX & Vietnamese Voice for presentation impact
    if (!o.sfxEnabled) o.toggleSfx();
    if (!o.voiceEnabled) {
      audioManager.setVoiceEnabled(true);
      useOfficeStore.setState({ voiceEnabled: true });
    }
    this.state = {
      ...this.state,
      active: true,
      paused: false,
      stageIndex: 0,
      stageElapsedSec: 0,
    };
    this.enterStage(0);
    this.tickId = window.setInterval(() => this.tick(), 500);
  }

  private enterStage(idx: number) {
    const stages = this.getStages();
    const stage = stages[idx];
    if (!stage) {
      this.stop();
      return;
    }
    this.midpointFired = false;
    this.state = {
      active: true,
      paused: false,
      stageIndex: idx,
      totalStages: stages.length,
      stageTitle: stage.title,
      subtitle: stage.subtitle,
      stageElapsedSec: 0,
      stageDurationSec: stage.durationSec,
    };
    this.emit();
    stage.onEnter();
    audioManager.speakVietnamese(stage.narration);
  }

  private tick() {
    if (!this.state.active || this.state.paused) return;
    const stages = this.getStages();
    const cur = stages[this.state.stageIndex];
    if (!cur) {
      this.stop();
      return;
    }
    this.state.stageElapsedSec += 0.5;

    if (!this.midpointFired && cur.onMidpoint && this.state.stageElapsedSec >= cur.durationSec * 0.48) {
      this.midpointFired = true;
      cur.onMidpoint();
    }

    if (this.state.stageElapsedSec >= cur.durationSec) {
      if (this.state.stageIndex + 1 < stages.length) {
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
    this.emit();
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

  public stop(silent = false) {
    if (this.tickId !== null) {
      window.clearInterval(this.tickId);
      this.tickId = null;
    }
    const wasActive = this.state.active;
    this.state = {
      ...this.state,
      active: false,
      paused: false,
      stageElapsedSec: 0,
    };
    this.emit();
    if (wasActive && !silent) {
      useOfficeStore.getState().setWeatherMode('SUNNY');
      useOfficeStore.getState().setCameraOrbit();
      useOfficeStore.getState().addNotification('success', '✅ Đã kết thúc chế độ Auto-Demo Thuyết trình.');
    }
  }
}

export const demoDirector = new DemoDirector();
