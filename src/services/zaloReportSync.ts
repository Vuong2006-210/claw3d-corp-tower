import { ZALO_BOT_API_BASE } from '../config/api';
import { buildDailyReportSummary } from '../utils/exportDailyExcel';
import { useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';

let syncTimer: number | null = null;
let debounceTimer: number | null = null;
let unsubBiz: (() => void) | null = null;
let unsubOffice: (() => void) | null = null;

function buildFloorBreakdown(
  departments: ReturnType<typeof buildDailyReportSummary>['departments']
) {
  const buckets = [
    { floor: 1, prefix: 'T1 ·', label: 'T1 Kinh doanh & Vận hành', headcount: 0, tasksDone: 0, tasksTotal: 0 },
    { floor: 2, prefix: 'T2 ·', label: 'T2 R&D AI Lab & Học viện', headcount: 0, tasksDone: 0, tasksTotal: 0 },
    { floor: 3, prefix: 'T3 ·', label: 'T3 Cloud NOC & Media', headcount: 0, tasksDone: 0, tasksTotal: 0 },
    { floor: 4, prefix: 'T4 ·', label: 'T4 HĐQT & Sky VIP', headcount: 0, tasksDone: 0, tasksTotal: 0 },
  ];

  for (const d of departments) {
    const target = buckets.find((b) => d.department.startsWith(b.prefix)) || buckets[0];
    target.headcount += d.headcount;
    target.tasksDone += d.tasksDone;
    target.tasksTotal += d.tasksTotal;
  }

  return buckets.map((b) => ({
    floor: b.floor,
    label: b.label,
    headcount: b.headcount,
    tasksDone: b.tasksDone,
    tasksTotal: b.tasksTotal,
    completionPct: b.tasksTotal > 0 ? Math.round((b.tasksDone / b.tasksTotal) * 100) : 100,
  }));
}

export function buildRichZaloReportPayload() {
  const summary = buildDailyReportSummary();
  const biz = useBusinessStore.getState();
  const { kpis } = summary;

  const meaningful = summary.workRows.filter((r) => !r.content.startsWith('Check-in tại'));
  const highlights = (meaningful.length > 0 ? meaningful : summary.workRows).slice(0, 8).map((r) => ({
    role: r.role,
    department: r.department,
    content: r.content,
    status: r.status,
    priority: r.priority,
  }));

  // Low stock & top products
  const lowStockItems = biz.products
    .filter((p) => p.stock <= 5)
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 8)
    .map((p) => ({
      sku: p.sku,
      name: p.name,
      stock: p.stock,
      price: p.price,
    }));

  const soldMap = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const ord of biz.orders) {
    for (const item of ord.items || []) {
      const cur = soldMap.get(item.name) || { name: item.name, qty: 0, revenue: 0 };
      cur.qty += item.qty || 1;
      cur.revenue += (item.qty || 1) * (item.price || 0);
      soldMap.set(item.name, cur);
    }
  }
  const topProducts = Array.from(soldMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  // Recent orders & VIP count
  const vipOrdersCount = biz.orders.filter((o) => o.total >= 30_000_000).length;
  const recentOrders = biz.orders.slice(0, 6).map((o) => ({
    id: o.id,
    customerName: o.customerName,
    total: o.total,
    debt: o.debt,
    shippingStatus: o.shippingStatus,
    createdAt: o.createdAt,
  }));

  // Overdue debts
  const overdueCustomers = biz.customers
    .filter((c) => (c.debt || 0) > 0 && c.debtStatus === 'Quá hạn')
    .sort((a, b) => b.debt - a.debt);
  const overdueDebtAmount = overdueCustomers.reduce((sum, c) => sum + (c.debt || 0), 0);

  // CRM Funnel
  const crmFunnel = {
    moi: biz.customers.filter((c) => c.stage === 'Mới').length,
    tuVan: biz.customers.filter((c) => c.stage === 'Đang tư vấn').length,
    baoGia: biz.customers.filter((c) => c.stage === 'Báo giá').length,
    chot: biz.customers.filter((c) => c.stage === 'Chốt').length,
    hotLeads: biz.customers
      .filter((c) => c.stage === 'Báo giá' || c.stage === 'Đang tư vấn')
      .slice(0, 5)
      .map((c) => ({
        name: c.name,
        company: c.company,
        stage: c.stage,
        debt: c.debt || 0,
      })),
  };

  // Tech open tickets
  const openTickets = biz.techTickets
    .filter((t) => t.status !== 'Hoàn thành')
    .slice(0, 6)
    .map((t) => ({
      id: t.id,
      title: t.title,
      severity: t.severity,
      assignee: t.assignee,
      status: t.status,
    }));

  // Video AI summary
  const totalViews = biz.marketingVideos.reduce((s, v) => s + (v.views || 0), 0);
  const totalLeads = biz.marketingVideos.reduce((s, v) => s + (v.leadsGenerated || 0), 0);

  // Floor & Department breakdown
  const floorBreakdown = buildFloorBreakdown(summary.departments);
  const departments = summary.departments.map((d) => ({
    name: d.department,
    headcount: d.headcount,
    tasksDone: d.tasksDone,
    tasksTotal: d.tasksTotal,
    avgEnergy: d.avgEnergy,
    highlight: d.highlight,
  }));

  return {
    companyName: summary.companyName || biz.companyProfile.name || 'CLAW3D CORP TOWER',
    sprintGoal: biz.companyProfile.sprintGoal || '',
    revenueToday: kpis.totalRevenue,
    totalExpense: kpis.totalExpense,
    netProfit: kpis.netProfit,
    revenueTarget: biz.companyProfile.revenueTarget || 15_000_000_000,
    debtCollected: kpis.debtCollected,
    outstandingDebt: kpis.outstandingDebt,
    overdueDebtCount: overdueCustomers.length,
    overdueDebtAmount,
    overdueList: overdueCustomers.slice(0, 4).map((c) => ({
      name: c.name,
      company: c.company,
      debt: c.debt,
    })),
    totalOrders: kpis.totalOrders,
    vipOrdersCount,
    newCustomers: kpis.newCustomers,
    videosProduced: kpis.videosProduced,
    videoSummary: {
      total: kpis.videosProduced,
      totalViews,
      totalLeads,
      latestTitle: biz.marketingVideos[0]?.productName || '',
    },
    tasksDone: kpis.tasksDone,
    tasksTotal: kpis.tasksTotal,
    activeStaffCount: kpis.activeStaffCount || 60,
    totalInventoryValue: biz.products.reduce((s, p) => s + p.stock * p.cost, 0),
    totalSkuCount: biz.products.length,
    lowStockItems,
    topProducts,
    recentOrders,
    crmFunnel,
    floorBreakdown,
    departments,
    techSummary: {
      fixed: kpis.techFixed,
      total: kpis.techTotal,
      openP0: openTickets.filter((t) => t.severity === 'P0').length,
      openP1: openTickets.filter((t) => t.severity === 'P1').length,
      uptimePct: kpis.uptimePct,
      openTickets,
    },
    highlights,
    llmConfig:
      biz.companyProfile.llmProvider !== 'OFFLINE' && biz.companyProfile.llmApiKey
        ? {
            provider: biz.companyProfile.llmProvider,
            apiKey: biz.companyProfile.llmApiKey,
          }
        : undefined,
  };
}

