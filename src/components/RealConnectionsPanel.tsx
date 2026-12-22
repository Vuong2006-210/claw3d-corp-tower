import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  Film,
  Landmark,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Zap,
} from 'lucide-react';
import { BACKEND_ORIGIN } from '../config/api';
import { syncBusinessWithCloud } from '../services/cloudSync';
import { fetchAuthStatus, getAuthHeaders, toggleAuthGate } from '../services/authService';
import { useMultiplayerStore } from '../store/multiplayerStore';
import { useOfficeStore } from '../store/officeStore';
import { RbacUsersPanel } from './RbacUsersPanel';
import { SystemHealthBackupCard } from './SystemHealthBackupCard';

interface DbStatusPayload {
  driver: string;
  supabaseConfigured: boolean;
  supabaseConnected: boolean;
  lastSupabaseSyncAt: string | null;
  counts: { products: number; orders: number; customers: number; cashbook: number; bankTransactions: number };
  bankConfig: {
    bankId: string;
    accountNo: string;
    accountName: string;
    webhookSecret: string;
    provider: string;
    webhookUrl: string;
  };
}

interface CalendarEventItem {
  id: string;
  title: string;
  eventDate: string;
  startTime: string;
  source: string;
}

interface CalendarStatusPayload {
  icsUrl: string;
  icsConfigured: boolean;
  lastIcsSyncAt: string | null;
  todayEvents: CalendarEventItem[];
}

interface VideoProviderItem {
  id: string;
  name: string;
  ready: boolean;
  tier: string;
}

