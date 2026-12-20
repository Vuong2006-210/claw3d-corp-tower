import fs from 'fs';
import { dataFilePath, resolveDataDir } from './dataDir.js';

const LOCAL_DB_FILE = dataFilePath('claw3d_db.json');
const SUPABASE_CFG_FILE = dataFilePath('claw3d_supabase_config.json');

function loadSavedSupabaseCfg() {
  try {
    if (fs.existsSync(SUPABASE_CFG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SUPABASE_CFG_FILE, 'utf-8'));
      return {
        url: String(parsed?.url || '').trim().replace(/\/+$/, ''),
        key: String(parsed?.key || '').trim(),
      };
    }
  } catch {
    // ignore
  }
  return { url: '', key: '' };
}

const DEFAULT_PRODUCTS = [
  { id: 'P1', sku: 'CLAW-ENT', name: 'Gói CLAW3D Enterprise HQ (Năm)', price: 15000000, cost: 4000000, stock: 18, category: 'Phần mềm & AI' },
  { id: 'P2', sku: 'AI-AGENT-5', name: 'Gói Mở rộng 5 AI Agents', price: 4500000, cost: 1200000, stock: 4, category: 'Phần mềm & AI' },
  { id: 'P3', sku: 'POS-TERM', name: 'Thiết bị POS Cảm Ứng 3D', price: 6800000, cost: 4200000, stock: 3, category: 'Phần cứng & Thiết bị' },
  { id: 'P4', sku: 'SETUP-PRO', name: 'Dịch vụ Triển khai & Training', price: 8000000, cost: 2500000, stock: 25, category: 'Dịch vụ Triển khai' },
  { id: 'P5', sku: 'CRM-SYNC', name: 'Module Đồng bộ Zalo/FB OA', price: 3200000, cost: 800000, stock: 14, category: 'Phần mềm & AI' },
  { id: 'P6', sku: 'VID-PRO', name: 'AI Video Studio Pro License', price: 5900000, cost: 1500000, stock: 11, category: 'Phần mềm & AI' },
  { id: 'P7', sku: 'BOT-CS247', name: 'Hệ thống Chatbot CSKH 24/7', price: 3800000, cost: 950000, stock: 22, category: 'Phần mềm & AI' },
  { id: 'P8', sku: 'LED-4K', name: 'Màn hình LED Dashboard 4K', price: 12500000, cost: 7800000, stock: 7, category: 'Phần cứng & Thiết bị' },
  { id: 'P10', sku: 'NODE-X1', name: 'Server Rack Mini ClawNode X1', price: 24000000, cost: 15500000, stock: 4, category: 'Phần cứng & Thiết bị' },
  { id: 'P12', sku: 'HQ-CUSTOM', name: 'Gói Tùy biến Văn phòng 3D Riêng', price: 18500000, cost: 6500000, stock: 10, category: 'Dịch vụ Triển khai' },
];

const DEFAULT_DB = {
  version: 2,
  updatedAt: null,
  companyProfile: {
    name: 'CLAW3D CORP TOWER',
    industry: 'Công nghệ AI & Giải pháp Doanh nghiệp',
    sprintGoal: 'Vận hành thật 24/7 · Tự động hóa POS, VietQR & Bot Zalo',
    revenueTarget: 15_000_000_000,
  },
  bankConfig: {
    bankId: (process.env.VIETQR_BANK_ID || 'MB').trim().toUpperCase(),
    accountNo: (process.env.VIETQR_ACCOUNT_NO || '0912345678').trim(),
    accountName: (process.env.VIETQR_ACCOUNT_NAME || 'CLAW3D CORP HQ').trim().toUpperCase(),
    webhookSecret: (process.env.SEPAY_WEBHOOK_SECRET || 'claw3d-sepay-secret').trim(),
    provider: 'SEPAY',
  },
  products: DEFAULT_PRODUCTS,
  orders: [],
  customers: [],
  cashbook: [],
  bankTransactions: [],
  videos: [],
};

