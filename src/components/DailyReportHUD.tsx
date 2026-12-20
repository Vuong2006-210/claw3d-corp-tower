import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileSpreadsheet,
  Link2,
  LogOut,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { AGENTS, ZONES } from '../shared/officeData';
import { useOfficeStore } from '../store/officeStore';
import { useBusinessStore } from '../store/businessStore';
import { BACKEND_ORIGIN, ZALO_API_BASE } from '../config/api';
import {
  buildDailyReportSummary,
  DailyReportSummary,
  exportDailyReportToExcel,
} from '../utils/exportDailyExcel';
import { exportExecutivePdfDeck } from '../utils/exportExecutivePdf';
import { audioManager } from '../engine/AudioManager';
import { ZaloDailyBotTab } from './ZaloDailyBotTab';

interface SavedZaloContact {
  label: string;
  phone: string;
}

interface ZaloStatusData {
  connected: boolean;
  ownId?: string | null;
  qrState: string;
  userInfo: { name: string; avatar: string } | null;
  qrScannedBy: { name: string; avatar: string } | null;
  qrError: string | null;
  autoReportPhone: string;
  autoReportEnabled: boolean;
  sendToSelf?: boolean;
  autoNotifyEvents?: {
    orders: boolean;
    alerts: boolean;
    videos: boolean;
    periodicMinutes: number;
  };
  recentLogs?: { id: string; time: string; kind: string; target: string; ok: boolean; summary: string }[];
}

const CONTACTS_STORAGE_KEY = 'claw3d-zalo-saved-contacts-v1';

const DEFAULT_CONTACTS: SavedZaloContact[] = [
  { label: 'Chủ tịch', phone: '0912345678' },
  { label: 'Quản lý', phone: '0988456789' },
  { label: 'Nhóm dự án', phone: '0909123456' },
];

function normalizePhoneInput(raw: string): { clean: string; valid: boolean } {
  let digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('84') && digits.length === 11) {
    digits = '0' + digits.slice(2);
  }
  const valid = /^0(3|5|7|8|9)\d{8}$/.test(digits);
  return { clean: digits, valid };
}

function loadSavedContacts(): SavedZaloContact[] {
  try {
    const raw = localStorage.getItem(CONTACTS_STORAGE_KEY);
    if (!raw) return DEFAULT_CONTACTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed.slice(0, 5);
    return DEFAULT_CONTACTS;
  } catch {
    return DEFAULT_CONTACTS;
  }
}

function formatZaloBriefText(summary: DailyReportSummary): string {
  const { kpis } = summary;
  const topWork = summary.workRows
    .filter((r) => !r.content.startsWith('Check-in tại'))
    .slice(0, 6);
  const fallbackWork = topWork.length > 0 ? topWork : summary.workRows.slice(0, 6);

  const workLines = fallbackWork.map(
    (w) => `• ${w.role} (${w.department}): ${w.content} [${w.status}]`
  );

  return [
    `📊 BÁO CÁO NGÀY ${summary.dateDisplay} — ${summary.companyName}`,
    `⏰ Cập nhật: ${summary.generatedAt} | Nhân sự: ${kpis.activeStaffCount} AI Agents`,
    '',
    '💰 CHỈ SỐ KINH DOANH & VẬN HÀNH:',
    `• Doanh thu: ${Math.round(kpis.totalRevenue).toLocaleString('vi-VN')} đ (Lợi nhuận: ${Math.round(kpis.netProfit).toLocaleString('vi-VN')} đ)`,
    `• Đơn hàng: ${kpis.totalOrders} đơn | Khách CRM: ${kpis.newCustomers}`,
    `• Video AI: ${kpis.videosProduced} video | Công việc: ${kpis.tasksDone}/${kpis.tasksTotal} xong`,
    `• Hệ thống Tech: ${kpis.techFixed}/${kpis.techTotal} ticket · Uptime ${kpis.uptimePct}%`,
    '',
    '✅ ĐẦU VIỆC NỔI BẬT TRONG NGÀY:',
    ...workLines,
  ].join('\n');
}

interface DailyReportHUDProps {
  open: boolean;
  onClose: () => void;
}

