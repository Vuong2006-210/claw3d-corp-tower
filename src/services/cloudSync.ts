import { BACKEND_ORIGIN } from '../config/api';
import { CashEntry, CustomerItem, ProductItem, SalesOrder, useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';
import { audioManager } from '../engine/AudioManager';

let pollTimer: number | null = null;
let pushTimer: number | null = null;
let unsubBiz: (() => void) | null = null;
let knownOrderIds = new Set<string>();
let knownPaidIds = new Set<string>();

interface DbSyncResponse {
  ok?: boolean;
  orders?: (SalesOrder & { paymentStatus?: string })[];
  customers?: CustomerItem[];
  cashbook?: CashEntry[];
  products?: ProductItem[];
}

function applyBackendUpdates(data: DbSyncResponse, silent = false) {
  if (!data?.ok) return;
  const biz = useBusinessStore.getState();
  const office = useOfficeStore.getState();

  let newShopOrders = 0;
  let newlyConfirmedPayments = 0;

  const mergedOrdersMap = new Map<string, SalesOrder>(biz.orders.map((o) => [o.id, o]));
  for (const bo of data.orders || []) {
    const existing = mergedOrdersMap.get(bo.id);
    const isNowPaid = bo.paymentStatus === 'PAID' || (bo.debt <= 0 && bo.paid > 0);
    if (!existing) {
      mergedOrdersMap.set(bo.id, bo);
      if (!silent && !knownOrderIds.has(bo.id)) newShopOrders++;
    } else if (isNowPaid && existing.debt > 0) {
      mergedOrdersMap.set(bo.id, { ...existing, ...bo });
      if (!silent && !knownPaidIds.has(bo.id)) newlyConfirmedPayments++;
    }
    knownOrderIds.add(bo.id);
    if (isNowPaid) knownPaidIds.add(bo.id);
  }

  const mergedCustomersMap = new Map<string, CustomerItem>(biz.customers.map((c) => [c.id, c]));
  for (const bc of data.customers || []) {
    if (!mergedCustomersMap.has(bc.id)) mergedCustomersMap.set(bc.id, bc);
    else {
      const cur = mergedCustomersMap.get(bc.id)!;
      mergedCustomersMap.set(bc.id, { ...cur, debt: Math.min(cur.debt, bc.debt), debtStatus: bc.debt <= 0 ? 'Đã thu' : cur.debtStatus });
    }
  }

  const mergedCashMap = new Map<string, CashEntry>(biz.cashbook.map((c) => [c.id, c]));
  for (const bcb of data.cashbook || []) {
    if (!mergedCashMap.has(bcb.id)) mergedCashMap.set(bcb.id, bcb);
  }

  // Only mutate store if new records or payment confirmations arrived from Backend
  if (
    mergedOrdersMap.size !== biz.orders.length ||
    mergedCustomersMap.size !== biz.customers.length ||
    mergedCashMap.size !== biz.cashbook.length ||
    newlyConfirmedPayments > 0
  ) {
    useBusinessStore.setState({
      orders: Array.from(mergedOrdersMap.values()).slice(0, 120),
      customers: Array.from(mergedCustomersMap.values()).slice(0, 120),
      cashbook: Array.from(mergedCashMap.values()).slice(0, 200),
    });

    if (newlyConfirmedPayments > 0) {
      audioManager.playCashRegister();
      office.addNotification(
        'success',
        `💸 Đã tự động xác nhận thanh toán ngân hàng (${newlyConfirmedPayments} đơn) & cập nhật Sổ quỹ!`
      );
    } else if (newShopOrders > 0) {
      audioManager.playCashRegister();
      office.addNotification('success', `🛒 Có ${newShopOrders} đơn hàng thật mới từ trang bán hàng /shop!`);
      office.spawnVisitor('CUSTOMER', 'Khách đặt đơn /shop');
    }
  }
}

export async function syncBusinessWithCloud(silent = false): Promise<boolean> {
  try {
    const biz = useBusinessStore.getState();
    const resp = await fetch(`${BACKEND_ORIGIN}/api/db/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        companyProfile: {
          name: biz.companyProfile.name,
          industry: biz.companyProfile.industry,
          sprintGoal: biz.companyProfile.sprintGoal,
          revenueTarget: biz.companyProfile.revenueTarget,
        },
        products: biz.products,
        orders: biz.orders.slice(0, 80),
        customers: biz.customers.slice(0, 80),
        cashbook: biz.cashbook.slice(0, 120),
      }),
    });
    if (!resp.ok) return false;
    const data = (await resp.json()) as DbSyncResponse;
    applyBackendUpdates(data, silent);
    return true;
  } catch {
    return false;
  }
}

/**
 * Starts 2-way synchronization between Frontend useBusinessStore and Backend Real Database (:4000).
 * Pulls new /shop orders & automatic SePay/VietQR confirmations every 15 seconds.
 */
export function startCloudBusinessSync(): () => void {
  const initialBiz = useBusinessStore.getState();
  knownOrderIds = new Set(initialBiz.orders.map((o) => o.id));
  knownPaidIds = new Set(initialBiz.orders.filter((o) => o.debt <= 0 && o.paid > 0).map((o) => o.id));

  const bootTimer = window.setTimeout(() => {
    void syncBusinessWithCloud(true);
  }, 2200);

  if (pollTimer !== null) window.clearInterval(pollTimer);
  pollTimer = window.setInterval(() => {
    void syncBusinessWithCloud(false);
  }, 15_000);

  let lastSig = `${initialBiz.orders.length}:${initialBiz.products.length}:${initialBiz.cashbook.length}`;
  unsubBiz = useBusinessStore.subscribe((st) => {
    const nextSig = `${st.orders.length}:${st.products.length}:${st.cashbook.length}`;
    if (nextSig !== lastSig) {
      lastSig = nextSig;
      if (pushTimer !== null) window.clearTimeout(pushTimer);
      pushTimer = window.setTimeout(() => {
        pushTimer = null;
        void syncBusinessWithCloud(true);
      }, 3000);
    }
  });

  return () => {
    window.clearTimeout(bootTimer);
    if (pollTimer !== null) window.clearInterval(pollTimer);
    if (pushTimer !== null) window.clearTimeout(pushTimer);
    unsubBiz?.();
    pollTimer = null;
    pushTimer = null;
    unsubBiz = null;
  };
}
