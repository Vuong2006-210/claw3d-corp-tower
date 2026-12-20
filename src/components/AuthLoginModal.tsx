import React, { useState } from 'react';
import { KeyRound, Lock, ShieldCheck, Unlock, UserCheck } from 'lucide-react';
import { AuthUser, loginWithPassword } from '../services/authService';

interface AuthLoginModalProps {
  onSuccess: (user: AuthUser) => void;
  canDismiss?: boolean;
  onClose?: () => void;
}

const DEMO_ACCOUNTS = [
  { label: 'Chủ tịch', user: 'chairman', pass: 'claw3d2026', badge: 'Toàn quyền' },
  { label: 'Kế toán', user: 'finance', pass: 'finance2026', badge: 'Tài chính' },
  { label: 'Sales & Kho', user: 'sales', pass: 'sales2026', badge: 'POS/CRM' },
  { label: 'Kỹ thuật', user: 'tech', pass: 'tech2026', badge: 'LabOps' },
];

export const AuthLoginModal: React.FC<AuthLoginModalProps> = ({ onSuccess, canDismiss = false, onClose }) => {
  const [username, setUsername] = useState('chairman');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await loginWithPassword(username, password);
    setLoading(false);
    if (res.ok && res.user) {
      onSuccess(res.user);
    } else {
      setError(res.error || 'Đăng nhập thất bại.');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-[#050914]/90 backdrop-blur-2xl flex items-center justify-center p-4">
      <div className="max-w-md w-full rounded-3xl bg-slate-950/95 border border-cyan-400/35 p-6 space-y-5 shadow-[0_28px_80px_rgba(0,0,0,0.8)]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/25">
              <ShieldCheck className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <h2 className="text-base font-black text-white">CLAW3D CORP TOWER — RBAC</h2>
              <p className="text-xs text-slate-400">Xác thực quyền truy cập hệ thống quản trị 24/7</p>
            </div>
          </div>
          {canDismiss && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-xs text-slate-400 hover:text-white font-bold px-2 py-1"
            >
              Đóng
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-cyan-400" />
              Tên đăng nhập
            </label>
            <input
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="chairman / finance / sales / tech"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/15 text-sm text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              Mật khẩu
            </label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu tài khoản..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/15 text-sm text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 text-sm font-black shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            {loading ? <Lock className="w-4 h-4 animate-pulse" /> : <Unlock className="w-4 h-4" />}
            {loading ? 'Đang xác thực...' : 'Đăng nhập vào CLAW3D HQ'}
          </button>
        </form>

        {/* Quick Fill Role Chips */}
        <div className="pt-3 border-t border-white/10 space-y-2">
          <div className="text-[10.5px] text-slate-400 font-semibold">
            Chọn nhanh tài khoản theo phân quyền (có thể đổi mật khẩu trong Hồ sơ Công ty):
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.user}
                type="button"
                onClick={() => {
                  setUsername(acc.user);
                  setPassword(acc.pass);
                }}
                className="p-2 rounded-xl bg-white/[0.04] hover:bg-cyan-500/15 border border-white/10 hover:border-cyan-400/40 text-left transition"
              >
                <div className="text-[11px] font-extrabold text-white">{acc.label}</div>
                <div className="text-[9.5px] text-cyan-300 font-mono">
                  {acc.user} · {acc.badge}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
