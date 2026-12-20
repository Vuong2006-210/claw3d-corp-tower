import { useOfficeStore } from '../store/officeStore';
import { useBusinessStore } from '../store/businessStore';
import { autonomousEngine } from './AutonomousEngine';
import { demoDirector } from './DemoDirector';
import { audioManager } from './AudioManager';

export interface VoiceParseResult {
  handled: boolean;
  actionLabel: string;
}

/**
 * Intelligent Vietnamese Voice Command Intent Parser
 */
export function executeVoiceCommand(transcript: string): VoiceParseResult {
  const raw = transcript.trim();
  if (!raw) return { handled: false, actionLabel: '' };
  const lower = raw.toLowerCase();

  const office = useOfficeStore.getState();
  const biz = useBusinessStore.getState();

  // 1. Standup / Meeting
  if (lower.includes('họp giao ban') || lower.includes('standup') || lower.includes('triệu tập họp') || lower.includes('mở họp')) {
    office.sendCommand('/standup');
    return { handled: true, actionLabel: '🎙️ Đã kích hoạt /standup — Triệu tập họp toàn công ty!' };
  }

  // 2. Server Crisis Drill
  if (lower.includes('sự cố') || lower.includes('báo động server') || lower.includes('diễn tập') || lower.includes('crisis')) {
    office.sendCommand('/crisis');
    return { handled: true, actionLabel: '🚨 Đã kích hoạt /crisis — Diễn tập xử lý sự cố Server P0!' };
  }

  // 3. Chairman Walk Mode
  if (lower.includes('đi dạo') || lower.includes('chủ tịch đi kiểm tra') || lower.includes('nhập vai')) {
    office.setCameraChairman();
    office.addNotification('info', '👑 Đã bật chế độ Chủ tịch đi dạo (WASD / Mũi tên)!');
    return { handled: true, actionLabel: '🚶 Đã bật chế độ Chủ tịch đi dạo góc nhìn thứ 3!' };
  }

  // 4. Weather Controls
  if (lower.includes('trời mưa') || lower.includes('bật mưa')) {
    office.setWeatherMode('RAIN');
    office.addNotification('info', '🌧️ Đã chuyển thời tiết 3D sang chế độ Mưa!');
    return { handled: true, actionLabel: '🌧️ Đã bật thời tiết 3D: Mưa!' };
  }
  if (lower.includes('ban đêm') || lower.includes('đêm neon') || lower.includes('buổi tối')) {
    office.setWeatherMode('NEON_NIGHT');
    office.addNotification('info', '🌃 Đã chuyển không gian 3D sang chế độ Đêm Neon!');
    return { handled: true, actionLabel: '🌃 Đã bật chế độ Đêm Neon!' };
  }
  if (lower.includes('trời nắng') || lower.includes('ban ngày') || lower.includes('trời sáng')) {
    office.setWeatherMode('SUNNY');
    office.addNotification('info', '☀️ Đã chuyển thời tiết 3D sang Trời Nắng!');
    return { handled: true, actionLabel: '☀️ Đã bật thời tiết 3D: Nắng!' };
  }

  // 5. Debt Collection
  if (lower.includes('thu nợ') || lower.includes('đòi nợ') || lower.includes('công nợ quá hạn')) {
    const debtor = biz.customers.find((c) => c.debt > 0);
    if (debtor) {
      autonomousEngine.dispatchDebtCollection(debtor.id);
      return { handled: true, actionLabel: `⚡ Đã cử @CFO đi thu nợ khách ${debtor.name}!` };
    }
    office.addNotification('info', '✅ Hiện không còn khách hàng nào nợ công nợ!');
    return { handled: true, actionLabel: '✅ Công nợ đã thu sạch 100%!' };
  }

  // 6. Open specific Business OS Tabs
  if (lower.includes('mở kho') || lower.includes('mở bán hàng') || lower.includes('mở pos')) {
    office.openBusinessOS('SALES');
    return { handled: true, actionLabel: '🛒 Đã mở Tab 1: Bán Hàng & Kho!' };
  }
  if (lower.includes('mở khách hàng') || lower.includes('mở crm') || lower.includes('hộp chat')) {
    office.openBusinessOS('CRM');
    return { handled: true, actionLabel: '👥 Đã mở Tab 2: Khách Hàng CRM!' };
  }
  if (lower.includes('mở marketing') || lower.includes('mở video') || lower.includes('studio')) {
    office.openBusinessOS('MARKETING');
    return { handled: true, actionLabel: '🎬 Đã mở Tab 3: Marketing & Pro Video Studio!' };
  }
  if (lower.includes('mở kế toán') || lower.includes('mở tài chính') || lower.includes('sổ quỹ')) {
    office.openBusinessOS('FINANCE');
    return { handled: true, actionLabel: '💰 Đã mở Tab 4: Tiền & Báo Cáo Tài Chính!' };
  }
  if (lower.includes('mở nhân sự') || lower.includes('bảng lương')) {
    office.openBusinessOS('HR');
    return { handled: true, actionLabel: '🏢 Đã mở Tab 5: Nhân Sự & Việc!' };
  }
  if (lower.includes('mở kỹ thuật') || lower.includes('phòng tech')) {
    office.openBusinessOS('TECH');
    return { handled: true, actionLabel: '💻 Đã mở Tab 6: Phòng Kỹ Thuật!' };
  }

  // 7. Auto-Demo & Public Shop
  if (lower.includes('auto demo') || lower.includes('thuyết trình') || lower.includes('chạy demo')) {
    demoDirector.start();
    return { handled: true, actionLabel: '🎬 Đã khởi động chế độ Auto-Demo Thuyết Trình!' };
  }
  if (lower.includes('mở shop') || lower.includes('trang bán hàng') || lower.includes('cửa hàng')) {
    window.open('/shop', '_blank', 'noopener,noreferrer');
    return { handled: true, actionLabel: '🛍️ Đã mở Cổng mua hàng công khai /shop!' };
  }

  // 8. Free-form question -> route directly to AI Brain (@CEO/@CFO/etc.) + enable voice answer
  if (!office.voiceEnabled) {
    audioManager.setVoiceEnabled(true);
    useOfficeStore.setState({ voiceEnabled: true });
  }
  office.sendCommand(raw);
  return { handled: true, actionLabel: `🧠 Đã gửi câu hỏi tới AI Brain: "${raw}"` };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function startVietnameseVoiceRecognition(callbacks: {
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onEnd: () => void;
  onError: (msg: string) => void;
}): (() => void) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) {
    callbacks.onError('Trình duyệt này chưa hỗ trợ Web Speech API (Hãy dùng Chrome hoặc Edge).');
    return null;
  }

  try {
    const rec = new Ctor();
    rec.lang = 'vi-VN';
    rec.continuous = false;
    rec.interimResults = true;

    let finalText = '';
    rec.onresult = (ev) => {
      let interim = '';
      for (let i = 0; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else interim += res[0].transcript;
      }
      callbacks.onInterim((finalText || interim).trim());
    };

    rec.onerror = (ev) => {
      callbacks.onError(
        ev.error === 'not-allowed'
          ? 'Vui lòng cấp quyền Micro trên trình duyệt để ra lệnh bằng giọng nói.'
          : `Lỗi nhận diện giọng nói: ${ev.error}`
      );
    };

    rec.onend = () => {
      if (finalText.trim()) {
        callbacks.onFinal(finalText.trim());
      }
      callbacks.onEnd();
    };

    rec.start();
    return () => {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    };
  } catch {
    callbacks.onError('Không thể khởi động Micro.');
    return null;
  }
}