function loadLocalDb() {
  try {
    if (fs.existsSync(LOCAL_DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_DB_FILE, 'utf-8'));
      return {
        ...DEFAULT_DB,
        ...parsed,
        companyProfile: { ...DEFAULT_DB.companyProfile, ...(parsed.companyProfile || {}) },
        bankConfig: { ...DEFAULT_DB.bankConfig, ...(parsed.bankConfig || {}) },
        products: Array.isArray(parsed.products) && parsed.products.length > 0 ? parsed.products : DEFAULT_PRODUCTS,
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        customers: Array.isArray(parsed.customers) ? parsed.customers : [],
        cashbook: Array.isArray(parsed.cashbook) ? parsed.cashbook : [],
        bankTransactions: Array.isArray(parsed.bankTransactions) ? parsed.bankTransactions : [],
        videos: Array.isArray(parsed.videos) ? parsed.videos : [],
      };
    }
  } catch {
    // fallback to default
  }
  return structuredClone(DEFAULT_DB);
}

/**
 * Dual-Driver Persistent Database:
 * - Always maintains fast local JSON store (`server/claw3d_db.json`, excluded from Vite/tsx watch)
 * - Automatically syncs to Supabase PostgreSQL via PostgREST when SUPABASE_URL + SUPABASE_SERVICE_KEY are set
 */
class ClawDatabase {
  constructor() {
    this.data = loadLocalDb();
    const saved = loadSavedSupabaseCfg();
    this.supabaseUrl = (process.env.SUPABASE_URL || saved.url || '').trim().replace(/\/+$/, '');
    this.supabaseKey = (process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || saved.key || '').trim();
    this.supabaseConnected = false;
    this.lastSupabaseError = null;
    this.lastSupabaseSyncAt = null;
  }

  async configureSupabase({ url, key }) {
    const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
    const cleanKey = String(key || '').trim();
    if (!cleanUrl || !cleanUrl.startsWith('https://')) {
      return { ok: false, error: 'Supabase URL phải bắt đầu bằng https://...' };
    }
    if (!cleanKey || cleanKey.length < 20) {
      return { ok: false, error: 'Supabase Service/Anon Key không hợp lệ.' };
    }
    this.supabaseUrl = cleanUrl;
    this.supabaseKey = cleanKey;
    try {
      fs.writeFileSync(SUPABASE_CFG_FILE, JSON.stringify({ url: cleanUrl, key: cleanKey }, null, 2), 'utf-8');
    } catch {
      // ignore disk warning
    }
    const syncRes = await this.pushToSupabase();
    return {
      ok: Boolean(syncRes.ok),
      error: syncRes.error || null,
      driver: this.getDriverInfo(),
    };
  }

  trackOrders(rawQuery) {
    const q = String(rawQuery || '').trim().toLowerCase();
    const cleanDigits = q.replace(/\D/g, '');
    if (!q) return [];
    return (this.data.orders || [])
      .filter((o) => {
        const idMatch = String(o.id || '').toLowerCase() === q || String(o.id || '').toLowerCase().includes(q);
        const refMatch = String(o.paymentRef || '').toLowerCase().includes(q);
        const phoneDigits = String(o.customerPhone || '').replace(/\D/g, '');
        const phoneMatch = cleanDigits.length >= 6 && phoneDigits.includes(cleanDigits);
        return idMatch || refMatch || phoneMatch;
      })
      .slice(0, 10);
  }

  getDriverInfo() {
    return {
      driver: this.supabaseUrl && this.supabaseKey ? 'supabase' : 'local_json',
      dataDir: resolveDataDir(),
      supabaseConfigured: Boolean(this.supabaseUrl && this.supabaseKey),
      supabaseConnected: this.supabaseConnected,
      supabaseUrl: this.supabaseUrl ? this.supabaseUrl.replace(/^(https?:\/\/[^.]+).*/, '$1.supabase.co') : '',
      lastSupabaseSyncAt: this.lastSupabaseSyncAt,
      lastSupabaseError: this.lastSupabaseError,
      counts: {
        products: this.data.products.length,
        orders: this.data.orders.length,
        customers: this.data.customers.length,
        cashbook: this.data.cashbook.length,
        bankTransactions: this.data.bankTransactions.length,
      },
      updatedAt: this.data.updatedAt,
    };
  }

