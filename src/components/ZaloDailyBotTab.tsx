import React, { useEffect, useState } from 'react';
import {
  Bell,
  Bot,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  History,
  Image as ImageIcon,
  MessageCircle,
  Moon,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ZALO_BOT_API_BASE } from '../config/api';
import { syncDailyReportToZaloBot } from '../services/zaloReportSync';
import { useOfficeStore } from '../store/officeStore';
import { audioManager } from '../engine/AudioManager';

type ReportMode = 'morning' | 'midday' | 'eod' | 'weekly';
type RecipientRole = 'chairman' | 'finance' | 'tech';
type SubTab = 'SCHEDULE' | 'ALERTS' | 'RECIPIENTS' | 'HISTORY';

interface ScheduleEntry {
  time: string;
  mode: ReportMode;
}

interface WeeklySchedule {
  enabled: boolean;
  dayOfWeek: number;
  time: string;
}

interface RecipientItem {
  chatId: string;
  name: string;
  role: RecipientRole;
  enabled: boolean;
  addedAt?: string;
}

interface PendingReg {
  chatId: string;
  name: string;
  requestedAt: string;
}

interface AlertRules {
  vipOrder: boolean;
  vipOrderMinVnd: number;
  revenueMilestone: boolean;
  lowStock: boolean;
  serverP0: boolean;
  videoDone: boolean;
  overdueDebt: boolean;
}

interface QuietHours {
  enabled: boolean;
  start: string;
  end: string;
  allowP0Bypass: boolean;
}

interface DeliveryLogItem {
  id: string;
  date?: string;
  time: string;
  type: string;
  mode?: string;
  recipient?: string;
  ok: boolean;
  detail: string;
}

interface ZaloBotStatus {
  ok?: boolean;
  connected: boolean;
  botInfo?: { id: string; display_name: string; account_name: string } | null;
  botDeeplink?: string;
  targetChatId: string;
  targetUserName?: string;
  scheduleTimes: string[];
  scheduleEntries?: ScheduleEntry[];
  weeklySchedule?: WeeklySchedule;
  autoEnabled: boolean;
  sendPhotoCard?: boolean;
  recipients?: RecipientItem[];
  pendingRegistrations?: PendingReg[];
  alertRules?: AlertRules;
  quietHours?: QuietHours;
  inQuietHoursNow?: boolean;
  quietQueueCount?: number;
  lastSyncedAt: string | null;
  lastSentAt: string | null;
  lastError: string | null;
  deltaPct?: number | null;
  historyLogs?: DeliveryLogItem[];
}

const MODE_LABELS: Record<ReportMode, string> = {
  morning: '🌅 Sáng',
  midday: '☀️ Trưa',
  eod: '📊 Cuối ngày',
  weekly: '📅 Tuần',
};

const ROLE_LABELS: Record<RecipientRole, string> = {
  chairman: 'Chủ tịch (Tất cả)',
  finance: 'Tài chính / KD',
  tech: 'Kỹ thuật / LabOps',
};

const DEFAULT_ALERT_RULES: AlertRules = {
  vipOrder: true,
  vipOrderMinVnd: 30_000_000,
  revenueMilestone: true,
  lowStock: true,
  serverP0: true,
  videoDone: true,
  overdueDebt: true,
};

const DEFAULT_QUIET_HOURS: QuietHours = {
  enabled: true,
  start: '22:00',
  end: '07:00',
  allowP0Bypass: true,
};

