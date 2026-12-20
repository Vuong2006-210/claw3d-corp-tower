import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  BellRing,
  Bot,
  Box,
  Building2,
  CheckCircle2,
  ExternalLink,
  Film,
  LogOut,
  Package,
  Send,
  ShieldCheck,
  ShoppingBag,
  Users,
  Zap,
} from 'lucide-react';
import { AGENTS } from '../shared/officeData';
import { useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';
import { buildDailyReportSummary, exportDailyReportToExcel } from '../utils/exportDailyExcel';
import { BACKEND_ORIGIN, toAbsoluteBackendUrl } from '../config/api';
import { AuthUser, getAuthHeaders, setAuthToken } from '../services/authService';
import { ZaloDailyBotTab } from './ZaloDailyBotTab';

type MobileTab = 'KPI' | 'ORDERS' | 'AGENTS' | 'ZALO' | 'STOCK';

interface MobileExecutiveAppProps {
  currentUser: AuthUser | null;
  onSwitchTo3D: () => void;
  onLogout: () => void;
  onOpenLogin: () => void;
}

const fmtVnd = (n: number) => {
  if (Math.abs(n) >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)} tỷ đ`;
  if (Math.abs(n) >= 1_000_000) return `${Math.round(n / 1_000_000).toLocaleString('vi-VN')} tr đ`;
  return `${Math.round(n).toLocaleString('vi-VN')} đ`;
};

export const MobileExecutiveApp: React.FC<MobileExecutiveAppProps> = ({
  currentUser,
  onSwitchTo3D,
  onLogout,
  onOpenLogin,
}) => {
  const [tab, setTab] = useState<MobileTab>('KPI');
  const [selectedRole, setSelectedRole] = useState<string>('@CTO');
  const [taskText, setTaskText] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [pushEnabled, setPushEnabled] = useState<boolean>(() => {
    try {
      return typeof Notification !== 'undefined' && Notification.permission === 'granted';
    } catch {
      return false;
    }
  });
  const [pendingVideo, setPendingVideo] = useState<{
    jobId: string;
    title: string;
    videoUrl?: string | null;
    status: string;
  } | null>(null);
  const lastSeenOrderIdRef = useRef<string | null>(null);

  const handleTogglePushAlerts = async () => {
    if (typeof Notification === 'undefined') {
      showToast('⚠️ Trình duyệt không hỗ trợ Web Push Notification.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      setPushEnabled(true);
      showToast('🔔 Đã bật Thông báo Đẩy trực tiếp cho đơn mới & cảnh báo!');
      try {
        new Notification('CLAW3D Executive Alerts Đã Bật', {
          body: 'Bạn sẽ nhận thông báo ngay khi có đơn hàng /shop mới hoặc video chờ duyệt.',
          icon: '/icon-claw3d.svg',
        });
      } catch {
        // ignore mobile SW-only notification restriction
      }
    } else {
      setPushEnabled(false);
      showToast('⚠️ Bạn đã chặn quyền thông báo trên trình duyệt.');
    }
  };

  useEffect(() => {
    let active = true;
    const pollAlerts = async () => {
      try {
        const resp = await fetch(`${BACKEND_ORIGIN}/api/mobile/alerts`);
        const data = (await resp.json()) as {
          ok?: boolean;
          latestOrderId?: string | null;
          recentOrders?: { id: string; customerName: string; total: number }[];
          pendingVideo?: { jobId: string; title: string; videoUrl?: string | null; status: string } | null;
        };
        if (!active || !data?.ok) return;
        setPendingVideo(data.pendingVideo || null);
        if (data.latestOrderId) {
          if (lastSeenOrderIdRef.current && lastSeenOrderIdRef.current !== data.latestOrderId) {
            const top = data.recentOrders?.[0];
            if (pushEnabled && typeof Notification !== 'undefined' && Notification.permission === 'granted' && top) {
              try {
                new Notification(`🛒 Đơn mới ${top.id} — ${fmtVnd(top.total)}`, {
                  body: `Khách hàng: ${top.customerName} vừa đặt đơn trên /shop!`,
                  icon: '/icon-claw3d.svg',
                });
              } catch {
                // ignore
              }
            }
            if (top) showToast(`🔔 Đơn mới ${top.id}: ${top.customerName} (${fmtVnd(top.total)})`);
          }
          lastSeenOrderIdRef.current = data.latestOrderId;
        }
      } catch {
        // ignore transient offline
      }
    };
    void pollAlerts();
    const timer = window.setInterval(pollAlerts, 15_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [pushEnabled]);

  const handleApproveVideoMobile = async () => {
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/ai-video/pro-scheduler/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ note: 'Duyệt từ Mobile Executive PWA' }),
      });
      const data = await resp.json();
      if (resp.ok && data?.ok) {
        setPendingVideo(data.pendingApproval || null);
        showToast('✅ Đã duyệt đăng Video AI và báo Bot Zalo!');
      } else {
        showToast(`⚠️ ${data?.error || 'Không duyệt được video.'}`);
      }
    } catch {
      showToast('⚠️ Lỗi kết nối máy chủ.');
    }
  };

  const orders = useBusinessStore((s) => s.orders);
  const products = useBusinessStore((s) => s.products);
  const cashbook = useBusinessStore((s) => s.cashbook);
  const restockProduct = useBusinessStore((s) => s.restockProduct);
  const assignTaskToAgent = useOfficeStore((s) => s.assignTaskToAgent);

  const summary = useMemo(
    () => buildDailyReportSummary(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orders, products, cashbook]
  );

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  };

  const handleAssignMobile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskText.trim()) return;
    assignTaskToAgent(selectedRole as (typeof AGENTS)[number]['id'], taskText.trim(), 'P1');
    try {
      await fetch(`${BACKEND_ORIGIN.replace(':4000', ':3001')}/api/remote-command`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'assign', role: selectedRole, title: taskText.trim(), priority: 'P1' }),
      });
    } catch {
      // local store already updated
    }
    showToast(`✅ Đã giao việc cho ${selectedRole}: ${taskText.trim()}`);
    setTaskText('');
  };

  const handleSimulatePay = async (orderId: string) => {
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/payments/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId }),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string };
      if (data.ok) showToast(`💸 Đã xác nhận thanh toán ${orderId} & bắn Zalo!`);
      else showToast(`⚠️ ${data.error || 'Không xác nhận được.'}`);
    } catch {
      showToast('⚠️ Backend :4000 chưa sẵn sàng.');
    }
  };

  return (
    <div className="h-screen w-screen bg-[#070C18] text-slate-100 flex flex-col overflow-hidden">
      {/* Sticky Mobile Topbar */}
      <header className="shrink-0 px-4 py-3 bg-[#0B1120]/95 backdrop-blur-xl border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center font-black text-xs text-slate-950 shrink-0">
            3D
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black text-white truncate">{summary.companyName}</div>
            <div className="text-[10px] text-cyan-300 truncate">
              Mobile Executive OS · {summary.kpis.activeStaffCount} AI Agents
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleTogglePushAlerts()}
            className={`p-1.5 rounded-xl border transition ${
              pushEnabled
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                : 'bg-white/10 border-white/15 text-amber-300'
            }`}
            title={pushEnabled ? 'Thông báo Đẩy đang BẬT' : 'Bật Thông báo Đẩy đơn mới'}
          >
            {pushEnabled ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onSwitchTo3D}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-cyan-400/15 border border-cyan-400/35 text-cyan-200 text-[10.5px] font-extrabold"
          >
            <Building2 className="w-3.5 h-3.5" />
            3D
          </button>
          {currentUser ? (
            <button
              type="button"
              onClick={() => {
                setAuthToken('');
                onLogout();
              }}
              className="p-1.5 rounded-xl bg-white/10 text-slate-300"
              title={`Đăng xuất (${currentUser.displayName})`}
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              className="p-1.5 rounded-xl bg-white/10 text-cyan-300"
              title="Đăng nhập RBAC"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </header>

      {toast && (
        <div className="mx-3 mt-2 px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Scrollable Main Content */}
      <main className="flex-1 overflow-y-auto p-3.5 space-y-3 pb-20">
        {tab === 'KPI' && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-2xl bg-slate-900/90 border border-emerald-400/25">
                <div className="text-[10.5px] text-slate-400">Doanh thu hôm nay</div>
                <div className="text-base font-black text-emerald-400 font-mono mt-0.5">
                  {fmtVnd(summary.kpis.totalRevenue)}
                </div>
                <div className="text-[10px] text-slate-400 mt-1">
                  Lãi: <b className="text-white">{fmtVnd(summary.kpis.netProfit)}</b>
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-900/90 border border-cyan-400/25">
                <div className="text-[10.5px] text-slate-400">Đơn hàng & CRM</div>
                <div className="text-base font-black text-cyan-300 font-mono mt-0.5">
                  {summary.kpis.totalOrders} đơn
                </div>
                <div className="text-[10px] text-slate-400 mt-1">
                  Công nợ: <b className="text-amber-300">{fmtVnd(summary.kpis.outstandingDebt)}</b>
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-900/90 border border-amber-400/25">
                <div className="text-[10.5px] text-slate-400">Tiến độ 4 Tầng</div>
                <div className="text-base font-black text-amber-300 font-mono mt-0.5">
                  {summary.kpis.tasksDone}/{summary.kpis.tasksTotal}
                </div>
                <div className="text-[10px] text-slate-400 mt-1">
                  60 AI Agents · 15 Phòng
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-900/90 border border-pink-400/25">
                <div className="text-[10.5px] text-slate-400">Video AI @nocvuong06</div>
                <div className="text-base font-black text-pink-300 font-mono mt-0.5">
                  {summary.kpis.videosProduced} video
                </div>
                <div className="text-[10px] text-slate-400 mt-1">
                  Uptime: <b className="text-emerald-300">{summary.kpis.uptimePct}%</b>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <a
                href="/shop"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-2xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-xs font-extrabold"
              >
                <ShoppingBag className="w-4 h-4" />
                Mở /shop
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => {
                  const r = exportDailyReportToExcel();
                  showToast(`📊 Đã tải ${r.fileName}`);
                }}
                className="py-2.5 rounded-2xl bg-cyan-500/20 border border-cyan-400/35 text-cyan-200 text-xs font-extrabold"
              >
                📊 Tải Excel (.xlsx)
              </button>
            </div>

            {pendingVideo && pendingVideo.status !== 'APPROVED' && (
              <div className="p-3 rounded-2xl bg-gradient-to-r from-fuchsia-950/75 to-indigo-950/75 border border-fuchsia-400/40 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-black text-fuchsia-200 flex items-center gap-1">
                    <Film className="w-3.5 h-3.5 shrink-0" />
                    Video AI Chờ Duyệt Đăng
                  </div>
                  <div className="text-[10.5px] text-slate-200 truncate">{pendingVideo.title}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {pendingVideo.videoUrl && (
                    <a
                      href={toAbsoluteBackendUrl(pendingVideo.videoUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2 py-1 rounded-lg bg-white/15 text-cyan-200 text-[10px] font-bold"
                    >
                      Xem
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleApproveVideoMobile()}
                    className="px-2.5 py-1 rounded-lg bg-emerald-400 text-slate-950 text-[10.5px] font-black"
                  >
                    ✅ Duyệt
                  </button>
                </div>
              </div>
            )}

            <div className="p-3 rounded-2xl bg-slate-900/80 border border-white/10 space-y-2">
              <div className="text-xs font-extrabold text-white">⚡ Hoạt động mới nhất (60 AI Agents)</div>
              {summary.workRows.slice(0, 6).map((w) => (
                <div
                  key={w.code + w.stt}
                  className="p-2 rounded-xl bg-slate-950/80 border border-white/10 text-[11px] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-cyan-300">{w.role}</span>{' '}
                    <span className="text-slate-200">{w.content}</span>
                  </div>
                  <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-white/10 text-slate-300 shrink-0">
                    {w.status}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'ORDERS' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-white">🧾 Đơn hàng POS & /shop ({orders.length})</h2>
              <a
                href="/shop"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-cyan-300 font-bold flex items-center gap-1"
              >
                Trang /shop <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            {orders.slice(0, 15).map((o) => (
              <div
                key={o.id}
                className="p-3 rounded-2xl bg-slate-900/85 border border-white/10 space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-black text-cyan-300">{o.id}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      o.debt <= 0
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {o.debt <= 0 ? 'Đã thanh toán' : `Còn nợ ${fmtVnd(o.debt)}`}
                  </span>
                </div>
                <div className="font-bold text-white">{o.customerName}</div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Tổng: <b className="text-emerald-300 font-mono">{fmtVnd(o.total)}</b></span>
                  <span>{o.shippingStatus}</span>
                </div>
                {o.debt > 0 && (
                  <button
                    type="button"
                    onClick={() => handleSimulatePay(o.id)}
                    className="w-full py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-[11px] font-extrabold flex items-center justify-center gap-1"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Xác nhận tiền về VietQR
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === 'AGENTS' && (
          <div className="space-y-3">
            <form
              onSubmit={handleAssignMobile}
              className="p-3 rounded-2xl bg-slate-900/90 border border-cyan-400/30 space-y-2.5"
            >
              <div className="text-xs font-black text-cyan-300">🎯 Giao việc nhanh vào Văn phòng 3D</div>
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-white"
              >
                {AGENTS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.id} — {a.title}
                  </option>
                ))}
              </select>
              <div className="flex gap-1.5">
                <input
                  value={taskText}
                  onChange={(e) => setTaskText(e.target.value)}
                  placeholder="Nhập chỉ đạo cho nhân sự AI..."
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-white"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  Giao
                </button>
              </div>
            </form>

            <div className="grid grid-cols-2 gap-2">
              {AGENTS.slice(0, 16).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedRole(a.id)}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    selectedRole === a.id
                      ? 'bg-cyan-500/20 border-cyan-400 text-white'
                      : 'bg-slate-900/75 border-white/10 text-slate-300'
                  }`}
                >
                  <div className="text-xs font-extrabold">{a.id}</div>
                  <div className="text-[10px] text-slate-400 truncate">{a.title}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'ZALO' && <ZaloDailyBotTab active={tab === 'ZALO'} />}

        {tab === 'STOCK' && (
          <div className="space-y-2.5">
            <h2 className="text-sm font-black text-white">📦 Kho hàng ({products.length} SKU)</h2>
            {products.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-2xl bg-slate-900/85 border border-white/10 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-mono text-[10px] text-cyan-300">{p.sku}</div>
                  <div className="font-bold text-white truncate">{p.name}</div>
                  <div className="text-emerald-300 font-mono text-[11px]">{fmtVnd(p.price)}</div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      p.stock <= 4
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    Tồn: {p.stock}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      restockProduct(p.id, 10);
                      showToast(`📦 Đã nhập thêm +10 ${p.sku}!`);
                    }}
                    className="px-2 py-1 rounded-lg bg-white/10 text-[10px] font-bold text-cyan-200"
                  >
                    +10 Kho
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Bottom Tab Bar */}
      <nav className="fixed bottom-0 inset-x-0 bg-[#0B1120]/95 backdrop-blur-2xl border-t border-white/10 grid grid-cols-5 py-2 px-1 z-30">
        {(
          [
            { id: 'KPI', label: 'KPI', icon: BarChart3 },
            { id: 'ORDERS', label: 'Đơn', icon: Package },
            { id: 'AGENTS', label: '60 AI', icon: Users },
            { id: 'ZALO', label: 'Zalo', icon: Bot },
            { id: 'STOCK', label: 'Kho', icon: Box },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-0.5 py-1 rounded-xl transition ${
                active ? 'text-cyan-300 font-black' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px]">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
