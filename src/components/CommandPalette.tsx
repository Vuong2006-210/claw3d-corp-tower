import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Command,
  FileSpreadsheet,
  Film,
  MapPin,
  Search,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { AGENTS, ZONES, ZoneId } from '../shared/officeData';
import { BusinessModuleKey, useOfficeStore } from '../store/officeStore';

interface PaletteAction {
  id: string;
  group: 'TAB' | 'ACTION' | 'ZONE' | 'AGENT';
  label: string;
  sub: string;
  keywords: string;
  run: () => void;
}

const OS_TABS: { key: BusinessModuleKey; label: string; sub: string }[] = [
  { key: 'SALES', label: '1. Bán Hàng & Kho (POS)', sub: 'Đơn hàng, VietQR, Voucher, Kho 3D' },
  { key: 'CRM', label: '2. Khách Hàng CRM', sub: 'Pipeline chốt đơn & Hộp thư đa kênh' },
  { key: 'MARKETING', label: '3. Marketing & AI Video Studio', sub: 'Tạo 1 Video AI hoàn chỉnh .MP4' },
  { key: 'FINANCE', label: '4. Tiền & Báo Cáo', sub: 'Thu chi, Công nợ & Lợi nhuận' },
  { key: 'HR', label: '5. Nhân Sự & Giao Việc', sub: '60 AI Agents · 4 Tầng, Kanban 1-Click' },
  { key: 'TECH', label: '6. Kĩ Thuật & LabOps', sub: 'Giám sát phần cứng thật & Server' },
];

