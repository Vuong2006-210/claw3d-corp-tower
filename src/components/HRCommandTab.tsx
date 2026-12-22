import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BatteryCharging,
  Check,
  Coffee,
  Download,
  LayoutGrid,
  List,
  MapPin,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AGENTS, CustomZoneDefinition, ZONES } from '../shared/officeData';
import { calcStaffNetSalary, StaffPayroll, useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';
import { exportPayrollCSV } from '../utils/exportReports';
import { audioManager } from '../engine/AudioManager';
import { QuickTaskAssigner } from './QuickTaskAssigner';
import { AttendanceTimesheetPanel } from './AttendanceTimesheetPanel';

const RECRUIT_PRESETS = [
  { label: 'Kế toán công nợ', room: 'Phòng Kiểm soát Công nợ', agent: '@DebtCollector', color: '#8b5cf6' },
  { label: 'Editor Video AI', room: 'Phòng Dựng Phim AI Pro', agent: '@VideoEditorPro', color: '#ec4899' },
  { label: 'Chuyên viên Ads', room: 'Phòng Performance Ads', agent: '@AdsSpecialist', color: '#f59e0b' },
  { label: 'AI Researcher', room: 'Phòng R&D Mô hình AI', agent: '@AI_Researcher', color: '#06b6d4' },
  { label: 'Quản lý Kho vận', room: 'Trung tâm Điều phối Kho', agent: '@LogisticsMgr', color: '#10b981' },
];

const fmtVND = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} đ`;
const fmtShortVND = (n: number) =>
  n >= 1_000_000_000 ? `${(n / 1_000_000_000).toFixed(2)} tỷ đ` : `${Math.round(n / 1_000_000).toLocaleString('vi-VN')} tr đ`;

interface HRCommandTabProps {
  botReport: string | null;
  onBotSummary: () => void;
}

export const HRCommandTab: React.FC<HRCommandTabProps> = ({ botReport, onBotSummary }) => {
  const staff = useBusinessStore((s) => s.staff);
  const customZones = useBusinessStore((s) => s.customZones);
  const adjustStaffWorkDays = useBusinessStore((s) => s.adjustStaffWorkDays);
  const adjustStaffOtDays = useBusinessStore((s) => s.adjustStaffOtDays);
  const rewardStaffHot = useBusinessStore((s) => s.rewardStaffHot);
  const updateStaffProfile = useBusinessStore((s) => s.updateStaffProfile);
  const removeStaff = useBusinessStore((s) => s.removeStaff);
  const payMonthlyPayroll = useBusinessStore((s) => s.payMonthlyPayroll);
  const addCustomZone = useBusinessStore((s) => s.addCustomZone);
  const removeCustomZone = useBusinessStore((s) => s.removeCustomZone);

  const agentsMap = useOfficeStore((s) => s.agents);
  const agentVitals = useOfficeStore((s) => s.agentVitals);
  const adjustAgentEnergy = useOfficeStore((s) => s.adjustAgentEnergy);
  const rechargeAllAgents = useOfficeStore((s) => s.rechargeAllAgents);
  const setAgentMood = useOfficeStore((s) => s.setAgentMood);
  const dispatchAutonomousAction = useOfficeStore((s) => s.dispatchAutonomousAction);
  const addNotification = useOfficeStore((s) => s.addNotification);
  const sendCommand = useOfficeStore((s) => s.sendCommand);
  const openDailyReport = useOfficeStore((s) => s.openDailyReport);
  const setFocusPoint = useOfficeStore((s) => s.setFocusPoint);
  const setActiveFloor = useOfficeStore((s) => s.setActiveFloor);
  const setCameraFollow = useOfficeStore((s) => s.setCameraFollow);
  const closeBusinessOS = useOfficeStore((s) => s.closeBusinessOS);

  const [hrSection, setHrSection] = useState<'ATTENDANCE' | 'STAFF'>('ATTENDANCE');
  const [search, setSearch] = useState('');
  const [floorFilter, setFloorFilter] = useState<'ALL' | 1 | 2 | 3 | 4 | 'TIRED'>('ALL');
  const [viewMode, setViewMode] = useState<'GRID' | 'TABLE'>('GRID');
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneAgent, setNewZoneAgent] = useState('');
  const [newZonePlacement, setNewZonePlacement] = useState<CustomZoneDefinition['placement']>('FLOOR_2');
  const [editingStaff, setEditingStaff] = useState<{
    role: StaffPayroll['role'];
    name: string;
    title: string;
    department: string;
    baseSalary: string;
    kpiBonus: string;
    kpiPercent: string;
  } | null>(null);

  const openEditStaff = (st: StaffPayroll) => {
    setEditingStaff({
      role: st.role,
      name: st.name,
      title: st.title,
      department: st.department,
      baseSalary: String(st.baseSalary),
      kpiBonus: String(st.kpiBonus || 0),
      kpiPercent: String(st.kpiPercent ?? 92),
    });
  };

  const handleSaveStaffEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    updateStaffProfile(editingStaff.role, {
      name: editingStaff.name,
      title: editingStaff.title,
      department: editingStaff.department,
      baseSalary: Number(editingStaff.baseSalary) || 0,
      kpiBonus: Number(editingStaff.kpiBonus) || 0,
      kpiPercent: Number(editingStaff.kpiPercent) || 90,
    });
    audioManager.playNotification();
    addNotification('success', `✏️ Đã đổi tên & cập nhật hồ sơ ${editingStaff.role} → ${editingStaff.name}!`);
    setEditingStaff(null);
  };

  const getStaffFloor = (st: StaffPayroll): 1 | 2 | 3 | 4 => {
    const def = AGENTS.find((a) => a.id === st.role);
    const fl = def ? ZONES[def.zone]?.floor : 1;
    if (fl === 2 || fl === 3 || fl === 4) return fl;
    return 1;
  };

  // Realtime HR KPI Metrics
  const hrMetrics = useMemo(() => {
    let totalEnergy = 0;
    let totalKpi = 0;
    let totalPayroll = 0;
    let tiredCount = 0;
    const floorCounts = { 1: 0, 2: 0, 3: 0, 4: 0 };

    for (const st of staff) {
      const e = agentVitals[st.role]?.energy ?? 85;
      totalEnergy += e;
      if (e < 55) tiredCount++;
      totalKpi += st.kpiPercent ?? 92;
      totalPayroll += calcStaffNetSalary(st).net;
      const fl = getStaffFloor(st);
      floorCounts[fl]++;
    }

    const n = Math.max(1, staff.length);
    return {
      count: staff.length,
      avgEnergy: Math.round(totalEnergy / n),
      avgKpi: Math.round(totalKpi / n),
      totalPayroll,
      tiredCount,
      floorCounts,
    };
  }, [staff, agentVitals]);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((st) => {
      const fl = getStaffFloor(st);
      const energy = agentVitals[st.role]?.energy ?? 85;
      if (floorFilter === 'TIRED' && energy >= 55) return false;
      if (typeof floorFilter === 'number' && fl !== floorFilter) return false;
      if (!q) return true;
      return (
        st.name.toLowerCase().includes(q) ||
        st.role.toLowerCase().includes(q) ||
        st.title.toLowerCase().includes(q) ||
        st.department.toLowerCase().includes(q)
      );
    });
  }, [staff, agentVitals, search, floorFilter]);

  const handleJumpToAgent3D = (role: StaffPayroll['role']) => {
    const def = AGENTS.find((a) => a.id === role);
    if (def) {
      const fl = ZONES[def.zone]?.floor ?? 1;
      setActiveFloor(fl);
      setCameraFollow(role);
      closeBusinessOS();
    }
  };

  const handleRechargeTeam = () => {
    rechargeAllAgents();
    audioManager.playCelebration();
    addNotification('success', `☕ Đã tổ chức Coffee Break — nạp 100% năng lượng cho toàn bộ ${staff.length} AI Agents!`);
  };

  const handlePayAll = () => {
    const totalPaid = payMonthlyPayroll();
    audioManager.playCashRegister();
    addNotification('success', `💸 Đã chi trả lương tháng cho ${staff.length} nhân sự: ${fmtVND(totalPaid)}!`);
  };

  return (
    <div className="space-y-4">
      {/* 1. Top 4-Card Executive HR KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3 rounded-2xl bg-slate-950/70 border border-violet-500/30 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide">Tổng nhân sự 4 tầng</div>
            <div className="text-lg font-black text-white font-mono mt-0.5">{hrMetrics.count} AI Agents</div>
            <div className="text-[10px] text-violet-300">
              T1:{hrMetrics.floorCounts[1]} · T2:{hrMetrics.floorCounts[2]} · T3:{hrMetrics.floorCounts[3]} · T4:{hrMetrics.floorCounts[4]}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-violet-500/20 border border-violet-400/35 flex items-center justify-center text-violet-300 shrink-0">
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-slate-950/70 border border-emerald-500/30 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide">Năng lượng trung bình</div>
            <div
              className={`text-lg font-black font-mono mt-0.5 ${
                hrMetrics.avgEnergy < 45 ? 'text-rose-400' : hrMetrics.avgEnergy < 70 ? 'text-amber-300' : 'text-emerald-400'
              }`}
            >
              {hrMetrics.avgEnergy}%
            </div>
            <button
              type="button"
              onClick={handleRechargeTeam}
              className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-300 hover:text-amber-200 underline underline-offset-2"
            >
              <Coffee className="w-3 h-3" />
              Nạp 100% toàn đội
            </button>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center text-emerald-300 shrink-0">
            <BatteryCharging className="w-4 h-4" />
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-slate-950/70 border border-cyan-500/30 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide">Hiệu suất KPI Tháng</div>
            <div className="text-lg font-black text-cyan-300 font-mono mt-0.5">{hrMetrics.avgKpi}%</div>
            <div className="text-[10px] text-slate-400">Chuẩn 26 công + OT 1.5x</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/35 flex items-center justify-center text-cyan-300 shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-slate-950/70 border border-amber-500/30 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide">Quỹ lương dự kiến</div>
            <div className="text-lg font-black text-amber-300 font-mono mt-0.5 truncate">
              {fmtShortVND(hrMetrics.totalPayroll)}
            </div>
            <button
              type="button"
              onClick={handlePayAll}
              className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-300 hover:text-emerald-200 underline underline-offset-2"
            >
              💸 Chi trả lương tháng
            </button>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/35 flex items-center justify-center text-amber-300 shrink-0">
            <Wallet className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* 1.5 HR Sub-Navigation Switcher: Real 31-Day FaceID Timesheet vs Staff & Payroll Cards */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-1.5 rounded-2xl bg-slate-950/70 border border-white/10">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setHrSection('ATTENDANCE')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
              hrSection === 'ATTENDANCE'
                ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 shadow-lg'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            📅 Bảng Chấm Công Thực Tế (FaceID · 31 Ngày)
          </button>
          <button
            type="button"
            onClick={() => setHrSection('STAFF')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
              hrSection === 'STAFF'
                ? 'bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white shadow-lg'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            👥 Hồ Sơ 60 Nhân Sự, Bảng Lương & Giao Việc
          </button>
        </div>
        <span className="text-[10.5px] text-slate-400 pr-2 hidden sm:inline">
          Chấm công thực tế tự động đồng bộ Công / OT sang Bảng lương tháng
        </span>
      </div>

      {/* REAL 31-DAY FACEID ATTENDANCE TIMESHEET */}
      {hrSection === 'ATTENDANCE' && <AttendanceTimesheetPanel onJumpTo3D={handleJumpToAgent3D} />}

      {/* 2. Balanced 2-Column Main Workspace (Zero Dead Black Space!) */}
      {hrSection === 'STAFF' && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left (8 cols): Full-Height Searchable Staff & Payroll Directory */}
        <div className="lg:col-span-8 bg-slate-950/70 border border-violet-500/30 rounded-2xl p-4 space-y-3 flex flex-col">
          {/* Header Actions Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-violet-300">
                Hồ Sơ Nhân Sự, Năng Lượng 3D & Bảng Lương ({filteredStaff.length}/{staff.length})
              </h3>
              <p className="text-[10px] text-slate-400">
                Thực nhận = Lương cơ bản (Công/26) + OT (1.5x) + Thưởng KPI - Phạt
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleRechargeTeam}
                className="px-2.5 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400 text-amber-200 hover:text-slate-950 border border-amber-400/40 text-[11px] font-extrabold flex items-center gap-1 transition"
              >
                <Coffee className="w-3.5 h-3.5" /> Nạp năng lượng
              </button>
              <button
                type="button"
                onClick={openDailyReport}
                className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 text-slate-950 text-[11px] font-extrabold transition"
              >
                📊 Báo cáo Excel
              </button>
              <button
                type="button"
                onClick={() => {
                  exportPayrollCSV(staff);
                  addNotification('success', '📥 Đã xuất file Bảng Lương (.CSV chuẩn UTF-8)!');
                }}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/40 text-[11px] font-extrabold flex items-center gap-1 transition"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
              <button
                type="button"
                onClick={onBotSummary}
                className="px-2.5 py-1.5 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-[11px] font-bold flex items-center gap-1 transition"
              >
                <Sparkles className="w-3.5 h-3.5" /> @COO Báo cáo
              </button>
            </div>
          </div>

          {botReport && (
            <div className="p-2.5 rounded-xl bg-violet-950/70 border border-violet-500/50 text-xs text-violet-100 leading-relaxed">
              {botReport}
            </div>
          )}

          {/* Sticky Search + Floor Filter Pills + View Mode Toggle */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên, @Role, chức vụ, phòng ban..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'ALL', label: `Tất cả (${staff.length})` },
                  { id: 1, label: `T1 (${hrMetrics.floorCounts[1]})` },
                  { id: 2, label: `T2 (${hrMetrics.floorCounts[2]})` },
                  { id: 3, label: `T3 (${hrMetrics.floorCounts[3]})` },
                  { id: 4, label: `T4 (${hrMetrics.floorCounts[4]})` },
                  ...(hrMetrics.tiredCount > 0 ? [{ id: 'TIRED' as const, label: `⚡ Mệt (${hrMetrics.tiredCount})` }] : []),
                ] as const
              ).map((f) => (
                <button
                  key={String(f.id)}
                  type="button"
                  onClick={() => setFloorFilter(f.id)}
                  className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border transition ${
                    floorFilter === f.id
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                      : 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/25'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-center p-0.5 rounded-lg bg-slate-900 border border-white/10">
              <button
                type="button"
                onClick={() => setViewMode('GRID')}
                className={`p-1 rounded-md transition ${viewMode === 'GRID' ? 'bg-violet-500 text-white' : 'text-slate-400 hover:text-white'}`}
                title="Xem dạng thẻ"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('TABLE')}
                className={`p-1 rounded-md transition ${viewMode === 'TABLE' ? 'bg-violet-500 text-white' : 'text-slate-400 hover:text-white'}`}
                title="Xem bảng gọn 60 nhân sự"
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Full-Height Staff Area (fills the panel cleanly, no dark void!) */}
          {viewMode === 'TABLE' ? (
            <div className="overflow-x-auto max-h-[600px] overflow-y-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-[11px] border-collapse">
                <thead className="sticky top-0 bg-slate-900 text-slate-300 border-b border-white/10 z-10">
                  <tr>
                    <th className="py-2 px-2.5">Nhân sự</th>
                    <th className="py-2 px-2">Tầng / Phòng</th>
                    <th className="py-2 px-2">Năng lượng</th>
                    <th className="py-2 px-2">Công / OT</th>
                    <th className="py-2 px-2 text-right">Thực nhận</th>
                    <th className="py-2 px-2 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 bg-slate-950/60">
                  {filteredStaff.map((st) => {
                    const { net } = calcStaffNetSalary(st);
                    const energy = agentVitals[st.role]?.energy ?? 85;
                    const fl = getStaffFloor(st);
                    return (
                      <tr key={st.role} className="hover:bg-white/[0.04]">
                        <td className="py-1.5 px-2.5">
                          <div className="font-bold text-white">{st.name}</div>
                          <div className="text-[10px] text-cyan-400 font-mono">{st.role}</div>
                        </td>
                        <td className="py-1.5 px-2 text-slate-300">
                          <span className="px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-200 font-mono text-[9.5px] mr-1">
                            T{fl}
                          </span>
                          {st.department}
                        </td>
                        <td className="py-1.5 px-2">
                          <span
                            className={`font-mono font-bold ${
                              energy < 40 ? 'text-rose-400' : energy < 65 ? 'text-amber-300' : 'text-emerald-400'
                            }`}
                          >
                            {energy}%
                          </span>
                        </td>
                        <td className="py-1.5 px-2 font-mono text-slate-200">
                          {Math.min(26, st.workDays)}/26 · <span className="text-amber-300">+{st.otDays || 0}d</span>
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono font-bold text-emerald-400">{fmtVND(net)}</td>
                        <td className="py-1.5 px-2 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditStaff(st)}
                              className="px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-200 hover:bg-violet-400 hover:text-slate-950 text-[10px] font-bold"
                              title="Sửa tên, chức vụ & lương"
                            >
                              ✏️
                            </button>
                            <button
                              type="button"
                              onClick={() => handleJumpToAgent3D(st.role)}
                              className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 hover:bg-cyan-400 hover:text-slate-950 text-[10px] font-bold"
                            >
                              3D
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                adjustAgentEnergy(st.role, 35);
                                setAgentMood(st.role, 'Hào hứng');
                              }}
                              className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 hover:bg-amber-400 hover:text-slate-950 text-[10px] font-bold"
                              title="Hồi năng lượng +35%"
                            >
                              ☕
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[600px] overflow-y-auto pr-1">
              {filteredStaff.map((st) => {
                const { otPay, net } = calcStaffNetSalary(st);
                const def = AGENTS.find((a) => a.id === st.role);
                const tel = agentsMap[st.role];
                const vital = agentVitals[st.role];
                const energy = vital?.energy ?? 85;
                const fl = getStaffFloor(st);
                const statusLabel =
                  tel?.status === 'IDLE_LOUNGE'
                    ? '☕ Nghỉ café'
                    : tel?.status === 'MEETING'
                    ? '🗣️ Đang họp'
                    : tel?.status === 'HANDOFF'
                    ? '🤝 Bàn giao'
                    : tel?.status === 'WALKING'
                    ? '🚶 Di chuyển'
                    : '💻 Làm việc';

                return (
                  <div
                    key={st.role}
                    className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-violet-500/50 transition space-y-2.5"
                  >
                    {/* Top row */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-black text-xs shrink-0 shadow-md"
                          style={{ backgroundColor: def?.appearance.shirtColor ?? '#6366f1' }}
                        >
                          {st.role.replace('@', '').slice(0, 3).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-extrabold text-white truncate">{st.name}</span>
                            <span className="text-[10px] font-bold text-cyan-400">{st.role}</span>
                            <span className="px-1.5 py-0.2 rounded bg-violet-500/20 text-violet-200 font-mono text-[9px] font-bold">
                              T{fl}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {st.title} · <span className="text-violet-300">{st.department}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-[9.5px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-200 whitespace-nowrap">
                          {statusLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => openEditStaff(st)}
                          className="p-1 rounded-lg bg-violet-500/20 hover:bg-violet-400 text-violet-200 hover:text-slate-950 transition"
                          title={`Sửa tên, chức vụ & lương của ${st.role}`}
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleJumpToAgent3D(st.role)}
                          className="p-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-400 text-cyan-300 hover:text-slate-950 transition"
                          title={`Bay camera tới ${st.role} (Tầng ${fl})`}
                        >
                          <MapPin className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Energy & KPI Bars */}
                    <div className="grid grid-cols-2 gap-2 text-[10px]">
                      <div>
                        <div className="flex justify-between text-slate-400 mb-0.5">
                          <span className="flex items-center gap-0.5">
                            <BatteryCharging className="w-3 h-3 text-emerald-400" /> Năng lượng
                          </span>
                          <span className="font-mono text-white">{energy}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              energy < 40 ? 'bg-rose-500' : energy < 65 ? 'bg-amber-400' : 'bg-emerald-400'
                            }`}
                            style={{ width: `${energy}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-slate-400 mb-0.5">
                          <span>KPI Tháng</span>
                          <span className="font-mono text-cyan-300">{st.kpiPercent ?? 92}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-cyan-400"
                            style={{ width: `${st.kpiPercent ?? 92}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Workdays + OT */}
                    <div className="grid grid-cols-2 gap-2 p-2 rounded-xl bg-slate-950/70 border border-slate-800/80 text-[10.5px]">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-slate-400">Công:</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => adjustStaffWorkDays(st.role, -1)}
                            className="px-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white"
                          >
                            -
                          </button>
                          <span className="font-mono font-bold text-white">{Math.min(26, st.workDays)}/26</span>
                          <button
                            type="button"
                            onClick={() => adjustStaffWorkDays(st.role, 1)}
                            className="px-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white"
                          >
                            +
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-amber-300">OT:</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => adjustStaffOtDays(st.role, -1)}
                            className="px-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white"
                          >
                            -
                          </button>
                          <span className="font-mono font-bold text-amber-300">+{st.otDays || 0}d</span>
                          <button
                            type="button"
                            onClick={() => adjustStaffOtDays(st.role, 1)}
                            className="px-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Salary & Actions */}
                    <div className="flex items-center justify-between gap-1.5 text-[11px]">
                      <div className="min-w-0">
                        <div className="truncate">
                          <span className="text-slate-400">Thực nhận: </span>
                          <span className="font-black text-emerald-400">{fmtVND(net)}</span>
                        </div>
                        <div className="text-[9px] text-slate-500 truncate">
                          OT: +{fmtVND(otPay)} · KPI: +{fmtVND(st.kpiBonus)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {energy < 80 && (
                          <button
                            type="button"
                            onClick={() => {
                              adjustAgentEnergy(st.role, 40);
                              setAgentMood(st.role, 'Hào hứng');
                              addNotification('success', `☕ Đã mời cà phê — hồi +40% năng lượng cho ${st.role}!`);
                            }}
                            className="px-1.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-400 hover:text-slate-950 font-bold text-[10px] transition"
                            title="Hồi năng lượng +40%"
                          >
                            ☕
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            rewardStaffHot(st.role, 1_000_000);
                            adjustAgentEnergy(st.role, 25);
                            setAgentMood(st.role, 'Hào hứng');
                            addNotification('success', `🏆 Chairman đã thưởng nóng +1.000.000đ cho ${st.role}!`);
                            dispatchAutonomousAction({
                              kind: 'DESK_WORK',
                              agent: st.role,
                              speech: '🎉 Cảm ơn Chairman đã thưởng nóng +1tr ạ!!',
                              screen: '🏆 THƯỞNG NÓNG +1.000.000đ!',
                              animation: 'celebrate',
                            });
                          }}
                          className="flex items-center gap-0.5 px-2 py-1 rounded-lg bg-amber-400/20 text-amber-300 hover:bg-amber-400 hover:text-slate-950 font-bold text-[10px] transition"
                          title="Thưởng nóng +1tr & hồi năng lượng"
                        >
                          <Award className="w-3 h-3" /> +1tr
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAgentMood(st.role, 'Tập trung');
                            sendCommand(`${st.role} tập trung xử lý đúng tiến độ ngay nhé!`);
                            addNotification('info', `⚠️ Đã nhắc nhở ${st.role} tập trung làm việc.`);
                          }}
                          className="flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500 hover:text-white font-bold text-[10px] transition"
                          title="Nhắc nhở nhân sự"
                        >
                          <AlertTriangle className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={st.role === '@CEO'}
                          onClick={() => {
                            if (window.confirm(`Xác nhận xóa nhân sự ${st.name} (${st.role}) khỏi trụ sở 3D và bảng lương?`)) {
                              removeStaff(st.role);
                              addNotification('info', `🗑️ Đã sa thải ${st.role} khỏi văn phòng 3D.`);
                            }
                          }}
                          className="p-1 rounded-lg bg-slate-800 text-slate-400 hover:bg-red-600 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition"
                          title={st.role === '@CEO' ? 'Không thể xóa @CEO' : 'Xóa nhân sự'}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right (4 cols): Quick Task Assigner + 4-Floor Expansion Studio */}
        <div className="lg:col-span-4 space-y-4">
          <QuickTaskAssigner />

          <div className="bg-slate-950/70 border border-violet-500/30 rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-violet-300 flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Tuyển Dụng & Mở Rộng Phòng Kính 3D
            </h3>

            <div className="flex flex-wrap gap-1.5">
              {RECRUIT_PRESETS.map((pr) => (
                <button
                  key={pr.label}
                  type="button"
                  onClick={() => {
                    setNewZoneName(pr.room);
                    setNewZoneAgent(pr.agent);
                  }}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-violet-500/30 border border-slate-700 text-[10px] font-semibold text-slate-200 transition"
                >
                  + {pr.label}
                </button>
              ))}
            </div>

            <input
              value={newZoneName}
              onChange={(e) => setNewZoneName(e.target.value)}
              placeholder="Tên phòng mới (chọn mẫu ở trên hoặc tự nhập)..."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
            />
            <input
              value={newZoneAgent}
              onChange={(e) => setNewZoneAgent(e.target.value)}
              placeholder="Chuyên gia AI phụ trách (VD: @VideoEditor)..."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
            />
            <div>
              <label className="text-[10px] text-slate-400 block mb-1">Vị trí mở rộng trong Tòa nhà 4 Tầng</label>
              <select
                value={newZonePlacement}
                onChange={(e) => setNewZonePlacement(e.target.value as CustomZoneDefinition['placement'])}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
              >
                <option value="FLOOR_2">🏢 Tầng 2 — Khu R&D AI Lab & Học viện</option>
                <option value="WING_EAST">➡️ Cánh Đông — Hướng Hồ Sinh Thái</option>
                <option value="WING_WEST">⬅️ Cánh Tây — Hướng Công Viên Thể Thao</option>
                <option value="WING_NORTH">⬆️ Cánh Bắc — Hướng Vườn Zen & Hoa Anh Đào</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!newZoneName.trim()) return;
                const matched = RECRUIT_PRESETS.find((p) => p.room === newZoneName);
                addCustomZone(
                  newZoneName,
                  'Phòng ban mở rộng',
                  matched?.color ?? '#06b6d4',
                  newZoneAgent || '@AI_Specialist',
                  newZonePlacement
                );
                addNotification('success', `🏗️ Đã xây mới ${newZoneName} và bố trí ${newZoneAgent || '@AI_Specialist'}!`);
                setNewZoneName('');
                setNewZoneAgent('');
              }}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 hover:brightness-110 text-white text-xs font-extrabold transition shadow-lg"
            >
              + Xây Phòng Kính 3D & Gán Chuyên Gia AI
            </button>

            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {customZones.length === 0 ? (
                <div className="text-[11px] text-slate-500 text-center py-2">
                  Chưa có phòng mở rộng nào. Chọn mẫu chức vụ ở trên để xây nhanh!
                </div>
              ) : (
                customZones.map((cz) => (
                  <div
                    key={cz.id}
                    className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-cyan-300 truncate">{cz.name}</div>
                      <div className="text-[10px] text-slate-400">
                        {cz.agentName} ·{' '}
                        {cz.placement === 'FLOOR_2'
                          ? 'Tầng 2'
                          : cz.placement === 'WING_EAST'
                          ? 'Cánh Đông'
                          : cz.placement === 'WING_WEST'
                          ? 'Cánh Tây'
                          : 'Cánh Bắc'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setFocusPoint(cz.center);
                          closeBusinessOS();
                        }}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500 hover:text-slate-950 text-[10px] font-bold"
                      >
                        <MapPin className="w-3 h-3" /> 3D
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          removeCustomZone(cz.id);
                          addNotification('info', `🗑️ Đã gỡ phòng ${cz.name} khỏi mặt bằng 3D.`);
                        }}
                        className="p-1 rounded-lg bg-slate-800 text-slate-400 hover:bg-red-600 hover:text-white"
                        title="Xóa phòng 3D"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Inline Staff Rename & Profile Editor Modal */}
      {editingStaff && (
        <div className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveStaffEdit}
            className="max-w-md w-full rounded-2xl bg-slate-950 border border-violet-400/50 p-5 space-y-3.5 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-black text-sm text-white">
                <Pencil className="w-4 h-4 text-violet-400" />
                Sửa Hồ Sơ Nhân Sự · <span className="text-cyan-300 font-mono">{editingStaff.role}</span>
              </div>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="text-[10.5px] font-bold text-slate-300">Họ và Tên hiển thị (đồng bộ 3D, OS & Báo cáo)</span>
                <input
                  required
                  value={editingStaff.name}
                  onChange={(e) => setEditingStaff((s) => (s ? { ...s, name: e.target.value } : s))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-white font-bold focus:outline-none focus:border-cyan-400"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-[10.5px] font-bold text-slate-300">Chức vụ</span>
                  <input
                    value={editingStaff.title}
                    onChange={(e) => setEditingStaff((s) => (s ? { ...s, title: e.target.value } : s))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10.5px] font-bold text-slate-300">Phòng ban</span>
                  <input
                    value={editingStaff.department}
                    onChange={(e) => setEditingStaff((s) => (s ? { ...s, department: e.target.value } : s))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-white"
                  />
                </label>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="block space-y-1">
                  <span className="text-[10.5px] font-bold text-slate-300">Lương CB (đ)</span>
                  <input
                    type="number"
                    min={0}
                    step={500000}
                    value={editingStaff.baseSalary}
                    onChange={(e) => setEditingStaff((s) => (s ? { ...s, baseSalary: e.target.value } : s))}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-900 border border-white/15 text-white font-mono"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10.5px] font-bold text-slate-300">Thưởng KPI (đ)</span>
                  <input
                    type="number"
                    min={0}
                    step={500000}
                    value={editingStaff.kpiBonus}
                    onChange={(e) => setEditingStaff((s) => (s ? { ...s, kpiBonus: e.target.value } : s))}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-900 border border-white/15 text-white font-mono"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10.5px] font-bold text-slate-300">KPI Tháng (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={editingStaff.kpiPercent}
                    onChange={(e) => setEditingStaff((s) => (s ? { ...s, kpiPercent: e.target.value } : s))}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-900 border border-white/15 text-white font-mono"
                  />
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 font-bold"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950 font-black flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                Lưu thay đổi
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
