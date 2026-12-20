import React from 'react';
import { BellRing, Check, ShieldCheck, X } from 'lucide-react';
import { useOfficeStore } from '../store/officeStore';

const CATEGORY_BADGE: Record<string, { label: string; cls: string }> = {
  RESTOCK_BULK: { label: 'Nhập Lô Hàng', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  ADS_BUDGET: { label: 'Ngân Sách Ads', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
  DEEP_DISCOUNT: { label: 'Giảm Giá Sâu', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  PROD_DEPLOY: { label: 'Deploy Production', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' },
};

export const ApprovalsModal: React.FC = () => {
  const showApprovals = useOfficeStore((s) => s.showApprovals);
  const toggleApprovals = useOfficeStore((s) => s.toggleApprovals);
  const pendingApprovals = useOfficeStore((s) => s.pendingApprovals);
  const resolveApproval = useOfficeStore((s) => s.resolveApproval);

  if (!showApprovals) return null;

  return (
    <div className="pointer-events-auto fixed inset-0 bg-slate-950/65 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-slate-900/95 border border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between bg-slate-950/70">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-bold text-white">
                Cổng Phê Duyệt Chairman ({pendingApprovals.length})
              </h2>
              <p className="text-[11px] text-slate-400">
                Các đề xuất quan trọng do nhân sự Auto-Pilot tự phân tích & trình duyệt
              </p>
            </div>
          </div>
          <button
            onClick={toggleApprovals}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3">
          {pendingApprovals.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <BellRing className="w-8 h-8 text-slate-600 mx-auto" />
              <div className="text-xs text-slate-400">
                Hiện chưa có đề xuất nào chờ duyệt. Nhân sự đang tự xử lý các nghiệp vụ thường ngày!
              </div>
            </div>
          ) : (
            pendingApprovals.map((req) => {
              const badge = CATEGORY_BADGE[req.category] ?? {
                label: req.category,
                cls: 'bg-slate-700 text-slate-200 border-slate-600',
              };
              return (
                <div
                  key={req.id}
                  className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-cyan-400">{req.proposer}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500">{req.createdAt}</span>
                  </div>

                  <div>
                    <div className="text-xs font-bold text-white">{req.title}</div>
                    <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{req.description}</p>
                    {req.amount !== undefined && req.amount > 0 && (
                      <div className="text-xs font-bold text-amber-300 mt-1.5">
                        Ngân sách dự kiến: {req.amount.toLocaleString('vi-VN')} đ
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => resolveApproval(req.id, true)}
                      className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 transition"
                    >
                      <Check className="w-3.5 h-3.5" /> Đồng ý duyệt
                    </button>
                    <button
                      onClick={() => resolveApproval(req.id, false)}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white text-xs font-bold transition"
                    >
                      Từ chối
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
