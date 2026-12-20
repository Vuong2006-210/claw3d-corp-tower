import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Bot,
  CheckCircle2,
  CreditCard,
  MessageCircle,
  Minus,
  Package,
  Plus,
  QrCode,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  X,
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

  // Pillar 4A: Smart Shipping Estimate
  const [shippingInfo, setShippingInfo] = useState<{ fee: number; carrier: string; eta: string }>({
    fee: 0,
    carrier: 'Miễn phí kích hoạt số',
    eta: 'Ngay sau thanh toán',
  });

  // Pillar 4B: Public Order Tracking (/track & /track/ORD-...)
  const [showTrackModal, setShowTrackModal] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.location.pathname.startsWith('/track');
  });
  const [trackQuery, setTrackQuery] = useState(() => {
    if (typeof window === 'undefined') return '';
    const m = window.location.pathname.match(/^\/track\/(.+)$/);
    return m ? decodeURIComponent(m[1]) : '';
  });
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackedOrders, setTrackedOrders] = useState<
    {
      id: string;
      customerName: string;
      customerPhone?: string;
      total: number;
      paid: number;
      debt: number;
      shippingStatus?: string;
      paymentMethod?: string;
      createdAt?: string;
      items?: { name?: string; sku?: string; qty: number }[];
      vietQr?: { qrUrl: string; bankId: string; accountNo: string; memo: string; amount: number } | null;
    }[]
  >([]);
  const [trackSearched, setTrackSearched] = useState(false);

  // Pillar 4C: Floating AI Sales Consultant Chatbot (Gemini 3 + Real Live Stock)
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatMessages, setChatMessages] = useState<
    {
      id: string;
      sender: 'ai' | 'user';
      text: string;
      recommended?: ShopProduct[];
    }[]
  >([
    {
      id: 'welcome',
      sender: 'ai',
      text: 'Xin chào! Mình là Trợ lý AI tư vấn 24/7. Bạn cần tìm gói phần mềm, thiết bị POS hay kiểm tra mã giảm giá (CLAW10 / VIP500K) cứ hỏi mình nhé!',
    },
  ]);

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
  const hasHardwareInCart = cart.some((c) => /phần cứng|thiết bị/i.test(c.product.category));
  const discount =
    appliedVoucher === 'CLAW10'
      ? Math.round(subtotal * 0.1)
      : appliedVoucher === 'VIP500K'
      ? Math.min(500_000, subtotal)
      : 0;
  const grandTotal = Math.max(0, subtotal - discount + (cart.length > 0 ? shippingInfo.fee : 0));

  useEffect(() => {
    if (cart.length === 0) {
      setShippingInfo({ fee: 0, carrier: 'Chọn sản phẩm để tính ship', eta: '' });
      return;
    }
    let cancelled = false;
    void fetch(`${BACKEND_ORIGIN}/api/shop/shipping-estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subtotal, address: customerAddress, hasHardware: hasHardwareInCart }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && d?.ok) {
          setShippingInfo({ fee: Number(d.fee || 0), carrier: d.carrier || '', eta: d.eta || '' });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [cart.length, subtotal, customerAddress, hasHardwareInCart]);

  const handleTrackSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? trackQuery).trim();
    if (!q) return;
    setTrackLoading(true);
    setTrackSearched(true);
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/shop/track/${encodeURIComponent(q)}`);
      const data = await resp.json();
      if (data?.ok && Array.isArray(data.orders)) {
        setTrackedOrders(data.orders);
      } else {
        setTrackedOrders([]);
      }
    } catch {
      setTrackedOrders([]);
    } finally {
      setTrackLoading(false);
    }
  };

  useEffect(() => {
    if (showTrackModal && trackQuery.trim()) {
      void handleTrackSearch(trackQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSendShopAiChat = async (textOverride?: string) => {
    const msg = (textOverride ?? chatInput).trim();
    if (!msg || chatSending) return;
    setChatInput('');
    setChatMessages((prev) => [...prev, { id: `u-${Date.now()}`, sender: 'user', text: msg }]);
    setChatSending(true);
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/shop/ai-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg }),
      });
      const data = (await resp.json()) as { ok?: boolean; reply?: string; recommended?: ShopProduct[] };
      setChatMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'ai',
          text: data?.reply || 'Mình đã ghi nhận câu hỏi, bạn chọn sản phẩm hoặc để lại SĐT để đội ngũ hỗ trợ ngay nhé!',
          recommended: Array.isArray(data?.recommended) ? data.recommended : undefined,
        },
      ]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, sender: 'ai', text: 'Kết nối AI tạm gián đoạn, bạn thử hỏi lại sau vài giây nhé!' },
      ]);
    } finally {
      setChatSending(false);
    }
  };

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

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowTrackModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-extrabold text-cyan-200 transition"
            >
              <Truck className="w-3.5 h-3.5" />
              Tra cứu đơn
            </button>
            <a
              href="/"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 text-xs font-bold text-slate-200 transition shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Về Văn phòng 3D
            </a>
          </div>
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
            {cart.length > 0 && (
              <div className="flex justify-between text-cyan-200">
                <span className="truncate pr-2">🚚 {shippingInfo.carrier}:</span>
                <span className="font-mono shrink-0">
                  {shippingInfo.fee > 0 ? fmtVnd(shippingInfo.fee) : 'Miễn phí'}
                </span>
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
      {/* Order Tracking Modal (/track & /track/ORD-...) */}
      {showTrackModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="max-w-lg w-full max-h-[85vh] rounded-3xl bg-slate-950 border border-cyan-400/40 p-5 flex flex-col gap-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black text-white">
                <Truck className="w-5 h-5 text-cyan-400" />
                Tra Cứu Trạng Thái Đơn Hàng &amp; Vận Đơn
              </div>
              <button
                type="button"
                onClick={() => setShowTrackModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleTrackSearch();
              }}
              className="flex gap-2"
            >
              <input
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder="Nhập Mã đơn (ORD-...) hoặc Số điện thoại đặt hàng..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white"
              />
              <button
                type="submit"
                disabled={trackLoading}
                className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs shrink-0"
              >
                {trackLoading ? '...' : 'Tra cứu'}
              </button>
            </form>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {trackSearched && !trackLoading && trackedOrders.length === 0 && (
                <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10 text-center text-xs text-slate-400">
                  Không tìm thấy đơn hàng khớp với &ldquo;{trackQuery}&rdquo;. Kiểm tra lại mã đơn hoặc SĐT bạn đã đặt nhé!
                </div>
              )}

              {trackedOrders.map((ord) => {
                const isPaidOrd = Number(ord.debt || 0) <= 0;
                const stepIdx =
                  ord.shippingStatus === 'Hoàn thành'
                    ? 3
                    : ord.shippingStatus === 'Đang giao hàng'
                    ? 2
                    : isPaidOrd
                    ? 1
                    : 0;
                const steps = ['Đặt đơn', 'Thanh toán', 'Giao vận', 'Hoàn tất'];
                return (
                  <div key={ord.id} className="p-3.5 rounded-2xl bg-slate-900/90 border border-white/12 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-black text-white">{ord.id} · {ord.customerName}</div>
                        <div className="text-[10.5px] text-slate-400">{ord.createdAt || 'Đơn mới'}</div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          isPaidOrd
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                            : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                        }`}
                      >
                        {isPaidOrd ? '✅ Đã thanh toán' : `⏳ Còn nợ ${fmtVnd(ord.debt)}`}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1 text-center text-[9.5px]">
                      {steps.map((stLabel, idx) => (
                        <div
                          key={stLabel}
                          className={`py-1 rounded-lg font-bold border ${
                            idx <= stepIdx
                              ? 'bg-cyan-500/20 border-cyan-400/45 text-cyan-200'
                              : 'bg-slate-950 border-white/10 text-slate-500'
                          }`}
                        >
                          {idx <= stepIdx ? '✓ ' : ''}
                          {stLabel}
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[11px]">
                      <span className="text-slate-300">
                        Tổng tiền: <b className="text-emerald-300 font-mono">{fmtVnd(ord.total)}</b>
                      </span>
                      {ord.vietQr?.qrUrl && (
                        <a
                          href={ord.vietQr.qrUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-cyan-400 text-slate-950 font-black text-[10.5px]"
                        >
                          📲 Quét VietQR ngay
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Floating AI Sales Consultant Chatbot (Bottom-Right) */}
      <div className="fixed bottom-4 right-4 z-40">
        {chatOpen ? (
          <div className="w-[min(360px,calc(100vw-2rem))] h-[460px] rounded-3xl bg-[#0B1120]/95 backdrop-blur-2xl border border-cyan-400/40 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 bg-gradient-to-r from-cyan-950/90 to-emerald-950/70 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-400 to-emerald-400 text-slate-950 flex items-center justify-center">
                  <Bot className="w-4.5 h-4.5" />
                </div>
                <div>
                  <div className="text-xs font-black text-white flex items-center gap-1.5">
                    Trợ Lý AI Bán Hàng 24/7
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  </div>
                  <div className="text-[10px] text-cyan-200">Gemini 3 · Kiểm tra tồn kho &amp; giá thật</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
              {chatMessages.map((m) => (
                <div key={m.id} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'} gap-1.5`}>
                  <div
                    className={`max-w-[88%] px-3 py-2 rounded-2xl leading-relaxed ${
                      m.sender === 'user'
                        ? 'bg-cyan-400 text-slate-950 font-bold rounded-br-sm'
                        : 'bg-slate-900 border border-white/10 text-slate-100 rounded-bl-sm'
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.recommended && m.recommended.length > 0 && (
                    <div className="w-full space-y-1.5">
                      {m.recommended.map((rp) => (
                        <div
                          key={rp.id}
                          className="p-2 rounded-xl bg-slate-900/90 border border-emerald-400/30 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-white truncate">{rp.name}</div>
                            <div className="text-[10px] text-emerald-300 font-mono">
                              {fmtVnd(rp.price)} · Còn {rp.stock}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => addToCart(rp)}
                            className="px-2 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-[10px] shrink-0"
                          >
                            + Giỏ
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {chatSending && (
                <div className="text-[11px] text-cyan-300 animate-pulse">🤖 AI đang kiểm tra kho hàng...</div>
              )}
            </div>

            <div className="px-3 pb-1.5 flex gap-1 overflow-x-auto">
              {['Gợi ý gói bán chạy?', 'Có mã giảm giá không?', 'Phí ship bao nhiêu?'].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void handleSendShopAiChat(q)}
                  className="px-2 py-1 rounded-full bg-white/[0.06] hover:bg-cyan-500/20 border border-white/10 text-[10px] text-cyan-200 whitespace-nowrap"
                >
                  {q}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendShopAiChat();
              }}
              className="p-2.5 border-t border-white/10 flex gap-1.5"
            >
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Hỏi AI về sản phẩm, giá, tồn kho..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-white"
              />
              <button
                type="submit"
                disabled={chatSending || !chatInput.trim()}
                className="px-3 py-2 rounded-xl bg-cyan-400 text-slate-950 font-black disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 font-black text-xs shadow-2xl shadow-cyan-500/35 transition"
          >
            <MessageCircle className="w-4 h-4" />
            AI Tư vấn 24/7
          </button>
        )}
      </div>
    </div>
  );
};
