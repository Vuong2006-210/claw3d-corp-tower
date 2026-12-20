import * as XLSX from 'xlsx';
import { AGENTS, AgentRole, ZONES } from '../shared/officeData';
import { useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';

export interface DailyTaskRow {
  stt: number;
  code: string;
  role: string;
  title: string;
  department: string;
  content: string;
  priority: 'P0' | 'P1' | 'P2';
  status: string;
  time: string;
  isDone: boolean;
}

export interface DepartmentPerfRow {
  department: string;
  color: string;
  headcount: number;
  tasksDone: number;
  tasksTotal: number;
  avgEnergy: number;
  avgKpi: number;
  highlight: string;
}

export interface DailyReportSummary {
  dateDisplay: string;
  dateSlug: string;
  companyName: string;
  generatedAt: string;
  kpis: {
    totalRevenue: number;
    totalExpense: number;
    netProfit: number;
    debtCollected: number;
    outstandingDebt: number;
    totalOrders: number;
    newCustomers: number;
    videosProduced: number;
    tasksDone: number;
    tasksTotal: number;
    techFixed: number;
    techTotal: number;
    uptimePct: number;
    p0Resolved: number;
    activeStaffCount: number;
  };
  departments: DepartmentPerfRow[];
  workRows: DailyTaskRow[];
  orderRows: {
    id: string;
    source: string;
    customerName: string;
    itemsSummary: string;
    total: number;
    paid: number;
    debt: number;
    shippingStatus: string;
    createdAt: string;
  }[];
  cashRows: {
    id: string;
    date: string;
    type: string;
    owner: string;
    category: string;
    note: string;
    amount: number;
  }[];
  videoRows: {
    id: string;
    productName: string;
    durationLabel: string;
    aspect: string;
    tiktokStatus: string;
    views: number;
    leads: number;
    createdBy: string;
  }[];
  techRows: {
    id: string;
    assignee: string;
    title: string;
    severity: string;
    status: string;
    createdAt: string;
  }[];
}

const DEPT_CONFIG: { name: string; color: string; matchRoles: string[] }[] = [
  { name: 'T1 · Điều hành', color: '#F59E0B', matchRoles: ['@CEO', '@COO', '@Secretary'] },
  {
    name: 'T1 · Kỹ thuật',
    color: '#06B6D4',
    matchRoles: ['@CTO', '@Dev', '@QA', '@DevOps', '@Frontend', '@Backend', '@AI_Eng', '@SecOps'],
  },
  {
    name: 'T1 · Bán hàng & Kho',
    color: '#10B981',
    matchRoles: ['@Sales', '@Sales_B2B', '@Sales_Online', '@Warehouse'],
  },
  { name: 'T1 · CSKH', color: '#3B82F6', matchRoles: ['@CS', '@CS_VIP', '@Telesale'] },
  {
    name: 'T1 · Marketing & Studio AI',
    color: '#EC4899',
    matchRoles: ['@CMO', '@Designer', '@PM', '@VideoEditor', '@Content'],
  },
  { name: 'T1 · Tài chính', color: '#8B5CF6', matchRoles: ['@CFO', '@Accountant'] },
  { name: 'T1 · Pháp lý', color: '#64748B', matchRoles: ['@Legal'] },
  { name: 'T1 · Nhân sự', color: '#F97316', matchRoles: ['@HR', '@Recruiter'] },
  {
    name: 'T2 · R&D & AI Lab',
    color: '#8B5CF6',
    matchRoles: ['@AI_Lead', '@DataSci', '@ML_Ops', '@PromptEng', '@NLP_Eng', '@Vision_AI'],
  },
  {
    name: 'T2 · Học viện & Đối tác',
    color: '#06B6D4',
    matchRoles: ['@Trainer', '@Partner_Mgr', '@Mentor_AI', '@Curriculum', '@Alliance'],
  },
  {
    name: 'T3 · Cloud & NOC 24/7',
    color: '#6366F1',
    matchRoles: ['@CloudArch', '@NOC_Ops', '@NetSec', '@SRE_Lead', '@DBA_Admin'],
  },
  {
    name: 'T3 · Livestream & Media',
    color: '#EC4899',
    matchRoles: ['@Livestreamer', '@PodcastHost', '@Cameraman', '@SoundEng', '@LightingDir', '@SocialLive'],
  },
  {
    name: 'T4 · HĐQT & Chiến lược',
    color: '#F59E0B',
    matchRoles: ['@InvestorRel', '@StrategyDir', '@ChiefAdvisor', '@Fund_Mgr', '@BoardSec'],
  },
  {
    name: 'T4 · Sky VIP & Quốc tế',
    color: '#14B8A6',
    matchRoles: ['@VIP_Concierge', '@GlobalBiz', '@SkyHost', '@LuxuryCRM', '@ExportMgr'],
  },
];

function getRoleMeta(role: string) {
  const biz = useBusinessStore.getState();
  const st = biz.staff.find((s) => s.role === role);
  const ag = AGENTS.find((a) => a.id === role);
  const dept =
    DEPT_CONFIG.find((d) => d.matchRoles.includes(role))?.name ||
    st?.department ||
    (ag ? ZONES[ag.zone]?.name.replace('Phòng ', '') : 'Tập đoàn');
  return {
    title: st?.title || ag?.title || 'Nhân sự AI',
    department: dept,
  };
}

function fmtDateParts(now = new Date()) {
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const mi = String(now.getMinutes()).padStart(2, '0');
  return {
    dateDisplay: `${dd}/${mm}/${yyyy}`,
    dateSlug: `${yyyy}-${mm}-${dd}`,
    generatedAt: `${hh}:${mi} ${dd}/${mm}/${yyyy}`,
  };
}

function inferOrderSource(type: string, customerName: string): string {
  if (customerName.toLowerCase().includes('tiktok')) return 'TikTok @nocvuong06';
  if (type === 'POS') return 'POS';
  if (type === 'Báo giá') return 'CRM';
  return '/shop';
}

function mapKanbanStatus(status: string): { label: string; isDone: boolean } {
  if (status === 'DONE') return { label: 'Hoàn thành', isDone: true };
  if (status === 'REVIEW') return { label: 'Chờ Review / QA', isDone: false };
  if (status === 'IN_PROGRESS') return { label: 'Đang thực hiện', isDone: false };
  return { label: 'Chờ xử lý (Backlog)', isDone: false };
}

/**
 * Auto-calculates exact SheetJS !cols widths so Microsoft Excel never shows ### or clips Vietnamese text.
 */
function autoFitColumns(rows: (string | number)[][], minWidth = 12, maxWidth = 54): XLSX.ColInfo[] {
  const colWidths: number[] = [];
  for (const row of rows) {
    row.forEach((cell, colIdx) => {
      const str = cell === null || cell === undefined ? '' : String(cell);
      const longestLine = str.split(/\r?\n/).reduce((m, l) => Math.max(m, l.length), 0);
      // Numbers formatted with currency need extra breathing room
      const padded = typeof cell === 'number' ? Math.max(longestLine + 6, 16) : longestLine + 4;
      colWidths[colIdx] = Math.max(colWidths[colIdx] || minWidth, padded);
    });
  }
  return colWidths.map((w) => ({ wch: Math.min(maxWidth, Math.max(minWidth, w)) }));
}

export function buildDailyReportSummary(): DailyReportSummary {
  const biz = useBusinessStore.getState();
  const office = useOfficeStore.getState();
  const { dateDisplay, dateSlug, generatedAt } = fmtDateParts();

  // 1. Financial KPIs
  const totalRevenue = biz.cashbook
    .filter((c) => c.type === 'THU')
    .reduce((sum, c) => sum + c.amount, 0);
  const totalExpense = biz.cashbook
    .filter((c) => c.type === 'CHI')
    .reduce((sum, c) => sum + c.amount, 0);
  const netProfit = totalRevenue - totalExpense;
  const debtCollected = biz.cashbook
    .filter((c) => c.type === 'THU' && (c.category.toLowerCase().includes('nợ') || c.note.toLowerCase().includes('thu nợ')))
    .reduce((sum, c) => sum + c.amount, 0);
  const outstandingDebt = biz.customers.reduce((sum, c) => sum + (c.debt || 0), 0);

  // 2. Collect unified work log from Kanban + Agent Action History + Live Office Chat
  const workRows: DailyTaskRow[] = [];
  const seenKeys = new Set<string>();

  // 2A. Kanban tasks
  office.kanban.forEach((t) => {
    const meta = getRoleMeta(t.assignee);
    const st = mapKanbanStatus(t.status);
    const key = `K:${t.assignee}:${t.title}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    workRows.push({
      stt: workRows.length + 1,
      code: t.id,
      role: t.assignee,
      title: meta.title,
      department: meta.department,
      content: t.title,
      priority: t.priority,
      status: st.label,
      time: t.deadline || office.officeTime,
      isDone: st.isDone,
    });
  });

  // 2B. Tech tickets
  biz.techTickets.forEach((tk) => {
    const meta = getRoleMeta(tk.assignee);
    const isDone = tk.status === 'Hoàn thành';
    const key = `T:${tk.assignee}:${tk.title}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    workRows.push({
      stt: workRows.length + 1,
      code: tk.id,
      role: tk.assignee,
      title: meta.title,
      department: meta.department,
      content: tk.title,
      priority: tk.severity,
      status: tk.status,
      time: tk.createdAt,
      isDone,
    });
  });

  // 2C. Per-Agent action history (covers all 28 agents!)
  const activeRoles = AGENTS.filter((a) => !biz.dismissedRoles.includes(a.id));
  activeRoles.forEach((ag) => {
    const vital = office.agentVitals[ag.id];
    const meta = getRoleMeta(ag.id);
    const hist = vital?.history ?? [];
    hist.slice(0, 3).forEach((entry, idx) => {
      const key = `H:${ag.id}:${entry.text}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      workRows.push({
        stt: workRows.length + 1,
        code: `ACT-${ag.id.replace('@', '').slice(0, 4).toUpperCase()}-${idx + 1}`,
        role: ag.id,
        title: meta.title,
        department: meta.department,
        content: entry.text,
        priority: 'P2',
        status: 'Đã thực hiện',
        time: entry.time,
        isDone: true,
      });
    });
  });

  // 2D. Important work logs from Live Office Chat
  office.officeChat.slice(0, 20).forEach((chat, idx) => {
    if (!chat.sender.startsWith('@')) return;
    const meta = getRoleMeta(chat.sender);
    const content = chat.target ? `[Trao đổi ${chat.target}] ${chat.text}` : chat.text;
    const key = `C:${chat.sender}:${chat.text.slice(0, 40)}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    workRows.push({
      stt: workRows.length + 1,
      code: `LOG-${String(idx + 1).padStart(2, '0')}`,
      role: chat.sender,
      title: meta.title,
      department: meta.department,
      content,
      priority: chat.category === 'ALERT' ? 'P0' : 'P2',
      status: 'Đã ghi nhận',
      time: chat.time,
      isDone: chat.category !== 'ALERT',
    });
  });

  // 3. Department performance breakdown (8 departments)
  const departments: DepartmentPerfRow[] = DEPT_CONFIG.map((cfg) => {
    const members = biz.staff.filter(
      (s) => !biz.dismissedRoles.includes(s.role) && cfg.matchRoles.includes(s.role)
    );
    const deptTasks = workRows.filter((r) => r.department === cfg.name);
    const tasksDone = deptTasks.filter((r) => r.isDone).length;
    const avgEnergy =
      members.length > 0
        ? Math.round(
            members.reduce((sum, m) => sum + (office.agentVitals[m.role as AgentRole]?.energy ?? 85), 0) /
              members.length
          )
        : 85;
    const avgKpi =
      members.length > 0
        ? Math.round(members.reduce((sum, m) => sum + (m.kpiPercent ?? 92), 0) / members.length)
        : 92;

    const latestHighlight =
      deptTasks.find((t) => !t.content.startsWith('Check-in tại'))?.content ||
      deptTasks[0]?.content ||
      'Vận hành ổn định theo mục tiêu Sprint';

    return {
      department: cfg.name,
      color: cfg.color,
      headcount: members.length,
      tasksDone,
      tasksTotal: deptTasks.length,
      avgEnergy,
      avgKpi,
      highlight: latestHighlight,
    };
  });

  // 4. Orders & Cashbook (Sheet 3)
  const orderRows = biz.orders.map((o) => ({
    id: o.id,
    source: inferOrderSource(o.type, o.customerName),
    customerName: o.customerName,
    itemsSummary: o.items.map((it) => `${it.name} (x${it.qty})`).join(', '),
    total: o.total,
    paid: o.paid,
    debt: o.debt,
    shippingStatus: o.shippingStatus,
    createdAt: o.createdAt,
  }));

  const cashRows = biz.cashbook.map((c) => ({
    id: c.id,
    date: c.date,
    type: c.type === 'THU' ? 'Thu' : 'Chi',
    owner: c.category.toLowerCase().includes('lương') || c.type === 'CHI' ? '@CFO' : '@Accountant',
    category: c.category,
    note: c.note,
    amount: c.amount,
  }));

  // 5. Marketing Videos & Tech Tickets/Server Incidents (Sheet 4)
  const videoRows = biz.marketingVideos.map((v) => ({
    id: v.id,
    productName: `${v.productName} (${v.sku})`,
    durationLabel: `${v.durationSec ?? 15}s`,
    aspect: v.aspect,
    tiktokStatus: v.status === 'Đang viral' ? 'Đã đăng @nocvuong06 (Đang viral)' : 'Đã đăng @nocvuong06',
    views: v.views,
    leads: v.leadsGenerated,
    createdBy: v.createdBy,
  }));

  const techRows = [
    ...biz.techTickets.map((t) => ({
      id: t.id,
      assignee: t.assignee,
      title: t.title,
      severity: t.severity,
      status: t.status,
      createdAt: t.createdAt,
    })),
    ...biz.opsLive.incidents.map((inc) => ({
      id: inc.id,
      assignee: '@DevOps',
      title: `[Server ${inc.nodeId}] ${inc.title}`,
      severity: inc.severity,
      status: inc.status === 'RESOLVED' ? 'Đã xử lý' : 'Đang mở',
      createdAt: inc.createdAt,
    })),
  ];

  const techFixed = techRows.filter((t) => t.status === 'Hoàn thành' || t.status === 'Đã xử lý').length;
  const p0Resolved = techRows.filter(
    (t) => t.severity === 'P0' && (t.status === 'Hoàn thành' || t.status === 'Đã xử lý')
  ).length;
  const uptimePct = biz.opsLive.connected
    ? biz.opsLive.p0Count > 0
      ? 99.4
      : 99.99
    : 99.99;

  return {
    dateDisplay,
    dateSlug,
    companyName: biz.companyProfile.name,
    generatedAt,
    kpis: {
      totalRevenue,
      totalExpense,
      netProfit,
      debtCollected,
      outstandingDebt,
      totalOrders: biz.orders.length,
      newCustomers: biz.customers.length,
      videosProduced: biz.marketingVideos.length,
      tasksDone: workRows.filter((r) => r.isDone).length,
      tasksTotal: workRows.length,
      techFixed,
      techTotal: techRows.length,
      uptimePct,
      p0Resolved,
      activeStaffCount: biz.staff.filter((s) => !biz.dismissedRoles.includes(s.role)).length,
    },
    departments,
    workRows,
    orderRows,
    cashRows,
    videoRows,
    techRows,
  };
}

export function buildDailyReportWorkbook(summary: DailyReportSummary = buildDailyReportSummary()): {
  workbook: XLSX.WorkBook;
  fileName: string;
  summary: DailyReportSummary;
} {
  const wb = XLSX.utils.book_new();
  const k = summary.kpis;

  // =========================================================================
  // SHEET 1: Tong_Quan_Ngay
  // =========================================================================
  const sheet1Rows: (string | number)[][] = [
    [`BÁO CÁO TỔNG KẾT HOẠT ĐỘNG NGÀY ${summary.dateDisplay} — ${summary.companyName}`],
    [`Thời gian xuất báo cáo: ${summary.generatedAt} | Quy mô nhân sự hoạt động: ${k.activeStaffCount} AI Agents`],
    [],
    ['I. CHỈ SỐ KPI TỔNG HỢP TRONG NGÀY', 'GIÁ TRỊ', 'ĐƠN VỊ / GHI CHÚ'],
    ['Tổng doanh thu trong ngày', k.totalRevenue, 'VNĐ (Tổng phiếu Thu thực tế)'],
    ['Tổng chi phí trong ngày', k.totalExpense, 'VNĐ (Tổng phiếu Chi thực tế)'],
    ['Lợi nhuận ròng trong ngày', k.netProfit, 'VNĐ (Doanh thu - Chi phí)'],
    ['Công nợ đã thu hồi', k.debtCollected, `VNĐ (Còn phải thu: ${k.outstandingDebt.toLocaleString('vi-VN')} đ)`],
    ['Tổng số đơn hàng (POS + /shop + CRM)', k.totalOrders, 'Đơn hàng đã ghi nhận'],
    ['Tổng khách hàng CRM & TikTok @nocvuong06', k.newCustomers, 'Hồ sơ khách hàng đang chăm sóc'],
    ['Tổng số Video AI đã sản xuất', k.videosProduced, 'Video từ Pro AI Video Studio'],
    ['Tổng công việc hoàn thành / Tổng giao', `${k.tasksDone} / ${k.tasksTotal}`, `Tỷ lệ hoàn thành: ${k.tasksTotal > 0 ? Math.round((k.tasksDone / k.tasksTotal) * 100) : 100}%`],
    ['Tình trạng Kỹ thuật & Server', `${k.techFixed}/${k.techTotal} ticket đã fix`, `Uptime: ${k.uptimePct}% · Sự cố P0 đã xử lý: ${k.p0Resolved}`],
    [],
    ['II. HIỆU SUẤT THEO 8 PHÒNG BAN', 'Nhân sự', 'Việc xong / Tổng', 'Năng lượng TB', 'KPI TB', 'Đầu việc nổi bật trong ngày'],
    ...summary.departments.map((d) => [
      d.department,
      d.headcount,
      `${d.tasksDone} / ${d.tasksTotal}`,
      `${d.avgEnergy}%`,
      `${d.avgKpi}%`,
      d.highlight,
    ]),
  ];

  const ws1 = XLSX.utils.aoa_to_sheet(sheet1Rows);
  ws1['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } },
  ];
  ws1['!cols'] = autoFitColumns(sheet1Rows, 14, 52);
  XLSX.utils.book_append_sheet(wb, ws1, 'Tong_Quan_Ngay');

  // =========================================================================
  // SHEET 2: Chi_Tiet_Cong_Viec
  // =========================================================================
  const sheet2Rows: (string | number)[][] = [
    [
      'STT',
      'Mã Task',
      'Nhân sự (@Role)',
      'Chức vụ',
      'Phòng ban',
      'Nội dung công việc đã làm',
      'Độ ưu tiên (P0/P1/P2)',
      'Trạng thái',
      'Thời gian ghi nhận',
    ],
    ...summary.workRows.map((r) => [
      r.stt,
      r.code,
      r.role,
      r.title,
      r.department,
      r.content,
      r.priority,
      r.status,
      r.time,
    ]),
    [
      '',
      'TỔNG CỘNG',
      `${k.activeStaffCount} nhân sự`,
      '',
      '8 phòng ban',
      `Hoàn thành ${k.tasksDone} / ${k.tasksTotal} đầu việc trong ngày`,
      '',
      `${k.tasksTotal > 0 ? Math.round((k.tasksDone / k.tasksTotal) * 100) : 100}%`,
      summary.generatedAt,
    ],
  ];

  const ws2 = XLSX.utils.aoa_to_sheet(sheet2Rows);
  ws2['!cols'] = autoFitColumns(sheet2Rows, 10, 56);
  XLSX.utils.book_append_sheet(wb, ws2, 'Chi_Tiet_Cong_Viec');

  // =========================================================================
  // SHEET 3: Ban_Hang_Tai_Chinh
  // =========================================================================
  const sheet3Rows: (string | number)[][] = [
    ['BẢNG A — ĐƠN HÀNG TRONG NGÀY (POS / /shop / CRM)'],
    ['Mã đơn', 'Nguồn', 'Khách hàng', 'Sản phẩm', 'Tổng tiền (VNĐ)', 'Đã thanh toán (VNĐ)', 'Còn nợ (VNĐ)', 'Trạng thái giao vận'],
    ...(summary.orderRows.length > 0
      ? summary.orderRows.map((o) => [
          o.id,
          o.source,
          o.customerName,
          o.itemsSummary,
          o.total,
          o.paid,
          o.debt,
          o.shippingStatus,
        ])
      : [['-', '-', 'Chưa phát sinh đơn hàng mới', '-', 0, 0, 0, '-']]),
    [
      'TỔNG ĐƠN',
      `${summary.orderRows.length} đơn`,
      '',
      '',
      summary.orderRows.reduce((s, o) => s + o.total, 0),
      summary.orderRows.reduce((s, o) => s + o.paid, 0),
      summary.orderRows.reduce((s, o) => s + o.debt, 0),
      '',
    ],
    [],
    ['BẢNG B — PHIẾU THU / CHI & THU HỒI CÔNG NỢ'],
    ['Thời gian', 'Loại (Thu/Chi)', 'Người phụ trách', 'Danh mục', 'Nội dung chi tiết', 'Số tiền (VNĐ)'],
    ...(summary.cashRows.length > 0
      ? summary.cashRows.map((c) => [c.date, c.type, c.owner, c.category, c.note, c.amount])
      : [['-', '-', '@CFO', '-', 'Chưa có giao dịch sổ quỹ', 0]]),
    ['TỔNG THU / CHI', `Thu: ${k.totalRevenue.toLocaleString('vi-VN')} đ`, `Chi: ${k.totalExpense.toLocaleString('vi-VN')} đ`, 'Lợi nhuận ròng', '', k.netProfit],
  ];

  const ws3 = XLSX.utils.aoa_to_sheet(sheet3Rows);
  ws3['!cols'] = autoFitColumns(sheet3Rows, 14, 52);
  XLSX.utils.book_append_sheet(wb, ws3, 'Ban_Hang_Tai_Chinh');

  // =========================================================================
  // SHEET 4: Marketing_Ky_Thuat
  // =========================================================================
  const sheet4Rows: (string | number)[][] = [
    ['BẢNG A — VIDEO MARKETING AI & KÊNH TIKTOK @nocvuong06'],
    ['Mã Video', 'Sản phẩm', 'Thời lượng', 'Tỷ lệ', 'Trạng thái đăng TikTok @nocvuong06', 'Lượt xem ước tính', 'Khách đổ về CRM'],
    ...(summary.videoRows.length > 0
      ? summary.videoRows.map((v) => [
          v.id,
          v.productName,
          v.durationLabel,
          v.aspect,
          v.tiktokStatus,
          v.views,
          v.leads,
        ])
      : [['-', 'Chưa render video mới trong phiên này (bấm Quay Video AI tại Tab 3)', '-', '9:16', 'Sẵn sàng', 0, 0]]),
    [],
    ['BẢNG B — TICKET KỸ THUẬT & SỰ CỐ SERVER OPS'],
    ['Mã Ticket', 'Người xử lý', 'Nội dung kỹ thuật / Sự cố', 'Mức độ', 'Trạng thái', 'Thời gian'],
    ...(summary.techRows.length > 0
      ? summary.techRows.map((t) => [t.id, t.assignee, t.title, t.severity, t.status, t.createdAt])
      : [['-', '@CTO', 'Hệ thống vận hành ổn định 99.99%', 'P2', 'Hoàn thành', summary.generatedAt]]),
  ];

  const ws4 = XLSX.utils.aoa_to_sheet(sheet4Rows);
  ws4['!cols'] = autoFitColumns(sheet4Rows, 14, 54);
  XLSX.utils.book_append_sheet(wb, ws4, 'Marketing_Ky_Thuat');

  const fileName = `CLAW3D_TongHopNgay_${summary.dateSlug}.xlsx`;
  return { workbook: wb, fileName, summary };
}

export function exportDailyReportToExcel(): {
  fileName: string;
  sheetNames: string[];
  summary: DailyReportSummary;
} {
  const { workbook, fileName, summary } = buildDailyReportWorkbook();
  XLSX.writeFile(workbook, fileName, { bookType: 'xlsx', compression: true });
  return {
    fileName,
    sheetNames: workbook.SheetNames,
    summary,
  };
}