  _persistLocal() {
    try {
      this.data.updatedAt = new Date().toISOString();
      fs.writeFileSync(LOCAL_DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[ClawDB] Failed saving claw3d_db.json:', err.message);
    }
  }

  async restoreFullBackup(payload = {}) {
    if (!payload || typeof payload !== 'object') {
      return { ok: false, error: 'Dữ liệu backup không hợp lệ.' };
    }
    const dbPart = payload.db && typeof payload.db === 'object' ? payload.db : payload;
    if (dbPart.companyProfile && typeof dbPart.companyProfile === 'object') {
      this.data.companyProfile = { ...this.data.companyProfile, ...dbPart.companyProfile };
    }
    if (dbPart.bankConfig && typeof dbPart.bankConfig === 'object') {
      this.data.bankConfig = { ...this.data.bankConfig, ...dbPart.bankConfig };
    }
    if (Array.isArray(dbPart.products) && dbPart.products.length > 0) {
      this.data.products = dbPart.products;
    }
    if (Array.isArray(dbPart.orders)) this.data.orders = dbPart.orders;
    if (Array.isArray(dbPart.customers)) this.data.customers = dbPart.customers;
    if (Array.isArray(dbPart.cashbook)) this.data.cashbook = dbPart.cashbook;
    if (Array.isArray(dbPart.bankTransactions)) this.data.bankTransactions = dbPart.bankTransactions;
    if (Array.isArray(dbPart.videos)) this.data.videos = dbPart.videos;
    this._persistLocal();
    void this.pushToSupabase();
    return {
      ok: true,
      counts: this.getDriverInfo().counts,
    };
  }

  async _supabaseFetch(endpoint, options = {}) {
    if (!this.supabaseUrl || !this.supabaseKey) return null;
    const resp = await fetch(`${this.supabaseUrl}/rest/v1/${endpoint}`, {
      ...options,
      headers: {
        apikey: this.supabaseKey,
        Authorization: `Bearer ${this.supabaseKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation',
        ...(options.headers || {}),
      },
    });
    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error(`Supabase HTTP ${resp.status}: ${txt.slice(0, 140)}`);
    }
    const text = await resp.text();
    return text ? JSON.parse(text) : null;
  }

  async init() {
    if (!fs.existsSync(LOCAL_DB_FILE)) {
      this._persistLocal();
    }
    if (!this.supabaseUrl || !this.supabaseKey) {
      console.log('[ClawDB] Running in Local Persistent Store mode (server/claw3d_db.json). Set SUPABASE_URL & SUPABASE_SERVICE_KEY for Cloud Postgres.');
      return;
    }

    try {
      const rows = await this._supabaseFetch('claw3d_state?id=eq.main&select=payload,updated_at', { method: 'GET' });
      this.supabaseConnected = true;
      this.lastSupabaseError = null;
      if (Array.isArray(rows) && rows[0]?.payload && Object.keys(rows[0].payload).length > 0) {
        const remote = rows[0].payload;
        this.data = {
          ...this.data,
          ...remote,
          bankConfig: { ...this.data.bankConfig, ...(remote.bankConfig || {}) },
          products: Array.isArray(remote.products) && remote.products.length > 0 ? remote.products : this.data.products,
        };
        this._persistLocal();
        console.log('[ClawDB] Loaded state from Supabase PostgreSQL Cloud.');
      } else {
        await this.pushToSupabase();
      }
    } catch (err) {
      this.supabaseConnected = false;
      this.lastSupabaseError = err?.message || 'Không kết nối được Supabase';
      console.warn('[ClawDB] Supabase unavailable (using Local Persistent fallback):', this.lastSupabaseError);
    }
  }

  async pushToSupabase() {
    if (!this.supabaseUrl || !this.supabaseKey) return { ok: false, reason: 'not_configured' };
    try {
      await this._supabaseFetch('claw3d_state', {
        method: 'POST',
        body: JSON.stringify({
          id: 'main',
          company_name: this.data.companyProfile?.name || 'CLAW3D CORP TOWER',
          payload: this.data,
          updated_at: new Date().toISOString(),
        }),
      });
      this.supabaseConnected = true;
      this.lastSupabaseError = null;
      this.lastSupabaseSyncAt = new Date().toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
      return { ok: true, syncedAt: this.lastSupabaseSyncAt };
    } catch (err) {
      this.supabaseConnected = false;
      this.lastSupabaseError = err?.message || 'Lỗi ghi Supabase';
      return { ok: false, error: this.lastSupabaseError };
    }
  }

  async syncOrderToSupabase(order) {
    if (!this.supabaseUrl || !this.supabaseKey) return;
    try {
      await this._supabaseFetch('claw3d_orders', {
        method: 'POST',
        body: JSON.stringify({
          id: order.id,
          source: order.source || order.type || 'SHOP',
          customer_name: order.customerName,
          customer_phone: order.customerPhone || '',
          customer_address: order.customerAddress || '',
          items: order.items || [],
          voucher_code: order.voucherCode || null,
          discount_amount: Number(order.voucherDiscount || 0),
          total: Number(order.total || 0),
          paid: Number(order.paid || 0),
          debt: Number(order.debt || 0),
          payment_method: order.paymentMethod || 'Chuyển khoản',
          payment_status: order.debt <= 0 ? 'PAID' : 'PENDING',
          payment_ref: order.paymentRef || order.id,
          shipping_status: order.shippingStatus || 'Đang đóng gói',
          paid_at: order.debt <= 0 ? new Date().toISOString() : null,
        }),
      });
    } catch {
      // non-fatal, main state snapshot still syncs
    }
  }

  getState() {
    return {
      ...this.data,
      driver: this.getDriverInfo(),
    };
  }

  getPublicCatalog() {
    return {
      companyName: this.data.companyProfile?.name || 'CLAW3D CORP TOWER',
      industry: this.data.companyProfile?.industry || 'Công nghệ AI & Giải pháp Doanh nghiệp',
      bankConfig: {
        bankId: this.data.bankConfig.bankId,
        accountNo: this.data.bankConfig.accountNo,
        accountName: this.data.bankConfig.accountName,
      },
      products: this.data.products.map((p) => ({
        id: p.id,
        sku: p.sku,
        name: p.name,
        price: p.price,
        stock: p.stock,
        category: p.category,
        imageUrl: p.imageUrl || '',
      })),
    };
  }

  getBankConfig() {
    return this.data.bankConfig;
  }

  updateBankConfig(patch = {}) {
    this.data.bankConfig = {
      ...this.data.bankConfig,
      ...(patch.bankId !== undefined ? { bankId: String(patch.bankId).trim().toUpperCase() || 'MB' } : {}),
      ...(patch.accountNo !== undefined ? { accountNo: String(patch.accountNo).trim() } : {}),
      ...(patch.accountName !== undefined ? { accountName: String(patch.accountName).trim().toUpperCase() } : {}),
      ...(patch.webhookSecret !== undefined ? { webhookSecret: String(patch.webhookSecret).trim() } : {}),
      ...(patch.provider !== undefined ? { provider: String(patch.provider).trim().toUpperCase() } : {}),
    };
    this._persistLocal();
    void this.pushToSupabase();
    return this.data.bankConfig;
  }

  /**
   * Merge snapshot synced from Frontend useBusinessStore without overwriting
   * newer /shop orders or confirmed bank payments already recorded on Backend.
   */
  mergeFrontendState(payload = {}) {
    let changed = false;

    if (payload.companyProfile && typeof payload.companyProfile === 'object') {
      this.data.companyProfile = {
        ...this.data.companyProfile,
        name: payload.companyProfile.name || this.data.companyProfile.name,
        industry: payload.companyProfile.industry || this.data.companyProfile.industry,
        sprintGoal: payload.companyProfile.sprintGoal ?? this.data.companyProfile.sprintGoal,
        revenueTarget: Number(payload.companyProfile.revenueTarget ?? this.data.companyProfile.revenueTarget),
      };
      changed = true;
    }

    if (Array.isArray(payload.products) && payload.products.length > 0) {
      // Keep backend product list aligned with latest catalog while preserving stock drops from /shop
      const backendMap = new Map(this.data.products.map((p) => [p.id, p]));
      this.data.products = payload.products.map((fp) => {
        const bp = backendMap.get(fp.id);
        return {
          ...fp,
          stock: bp ? Math.min(Number(fp.stock ?? 0), Number(bp.stock ?? fp.stock ?? 0)) : Number(fp.stock ?? 0),
        };
      });
      changed = true;
    }

    if (Array.isArray(payload.orders)) {
      const orderMap = new Map(this.data.orders.map((o) => [o.id, o]));
      for (const fo of payload.orders) {
        const existing = orderMap.get(fo.id);
        if (!existing) {
          orderMap.set(fo.id, fo);
        } else if (existing.paymentStatus === 'PAID') {
          // Backend confirmed payment always wins over stale frontend pending state
          orderMap.set(fo.id, { ...fo, ...existing });
        } else {
          orderMap.set(fo.id, { ...existing, ...fo });
        }
      }
      this.data.orders = Array.from(orderMap.values()).slice(0, 120);
      changed = true;
    }

    if (Array.isArray(payload.customers)) {
      const custMap = new Map(this.data.customers.map((c) => [c.id, c]));
      for (const fc of payload.customers) {
        if (!custMap.has(fc.id)) custMap.set(fc.id, fc);
        else custMap.set(fc.id, { ...custMap.get(fc.id), ...fc });
      }
      this.data.customers = Array.from(custMap.values()).slice(0, 120);
      changed = true;
    }

    if (Array.isArray(payload.cashbook)) {
      const cashMap = new Map(this.data.cashbook.map((c) => [c.id, c]));
      for (const fc of payload.cashbook) {
        if (!cashMap.has(fc.id)) cashMap.set(fc.id, fc);
      }
      this.data.cashbook = Array.from(cashMap.values()).slice(0, 200);
      changed = true;
    }

    if (changed) {
      this._persistLocal();
      void this.pushToSupabase();
    }

    return {
      ok: true,
      orders: this.data.orders,
      customers: this.data.customers,
      cashbook: this.data.cashbook,
      products: this.data.products,
      bankConfig: this.data.bankConfig,
      driver: this.getDriverInfo(),
    };
  }

  createShopOrder({ customerName, customerPhone, customerAddress, items, voucherCode, paymentMethod }) {
    const cleanName = String(customerName || '').trim();
    const cleanPhone = String(customerPhone || '').trim();
    if (!cleanName || !cleanPhone) {
      return { ok: false, error: 'Vui lòng nhập đầy đủ họ tên và số điện thoại.' };
    }
    if (!Array.isArray(items) || items.length === 0) {
      return { ok: false, error: 'Giỏ hàng trống.' };
    }

    const resolvedItems = [];
    let subtotal = 0;

    for (const item of items) {
      const prod = this.data.products.find((p) => p.id === item.productId || p.sku === item.sku);
      if (!prod) continue;
      const qty = Math.max(1, Math.min(99, Number(item.qty) || 1));
      if (prod.stock < qty) {
        return { ok: false, error: `Sản phẩm "${prod.name}" chỉ còn ${prod.stock} trong kho.` };
      }
      resolvedItems.push({
        productId: prod.id,
        sku: prod.sku,
        name: prod.name,
        qty,
        price: prod.price,
      });
      subtotal += prod.price * qty;
    }

    if (resolvedItems.length === 0) {
      return { ok: false, error: 'Không tìm thấy sản phẩm hợp lệ trong kho.' };
    }

    const code = String(voucherCode || '').trim().toUpperCase();
    let voucherDiscount = 0;
    if (code === 'CLAW10') voucherDiscount = Math.round(subtotal * 0.1);
    else if (code === 'VIP500K') voucherDiscount = Math.min(500_000, subtotal);

    const total = Math.max(0, subtotal - voucherDiscount);
    const orderId = `ORD-${Math.floor(1000 + Math.random() * 8999)}`;
    const nowTime = new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    });

    // Deduct stock immediately
    for (const ri of resolvedItems) {
      const prod = this.data.products.find((p) => p.id === ri.productId);
      if (prod) prod.stock = Math.max(0, prod.stock - ri.qty);
    }

    // Upsert CRM customer
    let customer = this.data.customers.find((c) => c.phone === cleanPhone);
    if (!customer) {
      customer = {
        id: `C-SHOP-${Date.now().toString().slice(-5)}`,
        name: cleanName,
        phone: cleanPhone,
        company: customerAddress ? `Khách /shop (${String(customerAddress).slice(0, 32)})` : 'Khách lẻ /shop',
        stage: 'Chốt',
        debt: total,
        debtStatus: 'Sắp đến hạn',
        lastContact: nowTime,
        note: `Đặt hàng từ trang công khai /shop (${orderId})`,
      };
      this.data.customers.unshift(customer);
    } else {
      customer.debt = (customer.debt || 0) + total;
      customer.stage = 'Chốt';
      customer.lastContact = nowTime;
    }

    const order = {
      id: orderId,
      source: 'SHOP',
      customerId: customer.id,
      customerName: cleanName,
      customerPhone: cleanPhone,
      customerAddress: String(customerAddress || '').trim(),
      items: resolvedItems,
      discountPercent: 0,
      voucherCode: voucherDiscount > 0 ? code : undefined,
      voucherDiscount,
      paymentMethod: paymentMethod === 'Tiền mặt' ? 'Tiền mặt' : 'Chuyển khoản',
      paymentStatus: 'PENDING',
      paymentRef: `CLAW3D ${orderId}`,
      total,
      paid: 0,
      debt: total,
      type: 'Hóa đơn',
      shippingStatus: 'Đang đóng gói',
      createdAt: `${nowTime} ${new Date().toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}`,
    };

    this.data.orders.unshift(order);
    this._persistLocal();
    void this.syncOrderToSupabase(order);
    void this.pushToSupabase();

    return { ok: true, order };
  }

  getOrderById(orderId) {
    return this.data.orders.find((o) => String(o.id).toUpperCase() === String(orderId || '').toUpperCase()) || null;
  }

  confirmOrderPayment({ orderId, amount, externalTxId, gateway = 'SEPAY', content = '' }) {
    const cleanId = String(orderId || '').trim().toUpperCase();
    const order = this.data.orders.find((o) => String(o.id).toUpperCase() === cleanId);

    // Deduplicate bank transaction by externalTxId
    if (externalTxId && this.data.bankTransactions.some((t) => t.externalTxId === String(externalTxId))) {
      return { ok: true, duplicate: true, order };
    }

    const txRecord = {
      id: `TX-${Date.now().toString().slice(-6)}`,
      externalTxId: externalTxId ? String(externalTxId) : `LOCAL-${Date.now()}`,
      gateway,
      orderId: order ? order.id : null,
      amount: Number(amount) || 0,
      content: String(content || ''),
      matched: Boolean(order),
      receivedAt: new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
    };
    this.data.bankTransactions.unshift(txRecord);
    if (this.data.bankTransactions.length > 100) this.data.bankTransactions.pop();

    if (!order) {
      this._persistLocal();
      return { ok: false, unmatched: true, tx: txRecord, error: `Không tìm thấy đơn hàng khớp mã ${cleanId}` };
    }

    const paidAmount = Math.max(0, Number(amount) || order.total);
    order.paid = Math.min(order.total, (order.paid || 0) + paidAmount);
    order.debt = Math.max(0, order.total - order.paid);
    if (order.debt <= 0) {
      order.paymentStatus = 'PAID';
      order.paidAt = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    }

    // Reduce customer debt
    const cust = this.data.customers.find((c) => c.id === order.customerId || c.phone === order.customerPhone);
    if (cust) {
      cust.debt = Math.max(0, (cust.debt || 0) - paidAmount);
      if (cust.debt <= 0) cust.debtStatus = 'Đã thu';
    }

    // Record cashbook THU entry
    const todayStr = new Date().toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    this.data.cashbook.unshift({
      id: `CB-PAY-${Date.now().toString().slice(-6)}`,
      type: 'THU',
      amount: paidAmount,
      category: `Thanh toán tự động (${gateway})`,
      note: `Tự động xác nhận ${order.id} — ${order.customerName} (${content || order.paymentRef})`,
      date: todayStr,
    });

    this._persistLocal();
    void this.syncOrderToSupabase(order);
    void this.pushToSupabase();

    return { ok: true, order, tx: txRecord };
  }

  recordRenderedVideo(videoMeta) {
    if (!videoMeta?.fileName) return;
    this.data.videos.unshift({
      ...videoMeta,
      savedAt: new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
    });
    this.data.videos = this.data.videos.slice(0, 60);
    this._persistLocal();
    void this.pushToSupabase();
  }
}

export const clawDb = new ClawDatabase();