export async function syncDailyReportToZaloBot(): Promise<{ ok: boolean; syncedAt?: string }> {
  try {
    const payload = buildRichZaloReportPayload();
    const resp = await fetch(`${ZALO_BOT_API_BASE}/sync-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) return { ok: false };
    return (await resp.json()) as { ok: boolean; syncedAt?: string };
  } catch {
    return { ok: false };
  }
}

function scheduleDebouncedSync() {
  if (debounceTimer !== null) window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(() => {
    debounceTimer = null;
    void syncDailyReportToZaloBot();
  }, 4000);
}

/**
 * Starts silent background synchronization to `POST /api/zalo-bot/sync-report`
 * every 60 seconds AND whenever orders, videos, tech tickets, or kanban tasks change.
 */
export function startZaloDailyReportSync(): () => void {
  // Delay initial sync 3.5s so WebGL 3D scene finishes initial mount smoothly without network contention
  const initTimer = window.setTimeout(() => {
    void syncDailyReportToZaloBot();
  }, 3500);

  if (syncTimer !== null) window.clearInterval(syncTimer);
  syncTimer = window.setInterval(() => {
    void syncDailyReportToZaloBot();
  }, 60_000);

  let lastOrderCount = useBusinessStore.getState().orders.length;
  let lastVideoCount = useBusinessStore.getState().marketingVideos.length;
  let lastTicketCount = useBusinessStore.getState().techTickets.length;
  unsubBiz = useBusinessStore.subscribe((st) => {
    if (
      st.orders.length !== lastOrderCount ||
      st.marketingVideos.length !== lastVideoCount ||
      st.techTickets.length !== lastTicketCount
    ) {
      lastOrderCount = st.orders.length;
      lastVideoCount = st.marketingVideos.length;
      lastTicketCount = st.techTickets.length;
      scheduleDebouncedSync();
    }
  });

  let lastKanbanDone = useOfficeStore.getState().kanban.filter((k) => k.status === 'DONE').length;
  unsubOffice = useOfficeStore.subscribe((st) => {
    const doneNow = st.kanban.filter((k) => k.status === 'DONE').length;
    if (doneNow !== lastKanbanDone) {
      lastKanbanDone = doneNow;
      scheduleDebouncedSync();
    }
  });

  return () => {
    window.clearTimeout(initTimer);
    if (syncTimer !== null) window.clearInterval(syncTimer);
    if (debounceTimer !== null) window.clearTimeout(debounceTimer);
    syncTimer = null;
    debounceTimer = null;
    unsubBiz?.();
    unsubOffice?.();
    unsubBiz = null;
    unsubOffice = null;
  };
}
