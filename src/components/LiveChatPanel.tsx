import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, MessageSquare, X } from 'lucide-react';
import { AGENTS, ZONES } from '../shared/officeData';
import { useOfficeStore } from '../store/officeStore';

type FilterType = 'ALL' | 'DIALOGUE' | 'ALERT' | 'CHAIRMAN';

export const LiveChatPanel: React.FC = () => {
  const showLiveChat = useOfficeStore((s) => s.showLiveChat);
  const toggleLiveChat = useOfficeStore((s) => s.toggleLiveChat);
  const openDailyReport = useOfficeStore((s) => s.openDailyReport);
  const officeChat = useOfficeStore((s) => s.officeChat);
  const hideOverlay = useOfficeStore(
    (s) => s.showBusinessOS || s.showKanban || s.showApprovals || s.showDailyReport || s.cleanMode
  );

  const [filter, setFilter] = useState<FilterType>('ALL');
  const [collapsed, setCollapsed] = useState(false);

  const roleColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const a of AGENTS) {
      map[a.id] = ZONES[a.zone]?.color ?? '#38bdf8';
    }
    map['Chairman'] = '#fbbf24';
    return map;
  }, []);

  if (!showLiveChat || hideOverlay) return null;

  const filtered = officeChat.filter((m) => {
    if (filter === 'ALL') return true;
    if (filter === 'DIALOGUE') return m.category === 'DIALOGUE';
    if (filter === 'ALERT') return m.category === 'ALERT' || m.category === 'SYSTEM';
    return m.category === 'CHAIRMAN';
  });

  if (collapsed) {
    return (
      <button
        onClick={() => setCollapsed(false)}
        className="animate-hud-in pointer-events-auto fixed top-[66px] left-3 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0B1120]/70 backdrop-blur-2xl border border-white/12 hover:border-cyan-400/50 text-slate-100 text-xs font-semibold shadow-xl transition"
        title="Mở rộng Live Office Chat"
      >
        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
        <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
        <span>Live Chat</span>
        {officeChat.length > 0 && (
          <span className="px-1.5 py-0.2 rounded-full bg-cyan-500/20 text-cyan-300 text-[10px] font-bold">
            {officeChat.length}
          </span>
        )}
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
      </button>
    );
  }

  return (
    <div className="animate-hud-in pointer-events-auto fixed top-[66px] left-3 w-[280px] max-w-[calc(100vw-1.5rem)] max-h-[38vh] bg-[#0B1120]/68 backdrop-blur-2xl border border-white/12 rounded-2xl shadow-2xl flex flex-col overflow-hidden z-20">
      {/* Header */}
      <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee] animate-pulse" />
          <span className="text-[11px] font-bold tracking-tight text-white">Live Office Chat</span>
          <span className="text-[10px] text-slate-400 font-mono">({filtered.length})</span>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => setCollapsed(true)}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
            title="Thu gọn thành thẻ nhỏ"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={toggleLiveChat}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
            title="Ẩn Live Chat"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Compact Segmented Filter */}
      <div className="px-2 py-1.5 border-b border-white/10">
        <div className="grid grid-cols-4 gap-0.5 p-0.5 rounded-xl bg-white/[0.04] border border-white/[0.06]">
          {(
            [
              ['ALL', 'Tất cả'],
              ['DIALOGUE', 'Thoại'],
              ['ALERT', 'Cảnh báo'],
              ['CHAIRMAN', 'Sếp'],
            ] as [FilterType, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`py-1 px-0.5 rounded-lg text-[10px] font-semibold text-center transition ${
                filter === k
                  ? 'bg-cyan-400 text-slate-950 font-bold shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Feed */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {filtered.length === 0 && (
          <div className="text-[11px] text-slate-500 text-center py-5">
            Chưa có hội thoại nào...
          </div>
        )}
        {filtered.map((m) => {
          const senderColor = roleColorMap[m.sender] ?? '#38bdf8';
          const targetColor = m.target ? roleColorMap[m.target] ?? '#94a3b8' : undefined;
          return (
            <div
              key={m.id}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] border transition leading-snug ${
                m.category === 'ALERT'
                  ? 'bg-rose-500/12 border-rose-500/30 text-rose-100'
                  : m.category === 'CHAIRMAN'
                  ? 'bg-amber-500/12 border-amber-400/30 text-amber-50'
                  : 'bg-white/[0.04] border-white/[0.08] text-slate-100 hover:bg-white/[0.08]'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] mb-0.5 gap-1.5">
                <div className="flex items-center gap-1 font-bold truncate">
                  <span style={{ color: senderColor }}>{m.sender}</span>
                  {m.target && (
                    <>
                      <span className="text-slate-500">→</span>
                      <span style={{ color: targetColor }}>{m.target}</span>
                    </>
                  )}
                </div>
                <span className="font-mono text-[9px] text-slate-400 shrink-0">{m.time}</span>
              </div>
              <div className="text-[11px] text-slate-200/95">{m.text}</div>
              {m.actionType === 'OPEN_DAILY_REPORT' && (
                <button
                  onClick={openDailyReport}
                  className="mt-1.5 w-full py-1 px-2 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 text-slate-950 text-[10px] font-extrabold transition"
                >
                  📊 Xem Báo Cáo & Tải Excel
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
