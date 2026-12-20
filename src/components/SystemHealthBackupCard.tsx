import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, Download, RefreshCw, Trash2, Upload } from 'lucide-react';
import { BACKEND_ORIGIN } from '../config/api';
import { getAuthHeaders } from '../services/authService';
import { useBusinessStore } from '../store/businessStore';
import { syncBusinessWithCloud } from '../services/cloudSync';

interface HealthServiceItem {
  id: string;
  name: string;
  status: 'OK' | 'WARN' | 'OFFLINE';
  detail: string;
}

interface HealthResponse {
  ok: boolean;
  uptimeSec?: number;
  storage?: { dataDir: string; tempCount: number; outputCount: number };
  services?: HealthServiceItem[];
}

export const SystemHealthBackupCard: React.FC = () => {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`${BACKEND_ORIGIN}/api/system/health`);
      const data = (await r.json()) as HealthResponse;
      if (data?.ok) setHealth(data);
    } catch {
      // backend offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  const handleExportBackup = async () => {
    setNotice(null);
    try {
      let backendBackup: Record<string, unknown> | null = null;
      try {
        const r = await fetch(`${BACKEND_ORIGIN}/api/backup/export`, {
          headers: { ...getAuthHeaders() },
        });
        const data = await r.json();
        if (data?.ok && data.backup) backendBackup = data.backup;
      } catch {
        // still allow local snapshot export even if backend offline
      }

      const biz = useBusinessStore.getState();
      const fullSnapshot = {
        version: '4.0',
        exportedAt: new Date().toISOString(),
        backend: backendBackup,
        clientBusinessState: {
          companyProfile: biz.companyProfile,
          products: biz.products,
          orders: biz.orders,
          customers: biz.customers,
          cashbook: biz.cashbook,
          staff: biz.staff,
          campaigns: biz.campaigns,
          marketingVideos: biz.marketingVideos,
          techTickets: biz.techTickets,
        },
      };

      const blob = new Blob([JSON.stringify(fullSnapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
      a.href = url;
      a.download = `claw3d-backup-${ts}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);

      setNotice({
        ok: true,
        text: `💾 Đã tải file Backup toàn công ty (${biz.staff.length} nhân sự · ${biz.products.length} SKU · ${biz.orders.length} đơn)!`,
      });
    } catch {
      setNotice({ ok: false, text: 'Lỗi xuất file Backup.' });
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNotice(null);
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);

      // 1. Restore Frontend Zustand Business Store (including 60 renamed staff & company name)
      const clientState = parsed.clientBusinessState || parsed;
      if (clientState && typeof clientState === 'object') {
        const patch: Record<string, unknown> = {};
        if (clientState.companyProfile) patch.companyProfile = clientState.companyProfile;
        if (Array.isArray(clientState.products) && clientState.products.length > 0) patch.products = clientState.products;
        if (Array.isArray(clientState.orders)) patch.orders = clientState.orders;
        if (Array.isArray(clientState.customers)) patch.customers = clientState.customers;
        if (Array.isArray(clientState.cashbook)) patch.cashbook = clientState.cashbook;
        if (Array.isArray(clientState.staff) && clientState.staff.length > 0) patch.staff = clientState.staff;
        if (Array.isArray(clientState.campaigns)) patch.campaigns = clientState.campaigns;
        if (Array.isArray(clientState.marketingVideos)) patch.marketingVideos = clientState.marketingVideos;
        if (Array.isArray(clientState.techTickets)) patch.techTickets = clientState.techTickets;
        if (Object.keys(patch).length > 0) {
          useBusinessStore.setState(patch);
        }
      }

      // 2. Restore Backend Persistent DB & Zalo Config
      const backendPart = parsed.backend || { db: clientState };
      const resp = await fetch(`${BACKEND_ORIGIN}/api/backup/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ backup: backendPart }),
      });
      const data = await resp.json().catch(() => ({ ok: false }));
      if (data?.ok) {
        void syncBusinessWithCloud(false);
        await loadHealth();
        setNotice({
          ok: true,
          text: '♻️ Khôi phục Backup thành công cả Trình duyệt lẫn Server 24/7!',
        });
      } else {
        setNotice({
          ok: true,
          text: `♻️ Đã khôi phục dữ liệu trên Trình duyệt (${data?.error || 'Server bỏ qua hoặc cần quyền Chủ tịch'}).`,
        });
      }
    } catch {
      setNotice({ ok: false, text: 'File Backup .JSON không hợp lệ hoặc bị hỏng.' });
    }
  };

  const handleCleanup = async () => {
    setNotice(null);
    try {
      const r = await fetch(`${BACKEND_ORIGIN}/api/system/cleanup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      });
      const data = await r.json();
      if (data?.ok) {
        await loadHealth();
        setNotice({
          ok: true,
          text: `🧹 Đã dọn ${data.removedTemp ?? 0} thư mục tạm & ${data.removedOutputs ?? 0} video cũ (Cron tự chạy 03:00 hằng đêm)!`,
        });
      } else {
        setNotice({ ok: false, text: data?.error || 'Không thể dọn rác.' });
      }
    } catch {
      setNotice({ ok: false, text: 'Không kết nối được Backend Cleanup API.' });
    }
  };

  return (
    <div className="p-3 rounded-xl bg-slate-900/90 border border-cyan-500/35 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-extrabold text-cyan-300 flex items-center gap-1.5 text-[11px]">
          <Activity className="w-3.5 h-3.5" />
          🩺 Sức Khỏe 5 Dịch Vụ 24/7 &amp; Sao Lưu / Khôi Phục 1-Click
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleExportBackup()}
            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-400 text-emerald-200 hover:text-slate-950 border border-emerald-400/40 text-[10.5px] font-extrabold flex items-center gap-1 transition"
          >
            <Download className="w-3 h-3" />
            Tải Backup (.JSON)
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-400 text-cyan-200 hover:text-slate-950 border border-cyan-400/40 text-[10.5px] font-extrabold flex items-center gap-1 transition"
          >
            <Upload className="w-3 h-3" />
            Khôi phục
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => void handleCleanup()}
            className="px-2 py-1 rounded-lg bg-white/10 hover:bg-amber-400 text-slate-200 hover:text-slate-950 text-[10.5px] font-bold flex items-center gap-1 transition"
            title="Xóa file tạm > 48h & giữ 30 video mới nhất (tự chạy 03:00 hằng đêm)"
          >
            <Trash2 className="w-3 h-3" />
            Dọn rác
          </button>
          <button
            type="button"
            onClick={() => void loadHealth()}
            disabled={loading}
            className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition"
            title="Kiểm tra lại 5 dịch vụ"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 5-Service Live Health Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
        {(health?.services || []).map((svc) => {
          const dotColor =
            svc.status === 'OK'
              ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
              : svc.status === 'WARN'
              ? 'bg-amber-400'
              : 'bg-rose-500';
          return (
            <div
              key={svc.id}
              className="px-2 py-1.5 rounded-lg bg-slate-950/85 border border-white/10 space-y-0.5"
              title={svc.detail}
            >
              <div className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
                <span className="text-[10.5px] font-bold text-white truncate">{svc.name}</span>
              </div>
              <div className="text-[9.5px] text-slate-400 truncate pl-3.5">{svc.detail}</div>
            </div>
          );
        })}
      </div>

      {health?.storage && (
        <div className="flex flex-wrap items-center justify-between text-[10px] text-slate-400 px-0.5">
          <span>
            Ổ đĩa lưu trữ: <b className="text-slate-200 font-mono">{health.storage.dataDir}</b>
          </span>
          <span>
            Auto-Cleanup <b className="text-cyan-300">03:00</b> · Temp: <b>{health.storage.tempCount}</b> · Video:{' '}
            <b>{health.storage.outputCount}</b>
          </span>
        </div>
      )}

      {notice && (
        <div
          className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold ${
            notice.ok
              ? 'bg-emerald-500/15 border border-emerald-400/35 text-emerald-300'
              : 'bg-rose-500/15 border border-rose-400/35 text-rose-300'
          }`}
        >
          {notice.text}
        </div>
      )}
    </div>
  );
};
