import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, RefreshCw, ShieldCheck, UserPlus } from 'lucide-react';
import { BACKEND_ORIGIN } from '../config/api';
import { getAuthHeaders } from '../services/authService';

interface RbacUserRow {
  id: string;
  username: string;
  displayName: string;
  role: 'chairman' | 'finance' | 'sales' | 'tech';
  active: boolean;
}

const ROLE_LABELS: Record<RbacUserRow['role'], string> = {
  chairman: '👑 Chủ tịch (Toàn quyền)',
  finance: '💰 Kế toán (Tài chính)',
  sales: '🛒 Sales & CRM',
  tech: '⚙️ Kỹ thuật (LabOps)',
};

export const RbacUsersPanel: React.FC = () => {
  const [users, setUsers] = useState<RbacUserRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState('chairman');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<RbacUserRow['role']>('chairman');
  const [password, setPassword] = useState('');
  const [active, setActive] = useState(true);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`${BACKEND_ORIGIN}/api/auth/users`, {
        headers: { ...getAuthHeaders() },
      });
      const data = await r.json();
      if (data?.ok && Array.isArray(data.users)) {
        setUsers(data.users);
      } else if (data?.error) {
        setNotice({ ok: false, text: data.error });
      }
    } catch {
      // backend offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) void loadUsers();
  }, [open, loadUsers]);

  const handleSaveUser = async () => {
    if (!username.trim()) return;
    setNotice(null);
    try {
      const r = await fetch(`${BACKEND_ORIGIN}/api/auth/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          username: username.trim(),
          displayName: displayName.trim() || undefined,
          role,
          password: password.trim() || undefined,
          active,
        }),
      });
      const data = await r.json();
      if (data?.ok) {
        if (Array.isArray(data.users)) setUsers(data.users);
        setPassword('');
        setNotice({
          ok: true,
          text: `✅ Đã lưu tài khoản "${data.user?.username}" (${ROLE_LABELS[data.user?.role as RbacUserRow['role']] || data.user?.role})!`,
        });
      } else {
        setNotice({ ok: false, text: data?.error || 'Không lưu được tài khoản (cần quyền Chủ tịch).' });
      }
    } catch {
      setNotice({ ok: false, text: 'Lỗi kết nối API phân quyền RBAC.' });
    }
  };

  return (
    <div className="p-3 rounded-xl bg-slate-900/90 border border-indigo-500/35 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-extrabold text-indigo-300 flex items-center gap-1.5 text-[11px]">
          <ShieldCheck className="w-3.5 h-3.5" />
          🔐 Quản Lý Tài Khoản &amp; Đổi Mật Khẩu RBAC (Chủ tịch / Kế toán / Sales / Tech)
        </span>
        <div className="flex items-center gap-1.5">
          {open && (
            <button
              type="button"
              onClick={() => void loadUsers()}
              className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-[10px] font-bold flex items-center gap-1"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              Tải lại
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="px-2.5 py-0.5 rounded-lg bg-indigo-500/25 hover:bg-indigo-400 text-indigo-200 hover:text-slate-950 border border-indigo-400/40 text-[10.5px] font-extrabold transition"
          >
            {open ? 'Thu gọn' : 'Quản lý tài khoản'}
          </button>
        </div>
      </div>

      {open && (
        <div className="space-y-2.5 pt-1 border-t border-white/10">
          {users.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
              {users.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    setUsername(u.username);
                    setDisplayName(u.displayName);
                    setRole(u.role);
                    setActive(u.active);
                    setPassword('');
                  }}
                  className={`text-left p-2 rounded-lg border transition ${
                    username === u.username
                      ? 'bg-indigo-500/20 border-indigo-400/60'
                      : 'bg-slate-950/80 border-white/10 hover:border-indigo-400/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono font-bold text-white text-[11px]">@{u.username}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                        u.active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {u.active ? 'Hoạt động' : 'Đã khóa'}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-300 truncate">{u.displayName}</div>
                  <div className="text-[9.5px] text-indigo-300 font-semibold">{ROLE_LABELS[u.role] || u.role}</div>
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center">
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username (vd: finance)"
              className="sm:col-span-2 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-[11px] font-mono"
            />
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Tên hiển thị..."
              className="sm:col-span-3 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-[11px]"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as RbacUserRow['role'])}
              className="sm:col-span-2 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-indigo-200 text-[11px]"
            >
              <option value="chairman">Chủ tịch</option>
              <option value="finance">Kế toán</option>
              <option value="sales">Sales &amp; CRM</option>
              <option value="tech">Kỹ thuật</option>
            </select>
            <div className="sm:col-span-3 relative">
              <KeyRound className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mật khẩu mới (≥4 ký tự)"
                className="w-full pl-6 pr-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-[11px]"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleSaveUser()}
              className="sm:col-span-2 py-1.5 px-2.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-extrabold text-[11px] flex items-center justify-center gap-1 transition"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Lưu / Đổi MK
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-[10.5px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="accent-indigo-400"
            />
            Cho phép tài khoản <b className="text-white font-mono">@{username || '...'}</b> đăng nhập (bỏ tick để khóa tài khoản)
          </label>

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
      )}
    </div>
  );
};
