import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  CreditCard,
  Minus,
  Package,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Zap,
} from 'lucide-react';
import { BACKEND_ORIGIN } from '../config/api';

interface ShopProduct {
  id: string;
  sku: string;
  name: string;
  price: number;
  stock: number;
  category: string;
  imageUrl?: string;
}

interface PlacedOrderResult {
  order: {
    id: string;
    customerName: string;
    total: number;
    paymentMethod: string;
    paymentRef: string;
    paymentStatus: string;
  };
  vietQr: {
    qrUrl: string;
    bankId: string;
    accountNo: string;
    accountName: string;
    amount: number;
    memo: string;
  };
}

const fmtVnd = (n: number) => `${Math.round(Number(n) || 0).toLocaleString('vi-VN')} đ`;

export const PublicShopPage: React.FC = () => {
  const [companyName, setCompanyName] = useState('CLAW3D CORP TOWER');
  const [industry, setIndustry] = useState('Công nghệ AI & Giải pháp Doanh nghiệp 24/7');
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('Tất cả');

  const [cart, setCart] = useState<{ product: ShopProduct; qty: number }[]>([]);
  const [voucherInput, setVoucherInput] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<string>('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Chuyển khoản' | 'Tiền mặt'>('Chuyển khoản');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [placed, setPlaced] = useState<PlacedOrderResult | null>(null);
  const [isPaid, setIsPaid] = useState(false);
  const [simulatingPay, setSimulatingPay] = useState(false);

  const fetchCatalog = async () => {
    setLoading(true);
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/shop/catalog`);
      const data = (await resp.json()) as {
        ok?: boolean;
        companyName?: string;
        industry?: string;
        products?: ShopProduct[];
      };
      if (data.ok && Array.isArray(data.products)) {
        if (data.companyName) setCompanyName(data.companyName);
        if (data.industry) setIndustry(data.industry);
        setProducts(data.products);
      }
    } catch {
      setErrorMsg('Chưa kết nối được máy chủ cửa hàng (:4000).');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchCatalog();
  }, []);

  // Poll payment confirmation every 3s while VietQR modal is open
  useEffect(() => {
    if (!placed || isPaid) return;
    const id = window.setInterval(async () => {
      try {
        const resp = await fetch(`${BACKEND_ORIGIN}/api/shop/orders/${encodeURIComponent(placed.order.id)}`);
        const data = (await resp.json()) as { ok?: boolean; order?: { paymentStatus?: string; debt?: number } };
        if (data.ok && (data.order?.paymentStatus === 'PAID' || (data.order?.debt ?? 1) <= 0)) {
          setIsPaid(true);
          void fetchCatalog();
        }
      } catch {
        // ignore transient network hiccup
      }
    }, 3000);
    return () => window.clearInterval(id);
  }, [placed, isPaid]);

  const categories = useMemo(
    () => ['Tất cả', ...Array.from(new Set(products.map((p) => p.category)))],
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catOk = category === 'Tất cả' || p.category === category;
      const qOk = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [products, category, search]);

  const addToCart = (product: ShopProduct) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: Math.min(product.stock, next[idx].qty + 1) };
        return next;
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, qty: Math.min(item.product.stock, item.qty + delta) }
            : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const subtotal = cart.reduce((s, i) => s + i.product.price * i.qty, 0);
  const discount =
    appliedVoucher === 'CLAW10'
      ? Math.round(subtotal * 0.1)
      : appliedVoucher === 'VIP500K'
      ? Math.min(500_000, subtotal)
      : 0;
  const grandTotal = Math.max(0, subtotal - discount);

  const handleApplyVoucher = () => {
    const code = voucherInput.trim().toUpperCase();
    if (code === 'CLAW10' || code === 'VIP500K') {
      setAppliedVoucher(code);
      setErrorMsg(null);
    } else {
      setErrorMsg('Mã giảm giá hợp lệ: CLAW10 (giảm 10%) hoặc VIP500K (giảm 500k).');
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (cart.length === 0) {
      setErrorMsg('Vui lòng chọn ít nhất 1 sản phẩm vào giỏ hàng.');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/shop/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerAddress,
          paymentMethod,
          voucherCode: appliedVoucher || undefined,
          items: cart.map((c) => ({ productId: c.product.id, sku: c.product.sku, qty: c.qty })),
        }),
      });
      const data = (await resp.json()) as PlacedOrderResult & { ok?: boolean; error?: string };
      if (!resp.ok || !data.ok) {
        setErrorMsg(data.error || 'Không đặt được đơn hàng.');
      } else {
        setPlaced(data);
        setIsPaid(false);
        setCart([]);
        void fetchCatalog();
      }
    } catch {
      setErrorMsg('Lỗi kết nối máy chủ đặt hàng (:4000).');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateBankWebhook = async () => {
    if (!placed) return;
    setSimulatingPay(true);
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/payments/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: placed.order.id, amount: placed.order.total }),
      });
      const data = (await resp.json()) as { ok?: boolean };
      if (data.ok) setIsPaid(true);
    } finally {
      setSimulatingPay(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070C18] text-slate-100 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#0B1120]/90 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/25 shrink-0">
              <ShoppingBag className="w-5 h-5 text-slate-950" />
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-black text-white truncate flex items-center gap-1.5">
                {companyName} STORE
                <BadgeCheck className="w-4 h-4 text-cyan-400 shrink-0" />
              </div>
              <div className="text-[11px] text-slate-400 truncate">{industry} · VietQR tự động 24/7</div>
            </div>
          </div>

          <a
            href="/"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 text-xs font-bold text-slate-200 transition shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Về Văn phòng 3D
          </a>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Product Catalog */}
        <section className="lg:col-span-8 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm sản phẩm hoặc mã SKU..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900/90 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    category === cat
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                      : 'bg-slate-900/80 text-slate-300 border-white/10 hover:border-white/25'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-slate-400 text-sm">Đang tải danh mục sản phẩm thật từ kho...</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredProducts.map((p) => (
                <div
                  key={p.id}
                  className="p-4 rounded-2xl bg-slate-900/75 border border-white/10 hover:border-cyan-400/40 transition flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="w-16 h-16 rounded-xl object-cover border border-white/10 shrink-0 bg-slate-950"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-slate-800 to-slate-900 border border-white/10 flex items-center justify-center shrink-0">
                        <Package className="w-7 h-7 text-cyan-400/80" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-mono text-cyan-300">
                        <span>{p.sku}</span>
                        <span>•</span>
                        <span className={p.stock <= 4 ? 'text-amber-300 font-bold' : 'text-emerald-300'}>
                          Còn {p.stock}
                        </span>
                      </div>
                      <h3 className="text-sm font-extrabold text-white leading-snug mt-0.5">{p.name}</h3>
                      <div className="text-[11px] text-slate-400 mt-0.5">{p.category}</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <span className="text-base font-black text-emerald-400 font-mono">{fmtVnd(p.price)}</span>
                    <button
                      type="button"
                      disabled={p.stock <= 0}
                      onClick={() => addToCart(p)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 text-xs font-black transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {p.stock > 0 ? 'Thêm vào giỏ' : 'Hết hàng'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right: Cart & Real VietQR Checkout */}
        <aside className="lg:col-span-4 p-4 rounded-2xl bg-slate-900/85 border border-white/15 space-y-4 sticky top-[76px]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-cyan-400" />
              Giỏ hàng & Thanh toán VietQR
            </h2>
            <span className="text-xs font-mono text-cyan-300 font-bold">{cart.reduce((s, c) => s + c.qty, 0)} SP</span>
          </div>

          {cart.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-white/10 rounded-xl">
              Chưa có sản phẩm nào. Chọn sản phẩm bên trái để đặt mua.
            </div>
          ) : (
            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
              {cart.map(({ product, qty }) => (
                <div
                  key={product.id}
                  className="p-2.5 rounded-xl bg-slate-950/80 border border-white/10 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">{product.name}</div>
                    <div className="text-emerald-300 font-mono text-[11px]">{fmtVnd(product.price * qty)}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateQty(product.id, -1)}
                      className="p-1 rounded-lg bg-white/10 hover:bg-white/20"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-6 text-center font-mono font-bold">{qty}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(product.id, 1)}
                      className="p-1 rounded-lg bg-white/10 hover:bg-white/20"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateQty(product.id, -qty)}
                      className="p-1 rounded-lg text-rose-400 hover:bg-rose-500/20"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Voucher */}
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={voucherInput}
                onChange={(e) => setVoucherInput(e.target.value)}
                placeholder="Mã giảm giá (CLAW10 / VIP500K)"
                className="w-full pl-8 pr-2 py-1.5 rounded-xl bg-slate-950 border border-white/15 text-xs text-white"
              />
            </div>
            <button
              type="button"
              onClick={handleApplyVoucher}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white"
            >
              Áp dụng
            </button>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/90 border border-white/10 space-y-1 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Tạm tính:</span>
              <span className="font-mono">{fmtVnd(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-amber-300">
                <span>Giảm giá ({appliedVoucher}):</span>
                <span className="font-mono">-{fmtVnd(discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-black text-emerald-400 pt-1 border-t border-white/10">
              <span>Tổng thanh toán:</span>
              <span className="font-mono">{fmtVnd(grandTotal)}</span>
            </div>
          </div>

          <form onSubmit={handleCheckout} className="space-y-2.5">
            <input
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Họ tên người đặt *"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-white"
            />
            <input
              required
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Số điện thoại Zalo *"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-white"
            />
            <input
              value={customerAddress}
              onChange={(e) => setCustomerAddress(e.target.value)}
              placeholder="Địa chỉ / Công ty (tùy chọn)"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {(['Chuyển khoản', 'Tiền mặt'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`py-2 rounded-xl font-bold border transition ${
                    paymentMethod === m
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-slate-950 border-white/10 text-slate-400'
                  }`}
                >
                  {m === 'Chuyển khoản' ? '📲 VietQR Tự động' : '💵 Tiền mặt (COD)'}
                </button>
              ))}
            </div>

            {errorMsg && (
              <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || cart.length === 0}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 disabled:opacity-40 text-slate-950 text-xs font-black shadow-lg shadow-emerald-500/20 transition"
            >
              {submitting ? 'Đang tạo đơn & mã VietQR...' : `🚀 Đặt hàng ngay (${fmtVnd(grandTotal)})`}
            </button>
          </form>
        </aside>
      </main>

      {/* VietQR Live Payment Modal */}
      {placed && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-3xl bg-slate-950 border border-cyan-400/40 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black text-white">
                <QrCode className="w-5 h-5 text-cyan-400" />
                Thanh Toán VietQR — {placed.order.id}
              </div>
              <button
                type="button"
                onClick={() => setPlaced(null)}
                className="text-xs text-slate-400 hover:text-white font-bold"
              >
                Đóng
              </button>
            </div>

            {isPaid ? (
              <div className="p-5 rounded-2xl bg-emerald-500/15 border border-emerald-400/45 text-center space-y-2">
                <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
                <div className="text-base font-black text-emerald-300">THANH TOÁN THÀNH CÔNG!</div>
                <p className="text-xs text-slate-200">
                  Hệ thống đã tự động xác nhận chuyển khoản cho đơn <b>{placed.order.id}</b>, cập nhật Sổ quỹ và gửi thông báo Ting-Ting về Bot Thảo Nhyw!
                </p>
              </div>
            ) : (
              <>
                <div className="bg-white rounded-2xl p-3 flex items-center justify-center">
                  <img
                    src={placed.vietQr.qrUrl}
                    alt="Mã VietQR thanh toán"
                    className="w-56 h-56 object-contain"
                  />
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-white/10 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Ngân hàng:</span>
                    <b className="text-white">{placed.vietQr.bankId} — {placed.vietQr.accountNo}</b>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Chủ TK:</span>
                    <b className="text-white">{placed.vietQr.accountName}</b>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Số tiền:</span>
                    <b className="text-emerald-400 font-mono">{fmtVnd(placed.vietQr.amount)}</b>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Nội dung CK:</span>
                    <b className="text-cyan-300 font-mono">{placed.vietQr.memo}</b>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-xl px-3 py-2">
                  <Sparkles className="w-4 h-4 shrink-0 text-amber-400 animate-pulse" />
                  <span>Đang tự động chờ biến động số dư SePay/VietQR (kiểm tra mỗi 3s)...</span>
                </div>
                <button
                  type="button"
                  disabled={simulatingPay}
                  onClick={handleSimulateBankWebhook}
                  className="w-full py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-400 text-emerald-200 hover:text-slate-950 border border-emerald-400/40 text-xs font-extrabold flex items-center justify-center gap-1.5 transition"
                >
                  <Zap className="w-3.5 h-3.5" />
                  {simulatingPay ? 'Đang xác nhận...' : '⚡ Giả lập tiền về ngân hàng (Test Webhook SePay)'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