export const DailyReportHUD: React.FC<DailyReportHUDProps> = ({ open, onClose }) => {
  const addNotification = useOfficeStore((s) => s.addNotification);
  const openDailyReport = useOfficeStore((s) => s.openDailyReport);
  const kanban = useOfficeStore((s) => s.kanban);
  const officeChat = useOfficeStore((s) => s.officeChat);
  const agentVitals = useOfficeStore((s) => s.agentVitals);

  const orders = useBusinessStore((s) => s.orders);
  const cashbook = useBusinessStore((s) => s.cashbook);
  const customers = useBusinessStore((s) => s.customers);
  const marketingVideos = useBusinessStore((s) => s.marketingVideos);
  const techTickets = useBusinessStore((s) => s.techTickets);
  const staff = useBusinessStore((s) => s.staff);

  const summary = useMemo(
    () => buildDailyReportSummary(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, orders, cashbook, customers, marketingVideos, techTickets, staff, kanban, officeChat, agentVitals]
  );

  const [activeTab, setActiveTab] = useState<'REPORT' | 'BOT'>('BOT');
  const [messageText, setMessageText] = useState('');
  const [userEdited, setUserEdited] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [contactLabel, setContactLabel] = useState('');
  const [showAddLabel, setShowAddLabel] = useState(false);
  const [contacts, setContacts] = useState<SavedZaloContact[]>(loadSavedContacts);
  const [sending, setSending] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Zalo zca-js QR Login & Auto-Report State
  const [zaloStatus, setZaloStatus] = useState<ZaloStatusData>({
    connected: false,
    ownId: null,
    qrState: 'IDLE',
    userInfo: null,
    qrScannedBy: null,
    qrError: null,
    autoReportPhone: '',
    autoReportEnabled: false,
    sendToSelf: true,
    autoNotifyEvents: { orders: true, alerts: true, videos: true, periodicMinutes: 60 },
    recentLogs: [],
  });
  const [testingSelf, setTestingSelf] = useState(false);
  const [showQrPanel, setShowQrPanel] = useState(false);
  const [qrImage, setQrImage] = useState<string | null>(null);
  const [loadingQr, setLoadingQr] = useState(false);
  const [autoPhoneDraft, setAutoPhoneDraft] = useState('');

  const fetchZaloStatus = async () => {
    try {
      const resp = await fetch(`${ZALO_API_BASE}/status`);
      if (!resp.ok) return;
      const data = (await resp.json()) as ZaloStatusData & { ok?: boolean };
      if (data.ok) {
        setZaloStatus(data);
        if (data.autoReportPhone && !autoPhoneDraft) {
          setAutoPhoneDraft(data.autoReportPhone);
        }
        if (data.connected) {
          setShowQrPanel(false);
          setQrImage(null);
        }
      }
    } catch {
      // LabOps server offline — silent fallback
    }
  };

  useEffect(() => {
    if (!open) return;
    void fetchZaloStatus();
    if (!userEdited) {
      setMessageText(formatZaloBriefText(summary));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, summary, userEdited]);

  // Poll QR scan status every 2s while QR modal is open
  useEffect(() => {
    if (!open || !showQrPanel || zaloStatus.connected) return;
    const id = window.setInterval(() => {
      void fetchZaloStatus();
    }, 2000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, showQrPanel, zaloStatus.connected]);

  const handleStartZaloQr = async (force = false) => {
    setShowQrPanel(true);
    setLoadingQr(true);
    setStatusFeedback(null);
    try {
      const resp = await fetch(`${ZALO_API_BASE}/qr${force ? '?force=1' : ''}`);
      const data = (await resp.json()) as {
        ok?: boolean;
        connected?: boolean;
        qrImage?: string | null;
        userInfo?: { name: string; avatar: string } | null;
        error?: string;
      };
      if (data.connected) {
        await fetchZaloStatus();
        setShowQrPanel(false);
        setStatusFeedback({ kind: 'ok', text: `🟢 Đã kết nối Zalo tự động (${data.userInfo?.name || 'Zalo'})!` });
      } else if (data.ok && data.qrImage) {
        setQrImage(data.qrImage);
      } else {
        setStatusFeedback({
          kind: 'err',
          text: data.error || 'Không tạo được mã QR. Hãy đảm bảo Backend (:4000) đang chạy (`npm run dev:all`).',
        });
      }
    } catch {
      setStatusFeedback({
        kind: 'err',
        text: `Chưa kết nối được Backend Zalo (${BACKEND_ORIGIN}). Hãy chạy \`npm run dev:all\`.`,
      });
    } finally {
      setLoadingQr(false);
    }
  };

  const handleZaloLogout = async () => {
    try {
      await fetch(`${ZALO_API_BASE}/logout`, { method: 'POST' });
    } catch {
      // ignore
    }
    setZaloStatus((s) => ({ ...s, connected: false, userInfo: null, qrState: 'IDLE' }));
    setQrImage(null);
    setShowQrPanel(false);
    setStatusFeedback({ kind: 'ok', text: 'Đã ngắt kết nối phiên Zalo tự động.' });
  };

  const handleSaveAutoConfig = async (patch: {
    phone?: string;
    enabled?: boolean;
    sendToSelf?: boolean;
    autoNotifyEvents?: Partial<NonNullable<ZaloStatusData['autoNotifyEvents']>>;
  }) => {
    const nextSendToSelf = patch.sendToSelf ?? zaloStatus.sendToSelf ?? true;
    const phoneToSave = patch.phone !== undefined ? patch.phone : autoPhoneDraft.trim() || normalizePhoneInput(phoneInput).clean;
    if (!nextSendToSelf && patch.enabled && !normalizePhoneInput(phoneToSave).valid) {
      setStatusFeedback({ kind: 'err', text: 'Nhập số điện thoại 10 số hợp lệ hoặc chọn "Nhận về chính máy tôi".' });
      return;
    }
    try {
      const resp = await fetch(`${ZALO_API_BASE}/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phoneToSave,
          enabled: patch.enabled ?? zaloStatus.autoReportEnabled,
          sendToSelf: nextSendToSelf,
          autoNotifyEvents: {
            ...(zaloStatus.autoNotifyEvents ?? { orders: true, alerts: true, videos: true, periodicMinutes: 60 }),
            ...(patch.autoNotifyEvents ?? {}),
          },
        }),
      });
      const data = (await resp.json()) as ZaloStatusData & { ok?: boolean; error?: string };
      if (data.ok) {
        setZaloStatus((s) => ({
          ...s,
          autoReportPhone: data.autoReportPhone || '',
          autoReportEnabled: Boolean(data.autoReportEnabled),
          sendToSelf: Boolean(data.sendToSelf),
          autoNotifyEvents: data.autoNotifyEvents ?? s.autoNotifyEvents,
        }));
        setAutoPhoneDraft(data.autoReportPhone || '');
        setStatusFeedback({
          kind: 'ok',
          text: data.autoReportEnabled
            ? `🤖 Bot Zalo Tự Động: ĐANG BẬT (${data.sendToSelf ? 'gửi thẳng về máy bạn' : `gửi tới ${data.autoReportPhone}`})`
            : '⏸️ Đã tạm tắt Bot Zalo thông báo tự động.',
        });
      } else {
        setStatusFeedback({ kind: 'err', text: data.error || 'Không lưu được cấu hình Bot Zalo.' });
      }
    } catch {
      setStatusFeedback({ kind: 'err', text: 'Backend (:4000) chưa sẵn sàng.' });
    }
  };

  const handleTestPushSelf = async () => {
    setTestingSelf(true);
    setStatusFeedback(null);
    try {
      const resp = await fetch(`${ZALO_API_BASE}/test-self`, { method: 'POST' });
      const data = (await resp.json()) as { success?: boolean; detail?: string; error?: string };
      if (data.success) {
        audioManager.playCashRegister();
        setStatusFeedback({ kind: 'ok', text: data.detail || '✅ Đã bắn thông báo test về máy Zalo của bạn!' });
        void fetchZaloStatus();
      } else {
        setStatusFeedback({ kind: 'err', text: data.error || 'Hãy quét QR kết nối Zalo trước khi test.' });
      }
    } catch {
      setStatusFeedback({ kind: 'err', text: 'Backend Zalo (:4000) chưa sẵn sàng.' });
    } finally {
      setTestingSelf(false);
    }
  };

  const persistContacts = (next: SavedZaloContact[]) => {
    const capped = next.slice(0, 5);
    setContacts(capped);
    try {
      localStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(capped));
    } catch {
      // ignore
    }
  };

  const roleColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const a of AGENTS) {
      map[a.id] = ZONES[a.zone]?.color ?? '#38bdf8';
    }
    return map;
  }, []);

  if (!open) return null;

  const { kpis } = summary;
  const highlights = summary.workRows
    .filter((r) => !r.content.startsWith('Check-in tại'))
    .slice(0, 7);
  const displayHighlights = highlights.length > 0 ? highlights : summary.workRows.slice(0, 6);

  const { clean: normalizedPhone, valid: isPhoneValid } = normalizePhoneInput(phoneInput);

  const handleSaveCurrentContact = () => {
    if (!isPhoneValid) {
      setStatusFeedback({ kind: 'err', text: 'Nhập đúng số điện thoại VN 10 số trước khi lưu.' });
      return;
    }
    const label = contactLabel.trim() || `Zalo ${normalizedPhone.slice(-4)}`;
    const filtered = contacts.filter((c) => c.phone !== normalizedPhone);
    persistContacts([{ label, phone: normalizedPhone }, ...filtered]);
    setContactLabel('');
    setShowAddLabel(false);
    setStatusFeedback({ kind: 'ok', text: `Đã lưu "${label}" (${normalizedPhone}) vào danh bạ nhanh.` });
  };

  const handleRemoveContact = (phone: string) => {
    persistContacts(contacts.filter((c) => c.phone !== phone));
  };

  const copyToClipboardSafe = async (text: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  };

  const handleFindAndSendZalo = async () => {
    setStatusFeedback(null);
    if (!isPhoneValid) {
      setStatusFeedback({
        kind: 'err',
        text: 'Số điện thoại chưa hợp lệ (cần đúng 10 số VN, VD: 0912345678).',
      });
      return;
    }

    const bodyToSend = messageText.trim() || formatZaloBriefText(summary);
    setSending(true);

    if (!contacts.some((c) => c.phone === normalizedPhone)) {
      const autoLabel = contactLabel.trim() || `SĐT ...${normalizedPhone.slice(-4)}`;
      persistContacts([{ label: autoLabel, phone: normalizedPhone }, ...contacts]);
    }

    try {
      const resp = await fetch(`${ZALO_API_BASE}/send-by-phone`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: normalizedPhone, message: bodyToSend }),
      });
      const data = (await resp.json()) as {
        success?: boolean;
        mode?: string;
        zaloUrl?: string;
        displayName?: string;
        detail?: string;
        error?: string;
      };

      setSending(false);

      // Silent direct send via zca-js or API — NEVER opens a new tab!
      if (data.success && (data.mode === 'zca' || data.mode === 'api')) {
        audioManager.playCashRegister();
        const okMsg =
          data.detail || `✅ Đã gửi ngầm thành công tới Zalo ${data.displayName || normalizedPhone}!`;
        setStatusFeedback({ kind: 'ok', text: okMsg });
        addNotification('success', okMsg);
        return;
      }

      // If connected via zca-js but user not found or session expired -> report error cleanly without opening unwanted tab
      if (!data.success && (data.mode === 'zca_not_found' || data.mode === 'zca_error')) {
        setStatusFeedback({ kind: 'err', text: data.error || 'Không gửi được qua Zalo tự động.' });
        return;
      }

      // Fallback ONLY when QR session is not connected yet
      const zaloUrl = data.zaloUrl || `https://zalo.me/${normalizedPhone}`;
      await copyToClipboardSafe(bodyToSend);
      window.open(zaloUrl, '_blank', 'noopener,noreferrer');
      audioManager.playNotification();
      const tip = `📋 Chưa quét QR — đã copy báo cáo & mở Zalo ${normalizedPhone} (Ctrl+V → Enter để gửi).`;
      setStatusFeedback({ kind: 'ok', text: tip });
      addNotification('success', tip);
    } catch {
      setSending(false);
      await copyToClipboardSafe(bodyToSend);
      window.open(`https://zalo.me/${normalizedPhone}`, '_blank', 'noopener,noreferrer');
      const tip = `📋 Đã copy báo cáo & mở Zalo ${normalizedPhone}! Bấm Ctrl+V → Enter để gửi.`;
      setStatusFeedback({ kind: 'ok', text: tip });
      addNotification('success', tip);
    }
  };

  const handleQuickExcel = () => {
    const res = exportDailyReportToExcel();
    audioManager.playCashRegister();
    addNotification('success', `📊 Đã tải file Excel: ${res.fileName}`);
    setStatusFeedback({ kind: 'ok', text: `Đã tải ${res.fileName} (4 Sheet sẵn sàng gửi kèm Zalo).` });
  };

  return (
    <aside className="animate-hud-in pointer-events-auto fixed top-[68px] right-[84px] w-[420px] max-w-[calc(100vw-6rem)] max-h-[calc(100vh-148px)] bg-slate-950/90 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.65)] flex flex-col overflow-hidden z-30">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 bg-white/[0.03]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-extrabold text-white truncate">
              📋 Báo Cáo & Bot Zalo · {summary.dateDisplay}
            </h3>
            <p className="text-[10px] text-slate-400 truncate">
              4 Tầng · 15 Phòng ban · {kpis.activeStaffCount} AI Agents
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={handleQuickExcel}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-400/30 text-[10px] font-bold text-emerald-300 transition"
            title="Xuất báo cáo Excel (.xlsx) 4 Sheet"
          >
            <FileSpreadsheet className="w-3 h-3" />
            Excel
          </button>
          <button
            onClick={() => {
              exportExecutivePdfDeck();
              addNotification('success', '📄 Đã mở Báo cáo Điều hành Executive PDF Deck!');
            }}
            className="px-2 py-1 rounded-lg bg-pink-500/15 hover:bg-pink-500/30 border border-pink-400/30 text-[10px] font-bold text-pink-200 transition"
            title="Xuất Báo cáo Điều hành PDF có biểu đồ"
          >
            PDF
          </button>
          <button
            onClick={() => {
              onClose();
              openDailyReport();
            }}
            className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/15 text-[10px] font-bold text-cyan-300 transition"
            title="Mở cửa sổ xem đầy đủ 4 bảng báo cáo"
          >
            Chi tiết
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
            title="Đóng Widget"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tab Switcher: 🤖 Bot Thảo Nhyw | 📋 Tổng quan nhanh */}
      <div className="px-3.5 pt-2.5 pb-1.5 border-b border-white/10 bg-white/[0.02]">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900/90 border border-white/10">
          <button
            type="button"
            onClick={() => setActiveTab('BOT')}
            className={`py-1.5 rounded-lg text-[11px] font-extrabold transition ${
              activeTab === 'BOT'
                ? 'bg-[#0068FF] text-white shadow'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            🤖 Bot Thảo Nhyw
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('REPORT')}
            className={`py-1.5 rounded-lg text-[11px] font-extrabold transition ${
              activeTab === 'REPORT'
                ? 'bg-cyan-400 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            📋 Tổng quan & SĐT
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {activeTab === 'BOT' ? (
          <ZaloDailyBotTab active={open && activeTab === 'BOT'} />
        ) : (
          <>
        {/* 1. 2x2 Quick KPI Grid */}
        <div className="grid grid-cols-2 gap-2">
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
            <div className="text-[10px] text-slate-400 font-semibold">Doanh thu hôm nay</div>
            <div className="text-xs font-black text-emerald-400 font-mono mt-0.5 truncate">
              {Math.round(kpis.totalRevenue).toLocaleString('vi-VN')} đ
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
            <div className="text-[10px] text-slate-400 font-semibold">Đơn hàng mới</div>
            <div className="text-xs font-black text-cyan-300 font-mono mt-0.5">
              {kpis.totalOrders} đơn · {kpis.newCustomers} CRM
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
            <div className="text-[10px] text-slate-400 font-semibold">Video AI đã tạo</div>
            <div className="text-xs font-black text-pink-300 font-mono mt-0.5">
              {kpis.videosProduced} video · @nocvuong06
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
            <div className="text-[10px] text-slate-400 font-semibold">Tiến độ Task</div>
            <div className="text-xs font-black text-amber-300 font-mono mt-0.5">
              {kpis.tasksDone} / {kpis.tasksTotal} xong
            </div>
          </div>
        </div>

        {/* 2. Top 5–7 Highlights */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
            <span className="flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Đầu việc nổi bật mới nhất ({displayHighlights.length})
            </span>
            <span className="text-[10px] text-slate-500 font-mono">{kpis.activeStaffCount} Agents</span>
          </div>
          <div className="max-h-28 overflow-y-auto space-y-1 pr-0.5">
            {displayHighlights.map((w) => (
              <div
                key={`${w.code}-${w.stt}`}
                className="px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.06] flex items-start gap-2 text-[11px]"
              >
                <span
                  className="w-2 h-2 rounded-full mt-1 shrink-0"
                  style={{ backgroundColor: roleColorMap[w.role] ?? '#38bdf8' }}
                />
                <div className="min-w-0 flex-1 leading-snug">
                  <span className="font-bold mr-1" style={{ color: roleColorMap[w.role] ?? '#38bdf8' }}>
                    {w.role}
                  </span>
                  <span className="text-slate-200">{w.content}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Editable Zalo Message Preview */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
            <span className="flex items-center gap-1">
              <ClipboardCheck className="w-3.5 h-3.5 text-cyan-400" />
              Nội dung tin nhắn gửi Zalo (sửa nhanh)
            </span>
            <button
              type="button"
              onClick={() => {
                setUserEdited(false);
                setMessageText(formatZaloBriefText(buildDailyReportSummary()));
              }}
              className="flex items-center gap-1 text-[10px] text-cyan-300 hover:text-white transition"
            >
              <RefreshCw className="w-3 h-3" /> Làm mới
            </button>
          </div>
          <textarea
            value={messageText}
            onChange={(e) => {
              setUserEdited(true);
              setMessageText(e.target.value);
            }}
            rows={4}
            className="w-full p-2.5 rounded-xl bg-slate-900/90 border border-white/12 focus:border-cyan-400/60 focus:outline-none text-[11px] text-slate-100 font-mono leading-relaxed resize-none"
          />
        </div>

        {/* 4. Zalo QR Auto-Connect + Silent Phone Sender */}
        <div className="p-3 rounded-2xl bg-[#0068FF]/[0.09] border border-[#0068FF]/35 space-y-2.5">
          {/* Connection Status Bar */}
          <div className="flex items-center justify-between gap-2">
            {zaloStatus.connected ? (
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 min-w-0">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span className="truncate">Zalo Ngầm: {zaloStatus.userInfo?.name || 'Đã kết nối'}</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleStartZaloQr(false)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-gradient-to-r from-[#0068FF] to-cyan-500 hover:brightness-110 text-white text-[11px] font-extrabold shadow transition"
              >
                <Link2 className="w-3.5 h-3.5" />
                🔗 Kết nối Zalo tự động (QR)
              </button>
            )}

            <div className="flex items-center gap-1.5 shrink-0">
              {zaloStatus.connected && (
                <button
                  type="button"
                  onClick={handleZaloLogout}
                  className="text-[10px] text-rose-300 hover:text-white flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-500/15"
                  title="Đăng xuất phiên Zalo hiện tại"
                >
                  <LogOut className="w-3 h-3" /> Thoát
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAddLabel((v) => !v)}
                className="text-[10px] font-semibold text-sky-300 hover:text-white flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" /> Lưu SĐT
              </button>
            </div>
          </div>

          {/* Inline QR Scanner Card */}
          {showQrPanel && !zaloStatus.connected && (
            <div className="p-3 rounded-xl bg-slate-950/95 border border-cyan-400/40 text-center space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-cyan-300">
                <span className="flex items-center gap-1">
                  <QrCode className="w-3.5 h-3.5" /> Quét QR bằng app Zalo điện thoại
                </span>
                <button
                  type="button"
                  onClick={() => setShowQrPanel(false)}
                  className="text-slate-400 hover:text-white text-[10px]"
                >
                  Ẩn
                </button>
              </div>
              {loadingQr ? (
                <div className="py-6 text-xs text-slate-300 animate-pulse">Đang tạo mã QR Zalo...</div>
              ) : qrImage ? (
                <div className="flex flex-col items-center gap-1.5">
                  <img
                    src={qrImage}
                    alt="Zalo QR Login"
                    className="w-44 h-44 rounded-xl bg-white p-1.5 shadow-xl"
                  />
                  {zaloStatus.qrState === 'SCANNED' && zaloStatus.qrScannedBy ? (
                    <div className="text-[11px] font-bold text-emerald-300 animate-pulse">
                      ✅ Đã quét bởi {zaloStatus.qrScannedBy.name}! Bấm Xác nhận trên điện thoại...
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-400">
                      Quét 1 lần duy nhất — phiên lưu tự động vào <code>server/zalo_session.json</code>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-3 text-[11px] text-amber-300">
                  {zaloStatus.qrError || 'Chưa nhận được mã QR.'}
                </div>
              )}
              <button
                type="button"
                onClick={() => void handleStartZaloQr(true)}
                className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-white"
              >
                ↻ Tạo mã QR mới
              </button>
            </div>
          )}

          {/* Automatic Zalo Bot Push Settings (24/7 Self-Notify + Periodic + Event Triggers) */}
          {zaloStatus.connected && (
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 space-y-2 text-[10px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-emerald-300 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  🤖 Bot Tự Gửi Thông Báo Về Máy
                </span>
                <button
                  type="button"
                  onClick={() => void handleSaveAutoConfig({ enabled: !zaloStatus.autoReportEnabled })}
                  className={`px-2 py-0.5 rounded-full font-extrabold transition ${
                    zaloStatus.autoReportEnabled
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-white/10 text-slate-300 hover:bg-emerald-500 hover:text-slate-950'
                  }`}
                >
                  {zaloStatus.autoReportEnabled ? 'ĐANG BẬT' : 'ĐANG TẮT'}
                </button>
              </div>

              {/* Target Mode: Chính máy tôi vs SĐT khác */}
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => void handleSaveAutoConfig({ sendToSelf: true, enabled: true })}
                  className={`py-1 px-2 rounded-lg font-bold border transition ${
                    zaloStatus.sendToSelf !== false
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                      : 'bg-slate-950/70 text-slate-300 border-white/10 hover:bg-white/10'
                  }`}
                >
                  📱 Chính máy tôi
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveAutoConfig({ sendToSelf: false, enabled: true })}
                  className={`py-1 px-2 rounded-lg font-bold border transition ${
                    zaloStatus.sendToSelf === false
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                      : 'bg-slate-950/70 text-slate-300 border-white/10 hover:bg-white/10'
                  }`}
                >
                  📞 SĐT tùy chọn
                </button>
              </div>

              {zaloStatus.sendToSelf === false && (
                <div className="flex items-center gap-1.5">
                  <input
                    value={autoPhoneDraft}
                    onChange={(e) => setAutoPhoneDraft(e.target.value)}
                    placeholder="Nhập SĐT nhận thông báo tự động..."
                    className="flex-1 min-w-0 bg-slate-950/80 border border-white/10 rounded-lg px-2 py-1 text-white font-mono focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveAutoConfig({ phone: autoPhoneDraft, sendToSelf: false, enabled: true })}
                    className="px-2 py-1 rounded-lg bg-emerald-400 text-slate-950 font-extrabold shrink-0"
                  >
                    Lưu
                  </button>
                </div>
              )}

              {/* Event Trigger Checkboxes */}
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['orders', '💰 Đơn hàng'],
                    ['alerts', '🚨 Sự cố P0'],
                    ['videos', '🎬 Video AI'],
                  ] as const
                ).map(([key, label]) => {
                  const active = zaloStatus.autoNotifyEvents?.[key] ?? true;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        void handleSaveAutoConfig({
                          autoNotifyEvents: { [key]: !active },
                        })
                      }
                      className={`py-1 px-1.5 rounded-lg font-bold border transition ${
                        active
                          ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/40'
                          : 'bg-slate-950/60 text-slate-400 border-white/10'
                      }`}
                    >
                      {active ? '✓ ' : ''}
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Periodic Schedule + Test Button */}
              <div className="flex items-center gap-1.5">
                <select
                  value={zaloStatus.autoNotifyEvents?.periodicMinutes ?? 60}
                  onChange={(e) =>
                    void handleSaveAutoConfig({
                      autoNotifyEvents: { periodicMinutes: Number(e.target.value) },
                    })
                  }
                  className="flex-1 bg-slate-950/90 border border-white/15 rounded-lg px-2 py-1 text-[10px] text-slate-100 font-semibold focus:outline-none"
                >
                  <option value={30}>⏰ Định kỳ mỗi 30 phút</option>
                  <option value={60}>⏰ Định kỳ mỗi 1 giờ</option>
                  <option value={1440}>⏰ Cuối ngày 17:00</option>
                  <option value={0}>⏰ Chỉ báo khi có sự kiện</option>
                </select>
                <button
                  type="button"
                  disabled={testingSelf}
                  onClick={handleTestPushSelf}
                  className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold shrink-0 disabled:opacity-60 transition"
                >
                  {testingSelf ? '...' : '🔔 Test ngay'}
                </button>
              </div>
              <div className="text-[9.5px] text-slate-400 leading-tight">
                💡 Nhắn <b className="text-cyan-300">/baocao</b> hoặc <b className="text-cyan-300">/server</b> trên Zalo điện thoại, Bot sẽ tự trả lời tức thì!
              </div>
            </div>
          )}

          {/* Saved Quick Contacts Chips */}
          <div className="flex flex-wrap gap-1.5">
            {contacts.map((c) => {
              const selected = normalizedPhone === c.phone;
              return (
                <div
                  key={c.phone}
                  className={`inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-full text-[10px] font-bold border transition ${
                    selected
                      ? 'bg-[#0068FF] text-white border-sky-300 shadow'
                      : 'bg-white/[0.06] text-slate-200 border-white/12 hover:bg-white/15'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneInput(c.phone);
                      setStatusFeedback(null);
                    }}
                    className="flex items-center gap-1"
                  >
                    <span>{c.label}</span>
                    <span className="opacity-75 font-mono">{c.phone.slice(-4)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveContact(c.phone)}
                    className="p-0.5 rounded-full hover:bg-black/25 opacity-70 hover:opacity-100"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Phone Input */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-white/15 focus-within:border-[#0068FF]">
              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value);
                  setStatusFeedback(null);
                }}
                placeholder="Nhập SĐT Zalo (VD: 0912 345 678)..."
                className="flex-1 bg-transparent text-xs text-white placeholder-slate-500 font-mono focus:outline-none"
              />
              {phoneInput.trim().length > 0 && (
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                    isPhoneValid
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {isPhoneValid ? normalizedPhone : `${normalizedPhone.length}/10 số`}
                </span>
              )}
            </div>

            {showAddLabel && (
              <div className="flex items-center gap-1.5 pt-1">
                <input
                  value={contactLabel}
                  onChange={(e) => setContactLabel(e.target.value)}
                  placeholder="Tên gợi nhớ (VD: Sếp, Kế toán)..."
                  className="flex-1 px-2.5 py-1 rounded-lg bg-slate-950/90 border border-white/12 text-[11px] text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveCurrentContact}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-extrabold"
                >
                  Lưu
                </button>
              </div>
            )}
          </div>

          {/* Primary Zalo Send Button + Quick Excel Button */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={sending}
              onClick={handleFindAndSendZalo}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#0068FF] hover:bg-[#1a7aff] active:scale-[0.98] disabled:opacity-60 text-white text-xs font-extrabold shadow-lg shadow-[#0068FF]/30 transition"
            >
              <Search className="w-3.5 h-3.5" />
              {sending
                ? 'Đang gửi ngầm...'
                : zaloStatus.connected
                ? '⚡ Gửi Ngầm Vào Zalo'
                : '🔍 Tìm & Gửi Zalo'}
            </button>

            <button
              type="button"
              onClick={handleQuickExcel}
              className="flex items-center gap-1 py-2 px-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-400/40 text-xs font-extrabold transition shrink-0"
              title="Tải nhanh file Excel (.xlsx) 4 sheet"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel
            </button>
          </div>

          {statusFeedback && (
            <div
              className={`px-2.5 py-1.5 rounded-xl text-[11px] leading-snug flex items-start gap-1.5 ${
                statusFeedback.kind === 'ok'
                  ? 'bg-emerald-500/15 border border-emerald-400/35 text-emerald-200'
                  : 'bg-rose-500/15 border border-rose-400/35 text-rose-200'
              }`}
            >
              {statusFeedback.kind === 'ok' && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
              )}
              <span>{statusFeedback.text}</span>
            </div>
          )}
        </div>
          </>
        )}
      </div>
    </aside>
  );
};