export const ZaloDailyBotTab: React.FC<{ active: boolean }> = ({ active }) => {
  const addNotification = useOfficeStore((s) => s.addNotification);

  const [subTab, setSubTab] = useState<SubTab>('SCHEDULE');
  const [botStatus, setBotStatus] = useState<ZaloBotStatus>({
    connected: false,
    botInfo: null,
    botDeeplink: 'https://bot.zaloplatforms.com/bots/1908956506080666159',
    targetChatId: '',
    targetUserName: '',
    scheduleTimes: ['08:30', '12:30', '17:30'],
    scheduleEntries: [
      { time: '08:30', mode: 'morning' },
      { time: '12:30', mode: 'midday' },
      { time: '17:30', mode: 'eod' },
    ],
    weeklySchedule: { enabled: true, dayOfWeek: 5, time: '18:00' },
    autoEnabled: true,
    sendPhotoCard: true,
    recipients: [],
    pendingRegistrations: [],
    alertRules: DEFAULT_ALERT_RULES,
    quietHours: DEFAULT_QUIET_HOURS,
    lastSyncedAt: null,
    lastSentAt: null,
    lastError: null,
    historyLogs: [],
  });

  // Schedule & Preview states
  const [entriesDraft, setEntriesDraft] = useState<ScheduleEntry[]>([
    { time: '08:30', mode: 'morning' },
    { time: '12:30', mode: 'midday' },
    { time: '17:30', mode: 'eod' },
  ]);
  const [weeklyDraft, setWeeklyDraft] = useState<WeeklySchedule>({
    enabled: true,
    dayOfWeek: 5,
    time: '18:00',
  });
  const [newTimeInput, setNewTimeInput] = useState('15:00');
  const [newModeInput, setNewModeInput] = useState<ReportMode>('midday');
  const [autoDraft, setAutoDraft] = useState(true);
  const [photoCardDraft, setPhotoCardDraft] = useState(true);
  const [previewMode, setPreviewMode] = useState<ReportMode>('eod');
  const [previewText, setPreviewText] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [showKpiPreview, setShowKpiPreview] = useState(false);
  const [kpiPreviewNonce, setKpiPreviewNonce] = useState(0);

  // Alert rules states
  const [alertsDraft, setAlertsDraft] = useState<AlertRules>(DEFAULT_ALERT_RULES);
  const [quietDraft, setQuietDraft] = useState<QuietHours>(DEFAULT_QUIET_HOURS);

  // Recipient form states
  const [newChatId, setNewChatId] = useState('');
  const [newRecipName, setNewRecipName] = useState('');
  const [newRecipRole, setNewRecipRole] = useState<RecipientRole>('finance');

  // Action states
  const [draftInit, setDraftInit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendingNow, setSendingNow] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [testingAlert, setTestingAlert] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const fetchStatus = async (forceInit = false) => {
    try {
      const resp = await fetch(`${ZALO_BOT_API_BASE}/status`);
      if (!resp.ok) return;
      const data = (await resp.json()) as ZaloBotStatus;
      setBotStatus(data);
      if (!draftInit || forceInit) {
        if (data.scheduleEntries && data.scheduleEntries.length > 0) {
          setEntriesDraft(data.scheduleEntries);
        }
        if (data.weeklySchedule) setWeeklyDraft(data.weeklySchedule);
        setAutoDraft(data.autoEnabled);
        if (typeof data.sendPhotoCard === 'boolean') setPhotoCardDraft(data.sendPhotoCard);
        if (data.alertRules) setAlertsDraft({ ...DEFAULT_ALERT_RULES, ...data.alertRules });
        if (data.quietHours) setQuietDraft({ ...DEFAULT_QUIET_HOURS, ...data.quietHours });
        setDraftInit(true);
      }
    } catch {
      // backend offline
    }
  };

  const fetchPreview = async (mode: ReportMode) => {
    setLoadingPreview(true);
    try {
      const resp = await fetch(`${ZALO_BOT_API_BASE}/preview?mode=${encodeURIComponent(mode)}`);
      const data = (await resp.json()) as { ok?: boolean; text?: string };
      if (data.ok && data.text) setPreviewText(data.text);
    } catch {
      setPreviewText('Chưa kết nối được Backend :4000 để xem trước báo cáo.');
    } finally {
      setLoadingPreview(false);
    }
  };

  useEffect(() => {
    if (!active) return;
    void fetchStatus();
    void fetchPreview(previewMode);
    const id = window.setInterval(() => {
      void fetchStatus();
    }, 6000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  useEffect(() => {
    if (!active || subTab !== 'SCHEDULE') return;
    void fetchPreview(previewMode);
  }, [active, subTab, previewMode]);

  const handleReconnect = async () => {
    setReconnecting(true);
    setFeedback(null);
    try {
      const resp = await fetch(`${ZALO_BOT_API_BASE}/reconnect`, { method: 'POST' });
      const data = (await resp.json()) as ZaloBotStatus & { ok?: boolean };
      setBotStatus(data);
      if (data.connected) {
        setFeedback({ kind: 'ok', text: `🟢 Đã kết nối ${data.botInfo?.display_name || 'Bot Thảo Nhyw'}!` });
      } else {
        setFeedback({ kind: 'err', text: data.lastError || 'Chưa kết nối được Bot Zalo.' });
      }
    } catch {
      setFeedback({ kind: 'err', text: 'Backend (:4000) chưa chạy. Hãy chạy `npm run dev:all`.' });
    } finally {
      setReconnecting(false);
    }
  };

  const handleManualSync = async () => {
    setSyncing(true);
    const res = await syncDailyReportToZaloBot();
    setSyncing(false);
    if (res.ok) {
      await fetchStatus();
      await fetchPreview(previewMode);
      setKpiPreviewNonce((n) => n + 1);
      setFeedback({ kind: 'ok', text: `🔄 Đã đồng bộ 60 nhân sự & 4 tầng (${res.syncedAt || 'vừa xong'}).` });
    } else {
      setFeedback({ kind: 'err', text: 'Không đồng bộ được với Backend (:4000).' });
    }
  };

  const handleAddScheduleEntry = () => {
    const clean = newTimeInput.trim();
    if (!/^([01]?\d|2[0-3]):([0-5]\d)$/.test(clean)) return;
    const normalized = clean.split(':').map((p) => p.padStart(2, '0')).join(':');
    if (entriesDraft.some((e) => e.time === normalized)) return;
    setEntriesDraft((prev) =>
      [...prev, { time: normalized, mode: newModeInput }].sort((a, b) => a.time.localeCompare(b.time)).slice(0, 6)
    );
  };

  const handleRemoveEntry = (time: string) => {
    if (entriesDraft.length <= 1) return;
    setEntriesDraft((prev) => prev.filter((e) => e.time !== time));
  };

  const handleSaveSchedule = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const resp = await fetch(`${ZALO_BOT_API_BASE}/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scheduleEntries: entriesDraft,
          weeklySchedule: weeklyDraft,
          autoEnabled: autoDraft,
          sendPhotoCard: photoCardDraft,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string };
      if (data.ok) {
        audioManager.playNotification();
        await fetchStatus(true);
        const msg = `✅ Đã lưu lịch tự động (${entriesDraft.map((e) => e.time).join(', ')})!`;
        setFeedback({ kind: 'ok', text: msg });
        addNotification('success', msg);
      } else {
        setFeedback({ kind: 'err', text: data.error || 'Không lưu được cấu hình.' });
      }
    } catch {
      setFeedback({ kind: 'err', text: 'Không kết nối được Backend (:4000).' });
    } finally {
      setSaving(false);
    }
  };

  const handleSendNow = async () => {
    setSendingNow(true);
    setFeedback(null);
    try {
      await syncDailyReportToZaloBot();
      const resp = await fetch(`${ZALO_BOT_API_BASE}/send-now`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: previewMode,
          includePhoto: photoCardDraft,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; detail?: string; error?: string };
      if (data.ok) {
        audioManager.playCashRegister();
        await fetchStatus();
        const msg = data.detail || '✅ Đã gửi báo cáo về Zalo thành công!';
        setFeedback({ kind: 'ok', text: msg });
        addNotification('success', msg);
      } else {
        setFeedback({ kind: 'err', text: data.error || 'Không gửi được báo cáo.' });
      }
    } catch {
      setFeedback({ kind: 'err', text: 'Không kết nối được Backend (:4000).' });
    } finally {
      setSendingNow(false);
    }
  };

  const handleSaveAlerts = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const resp = await fetch(`${ZALO_BOT_API_BASE}/alerts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alertRules: alertsDraft, quietHours: quietDraft }),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string };
      if (data.ok) {
        audioManager.playNotification();
        await fetchStatus(true);
        setFeedback({ kind: 'ok', text: '✅ Đã lưu bộ lọc cảnh báo Realtime & Giờ yên lặng!' });
      } else {
        setFeedback({ kind: 'err', text: data.error || 'Lỗi lưu cảnh báo.' });
      }
    } catch {
      setFeedback({ kind: 'err', text: 'Không kết nối được Backend (:4000).' });
    } finally {
      setSaving(false);
    }
  };

  const handleTestAlert = async () => {
    setTestingAlert(true);
    setFeedback(null);
    try {
      const resp = await fetch(`${ZALO_BOT_API_BASE}/test-alert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: 'alert' }),
      });
      const data = (await resp.json()) as { ok?: boolean; detail?: string; error?: string };
      if (data.ok) {
        audioManager.playCashRegister();
        await fetchStatus();
        setFeedback({ kind: 'ok', text: data.detail || '✅ Đã gửi tin test cảnh báo về Zalo!' });
      } else {
        setFeedback({ kind: 'err', text: data.error || 'Không gửi được test cảnh báo.' });
      }
    } catch {
      setFeedback({ kind: 'err', text: 'Không kết nối được Backend (:4000).' });
    } finally {
      setTestingAlert(false);
    }
  };

  const handleRecipientAction = async (payload: {
    action: 'upsert' | 'remove' | 'approve_pending' | 'reject_pending';
    chatId: string;
    name?: string;
    role?: RecipientRole;
    enabled?: boolean;
  }) => {
    setFeedback(null);
    try {
      const resp = await fetch(`${ZALO_BOT_API_BASE}/recipients`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string };
      if (data.ok) {
        await fetchStatus(true);
        if (payload.action === 'upsert') {
          setNewChatId('');
          setNewRecipName('');
        }
        setFeedback({ kind: 'ok', text: '✅ Đã cập nhật danh sách người nhận Zalo.' });
      } else {
        setFeedback({ kind: 'err', text: data.error || 'Lỗi cập nhật người nhận.' });
      }
    } catch {
      setFeedback({ kind: 'err', text: 'Không kết nối được Backend (:4000).' });
    }
  };

  const botName = botStatus.botInfo?.display_name || 'Bot Thảo Nhyw';
  const recipients = botStatus.recipients || [];
  const pendingRegs = botStatus.pendingRegistrations || [];
  const logs = botStatus.historyLogs || [];

  return (
    <div className="space-y-2.5">
      {/* 1. Compact Official Bot Status Header */}
      <div className="p-2.5 rounded-2xl bg-gradient-to-br from-[#0068FF]/18 via-slate-900/90 to-cyan-500/10 border border-[#0068FF]/35 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-xl bg-[#0068FF]/25 border border-[#0068FF]/45 flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <div className="text-[11.5px] font-extrabold text-white truncate flex items-center gap-1.5">
                {botName}
                <span
                  className={`inline-block w-2 h-2 rounded-full ${
                    botStatus.connected ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-rose-400'
                  }`}
                />
              </div>
              <div className="text-[9.5px] text-slate-300 truncate">
                {recipients.filter((r) => r.enabled).length} người nhận · 60 AI Agents ·{' '}
                {botStatus.inQuietHoursNow ? '🌙 Giờ yên lặng' : '🟢 Trực tuyến'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={syncing}
              onClick={handleManualSync}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-cyan-300 transition disabled:opacity-50"
              title="Đồng bộ dữ liệu 60 nhân sự ngay"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            </button>
            <a
              href={botStatus.botDeeplink || 'https://bot.zaloplatforms.com/bots/1908956506080666159'}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#0068FF] hover:bg-[#1a7aff] text-white text-[10px] font-bold transition"
              title="Mở chat với Bot Thảo Nhyw trên Zalo"
            >
              <MessageCircle className="w-3 h-3" />
              Mở Zalo
              <ExternalLink className="w-2.5 h-2.5 opacity-80" />
            </a>
          </div>
        </div>

        {!botStatus.connected && (
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-[10.5px] text-rose-200">
            <span className="truncate">{botStatus.lastError || 'Chưa kết nối được Bot Zalo.'}</span>
            <button
              type="button"
              disabled={reconnecting}
              onClick={handleReconnect}
              className="px-2 py-0.5 rounded-lg bg-rose-500/30 hover:bg-rose-500/50 text-white font-bold shrink-0"
            >
              {reconnecting ? '...' : 'Kết nối lại'}
            </button>
          </div>
        )}
      </div>

      {/* 2. 4-SubTab Pill Bar */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-900/90 border border-white/10 text-[10px] font-bold">
        {(
          [
            { id: 'SCHEDULE', label: 'Lịch & Mẫu', icon: CalendarClock },
            { id: 'ALERTS', label: 'Cảnh báo', icon: Bell },
            { id: 'RECIPIENTS', label: `Nhận (${recipients.length})`, icon: Users },
            { id: 'HISTORY', label: 'Lịch sử', icon: History },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`relative flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg transition ${
                isActive
                  ? 'bg-cyan-400 text-slate-950 font-extrabold shadow'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="w-3 h-3 shrink-0" />
              <span className="truncate">{tab.label}</span>
              {tab.id === 'RECIPIENTS' && pendingRegs.length > 0 && (
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-400 text-slate-950 text-[8.5px] font-black flex items-center justify-center">
                  {pendingRegs.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ==================== SUB-TAB 1: SCHEDULE & PREVIEW ==================== */}
      {subTab === 'SCHEDULE' && (
        <div className="space-y-2.5">
          {/* Auto Schedule Card */}
          <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold text-white flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                Lịch Báo Cáo Theo Khung Giờ
              </span>
              <button
                type="button"
                onClick={() => setAutoDraft((v) => !v)}
                className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold border transition ${
                  autoDraft
                    ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                    : 'bg-white/10 text-slate-300 border-white/15'
                }`}
              >
                {autoDraft ? '● Tự động: BẬT' : '○ Tự động: TẮT'}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {entriesDraft.map((e) => (
                <span
                  key={e.time}
                  className="inline-flex items-center gap-1 pl-2 pr-1 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 text-[10px] font-bold"
                >
                  <span className="font-mono">{e.time}</span>
                  <span className="text-[9px] text-amber-200">{MODE_LABELS[e.mode]}</span>
                  {entriesDraft.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveEntry(e.time)}
                      className="p-0.5 rounded-full hover:bg-black/30 text-cyan-300"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5">
              <input
                type="time"
                value={newTimeInput}
                onChange={(ev) => setNewTimeInput(ev.target.value)}
                className="px-2 py-1 rounded-lg bg-slate-950/90 border border-white/15 text-[11px] text-white font-mono focus:outline-none focus:border-cyan-400"
              />
              <select
                value={newModeInput}
                onChange={(ev) => setNewModeInput(ev.target.value as ReportMode)}
                className="px-2 py-1 rounded-lg bg-slate-950/90 border border-white/15 text-[10.5px] text-white focus:outline-none focus:border-cyan-400"
              >
                <option value="morning">🌅 Bản tin Sáng</option>
                <option value="midday">☀️ Giữa ngày</option>
                <option value="eod">📊 Cuối ngày</option>
              </select>
              <button
                type="button"
                onClick={handleAddScheduleEntry}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10.5px] font-bold transition"
              >
                <Plus className="w-3 h-3" />
                Thêm
              </button>
            </div>

            {/* Weekly Digest + Photo Card toggles */}
            <div className="pt-1 border-t border-white/10 space-y-1.5 text-[10.5px]">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-slate-200 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={weeklyDraft.enabled}
                    onChange={(e) => setWeeklyDraft((w) => ({ ...w, enabled: e.target.checked }))}
                    className="accent-cyan-400"
                  />
                  📅 Tổng kết Tuần:
                </label>
                <div className="flex items-center gap-1">
                  <select
                    value={weeklyDraft.dayOfWeek}
                    onChange={(e) => setWeeklyDraft((w) => ({ ...w, dayOfWeek: Number(e.target.value) }))}
                    className="px-1.5 py-0.5 rounded bg-slate-950 border border-white/15 text-[10px] text-white"
                  >
                    <option value={5}>Thứ 6</option>
                    <option value={6}>Thứ 7</option>
                    <option value={0}>Chủ nhật</option>
                  </select>
                  <input
                    type="time"
                    value={weeklyDraft.time}
                    onChange={(e) => setWeeklyDraft((w) => ({ ...w, time: e.target.value }))}
                    className="px-1.5 py-0.5 rounded bg-slate-950 border border-white/15 text-[10px] text-white font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-slate-200 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={photoCardDraft}
                    onChange={(e) => setPhotoCardDraft(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  🖼️ Kèm ảnh Thẻ KPI (.PNG)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setShowKpiPreview((v) => !v);
                    setKpiPreviewNonce((n) => n + 1);
                  }}
                  className="flex items-center gap-1 text-[10px] text-cyan-300 hover:text-white font-bold"
                >
                  <ImageIcon className="w-3 h-3" />
                  {showKpiPreview ? 'Ẩn ảnh' : 'Xem thẻ PNG'}
                </button>
              </div>
            </div>

            {showKpiPreview && (
              <div className="rounded-xl overflow-hidden border border-cyan-400/35 bg-slate-950">
                <img
                  src={`${ZALO_BOT_API_BASE}/kpi-card.png?n=${kpiPreviewNonce}`}
                  alt="Thẻ KPI Dashboard Zalo"
                  className="w-full h-auto block"
                />
              </div>
            )}
          </div>

          {/* Live Template Preview & Send */}
          <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10.5px] font-extrabold text-white flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-cyan-300" />
                Xem trước & Gửi mẫu
              </span>
              {typeof botStatus.deltaPct === 'number' && (
                <span
                  className={`text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded-full ${
                    botStatus.deltaPct >= 0
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {botStatus.deltaPct >= 0 ? '+' : ''}
                  {botStatus.deltaPct.toFixed(1)}% vs hôm qua
                </span>
              )}
            </div>

            <div className="grid grid-cols-4 gap-1">
              {(['morning', 'midday', 'eod', 'weekly'] as ReportMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPreviewMode(m)}
                  className={`py-1 rounded-lg text-[9.5px] font-bold border transition ${
                    previewMode === m
                      ? 'bg-[#0068FF]/30 border-[#0068FF] text-white'
                      : 'bg-slate-950/70 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {MODE_LABELS[m]}
                </button>
              ))}
            </div>

            <pre className="p-2 rounded-xl bg-slate-950/90 border border-white/10 text-[10px] leading-relaxed text-slate-200 whitespace-pre-wrap font-sans max-h-[145px] overflow-y-auto">
              {loadingPreview ? 'Đang tải xem trước...' : previewText || 'Bấm chọn mẫu để xem trước.'}
            </pre>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveSchedule}
                className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-400 text-emerald-200 hover:text-slate-950 border border-emerald-400/40 text-[11px] font-extrabold transition disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Đang lưu...' : 'Lưu lịch'}
              </button>

              <button
                type="button"
                disabled={sendingNow}
                onClick={handleSendNow}
                className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl bg-gradient-to-r from-[#0068FF] to-cyan-400 hover:brightness-110 text-white text-[11px] font-extrabold shadow-lg shadow-[#0068FF]/25 transition disabled:opacity-60"
              >
                <Rocket className="w-3.5 h-3.5" />
                {sendingNow ? 'Đang gửi...' : `Gửi ${MODE_LABELS[previewMode]}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 2: SMART REALTIME ALERTS ==================== */}
      {subTab === 'ALERTS' && (
        <div className="space-y-2.5">
          <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2">
            <div className="text-[11px] font-extrabold text-white flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-amber-400" />
              Bộ Lọc Cảnh Báo Realtime (Chống Spam)
            </div>

            <div className="space-y-1.5 text-[10.5px]">
              {(
                [
                  { key: 'vipOrder', label: '💎 Đơn hàng VIP (lọc theo ngưỡng VNĐ)' },
                  { key: 'revenueMilestone', label: '🎯 Chạm mốc doanh thu mới (mỗi 1 tỷ)' },
                  { key: 'lowStock', label: '📦 Tồn kho sắp hết (SKU <= 3)' },
                  { key: 'serverP0', label: '🚨 Sự cố Server P0 / CPU > 90% / GPU nóng' },
                  { key: 'videoDone', label: '🎬 Video AI xuất xong (.MP4)' },
                  { key: 'overdueDebt', label: '💳 Nhắc công nợ quá hạn (09:00 hằng ngày)' },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-slate-950/60 border border-white/10 cursor-pointer hover:border-white/20"
                >
                  <span className="text-slate-200">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={alertsDraft[item.key]}
                    onChange={(e) => setAlertsDraft((a) => ({ ...a, [item.key]: e.target.checked }))}
                    className="accent-cyan-400 w-3.5 h-3.5 shrink-0"
                  />
                </label>
              ))}

              <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-slate-950/60 border border-white/10">
                <span className="text-slate-300">Ngưỡng đơn VIP tối thiểu (triệu đ):</span>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={Math.round((alertsDraft.vipOrderMinVnd || 30_000_000) / 1_000_000)}
                  onChange={(e) =>
                    setAlertsDraft((a) => ({
                      ...a,
                      vipOrderMinVnd: Math.max(1, Number(e.target.value) || 30) * 1_000_000,
                    }))
                  }
                  className="w-20 px-2 py-0.5 rounded-lg bg-slate-900 border border-white/15 text-right font-mono text-white text-[11px]"
                />
              </div>
            </div>
          </div>

          {/* Quiet Hours */}
          <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2 text-[10.5px]">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-white flex items-center gap-1.5">
                <Moon className="w-3.5 h-3.5 text-indigo-300" />
                Giờ Yên Lặng (Quiet Hours)
              </span>
              <input
                type="checkbox"
                checked={quietDraft.enabled}
                onChange={(e) => setQuietDraft((q) => ({ ...q, enabled: e.target.checked }))}
                className="accent-indigo-400 w-3.5 h-3.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-0.5 text-[10px] text-slate-400">
                Bắt đầu yên lặng
                <input
                  type="time"
                  value={quietDraft.start}
                  onChange={(e) => setQuietDraft((q) => ({ ...q, start: e.target.value }))}
                  className="w-full px-2 py-1 rounded-lg bg-slate-950 border border-white/15 text-white font-mono text-[11px]"
                />
              </label>
              <label className="space-y-0.5 text-[10px] text-slate-400">
                Kết thúc (gom gửi +5p)
                <input
                  type="time"
                  value={quietDraft.end}
                  onChange={(e) => setQuietDraft((q) => ({ ...q, end: e.target.value }))}
                  className="w-full px-2 py-1 rounded-lg bg-slate-950 border border-white/15 text-white font-mono text-[11px]"
                />
              </label>
            </div>
            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={quietDraft.allowP0Bypass}
                onChange={(e) => setQuietDraft((q) => ({ ...q, allowP0Bypass: e.target.checked }))}
                className="accent-rose-400"
              />
              Cho phép sự cố <b className="text-rose-300">P0 khẩn cấp</b> vượt rào gửi ngay
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAlerts}
              className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-400 text-emerald-200 hover:text-slate-950 border border-emerald-400/40 text-[11px] font-extrabold transition disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              Lưu bộ lọc
            </button>
            <button
              type="button"
              disabled={testingAlert}
              onClick={handleTestAlert}
              className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-400 text-amber-200 hover:text-slate-950 border border-amber-400/40 text-[11px] font-extrabold transition disabled:opacity-60"
            >
              <Bell className="w-3.5 h-3.5" />
              {testingAlert ? 'Đang gửi...' : 'Test cảnh báo'}
            </button>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 3: MULTI-RECIPIENTS & ROLES ==================== */}
      {subTab === 'RECIPIENTS' && (
        <div className="space-y-2.5">
          {/* Pending /dangky approvals */}
          {pendingRegs.length > 0 && (
            <div className="p-2.5 rounded-2xl bg-amber-500/12 border border-amber-400/35 space-y-2">
              <div className="text-[11px] font-extrabold text-amber-200 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                Yêu cầu đăng ký mới (/dangky)
              </div>
              {pendingRegs.map((p) => (
                <div
                  key={p.chatId}
                  className="p-2 rounded-xl bg-slate-950/80 border border-white/10 flex items-center justify-between gap-2 text-[10.5px]"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">{p.name}</div>
                    <div className="font-mono text-[9.5px] text-slate-400">#{p.chatId.slice(-8)}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        handleRecipientAction({
                          action: 'approve_pending',
                          chatId: p.chatId,
                          name: p.name,
                          role: 'finance',
                        })
                      }
                      className="px-2 py-1 rounded-lg bg-emerald-400 text-slate-950 font-extrabold text-[10px] flex items-center gap-0.5"
                    >
                      <Check className="w-3 h-3" />
                      Duyệt
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRecipientAction({ action: 'reject_pending', chatId: p.chatId })}
                      className="p-1 rounded-lg bg-white/10 hover:bg-rose-500/30 text-slate-300"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Active Recipients List */}
          <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2">
            <div className="text-[11px] font-extrabold text-white flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
              Danh Sách Nhận Tin Theo Vai Trò ({recipients.length})
            </div>

            {recipients.length === 0 ? (
              <div className="text-[10.5px] text-amber-200 p-2 rounded-xl bg-amber-500/10 border border-amber-400/25">
                Chưa có người nhận. Hãy nhắn <b>báo cáo</b> hoặc <b>/dangky</b> cho {botName} trên Zalo!
              </div>
            ) : (
              <div className="space-y-1.5">
                {recipients.map((r) => (
                  <div
                    key={r.chatId}
                    className="p-2 rounded-xl bg-slate-950/75 border border-white/10 space-y-1.5 text-[10.5px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{r.name}</div>
                        <div className="font-mono text-[9.5px] text-slate-400">#{r.chatId.slice(-8)}</div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleRecipientAction({
                              action: 'upsert',
                              chatId: r.chatId,
                              enabled: !r.enabled,
                            })
                          }
                          className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold border ${
                            r.enabled
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35'
                              : 'bg-white/5 text-slate-400 border-white/10'
                          }`}
                        >
                          {r.enabled ? 'Bật' : 'Tắt'}
                        </button>
                        {recipients.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRecipientAction({ action: 'remove', chatId: r.chatId })}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15"
                            title="Xóa người nhận"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <select
                      value={r.role}
                      onChange={(e) =>
                        handleRecipientAction({
                          action: 'upsert',
                          chatId: r.chatId,
                          role: e.target.value as RecipientRole,
                        })
                      }
                      className="w-full px-2 py-1 rounded-lg bg-slate-900 border border-white/10 text-[10px] text-cyan-200 font-semibold"
                    >
                      <option value="chairman">{ROLE_LABELS.chairman}</option>
                      <option value="finance">{ROLE_LABELS.finance}</option>
                      <option value="tech">{ROLE_LABELS.tech}</option>
                    </select>
                  </div>
                ))}
              </div>
            )}

            {/* Add recipient form */}
            <div className="pt-2 border-t border-white/10 space-y-1.5">
              <div className="text-[10px] text-slate-400 font-semibold">
                Thêm nhanh người nhận / nhóm Zalo (hoặc nhắn <code className="text-cyan-300">/dangky</code> cho Bot):
              </div>
              <input
                value={newRecipName}
                onChange={(e) => setNewRecipName(e.target.value)}
                placeholder="Tên người nhận / Nhóm (VD: Kế toán trưởng)"
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950/90 border border-white/15 text-[10.5px] text-white placeholder-slate-500"
              />
              <div className="grid grid-cols-[1fr_auto] gap-1.5">
                <input
                  value={newChatId}
                  onChange={(e) => setNewChatId(e.target.value)}
                  placeholder="Mã chat_id..."
                  className="px-2.5 py-1.5 rounded-lg bg-slate-950/90 border border-white/15 text-[10.5px] text-white font-mono placeholder-slate-500"
                />
                <select
                  value={newRecipRole}
                  onChange={(e) => setNewRecipRole(e.target.value as RecipientRole)}
                  className="px-2 py-1.5 rounded-lg bg-slate-950/90 border border-white/15 text-[10px] text-white"
                >
                  <option value="chairman">Chủ tịch</option>
                  <option value="finance">Tài chính</option>
                  <option value="tech">Kỹ thuật</option>
                </select>
              </div>
              <button
                type="button"
                disabled={!newChatId.trim()}
                onClick={() =>
                  handleRecipientAction({
                    action: 'upsert',
                    chatId: newChatId,
                    name: newRecipName || 'Thành viên Zalo',
                    role: newRecipRole,
                    enabled: true,
                  })
                }
                className="w-full py-1.5 rounded-xl bg-white/10 hover:bg-cyan-400 hover:text-slate-950 text-white text-[10.5px] font-extrabold transition disabled:opacity-40"
              >
                + Thêm vào danh sách nhận
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 4: DELIVERY HISTORY & COMMANDS ==================== */}
      {subTab === 'HISTORY' && (
        <div className="space-y-2.5">
          {/* 2-Way Commands Cheat Sheet */}
          <div className="p-2.5 rounded-2xl bg-slate-950/80 border border-cyan-400/25 space-y-1.5 text-[10px]">
            <div className="font-extrabold text-cyan-300">💬 Lệnh 2 Chiều & Điều Khiển 3D Trên Zalo</div>
            <div className="grid grid-cols-2 gap-1 text-slate-300">
              <div><code className="text-cyan-300">/baocao [sáng|trưa|tối|tuần]</code></div>
              <div><code className="text-cyan-300">/doanhthu</code> · Tài chính & Nợ</div>
              <div><code className="text-cyan-300">/kho</code> · Tồn thấp & Top SKU</div>
              <div><code className="text-cyan-300">/donhang</code> · 5 đơn gần nhất</div>
              <div><code className="text-cyan-300">/crm</code> · Phễu & Khách nóng</div>
              <div><code className="text-cyan-300">/tang 1..4</code> · 60 AI Agents</div>
              <div><code className="text-amber-300">/giao @Role việc</code> · Chạy 3D</div>
              <div><code className="text-amber-300">/hop [chủ đề]</code> · Họp 3D</div>
            </div>
            <div className="text-slate-400 pt-0.5">
              ✨ Nhắn câu hỏi tự do (VD: <i>&ldquo;Hôm nay cần xử lý gì gấp?&rdquo;</i>) để Trợ lý AI trả lời trực tiếp.
            </div>
          </div>

          {/* Persistent Delivery Logs */}
          <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-extrabold text-white">
              <span>📜 Nhật Ký Gửi Bền Vững ({logs.length})</span>
              <span className="text-[9.5px] text-slate-400 font-normal">
                Sync: {botStatus.lastSyncedAt || '—'}
              </span>
            </div>

            {logs.length === 0 ? (
              <div className="text-[10.5px] text-slate-400 py-3 text-center">Chưa có lịch sử gửi tin.</div>
            ) : (
              <div className="space-y-1 max-h-[210px] overflow-y-auto pr-0.5">
                {logs.map((l) => (
                  <div
                    key={l.id}
                    className="px-2 py-1.5 rounded-xl bg-slate-950/75 border border-white/10 text-[10px] space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                          l.ok
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {l.type}
                      </span>
                      <span className="font-mono text-[9.5px] text-slate-400">
                        {l.time} {l.date ? `· ${l.date}` : ''}
                      </span>
                    </div>
                    <div className="text-slate-200 leading-snug">{l.detail}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`px-2.5 py-2 rounded-xl text-[10.5px] leading-snug flex items-start gap-1.5 ${
            feedback.kind === 'ok'
              ? 'bg-emerald-500/15 border border-emerald-400/35 text-emerald-200'
              : 'bg-rose-500/15 border border-rose-400/35 text-rose-200'
          }`}
        >
          {feedback.kind === 'ok' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}
    </div>
  );
};