export const RealConnectionsPanel: React.FC = () => {
  const [dbStatus, setDbStatus] = useState<DbStatusPayload | null>(null);
  const [calStatus, setCalStatus] = useState<CalendarStatusPayload | null>(null);
  const [videoProviders, setVideoProviders] = useState<VideoProviderItem[]>([]);

  const [bankId, setBankId] = useState('MB');
  const [accountNo, setAccountNo] = useState('0798431026');
  const [accountName, setAccountName] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [icsUrl, setIcsUrl] = useState('');
  const [newEvTime, setNewEvTime] = useState('14:30');
  const [newEvTitle, setNewEvTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [authLocked, setAuthLocked] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [showSupaForm, setShowSupaForm] = useState(false);
  const [supaUrl, setSupaUrl] = useState('');
  const [supaKey, setSupaKey] = useState('');

  const handleSaveSupabase = async () => {
    setSaving(true);
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/db/supabase-config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ url: supaUrl, key: supaKey }),
      });
      const data = await resp.json();
      if (resp.ok && data.ok) {
        setShowSupaForm(false);
        setSupaKey('');
        setMsg({ ok: true, text: '🟢 Đã kết nối & đồng bộ PostgreSQL Supabase Cloud thành công!' });
        await loadAll();
      } else {
        setMsg({
          ok: false,
          text: data.error || 'Chưa kết nối được Supabase (kiểm tra URL/Key và bảng claw3d_state).',
        });
      }
    } catch {
      setMsg({ ok: false, text: 'Lỗi kết nối Backend.' });
    } finally {
      setSaving(false);
    }
  };
  const players = useMultiplayerStore((s) => s.players);
  const voiceRoom = useMultiplayerStore((s) => s.voiceRoom);
  const setVoiceState = useMultiplayerStore((s) => s.setVoiceState);
  const setShowOnboarding = useMultiplayerStore((s) => s.setShowOnboarding);
  const ws = useOfficeStore((s) => s.ws);

  const loadAll = async () => {
    try {
      const [dbR, calR, vidR, authR] = await Promise.all([
        fetch(`${BACKEND_ORIGIN}/api/db/status`).then((r) => r.json()),
        fetch(`${BACKEND_ORIGIN}/api/calendar/status`).then((r) => r.json()),
        fetch(`${BACKEND_ORIGIN}/api/ai-video/providers`).then((r) => r.json()),
        fetchAuthStatus(),
      ]);
      if (authR?.ok) setAuthLocked(authR.authGateEnabled);
      if (dbR?.ok) {
        setDbStatus(dbR);
        setBankId(dbR.bankConfig?.bankId || 'MB');
        setAccountNo(dbR.bankConfig?.accountNo || '0798431026');
        setAccountName(dbR.bankConfig?.accountName || '');
        setWebhookSecret(dbR.bankConfig?.webhookSecret || '');
      }
      if (calR?.ok) {
        setCalStatus(calR);
        setIcsUrl(calR.icsUrl || '');
      }
      if (vidR?.ok && Array.isArray(vidR.providers)) {
        setVideoProviders(vidR.providers);
      }
    } catch {
      // backend offline
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleSaveBank = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/payments/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ bankId, accountNo, accountName, webhookSecret }),
      });
      const data = await resp.json();
      if (data.ok) {
        setMsg({ ok: true, text: '✅ Đã lưu tài khoản VietQR & khóa Webhook SePay!' });
        await loadAll();
      }
    } catch {
      setMsg({ ok: false, text: 'Không kết nối được Backend (:4000).' });
    } finally {
      setSaving(false);
    }
  };

  const handleSimulatePayment = async () => {
    setMsg(null);
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/payments/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await resp.json();
      if (data.ok) {
        setMsg({
          ok: true,
          text: `💸 Đã giả lập tiền về cho đơn ${data.order?.id} & bắn tin Ting-Ting về Bot Thảo Nhyw!`,
        });
        await syncBusinessWithCloud(false);
        await loadAll();
      } else {
        setMsg({ ok: false, text: data.error || 'Chưa có đơn chờ thanh toán. Hãy đặt thử 1 đơn ở /shop!' });
      }
    } catch {
      setMsg({ ok: false, text: 'Lỗi gọi API giả lập thanh toán.' });
    }
  };

  const handleSaveIcs = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/calendar/ics`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ icsUrl }),
      });
      const data = await resp.json();
      setMsg({
        ok: Boolean(data.ok),
        text: data.ok
          ? `📅 Đồng bộ Google Calendar thành công (${data.count ?? 0} sự kiện)!`
          : data.error || 'Lỗi đọc link iCal (.ics).',
      });
      await loadAll();
    } catch {
      setMsg({ ok: false, text: 'Lỗi kết nối Calendar API.' });
    } finally {
      setSaving(false);
    }
  };

  const handleAddEvent = async () => {
    if (!newEvTitle.trim()) return;
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/calendar/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newEvTitle, startTime: newEvTime }),
      });
      const data = await resp.json();
      if (data.ok) {
        setNewEvTitle('');
        setMsg({ ok: true, text: `⏰ Đã thêm lịch ${newEvTime} (Bot Thảo Nhyw sẽ tự nhắc trước 15p)!` });
        await loadAll();
      }
    } catch {
      setMsg({ ok: false, text: 'Không thêm được sự kiện.' });
    }
  };

  const handleDeleteEvent = async (id: string) => {
    await fetch(`${BACKEND_ORIGIN}/api/calendar/events/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await loadAll();
  };

  const handleForceCloudSync = async () => {
    setSaving(true);
    const ok = await syncBusinessWithCloud(false);
    await loadAll();
    setSaving(false);
    setMsg({
      ok,
      text: ok ? '🔄 Đã đồng bộ 2 chiều với Database Backend thành công!' : 'Chưa kết nối được Backend :4000.',
    });
  };

  return (
    <div className="pt-3 border-t border-slate-800/90 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] font-black text-emerald-300 flex items-center gap-1.5">
          🔌 KẾT NỐI VẬN HÀNH THẬT 24/7 (HƯỚNG B: DATABASE · /SHOP VIETQR · LỊCH · VIDEO AI)
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowOnboarding(true)}
            className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-400 text-amber-200 hover:text-slate-950 border border-amber-400/40 text-[10.5px] font-extrabold transition"
          >
            ✨ Onboarding 60s
          </button>
          <button
            type="button"
            onClick={() => {
              const nextRoom = voiceRoom ? null : 'MEETING';
              setVoiceState(nextRoom, Boolean(nextRoom));
              if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'VOICE_STATE', voiceRoom: nextRoom, screenSharing: false }));
              }
              setMsg({
                ok: true,
                text: nextRoom
                  ? `🎙️ Đã vào phòng thoại Multiplayer (${players.length} người đang online trong tòa nhà 3D)!`
                  : '🔇 Đã rời phòng thoại Multiplayer.',
              });
            }}
            className={`px-2.5 py-1 rounded-lg border text-[10.5px] font-extrabold transition ${
              voiceRoom
                ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                : 'bg-violet-500/20 border-violet-400/40 text-violet-200 hover:bg-violet-400 hover:text-slate-950'
            }`}
          >
            {voiceRoom ? `🎙️ Voice: ON (${players.length})` : `👥 Multiplayer (${players.length})`}
          </button>
          <button
            type="button"
            onClick={async () => {
              const resp = await fetch(`${BACKEND_ORIGIN}/api/omnichannel/simulate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  channel: 'facebook',
                  customerName: 'Anh Minh (FB)',
                  customerPhone: '0988776655',
                  text: 'Shop ơi báo giá gói CLAW-ENT và chốt đơn giúp mình nhé!',
                }),
              });
              const data = await resp.json();
              setMsg({
                ok: Boolean(data.ok),
                text: data.order
                  ? `🤖 @CS AI tự chốt đơn ${data.order.id} qua Facebook & gửi VietQR thành công!`
                  : '🤖 @CS AI đã tự động tư vấn sản phẩm thật từ kho!',
              });
            }}
            className="px-2.5 py-1 rounded-lg bg-pink-500/20 hover:bg-pink-400 text-pink-200 hover:text-slate-950 border border-pink-400/40 text-[10.5px] font-extrabold transition"
          >
            🤖 Test AI Chốt đơn
          </button>
          <button
            type="button"
            onClick={async () => {
              const res = await toggleAuthGate(!authLocked);
              if (res.ok) {
                setAuthLocked(Boolean(res.authGateEnabled));
                setMsg({
                  ok: true,
                  text: res.authGateEnabled
                    ? '🔐 Đã BẬT Khóa đăng nhập RBAC (Chủ tịch / Kế toán / Sales / Tech)!'
                    : '🔓 Đã TẮT Khóa đăng nhập RBAC (chế độ mở nhanh nội bộ).',
                });
              } else {
                setMsg({ ok: false, text: res.error || 'Cần đăng nhập tài khoản Chủ tịch để đổi khóa RBAC.' });
              }
            }}
            className={`px-2.5 py-1 rounded-lg border text-[10.5px] font-extrabold transition ${
              authLocked
                ? 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                : 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/20'
            }`}
          >
            {authLocked ? '🔐 Khóa RBAC: BẬT' : '🔓 Khóa RBAC: TẮT'}
          </button>
          <a
            href="/mobile"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-400 text-cyan-200 hover:text-slate-950 border border-cyan-400/40 text-[10.5px] font-extrabold transition"
          >
            📱 Mở Mobile PWA
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href="/shop"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-400 text-emerald-200 hover:text-slate-950 border border-emerald-400/40 text-[10.5px] font-extrabold transition"
          >
            🛒 Mở trang /shop
            <ExternalLink className="w-3 h-3" />
          </a>
          <button
            type="button"
            disabled={saving}
            onClick={handleForceCloudSync}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-cyan-200 text-[10.5px] font-bold transition"
          >
            <RefreshCw className={`w-3 h-3 ${saving ? 'animate-spin' : ''}`} />
            Đồng bộ DB
          </button>
        </div>
      </div>

      <SystemHealthBackupCard />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* 1. VietQR & SePay Banking Webhook */}
        <div className="p-3 rounded-xl bg-slate-900/90 border border-emerald-500/30 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-emerald-300 flex items-center gap-1.5 text-[11px]">
              <Landmark className="w-3.5 h-3.5" />
              Ngân Hàng VietQR & SePay
            </span>
            <button
              type="button"
              onClick={handleSimulatePayment}
              className="px-2 py-0.5 rounded-lg bg-amber-500/20 hover:bg-amber-400 text-amber-200 hover:text-slate-950 text-[10px] font-bold flex items-center gap-1 transition"
              title="Giả lập ngân hàng báo tiền về cho đơn đang chờ"
            >
              <Zap className="w-3 h-3" />
              Test tiền về
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <input
              value={bankId}
              onChange={(e) => setBankId(e.target.value)}
              placeholder="MB / VCB / TCB"
              className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white text-[11px] font-mono uppercase"
              title="Mã ngân hàng (MB, VCB, TCB, ACB, BIDV...)"
            />
            <input
              value={accountNo}
              onChange={(e) => setAccountNo(e.target.value)}
              placeholder="Số tài khoản"
              className="col-span-2 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white text-[11px] font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="Tên chủ TK (không dấu)"
              className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white text-[11px]"
            />
            <input
              type="password"
              value={webhookSecret}
              onChange={(e) => setWebhookSecret(e.target.value)}
              placeholder="SePay Apikey Secret"
              className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white text-[11px]"
            />
          </div>

          {dbStatus?.bankConfig?.webhookUrl && (
            <div className="flex items-center gap-1 bg-slate-950/90 border border-white/10 rounded-lg px-2 py-1">
              <span className="text-[9.5px] font-mono text-slate-400 truncate flex-1">
                Webhook: {dbStatus.bankConfig.webhookUrl}
              </span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(dbStatus.bankConfig.webhookUrl);
                  setMsg({ ok: true, text: '📋 Đã copy Webhook URL để dán vào SePay / Casso!' });
                }}
                className="text-cyan-300 hover:text-white p-0.5"
                title="Copy Webhook URL"
              >
                <Copy className="w-3 h-3" />
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveBank}
            className="w-full py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[11px] flex items-center justify-center gap-1 transition"
          >
            <Save className="w-3 h-3" />
            Lưu cấu hình VietQR
          </button>
        </div>

        {/* 2. Personal Calendar & Google Calendar ICS */}
        <div className="p-3 rounded-xl bg-slate-900/90 border border-cyan-500/30 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-cyan-300 flex items-center gap-1.5 text-[11px]">
              <Calendar className="w-3.5 h-3.5" />
              Lịch Google Calendar & Nhắc Zalo
            </span>
            <span className="text-[10px] text-slate-400">
              {calStatus?.todayEvents?.length ?? 0} việc hôm nay
            </span>
          </div>

          <div className="flex gap-1.5">
            <input
              value={icsUrl}
              onChange={(e) => setIcsUrl(e.target.value)}
              placeholder="Dán link iCal (.ics) Google Calendar..."
              className="flex-1 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white text-[10.5px]"
            />
            <button
              type="button"
              onClick={handleSaveIcs}
              className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-400 text-cyan-200 hover:text-slate-950 font-bold text-[10.5px] transition"
            >
              Sync
            </button>
          </div>

          <div className="flex gap-1.5">
            <input
              type="time"
              value={newEvTime}
              onChange={(e) => setNewEvTime(e.target.value)}
              className="w-20 px-1.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white text-[10.5px] font-mono"
            />
            <input
              value={newEvTitle}
              onChange={(e) => setNewEvTitle(e.target.value)}
              placeholder="Thêm lịch nhắc hôm nay..."
              className="flex-1 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white text-[10.5px]"
            />
            <button
              type="button"
              onClick={handleAddEvent}
              className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white"
              title="Thêm nhắc lịch (báo trước 15 phút qua Zalo)"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1 max-h-[64px] overflow-y-auto">
            {(calStatus?.todayEvents || []).slice(0, 4).map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-1 px-2 py-0.5 rounded bg-slate-950/80 text-[10px]"
              >
                <span className="truncate text-slate-200">
                  <b className="text-cyan-300 font-mono">{ev.startTime}</b> {ev.title}
                </span>
                {ev.source !== 'ICS' && (
                  <button
                    type="button"
                    onClick={() => handleDeleteEvent(ev.id)}
                    className="text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 3. Real Cloud DB (Supabase) + AI Video Providers */}
        <div className="p-3 rounded-xl bg-slate-900/90 border border-violet-500/30 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-violet-300 flex items-center gap-1.5 text-[11px]">
              <Database className="w-3.5 h-3.5" />
              Database 24/7 & Video AI
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                dbStatus?.supabaseConnected
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-cyan-500/20 text-cyan-200'
              }`}
            >
              {dbStatus?.supabaseConnected ? 'Supabase Cloud' : 'Backend Store'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1 text-center text-[10px]">
            <div className="p-1.5 rounded-lg bg-slate-950/80 border border-white/10">
              <div className="text-slate-400">Sản phẩm</div>
              <div className="font-mono font-black text-white">{dbStatus?.counts?.products ?? 0}</div>
            </div>
            <div className="p-1.5 rounded-lg bg-slate-950/80 border border-white/10">
              <div className="text-slate-400">Đơn DB</div>
              <div className="font-mono font-black text-emerald-300">{dbStatus?.counts?.orders ?? 0}</div>
            </div>
            <div className="p-1.5 rounded-lg bg-slate-950/80 border border-white/10">
              <div className="text-slate-400">GD Bank</div>
              <div className="font-mono font-black text-amber-300">{dbStatus?.counts?.bankTransactions ?? 0}</div>
            </div>
          </div>

          <div className="space-y-1 pt-1 border-t border-white/10">
            <div className="flex items-center justify-between gap-1">
              <div className="text-[10px] font-bold text-pink-300 flex items-center gap-1">
                <Film className="w-3 h-3" />
                AI Video Studio (@nocvuong06):
              </div>
              <button
                type="button"
                onClick={() => setShowSupaForm((v) => !v)}
                className="text-[9.5px] font-extrabold text-violet-300 hover:text-white underline"
              >
                {dbStatus?.supabaseConnected ? 'Đổi Supabase' : '+ Gắn Supabase DB'}
              </button>
            </div>
            {showSupaForm && (
              <div className="p-2 rounded-lg bg-slate-950/95 border border-violet-400/35 space-y-1.5">
                <input
                  value={supaUrl}
                  onChange={(e) => setSupaUrl(e.target.value)}
                  placeholder="https://xxxx.supabase.co"
                  className="w-full px-2 py-1 rounded bg-slate-900 border border-white/15 text-[10px] text-white font-mono"
                />
                <div className="flex gap-1">
                  <input
                    type="password"
                    value={supaKey}
                    onChange={(e) => setSupaKey(e.target.value)}
                    placeholder="SUPABASE_SERVICE_KEY"
                    className="flex-1 px-2 py-1 rounded bg-slate-900 border border-white/15 text-[10px] text-white font-mono"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveSupabase()}
                    className="px-2 py-1 rounded bg-violet-400 text-slate-950 font-black text-[10px]"
                  >
                    Kết nối
                  </button>
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-1">
              {videoProviders.map((vp) => (
                <span
                  key={vp.id}
                  className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold border ${
                    vp.ready
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                      : 'bg-slate-950 border-white/10 text-slate-500'
                  }`}
                >
                  {vp.ready ? '● ' : '○ '}
                  {vp.name.split(' ')[0]}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <RbacUsersPanel />

      {msg && (
        <div
          className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 ${
            msg.ok
              ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
              : 'bg-rose-500/15 border border-rose-500/40 text-rose-300'
          }`}
        >
          {msg.ok && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
          <span>{msg.text}</span>
        </div>
      )}
    </div>
  );
};
