import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  LogOut,
  MapPin,
  Search,
  ShieldCheck,
  UserCheck,
  AlertTriangle,
} from 'lucide-react';
import { AGENTS, AgentRole, ZONES } from '../shared/officeData';
import { StaffPayroll, useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';
import { audioManager } from '../engine/AudioManager';

export type AttendanceCode = 'X' | 'OT' | 'M' | 'H' | 'P' | 'K' | 'CN' | '';

export interface DayAttendanceCell {
  code: AttendanceCode;
  checkIn?: string; // e.g. "07:54"
  checkOut?: string; // e.g. "17:36"
  device?: string; // e.g. "FaceID Sảnh T1"
  lateMins?: number;
  otHours?: number;
  matchScore?: number; // 98.5 - 99.9%
  note?: string;
}

type MonthlyTimesheetMap = Record<string, Record<number, DayAttendanceCell>>; // key = `${monthKey}|${role}` -> day -> cell

const STORAGE_KEY = 'claw3d_real_timesheet_v1';

const CODE_META: Record<
  AttendanceCode,
  {
    label: string;
    short: string;
    bg: string;
    text: string;
    border: string;
    workCredit: number;
    otDaysCredit: number;
  }
> = {
  X: {
    label: 'Đủ công đúng giờ',
    short: 'X',
    bg: 'bg-emerald-500/20 hover:bg-emerald-500/35',
    text: 'text-emerald-300',
    border: 'border-emerald-400/35',
    workCredit: 1,
    otDaysCredit: 0,
  },
  OT: {
    label: 'Đủ công + Tăng ca OT',
    short: 'OT',
    bg: 'bg-violet-500/25 hover:bg-violet-500/40',
    text: 'text-violet-200',
    border: 'border-violet-400/45',
    workCredit: 1,
    otDaysCredit: 0.5,
  },
  M: {
    label: 'Đi muộn',
    short: 'M',
    bg: 'bg-amber-500/25 hover:bg-amber-500/40',
    text: 'text-amber-300',
    border: 'border-amber-400/45',
    workCredit: 0.9,
    otDaysCredit: 0,
  },
  H: {
    label: 'Làm nửa công (0.5)',
    short: '½',
    bg: 'bg-sky-500/20 hover:bg-sky-500/35',
    text: 'text-sky-300',
    border: 'border-sky-400/40',
    workCredit: 0.5,
    otDaysCredit: 0,
  },
  P: {
    label: 'Nghỉ phép có lương',
    short: 'P',
    bg: 'bg-indigo-500/20 hover:bg-indigo-500/35',
    text: 'text-indigo-200',
    border: 'border-indigo-400/40',
    workCredit: 1,
    otDaysCredit: 0,
  },
  K: {
    label: 'Vắng không phép',
    short: 'K',
    bg: 'bg-rose-500/25 hover:bg-rose-500/40',
    text: 'text-rose-300',
    border: 'border-rose-400/45',
    workCredit: 0,
    otDaysCredit: 0,
  },
  CN: {
    label: 'Chủ nhật / Nghỉ tuần',
    short: 'CN',
    bg: 'bg-slate-800/45',
    text: 'text-slate-500',
    border: 'border-white/5',
    workCredit: 0,
    otDaysCredit: 0,
  },
  '': {
    label: 'Chưa chấm công',
    short: '·',
    bg: 'bg-slate-900/45 hover:bg-slate-800/70',
    text: 'text-slate-600',
    border: 'border-white/5',
    workCredit: 0,
    otDaysCredit: 0,
  },
};

const CYCLE_ORDER: AttendanceCode[] = ['X', 'OT', 'M', 'H', 'P', 'K'];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getStaffFloor(role: AgentRole): 1 | 2 | 3 | 4 {
  const def = AGENTS.find((a) => a.id === role);
  const fl = def ? ZONES[def.zone]?.floor : 1;
  if (fl === 2 || fl === 3 || fl === 4) return fl;
  return 1;
}

function getDeviceName(role: AgentRole): string {
  const fl = getStaffFloor(role);
  if (fl === 1) return 'FaceID Sảnh Chính T1';
  if (fl === 2) return 'FaceID Thang Máy T2';
  if (fl === 3) return 'FaceID Cổng NOC T3';
  return 'FaceID Penthouse T4';
}

function buildRealisticCell(role: AgentRole, year: number, month0: number, day: number, isToday: boolean): DayAttendanceCell {
  const dt = new Date(year, month0, day);
  const dow = dt.getDay(); // 0 = Sun, 6 = Sat
  const device = getDeviceName(role);

  if (dow === 0) {
    return { code: 'CN', note: 'Nghỉ Chủ nhật' };
  }

  const r = hashSeed(`${role}-${year}-${month0}-${day}`);
  const r2 = hashSeed(`time-${role}-${day}-${month0}`);
  const matchScore = Number((98.6 + r2 * 1.3).toFixed(1));

  // Saturday: half day or full OT for some teams
  if (dow === 6) {
    if (r < 0.35) {
      return {
        code: 'H',
        checkIn: `08:0${Math.floor(r2 * 5)}`,
        checkOut: `12:${pad2(5 + Math.floor(r2 * 18))}`,
        device,
        matchScore,
        note: 'Làm sáng Thứ 7 (0.5 công)',
      };
    }
    return {
      code: 'X',
      checkIn: `07:${pad2(48 + Math.floor(r2 * 11))}`,
      checkOut: isToday ? undefined : `16:${pad2(35 + Math.floor(r2 * 20))}`,
      device,
      matchScore,
      note: 'Trực Thứ 7 đủ công',
    };
  }

  // Weekday distribution: realistic Vietnamese office (72% on-time X, 15% OT, 7% Late M, 4% Leave P, 2% Half/Absent)
  if (r < 0.72) {
    const inMin = 44 + Math.floor(r2 * 16); // 07:44 - 07:59
    const outMin = 30 + Math.floor(r2 * 25); // 17:30 - 17:54
    return {
      code: 'X',
      checkIn: `07:${pad2(inMin)}`,
      checkOut: isToday ? undefined : `17:${pad2(outMin)}`,
      device,
      matchScore,
      note: 'Đúng giờ chuẩn ca hành chính',
    };
  }
  if (r < 0.87) {
    const inMin = 47 + Math.floor(r2 * 12);
    const otHours = r2 > 0.55 ? 2.5 : 1.5;
    const outHour = otHours >= 2 ? 19 : 19;
    const outMin = otHours >= 2 ? 45 : 10;
    return {
      code: 'OT',
      checkIn: `07:${pad2(inMin)}`,
      checkOut: isToday ? undefined : `${outHour}:${pad2(outMin + Math.floor(r2 * 12))}`,
      device,
      otHours,
      matchScore,
      note: `Tăng ca +${otHours}h dự án`,
    };
  }
  if (r < 0.94) {
    const lateMins = 8 + Math.floor(r2 * 24); // 08:08 - 08:31
    return {
      code: 'M',
      checkIn: `08:${pad2(lateMins)}`,
      checkOut: isToday ? undefined : `17:${pad2(32 + Math.floor(r2 * 20))}`,
      device,
      lateMins,
      matchScore,
      note: `Đi muộn ${lateMins} phút`,
    };
  }
  if (r < 0.98) {
    return {
      code: 'P',
      device: 'Đơn phép Online',
      note: 'Nghỉ phép năm đã duyệt (@HR)',
    };
  }
  return {
    code: 'H',
    checkIn: `07:${pad2(50 + Math.floor(r2 * 9))}`,
    checkOut: '12:08',
    device,
    matchScore,
    note: 'Nghỉ phép nửa ngày chiều',
  };
}

function loadSavedTimesheet(): MonthlyTimesheetMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

interface AttendanceTimesheetPanelProps {
  onJumpTo3D: (role: AgentRole) => void;
}

export const AttendanceTimesheetPanel: React.FC<AttendanceTimesheetPanelProps> = ({ onJumpTo3D }) => {
  const staff = useBusinessStore((s) => s.staff);
  const companyName = useBusinessStore((s) => s.companyProfile.name);
  const setStaffAttendanceTotals = useBusinessStore((s) => s.setStaffAttendanceTotals);
  const addNotification = useOfficeStore((s) => s.addNotification);
  const recordAgentAction = useOfficeStore((s) => s.recordAgentAction);

  const now = useMemo(() => new Date(), []);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth0, setSelectedMonth0] = useState(now.getMonth()); // 0..11
  const [subMode, setSubMode] = useState<'MATRIX' | 'FACEID_LOG'>('MATRIX');
  const [search, setSearch] = useState('');
  const [floorFilter, setFloorFilter] = useState<'ALL' | 1 | 2 | 3 | 4>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ON_TIME' | 'LATE' | 'OT' | 'LEAVE'>('ALL');
  const [sheetMap, setSheetMap] = useState<MonthlyTimesheetMap>(() => loadSavedTimesheet());

  const daysInMonth = useMemo(() => new Date(selectedYear, selectedMonth0 + 1, 0).getDate(), [selectedYear, selectedMonth0]);
  const isCurrentMonth = selectedYear === now.getFullYear() && selectedMonth0 === now.getMonth();
  const todayDay = isCurrentMonth ? now.getDate() : daysInMonth;
  const monthKey = `${selectedYear}-${pad2(selectedMonth0 + 1)}`;

  // Ensure every staff member has realistic seeded cells for the selected month up to today
  useEffect(() => {
    setSheetMap((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const st of staff) {
        const rowKey = `${monthKey}|${st.role}`;
        if (!next[rowKey]) {
          const row: Record<number, DayAttendanceCell> = {};
          for (let d = 1; d <= daysInMonth; d++) {
            const dt = new Date(selectedYear, selectedMonth0, d);
            if (d <= todayDay) {
              row[d] = buildRealisticCell(st.role, selectedYear, selectedMonth0, d, isCurrentMonth && d === todayDay);
            } else {
              row[d] = dt.getDay() === 0 ? { code: 'CN', note: 'Chủ nhật' } : { code: '' };
            }
          }
          next[rowKey] = row;
          changed = true;
        }
      }
      if (changed) {
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore quota
        }
        return next;
      }
      return prev;
    });
  }, [staff, monthKey, daysInMonth, selectedYear, selectedMonth0, todayDay, isCurrentMonth]);

  const persistMap = (next: MonthlyTimesheetMap) => {
    setSheetMap(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const getRow = (role: AgentRole): Record<number, DayAttendanceCell> => {
    return sheetMap[`${monthKey}|${role}`] || {};
  };

  const summarizeRow = (row: Record<number, DayAttendanceCell>) => {
    let totalWork = 0;
    let totalOtHours = 0;
    let totalOtDays = 0;
    let lateCount = 0;
    let leaveCount = 0;
    let absentCount = 0;
    let trackedWorkdays = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const c = row[d];
      if (!c || !c.code || c.code === 'CN') continue;
      trackedWorkdays++;
      const meta = CODE_META[c.code];
      totalWork += meta.workCredit;
      totalOtDays += meta.otDaysCredit;
      if (c.code === 'OT') totalOtHours += c.otHours ?? 2;
      if (c.code === 'M') lateCount++;
      if (c.code === 'P') leaveCount++;
      if (c.code === 'K') absentCount++;
    }
    const punctualityPct =
      trackedWorkdays > 0 ? Math.max(0, Math.round(((trackedWorkdays - lateCount - absentCount) / trackedWorkdays) * 100)) : 100;

    return {
      totalWork: Math.round(totalWork * 10) / 10,
      totalOtHours: Math.round(totalOtHours * 10) / 10,
      totalOtDays: Math.round(totalOtDays * 10) / 10,
      lateCount,
      leaveCount,
      absentCount,
      punctualityPct,
    };
  };

  // Live Today Summary across all 60 staff
  const todayStats = useMemo(() => {
    let onTime = 0;
    let late = 0;
    let ot = 0;
    let leave = 0;
    let absent = 0;
    let checkedOut = 0;

    for (const st of staff) {
      const cell = getRow(st.role)[todayDay];
      if (!cell || !cell.code || cell.code === 'CN') continue;
      if (cell.code === 'X' || cell.code === 'H') onTime++;
      else if (cell.code === 'OT') ot++;
      else if (cell.code === 'M') late++;
      else if (cell.code === 'P') leave++;
      else if (cell.code === 'K') absent++;
      if (cell.checkOut) checkedOut++;
    }
    const present = onTime + ot + late;
    const rate = staff.length > 0 ? Math.round((present / staff.length) * 100) : 100;
    return { onTime, late, ot, leave, absent, present, checkedOut, rate };
  }, [staff, sheetMap, monthKey, todayDay]);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((st) => {
      const fl = getStaffFloor(st.role);
      if (floorFilter !== 'ALL' && fl !== floorFilter) return false;
      const todayCell = getRow(st.role)[todayDay];
      if (statusFilter === 'ON_TIME' && todayCell?.code !== 'X' && todayCell?.code !== 'H') return false;
      if (statusFilter === 'LATE' && todayCell?.code !== 'M') return false;
      if (statusFilter === 'OT' && todayCell?.code !== 'OT') return false;
      if (statusFilter === 'LEAVE' && todayCell?.code !== 'P' && todayCell?.code !== 'K') return false;
      if (!q) return true;
      return (
        st.name.toLowerCase().includes(q) ||
        st.role.toLowerCase().includes(q) ||
        st.department.toLowerCase().includes(q) ||
        st.title.toLowerCase().includes(q)
      );
    });
  }, [staff, sheetMap, monthKey, todayDay, search, floorFilter, statusFilter]);

  const handleCycleDayCell = (st: StaffPayroll, day: number) => {
    const rowKey = `${monthKey}|${st.role}`;
    const curRow = { ...(sheetMap[rowKey] || {}) };
    const curCell = curRow[day] || { code: '' as AttendanceCode };
    const idx = CYCLE_ORDER.indexOf(curCell.code);
    const nextCode = CYCLE_ORDER[(idx + 1) % CYCLE_ORDER.length];
    const device = getDeviceName(st.role);

    let updatedCell: DayAttendanceCell = { code: nextCode, device, matchScore: 99.4 };
    if (nextCode === 'X') {
      updatedCell = { ...updatedCell, checkIn: '07:55', checkOut: '17:35', note: 'Chấm đủ công (Chủ tịch cập nhật)' };
    } else if (nextCode === 'OT') {
      updatedCell = { ...updatedCell, checkIn: '07:56', checkOut: '19:40', otHours: 2, note: 'Tăng ca +2h (đồng bộ lương)' };
    } else if (nextCode === 'M') {
      updatedCell = { ...updatedCell, checkIn: '08:18', checkOut: '17:36', lateMins: 18, note: 'Đi muộn 18 phút' };
    } else if (nextCode === 'H') {
      updatedCell = { ...updatedCell, checkIn: '07:58', checkOut: '12:05', note: 'Nửa ngày công (0.5)' };
    } else if (nextCode === 'P') {
      updatedCell = { code: 'P', device: 'Đơn phép', note: 'Nghỉ phép hưởng lương' };
    } else if (nextCode === 'K') {
      updatedCell = { code: 'K', device: 'Hệ thống', note: 'Vắng không phép' };
    }

    curRow[day] = updatedCell;
    const nextMap = { ...sheetMap, [rowKey]: curRow };
    persistMap(nextMap);

    // Sync real totals back into Staff Payroll automatically!
    const sum = summarizeRow(curRow);
    setStaffAttendanceTotals(st.role, Math.min(26, sum.totalWork), sum.totalOtDays);
  };

  // 1-Click Biometric FaceID Morning Check-In Scan for All 60 Staff
  const handleBatchFaceIdCheckIn = () => {
    const next = { ...sheetMap };
    let onTimeN = 0;
    let lateN = 0;
    for (const st of staff) {
      const rowKey = `${monthKey}|${st.role}`;
      const curRow = { ...(next[rowKey] || {}) };
      const existing = curRow[todayDay];
      if (existing?.code === 'P') continue; // keep approved leave
      const rand = Math.random();
      const isLate = rand > 0.88;
      const inMin = isLate ? 8 + Math.floor(Math.random() * 18) : 45 + Math.floor(Math.random() * 14);
      const checkIn = isLate ? `08:${pad2(inMin)}` : `07:${pad2(inMin)}`;
      const matchScore = Number((98.9 + Math.random() * 1.0).toFixed(1));
      curRow[todayDay] = {
        code: isLate ? 'M' : 'X',
        checkIn,
        checkOut: existing?.checkOut,
        device: getDeviceName(st.role),
        lateMins: isLate ? inMin : 0,
        matchScore,
        note: isLate ? `Quét FaceID muộn ${inMin}p` : 'Quét FaceID đúng giờ',
      };
      next[rowKey] = curRow;
      if (isLate) lateN++;
      else onTimeN++;

      const sum = summarizeRow(curRow);
      setStaffAttendanceTotals(st.role, Math.min(26, sum.totalWork), sum.totalOtDays);
    }
    persistMap(next);
    audioManager.playNotification();
    recordAgentAction('@HR', `Quét máy FaceID sáng ngày ${todayDay}/${selectedMonth0 + 1}: ${onTimeN} đúng giờ, ${lateN} đi muộn`);
    addNotification(
      'success',
      `📷 Máy FaceID 4 tầng đã điểm danh sáng ngày ${todayDay}/${selectedMonth0 + 1}: ${onTimeN} đúng giờ · ${lateN} đi muộn!`
    );
  };

  // 1-Click End-of-Day Check-Out & Auto-OT Calculation
  const handleBatchCheckOut = () => {
    const next = { ...sheetMap };
    let otCount = 0;
    for (const st of staff) {
      const rowKey = `${monthKey}|${st.role}`;
      const curRow = { ...(next[rowKey] || {}) };
      const cur = curRow[todayDay];
      if (!cur || cur.code === 'P' || cur.code === 'K' || cur.code === 'CN') continue;
      const isOt = Math.random() > 0.72;
      const outTime = isOt
        ? `19:${pad2(15 + Math.floor(Math.random() * 38))}`
        : `17:${pad2(31 + Math.floor(Math.random() * 24))}`;
      curRow[todayDay] = {
        ...cur,
        code: isOt ? 'OT' : cur.code === '' ? 'X' : cur.code,
        checkIn: cur.checkIn || '07:55',
        checkOut: outTime,
        otHours: isOt ? 2 : 0,
        note: isOt ? 'Chốt ca + Tăng ca 2h OT' : 'Chốt ca hành chính chuẩn',
      };
      next[rowKey] = curRow;
      if (isOt) otCount++;
      const sum = summarizeRow(curRow);
      setStaffAttendanceTotals(st.role, Math.min(26, sum.totalWork), sum.totalOtDays);
    }
    persistMap(next);
    audioManager.playCelebration();
    recordAgentAction('@HR', `Chốt Check-out cuối ca ngày ${todayDay}/${selectedMonth0 + 1} (${otCount} nhân sự OT)`);
    addNotification(
      'success',
      `🌙 Đã chốt Check-out cuối ca cho toàn đội (${otCount} nhân sự tăng ca OT) và đồng bộ tự động vào Quỹ Lương!`
    );
  };

  const handleToggleSingleTodayCheck = (st: StaffPayroll) => {
    const rowKey = `${monthKey}|${st.role}`;
    const curRow = { ...(sheetMap[rowKey] || {}) };
    const cur = curRow[todayDay];
    const nowTimeStr = `${pad2(new Date().getHours())}:${pad2(new Date().getMinutes())}`;
    if (!cur || !cur.checkIn) {
      curRow[todayDay] = {
        code: 'X',
        checkIn: nowTimeStr,
        device: getDeviceName(st.role),
        matchScore: 99.6,
        note: 'Chấm vào trực tiếp',
      };
      addNotification('success', `✅ Đã Check-in FaceID cho ${st.name} (${st.role}) lúc ${nowTimeStr}`);
    } else if (!cur.checkOut) {
      curRow[todayDay] = {
        ...cur,
        checkOut: nowTimeStr,
        note: 'Đã chốt giờ ra ca',
      };
      addNotification('info', `🌙 Đã Check-out cho ${st.name} (${st.role}) lúc ${nowTimeStr}`);
    } else {
      curRow[todayDay] = {
        ...cur,
        code: 'OT',
        checkOut: nowTimeStr,
        otHours: (cur.otHours || 0) + 1.5,
        note: `Ghi nhận OT +1.5h lúc ${nowTimeStr}`,
      };
      addNotification('success', `🔥 Đã ghi nhận tăng ca OT cho ${st.name} (${st.role})`);
    }
    const next = { ...sheetMap, [rowKey]: curRow };
    persistMap(next);
    const sum = summarizeRow(curRow);
    setStaffAttendanceTotals(st.role, Math.min(26, sum.totalWork), sum.totalOtDays);
  };

  // Export Realistic 2-Sheet Attendance Excel (.xlsx)
  const handleExportAttendanceExcel = () => {
    const wb = XLSX.utils.book_new();
    const dayHeaders = Array.from({ length: daysInMonth }, (_, i) => `${pad2(i + 1)}/${pad2(selectedMonth0 + 1)}`);

    const sheet1Rows = [
      [`BẢNG CHẤM CÔNG CHI TIẾT THÁNG ${pad2(selectedMonth0 + 1)}/${selectedYear} — ${companyName || 'CLAW3D CORP HQ'}`],
      [`Ký hiệu: X = Đủ công (1.0) | OT = Tăng ca (+1.5x) | M = Đi muộn | ½ = Nửa công | P = Nghỉ phép | K = Vắng KP | CN = Chủ nhật`],
      [],
      ['STT', 'Mã NV', 'Họ và Tên', 'Tầng', 'Phòng ban', ...dayHeaders, 'Tổng Công', 'Số lần Muộn', 'Giờ OT', 'Ngày Phép', 'Chuyên cần (%)'],
    ];

    staff.forEach((st, idx) => {
      const row = getRow(st.role);
      const sum = summarizeRow(row);
      const dayVals = Array.from({ length: daysInMonth }, (_, i) => {
        const c = row[i + 1]?.code || '';
        return c === 'H' ? '0.5' : c;
      });
      sheet1Rows.push([
        String(idx + 1),
        st.role,
        st.name,
        `T${getStaffFloor(st.role)}`,
        st.department,
        ...dayVals,
        String(sum.totalWork),
        String(sum.lateCount),
        String(sum.totalOtHours),
        String(sum.leaveCount),
        `${sum.punctualityPct}%`,
      ]);
    });

    const ws1 = XLSX.utils.aoa_to_sheet(sheet1Rows);
    XLSX.utils.book_append_sheet(wb, ws1, 'Bang_Cham_Cong_Thang');

    const sheet2Rows = [
      [`NHẬT KÝ MÁY CHẤM CÔNG FACEID NGÀY ${pad2(todayDay)}/${pad2(selectedMonth0 + 1)}/${selectedYear}`],
      [],
      ['STT', 'Nhân sự', 'Mã (@Role)', 'Tầng', 'Thiết bị Quét', 'Giờ Vào', 'Giờ Ra', 'Trạng Thái', 'Độ khớp FaceID', 'Ghi chú'],
    ];
    staff.forEach((st, idx) => {
      const c = getRow(st.role)[todayDay] || { code: '' as AttendanceCode };
      sheet2Rows.push([
        String(idx + 1),
        st.name,
        st.role,
        `T${getStaffFloor(st.role)}`,
        c.device || getDeviceName(st.role),
        c.checkIn || '--:--',
        c.checkOut || '--:--',
        CODE_META[c.code].label,
        c.matchScore ? `${c.matchScore}%` : '-',
        c.note || '',
      ]);
    });
    const ws2 = XLSX.utils.aoa_to_sheet(sheet2Rows);
    XLSX.utils.book_append_sheet(wb, ws2, 'Nhat_Ky_FaceID_Hom_Nay');

    const fileName = `CLAW3D_BangChamCong_T${pad2(selectedMonth0 + 1)}_${selectedYear}.xlsx`;
    XLSX.writeFile(wb, fileName);
    audioManager.playNotification();
    addNotification('success', `📊 Đã tải xuống ${fileName} (2 Sheet: Ma trận 31 ngày + Nhật ký FaceID)!`);
  };

  const weekdayShort = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

  return (
    <div className="bg-slate-950/75 border border-cyan-500/35 rounded-2xl p-4 space-y-3.5">
      {/* Top Bar: Title + Month Picker + 3 Real Biometric Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-black text-cyan-300 flex items-center gap-1.5">
              <CalendarDays className="w-4 h-4 text-cyan-400" />
              Bảng Chấm Công Thực Tế — Máy FaceID 4 Tầng
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold text-emerald-300">
              ● Live Sync Bảng Lương
            </span>
          </div>
          <p className="text-[10.5px] text-slate-400 mt-0.5">
            Bấm trực tiếp vào bất kỳ ô ngày nào để đổi trạng thái (X → OT → M → ½ → P → K) · Hệ thống tự tính lại ngày công & Quỹ lương.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={`${selectedYear}-${selectedMonth0}`}
            onChange={(e) => {
              const [y, m] = e.target.value.split('-').map(Number);
              setSelectedYear(y);
              setSelectedMonth0(m);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-white"
          >
            {[-2, -1, 0].map((offset) => {
              const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
              return (
                <option key={offset} value={`${d.getFullYear()}-${d.getMonth()}`}>
                  Tháng {pad2(d.getMonth() + 1)}/{d.getFullYear()}
                </option>
              );
            })}
          </select>

          <button
            type="button"
            onClick={handleBatchFaceIdCheckIn}
            className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 text-[11px] font-black flex items-center gap-1 shadow-md transition"
          >
            <Camera className="w-3.5 h-3.5" /> Quét FaceID Sáng
          </button>
          <button
            type="button"
            onClick={handleBatchCheckOut}
            className="px-2.5 py-1.5 rounded-xl bg-indigo-500/25 hover:bg-indigo-500 text-indigo-200 hover:text-white border border-indigo-400/40 text-[11px] font-extrabold flex items-center gap-1 transition"
          >
            <LogOut className="w-3.5 h-3.5" /> Chốt Ca & OT
          </button>
          <button
            type="button"
            onClick={handleExportAttendanceExcel}
            className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-400/40 text-[11px] font-extrabold flex items-center gap-1 transition"
          >
            <Download className="w-3.5 h-3.5" /> Xuất Excel (.xlsx)
          </button>
        </div>
      </div>

      {/* Live Today Biometric Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-emerald-500/30">
          <div className="text-[10px] text-slate-400">Có mặt hôm nay ({todayDay}/{selectedMonth0 + 1})</div>
          <div className="text-base font-black text-emerald-400 font-mono">
            {todayStats.present}/{staff.length} <span className="text-[10px] font-bold">({todayStats.rate}%)</span>
          </div>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-cyan-500/25">
          <div className="text-[10px] text-slate-400">Đúng giờ (X)</div>
          <div className="text-base font-black text-cyan-300 font-mono">{todayStats.onTime} người</div>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-violet-500/30">
          <div className="text-[10px] text-slate-400">Tăng ca (OT)</div>
          <div className="text-base font-black text-violet-300 font-mono">{todayStats.ot} người</div>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-amber-500/30">
          <div className="text-[10px] text-slate-400">Đi muộn (M)</div>
          <div className="text-base font-black text-amber-300 font-mono">{todayStats.late} người</div>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-indigo-500/30">
          <div className="text-[10px] text-slate-400">Nghỉ phép / Vắng</div>
          <div className="text-base font-black text-indigo-300 font-mono">
            {todayStats.leave}P · <span className="text-rose-400">{todayStats.absent}K</span>
          </div>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-white/10">
          <div className="text-[10px] text-slate-400">Đã Check-out ca</div>
          <div className="text-base font-black text-white font-mono">
            {todayStats.checkedOut}/{todayStats.present}
          </div>
        </div>
      </div>

      {/* Sub-mode Toggle + Search + Floor & Status Filters + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex p-0.5 rounded-xl bg-slate-900 border border-white/10">
            <button
              type="button"
              onClick={() => setSubMode('MATRIX')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                subMode === 'MATRIX' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              📅 Ma Trận {daysInMonth} Ngày
            </button>
            <button
              type="button"
              onClick={() => setSubMode('FACEID_LOG')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                subMode === 'FACEID_LOG' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              📷 Nhật Ký Quét FaceID Hôm Nay
            </button>
          </div>

          <div className="relative min-w-[175px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên, @Role, phòng..."
              className="w-full pl-8 pr-2.5 py-1 rounded-xl bg-slate-900 border border-white/10 text-[11px] text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          {(['ALL', 1, 2, 3, 4] as const).map((fl) => (
            <button
              key={String(fl)}
              type="button"
              onClick={() => setFloorFilter(fl)}
              className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border transition ${
                floorFilter === fl
                  ? 'bg-violet-500 text-white border-violet-400'
                  : 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/25'
              }`}
            >
              {fl === 'ALL' ? '4 Tầng' : `T${fl}`}
            </button>
          ))}

          {(
            [
              { id: 'ALL', label: 'Tất cả' },
              { id: 'ON_TIME', label: '✅ Đúng giờ' },
              { id: 'OT', label: '🔥 OT' },
              { id: 'LATE', label: '⚠️ Muộn' },
              { id: 'LEAVE', label: '📝 Phép/Vắng' },
            ] as const
          ).map((sf) => (
            <button
              key={sf.id}
              type="button"
              onClick={() => setStatusFilter(sf.id)}
              className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border transition ${
                statusFilter === sf.id
                  ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                  : 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/25'
              }`}
            >
              {sf.label}
            </button>
          ))}
        </div>

        {/* Compact Legend */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-300">
          {(['X', 'OT', 'M', 'H', 'P', 'K'] as AttendanceCode[]).map((c) => (
            <span key={c} className={`px-1.5 py-0.5 rounded border font-bold ${CODE_META[c].bg} ${CODE_META[c].text} ${CODE_META[c].border}`}>
              {CODE_META[c].short}
            </span>
          ))}
        </div>
      </div>

      {/* VIEW 1: REAL 31-DAY MONTHLY ATTENDANCE MATRIX */}
      {subMode === 'MATRIX' ? (
        <div className="overflow-auto max-h-[540px] rounded-xl border border-white/10 claw-scroll bg-slate-950/90">
          <table className="w-full text-left border-collapse text-[10.5px] min-w-[1180px]">
            <thead className="sticky top-0 z-20 bg-slate-900 text-slate-300 border-b border-white/15">
              <tr>
                <th className="sticky left-0 z-30 bg-slate-900 py-2 px-2.5 min-w-[185px] border-r border-white/10">
                  Nhân sự ({filteredStaff.length})
                </th>
                <th className="py-2 px-2 min-w-[105px] border-r border-white/10 text-center text-cyan-300">
                  Hôm nay ({pad2(todayDay)}/{pad2(selectedMonth0 + 1)})
                </th>
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const d = i + 1;
                  const dow = new Date(selectedYear, selectedMonth0, d).getDay();
                  const isTodayCol = isCurrentMonth && d === todayDay;
                  return (
                    <th
                      key={`dh-${d}`}
                      className={`py-1.5 px-1 text-center min-w-[30px] border-r border-white/5 ${
                        isTodayCol
                          ? 'bg-cyan-500/25 text-cyan-200 font-black'
                          : dow === 0
                          ? 'bg-rose-950/35 text-rose-300/80'
                          : dow === 6
                          ? 'bg-amber-950/20 text-amber-200/80'
                          : ''
                      }`}
                    >
                      <div className="text-[10px] leading-tight">{pad2(d)}</div>
                      <div className="text-[8.5px] opacity-75">{weekdayShort[dow]}</div>
                    </th>
                  );
                })}
                <th className="py-2 px-2 text-center bg-slate-900/95 border-l border-white/15 text-emerald-300 min-w-[54px]">
                  Công
                </th>
                <th className="py-2 px-2 text-center bg-slate-900/95 text-violet-300 min-w-[48px]">OT</th>
                <th className="py-2 px-2 text-center bg-slate-900/95 text-amber-300 min-w-[46px]">Muộn</th>
                <th className="py-2 px-2 text-center bg-slate-900/95 text-cyan-300 min-w-[60px]">Chuyên cần</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredStaff.map((st) => {
                const row = getRow(st.role);
                const sum = summarizeRow(row);
                const fl = getStaffFloor(st.role);
                const todayCell = row[todayDay];
                return (
                  <tr key={st.role} className="hover:bg-white/[0.035] group">
                    <td className="sticky left-0 z-10 bg-slate-950 group-hover:bg-slate-900 py-1.5 px-2.5 border-r border-white/10">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate max-w-[128px]">{st.name}</div>
                          <div className="text-[9.5px] text-slate-400 flex items-center gap-1">
                            <span className="text-cyan-400 font-mono">{st.role}</span>
                            <span className="px-1 rounded bg-violet-500/20 text-violet-200 text-[8.5px] font-bold">
                              T{fl}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onJumpTo3D(st.role)}
                          title={`Bay camera 3D tới ${st.role}`}
                          className="p-1 rounded bg-cyan-500/15 hover:bg-cyan-400 text-cyan-300 hover:text-slate-950 transition shrink-0"
                        >
                          <MapPin className="w-3 h-3" />
                        </button>
                      </div>
                    </td>

                    {/* Today In/Out Quick Cell */}
                    <td className="py-1 px-1.5 border-r border-white/10 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleSingleTodayCheck(st)}
                        title="Bấm để Check-in / Check-out / Ghi OT hôm nay"
                        className="w-full px-1.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 transition text-[9.5px] font-mono"
                      >
                        <div className="text-emerald-300 font-bold">
                          {todayCell?.checkIn || (todayCell?.code === 'P' ? 'Phép' : '--:--')}
                          <span className="text-slate-500"> - </span>
                          <span className="text-cyan-300">{todayCell?.checkOut || '--:--'}</span>
                        </div>
                      </button>
                    </td>

                    {/* Days 1..31 interactive cells */}
                    {Array.from({ length: daysInMonth }, (_, i) => {
                      const d = i + 1;
                      const cell = row[d] || { code: '' as AttendanceCode };
                      const meta = CODE_META[cell.code];
                      const isTodayCol = isCurrentMonth && d === todayDay;
                      const tip = [
                        `${st.name} (${st.role}) — ${pad2(d)}/${pad2(selectedMonth0 + 1)}/${selectedYear}`,
                        `Trạng thái: ${meta.label}`,
                        cell.checkIn ? `Giờ vào: ${cell.checkIn}` : '',
                        cell.checkOut ? `Giờ ra: ${cell.checkOut}` : '',
                        cell.device ? `Thiết bị: ${cell.device}` : '',
                        cell.note ? `Ghi chú: ${cell.note}` : '',
                        '→ Bấm để đổi mã chấm công',
                      ]
                        .filter(Boolean)
                        .join('\n');

                      return (
                        <td
                          key={`c-${st.role}-${d}`}
                          className={`p-0.5 text-center border-r border-white/5 ${
                            isTodayCol ? 'bg-cyan-500/10' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleCycleDayCell(st, d)}
                            title={tip}
                            className={`w-6 h-6 rounded-md border text-[9.5px] font-black transition ${meta.bg} ${meta.text} ${meta.border}`}
                          >
                            {meta.short}
                          </button>
                        </td>
                      );
                    })}

                    <td className="py-1.5 px-2 text-center font-mono font-black text-emerald-300 border-l border-white/15">
                      {sum.totalWork}
                    </td>
                    <td className="py-1.5 px-2 text-center font-mono font-bold text-violet-300">
                      {sum.totalOtHours > 0 ? `+${sum.totalOtHours}h` : '0'}
                    </td>
                    <td className="py-1.5 px-2 text-center font-mono font-bold text-amber-300">
                      {sum.lateCount}
                    </td>
                    <td className="py-1.5 px-2 text-center">
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-mono font-black ${
                          sum.punctualityPct >= 92
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : sum.punctualityPct >= 80
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {sum.punctualityPct}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* VIEW 2: LIVE BIOMETRIC FACEID CHECK-IN LOG TIMELINE */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[540px] overflow-y-auto claw-scroll pr-1">
          {filteredStaff.map((st) => {
            const cell = getRow(st.role)[todayDay] || { code: '' as AttendanceCode };
            const meta = CODE_META[cell.code];
            const fl = getStaffFloor(st.role);
            return (
              <div
                key={`log-${st.role}`}
                className="p-3 rounded-xl bg-slate-900/90 border border-white/10 hover:border-cyan-400/45 transition flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-white truncate">{st.name}</span>
                      <span className="text-[10px] font-mono text-cyan-400">{st.role}</span>
                      <span className="px-1 rounded bg-violet-500/20 text-violet-200 text-[9px] font-bold">T{fl}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {st.department} · {cell.device || getDeviceName(st.role)}
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full border text-[9.5px] font-black shrink-0 ${meta.bg} ${meta.text} ${meta.border}`}>
                    {meta.short} · {cell.code === 'M' ? `Muộn ${cell.lateMins ?? 12}p` : meta.label.split(' ')[0]}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-[10px] bg-slate-950/75 p-2 rounded-lg border border-white/5">
                  <div>
                    <div className="text-slate-500 flex items-center gap-0.5">
                      <Clock className="w-2.5 h-2.5 text-emerald-400" /> Giờ vào
                    </div>
                    <div className="font-mono font-bold text-emerald-300 mt-0.5">{cell.checkIn || '--:--'}</div>
                  </div>
                  <div>
                    <div className="text-slate-500 flex items-center gap-0.5">
                      <LogOut className="w-2.5 h-2.5 text-cyan-400" /> Giờ ra
                    </div>
                    <div className="font-mono font-bold text-cyan-300 mt-0.5">{cell.checkOut || 'Đang trực'}</div>
                  </div>
                  <div>
                    <div className="text-slate-500 flex items-center gap-0.5">
                      <ShieldCheck className="w-2.5 h-2.5 text-violet-400" /> FaceID
                    </div>
                    <div className="font-mono font-bold text-violet-200 mt-0.5">
                      {cell.matchScore ? `${cell.matchScore}%` : 'Thủ công'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="text-slate-400 truncate flex items-center gap-1">
                    {cell.code === 'M' || cell.code === 'K' ? (
                      <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                    )}
                    {cell.note || meta.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleSingleTodayCheck(st)}
                    className="px-2 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-400 text-cyan-200 hover:text-slate-950 font-extrabold text-[10px] shrink-0 flex items-center gap-1 transition"
                  >
                    <UserCheck className="w-3 h-3" />
                    {!cell.checkIn ? 'Check-in' : !cell.checkOut ? 'Check-out' : '+OT'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