export const CommandPalette: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const openBusinessOS = useOfficeStore((s) => s.openBusinessOS);
  const selectAgent = useOfficeStore((s) => s.selectAgent);
  const setFocusZone = useOfficeStore((s) => s.setFocusZone);
  const sendCommand = useOfficeStore((s) => s.sendCommand);
  const openDailyReport = useOfficeStore((s) => s.openDailyReport);
  const toggleAutoPilot = useOfficeStore((s) => s.toggleAutoPilot);
  const autoPilotEnabled = useOfficeStore((s) => s.autoPilotEnabled);
  const graphicsQuality = useOfficeStore((s) => s.graphicsQuality);
  const cycleGraphicsQuality = useOfficeStore((s) => s.cycleGraphicsQuality);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
        setQuery('');
        setActiveIdx(0);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    const onCustomOpen = () => {
      setOpen(true);
      setQuery('');
      setActiveIdx(0);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('claw3d-open-palette', onCustomOpen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('claw3d-open-palette', onCustomOpen);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const actions = useMemo<PaletteAction[]>(() => {
    const list: PaletteAction[] = [];

    for (const t of OS_TABS) {
      list.push({
        id: `tab-${t.key}`,
        group: 'TAB',
        label: `Mở Tab ${t.label}`,
        sub: t.sub,
        keywords: `${t.key} ${t.label} ${t.sub} os modal`,
        run: () => openBusinessOS(t.key),
      });
    }

    list.push(
      {
        id: 'act-standup',
        group: 'ACTION',
        label: 'Triệu tập họp toàn công ty (/standup)',
        sub: 'Tập hợp nhân sự về Phòng Họp Trung Tâm',
        keywords: 'standup hop meeting trieu tap',
        run: () => sendCommand('/standup'),
      },
      {
        id: 'act-autopilot',
        group: 'ACTION',
        label: autoPilotEnabled ? 'Tạm dừng Auto-Pilot 60 AI Agents' : 'Bật Auto-Pilot 60 AI Agents tự chủ',
        sub: 'Điều khiển nhịp tự vận hành văn phòng 3D',
        keywords: 'autopilot tu dong pause start',
        run: () => toggleAutoPilot(),
      },
      {
        id: 'act-graphics',
        group: 'ACTION',
        label: `Chuyển chế độ đồ họa 3D (Hiện tại: ${graphicsQuality})`,
        sub: 'Tiết kiệm pin 60 FPS / Cân bằng / Siêu nét',
        keywords: 'fps do hoa graphics eco balanced ultra 3d',
        run: () => cycleGraphicsQuality(),
      },
      {
        id: 'act-daily-report',
        group: 'ACTION',
        label: 'Mở Tổng hợp Báo cáo Cuối ngày & Xuất Excel',
        sub: '4-Sheet Excel chuyên nghiệp & KPI trong ngày',
        keywords: 'excel bao cao ngay report daily',
        run: () => openDailyReport(),
      }
    );

    (Object.keys(ZONES) as ZoneId[]).forEach((zId) => {
      const z = ZONES[zId];
      list.push({
        id: `zone-${zId}`,
        group: 'ZONE',
        label: `Di chuyển camera tới ${z.name}`,
        sub: zId,
        keywords: `zone phong ${z.name} ${zId}`,
        run: () => setFocusZone(zId),
      });
    });

    for (const a of AGENTS) {
      list.push({
        id: `agent-${a.id}`,
        group: 'AGENT',
        label: `${a.id} — ${a.title}`,
        sub: `Khu vực ${a.zone} · Xem màn hình & trò chuyện`,
        keywords: `${a.id} ${a.title} ${a.zone} nhan su`,
        run: () => selectAgent(a.id),
      });
    }

    return list;
  }, [
    autoPilotEnabled,
    cycleGraphicsQuality,
    graphicsQuality,
    openBusinessOS,
    openDailyReport,
    selectAgent,
    sendCommand,
    setFocusZone,
    toggleAutoPilot,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions.slice(0, 14);
    return actions
      .filter((a) => `${a.label} ${a.sub} ${a.keywords}`.toLowerCase().includes(q))
      .slice(0, 14);
  }, [actions, query]);

  if (!open) return null;

  const runItem = (item: PaletteAction | undefined) => {
    if (!item) return;
    setOpen(false);
    item.run();
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-md flex items-start justify-center pt-[12vh] px-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-[#0B1120]/95 border border-white/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10">
          <Search className="w-4 h-4 text-cyan-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                runItem(filtered[activeIdx]);
              }
            }}
            placeholder="Tìm nhanh nhân sự @Role, 6 Tab OS, phòng 3D hoặc lệnh..."
            className="flex-1 bg-transparent text-sm text-white placeholder-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Không tìm thấy mục phù hợp với &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = idx === activeIdx;
              const Icon =
                item.group === 'TAB'
                  ? item.id.includes('MARKETING')
                    ? Film
                    : Building2
                  : item.group === 'ACTION'
                  ? item.id.includes('report')
                    ? FileSpreadsheet
                    : Zap
                  : item.group === 'ZONE'
                  ? MapPin
                  : Users;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => runItem(item)}
                  className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition ${
                    isSelected
                      ? 'bg-cyan-500/20 border border-cyan-400/50 text-white'
                      : 'border border-transparent hover:bg-white/[0.06] text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-cyan-300" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">{item.label}</div>
                      <div className="text-[11px] text-slate-400 truncate">{item.sub}</div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-white/[0.06] text-[10px] font-bold text-slate-300 shrink-0">
                    {item.group === 'TAB'
                      ? 'Tab OS'
                      : item.group === 'ACTION'
                      ? 'Lệnh nhanh'
                      : item.group === 'ZONE'
                      ? 'Khu 3D'
                      : 'Nhân sự'}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-white/10 bg-slate-950/80 flex items-center justify-between text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Command className="w-3 h-3 text-cyan-400" /> Điều hướng nhanh Spatial OS
          </span>
          <div className="flex items-center gap-2">
            <span>↑↓ Chọn</span>
            <span>·</span>
            <span>Enter Mở</span>
            <span>·</span>
            <span>Esc Đóng</span>
          </div>
        </div>
      </div>
    </div>
  );
};
