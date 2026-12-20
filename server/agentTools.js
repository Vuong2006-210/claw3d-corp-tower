import { aiBrain, callGeminiProMultimodal } from './aiBrain.js';

function formatVnd(n) {
  return `${Math.round(Number(n) || 0).toLocaleString('vi-VN')}đ`;
}

function buildLiveDbSummary(clawDb) {
  const st = clawDb.getState();
  const products = st.products || [];
  const orders = st.orders || [];
  const cashbook = st.cashbook || [];
  const lowStock = products.filter((p) => Number(p.stock) <= 5);
  const totalRevenue = cashbook
    .filter((c) => c.type === 'THU')
    .reduce((s, c) => s + Number(c.amount || 0), 0);
  const totalDebt = orders.reduce((s, o) => s + Math.max(0, Number(o.debt || 0)), 0);
  const paidOrders = orders.filter((o) => Number(o.debt || 0) <= 0).length;

  return {
    companyName: st.companyProfile?.name || 'CLAW3D CORP TOWER',
    products,
    lowStock,
    orders,
    orderCount: orders.length,
    paidOrders,
    totalRevenue,
    totalDebt,
    bankTransactionsCount: (st.bankTransactions || []).length,
  };
}

function parseJsonFromGemini(raw) {
  const txt = String(raw || '').trim();
  const fenced = txt.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : txt;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start >= 0 && end > start) {
    return JSON.parse(candidate.slice(start, end + 1));
  }
  return JSON.parse(candidate);
}

function inferFallbackActions(prompt, snap) {
  const q = String(prompt || '').toLowerCase();
  const actions = [];

  if (/(nhập kho|restock|nhập thêm|bổ sung kho|bổ sung hàng)/i.test(q)) {
    const qtyMatch = q.match(/(\d+)\s*(cái|chiếc|sp|sản phẩm|bộ|gói)?/);
    const qty = Math.min(200, Math.max(5, Number(qtyMatch?.[1] || 20)));
    const matchedProd = snap.products.find(
      (p) => q.includes(p.sku.toLowerCase()) || q.includes(p.name.toLowerCase().slice(0, 12))
    );
    actions.push({
      tool: 'RESTOCK_SKU',
      sku: matchedProd?.sku || 'ALL_LOW',
      qty,
    });
  } else if (/(tồn kho|sắp hết|kiểm kho|low stock)/i.test(q)) {
    actions.push({ tool: 'CHECK_LOW_STOCK' });
  }

  if (/(tạo đơn|chốt đơn|vietqr|đặt hàng)/i.test(q)) {
    const prod =
      snap.products.find(
        (p) => q.includes(p.sku.toLowerCase()) || q.includes(p.name.toLowerCase().slice(0, 10))
      ) || snap.products[0];
    const nameMatch = prompt.match(/(?:cho|khách)\s+([A-ZÀ-Ỹa-zà-ỹ0-9\s]{2,28})/i);
    actions.push({
      tool: 'CREATE_ORDER_VIETQR',
      customerName: nameMatch ? nameMatch[1].trim() : 'Khách VIP AI',
      sku: prod?.sku || 'CLAW-ENT',
      qty: 1,
    });
  }

  if (/(gửi zalo|báo cáo zalo|nhắn zalo|báo cáo ngay)/i.test(q)) {
    actions.push({ tool: 'SEND_ZALO_REPORT' });
  }

  if (/(quay video|tạo video|dựng video|video quảng cáo|tiktok)/i.test(q)) {
    const topStock = [...snap.products].sort((a, b) => Number(b.stock) - Number(a.stock))[0];
    actions.push({
      tool: 'CREATE_AI_VIDEO',
      sku: topStock?.sku || 'CLAW-ENT',
    });
  }

  if (/(doanh thu|công nợ|đối soát|sổ quỹ|tài chính|lãi lỗ)/i.test(q) || actions.length === 0) {
    actions.push({ tool: 'AUDIT_FINANCE' });
  }

  return actions;
}

/**
 * Pillar 2A: Gemini 3 Real Tool-Calling Executive Dispatcher
 * Turns natural Vietnamese Chairman orders into real backend executions (DB, VietQR, Zalo, Video AI).
 */
export async function executeAgentToolCommand({
  prompt,
  baseUrl,
  clawDb,
  zaloDailyBot,
  listPresenters,
  startAutoCreateAiVideoJob,
  buildVietQrUrl,
}) {
  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) {
    return { ok: false, error: 'Vui lòng nhập hoặc đọc lệnh cần thực thi.' };
  }

  const snap = buildLiveDbSummary(clawDb);
  const catalogBrief = snap.products
    .slice(0, 12)
    .map((p) => `${p.sku} (${p.name}, giá ${formatVnd(p.price)}, tồn ${p.stock})`)
    .join('; ');

  let plan = null;
  let modelUsed = 'smart-tool-router';
  try {
    const sysPrompt = `Bạn là Bộ Điều Phối Công Cụ Thực Thi (Tool-Calling AI) của ${snap.companyName}.
Dữ liệu thật hiện tại:
- Doanh thu thực thu: ${formatVnd(snap.totalRevenue)} | Đơn hàng: ${snap.orderCount} (đã thu ${snap.paidOrders}) | Công nợ: ${formatVnd(snap.totalDebt)}
- Kho hàng: ${catalogBrief}
- Mã sắp hết (<=5): ${snap.lowStock.map((p) => `${p.sku}(${p.stock})`).join(', ') || 'Không có'}

Các công cụ (tool) ĐƯỢC PHÉP gọi trong mảng actions:
1. {"tool":"CHECK_LOW_STOCK"} — kiểm tra danh sách mã sắp hết.
2. {"tool":"RESTOCK_SKU","sku":"<SKU hoặc ALL_LOW>","qty":20} — nhập thêm hàng thật vào kho.
3. {"tool":"CREATE_ORDER_VIETQR","customerName":"<tên khách>","sku":"<SKU>","qty":1} — tạo đơn thật + mã VietQR.
4. {"tool":"SEND_ZALO_REPORT"} — gửi báo cáo KPI ngay về Zalo Chủ tịch.
5. {"tool":"CREATE_AI_VIDEO","sku":"<SKU>"} — kích hoạt dựng 1 video AI quảng cáo có MC ngay.
6. {"tool":"AUDIT_FINANCE"} — đối soát dòng tiền & công nợ thật.

Hãy phân tích lệnh của Chủ tịch: "${cleanPrompt}"
Trả về DUY NHẤT 1 JSON hợp lệ (không markdown):
{"role":"@CEO hoặc @Sales/@CFO/@CMO/@Warehouse","summary":"Câu xác nhận ngắn gọn 1-2 câu bằng tiếng Việt tự nhiên","actions":[...]}`;

    const gem = await callGeminiProMultimodal({ textPrompt: sysPrompt, maxOutputTokens: 512 });
    if (gem?.text) {
      plan = parseJsonFromGemini(gem.text);
      modelUsed = gem.model || 'gemini-3';
    }
  } catch {
    // fallback cleanly below
  }

  const actions = Array.isArray(plan?.actions) && plan.actions.length > 0
    ? plan.actions.slice(0, 3)
    : inferFallbackActions(cleanPrompt, snap);
  const role = plan?.role || '@COO';

  const executed = [];
  for (const act of actions) {
    const tool = String(act?.tool || '').toUpperCase();
    try {
      if (tool === 'CHECK_LOW_STOCK') {
        const list = snap.lowStock.map((p) => `${p.sku} (${p.name}: còn ${p.stock})`);
        executed.push({
          tool,
          ok: true,
          badge: `📦 ${snap.lowStock.length} mã tồn thấp`,
          detail: list.length ? `Các mã cần nhập gấp: ${list.join(', ')}.` : 'Tất cả sản phẩm đều còn tồn kho an toàn (>5).',
        });
      } else if (tool === 'RESTOCK_SKU') {
        const qty = Math.min(200, Math.max(1, Number(act.qty) || 20));
        const targetSku = String(act.sku || 'ALL_LOW').toUpperCase();
        const st = clawDb.data;
        const restocked = [];
        for (const p of st.products) {
          if (targetSku === 'ALL_LOW' ? Number(p.stock) <= 5 : p.sku.toUpperCase() === targetSku) {
            p.stock = Number(p.stock || 0) + qty;
            restocked.push(`${p.sku} → ${p.stock}`);
          }
        }
        if (restocked.length === 0 && st.products[0]) {
          st.products[0].stock = Number(st.products[0].stock || 0) + qty;
          restocked.push(`${st.products[0].sku} → ${st.products[0].stock}`);
        }
        clawDb._persistLocal();
        void clawDb.pushToSupabase();
        executed.push({
          tool,
          ok: true,
          badge: `✅ Đã nhập kho +${qty}`,
          detail: `Đã cộng +${qty} vào kho thật: ${restocked.join(', ')}.`,
          data: { restocked },
        });
      } else if (tool === 'CREATE_ORDER_VIETQR') {
        const prod =
          clawDb.data.products.find((p) => p.sku.toUpperCase() === String(act.sku || '').toUpperCase()) ||
          clawDb.data.products[0];
        const qty = Math.max(1, Math.min(20, Number(act.qty) || 1));
        const placed = clawDb.createShopOrder({
          customerName: String(act.customerName || 'Khách VIP AI').trim(),
          customerPhone: String(act.customerPhone || '0900000000'),
          customerAddress: 'Đặt qua Trợ lý AI @Sales',
          paymentMethod: 'Chuyển khoản',
          items: [{ productId: prod.id, sku: prod.sku, qty }],
        });
        const qr = buildVietQrUrl({
          ...clawDb.getBankConfig(),
          amount: placed.order.total,
          memo: placed.order.paymentRef,
        });
        executed.push({
          tool,
          ok: true,
          badge: `💳 Đã tạo ${placed.order.id} + VietQR`,
          detail: `Đơn ${placed.order.id} (${placed.order.customerName}) trị giá ${formatVnd(placed.order.total)} đã lưu DB thật kèm mã VietQR.`,
          data: { orderId: placed.order.id, total: placed.order.total, qrUrl: qr.qrUrl },
        });
      } else if (tool === 'SEND_ZALO_REPORT') {
        const r = await zaloDailyBot.sendDailyReportNow();
        executed.push({
          tool,
          ok: Boolean(r?.ok),
          badge: r?.ok ? '📨 Đã gửi báo cáo Zalo' : '⚠️ Zalo chưa sẵn sàng',
          detail: r?.ok
            ? 'Bot Thảo Nhyw đã gửi xong bản báo cáo KPI mới nhất về Zalo của bạn.'
            : r?.error || 'Bot Zalo chưa kết nối hoặc chưa có người nhận.',
        });
      } else if (tool === 'CREATE_AI_VIDEO') {
        const prod =
          clawDb.data.products.find((p) => p.sku.toUpperCase() === String(act.sku || '').toUpperCase()) ||
          [...clawDb.data.products].sort((a, b) => Number(b.stock) - Number(a.stock))[0];
        const presenters = listPresenters(baseUrl);
        const mc = presenters[0] || null;
        const job = startAutoCreateAiVideoJob(
          {
            topic: `Giới thiệu ${prod.name} — Giải pháp nổi bật của ${snap.companyName}`,
            template: 'tiktok_ad',
            aspectRatio: '9:16',
            style: 'Điện ảnh 3D (UE5)',
            voice: mc?.voice || 'vi-VN-NamMinhNeural',
            durationTarget: 30,
            presenterId: mc?.id,
            presenterName: mc?.name,
            presenterRole: mc?.roleTitle,
            presenterLayout: 'auto_aroll_pip',
            productInfo: { name: prod.name, price: prod.price, sku: prod.sku, category: prod.category },
          },
          baseUrl
        );
        executed.push({
          tool,
          ok: true,
          badge: `🎬 Đang dựng Video (${job.jobId})`,
          detail: `@CMO đã khởi chạy dựng video quảng cáo "${prod.name}"${mc ? ` cùng MC ${mc.name}` : ''}.`,
          data: { jobId: job.jobId, productName: prod.name },
        });
      } else if (tool === 'AUDIT_FINANCE') {
        executed.push({
          tool,
          ok: true,
          badge: `💰 Thu ${formatVnd(snap.totalRevenue)}`,
          detail: `Đối soát thời gian thực: ${snap.orderCount} đơn hàng (${snap.paidOrders} đã thanh toán), thực thu ${formatVnd(snap.totalRevenue)}, công nợ còn ${formatVnd(snap.totalDebt)}, ${snap.bankTransactionsCount} giao dịch ngân hàng.`,
        });
      }
    } catch (err) {
      executed.push({
        tool,
        ok: false,
        badge: `⚠️ Lỗi ${tool}`,
        detail: err?.message || 'Thực thi thất bại',
      });
    }
  }

  const reply =
    plan?.summary ||
    executed.map((e) => e.detail).join(' ') ||
    'Đã xử lý xong yêu cầu của Chủ tịch.';

  return {
    ok: true,
    role,
    reply,
    modelUsed,
    executed,
    dbCounts: clawDb.getDriverInfo().counts,
  };
}

/**
 * Pillar 2B: Live Executive Voice-to-Voice Meeting Director
 * Chairman speaks/asks any real business question -> Gemini 3 generates a 4-speaker leadership board discussion grounded in live DB metrics.
 */
export async function generateLiveExecutiveMeeting({ question, clawDb }) {
  const cleanQ = String(question || '').trim() || 'Đánh giá doanh thu hôm nay và đề xuất kế hoạch tăng đơn ngay lập tức';
  const snap = buildLiveDbSummary(clawDb);
  const lowNames = snap.lowStock.slice(0, 3).map((p) => `${p.name} (còn ${p.stock})`).join(', ') || 'kho đang đủ hàng';

  try {
    const prompt = `Bạn là Đạo diễn Cuộc họp Ban Lãnh Đạo 3D tại ${snap.companyName}.
Số liệu thật của công ty lúc này:
- Doanh thu thực thu: ${formatVnd(snap.totalRevenue)}
- Tổng đơn hàng: ${snap.orderCount} (đã thanh toán: ${snap.paidOrders})
- Công nợ đang chờ thu: ${formatVnd(snap.totalDebt)}
- Hàng tồn thấp: ${lowNames}
- Tổng sản phẩm trong kho: ${snap.products.length} mã

Chủ tịch vừa phát biểu câu hỏi/chỉ đạo qua Micro: "${cleanQ}"

Hãy viết đúng 4 lượt phát biểu ngắn gọn, tự nhiên như người Việt nói chuyện họp thật (mỗi lượt 1–2 câu, tối đa 32 từ/lượt, không markdown, không ký tự đặc biệt) cho đúng 4 vai trò: @CEO, @CFO, @CMO, @Sales.
Trả về DUY NHẤT JSON:
{"topicTitle":"Tiêu đề ngắn gọn","turns":[{"role":"@CEO","text":"...","screen":"..."},{"role":"@CFO","text":"...","screen":"..."},{"role":"@CMO","text":"...","screen":"..."},{"role":"@Sales","text":"...","screen":"..."}]}`;

    const gem = await callGeminiProMultimodal({ textPrompt: prompt, maxOutputTokens: 700 });
    if (gem?.text) {
      const parsed = parseJsonFromGemini(gem.text);
      if (Array.isArray(parsed?.turns) && parsed.turns.length >= 2) {
        return {
          ok: true,
          source: gem.model || 'gemini-3',
          topicTitle: parsed.topicTitle || cleanQ.slice(0, 48),
          turns: parsed.turns.slice(0, 5).map((t) => ({
            role: t.role || '@CEO',
            text: String(t.text || '').trim(),
            screen: String(t.screen || '🎙️ HỌP TRỰC TIẾP').slice(0, 26),
          })),
        };
      }
    }
  } catch {
    // fallback to live-data board script
  }

  // Fallback grounded in real DB metrics
  const aiRes = await aiBrain.chat({
    prompt: cleanQ,
    agentRole: '@CEO',
    context: {
      companyName: snap.companyName,
      totalRevenue: snap.totalRevenue,
      totalOrders: snap.orderCount,
      outstandingDebt: snap.totalDebt,
    },
  });

  return {
    ok: true,
    source: aiRes?.modelUsed || 'smart-board',
    topicTitle: cleanQ.slice(0, 48),
    turns: [
      {
        role: '@CEO',
        text: `Thưa Chủ tịch, về chỉ đạo ${cleanQ.slice(0, 60)}, em xin mời các giám đốc báo cáo theo số liệu thực tế ngay ạ.`,
        screen: '🎙️ CHỦ TỊCH CHỈ ĐẠO',
      },
      {
        role: '@CFO',
        text: `Báo cáo tài chính hiện tại: thực thu đạt ${formatVnd(snap.totalRevenue)} từ ${snap.orderCount} đơn, công nợ còn ${formatVnd(snap.totalDebt)}. Em sẽ bám sát đối soát VietQR ạ.`,
        screen: '💰 SỐ LIỆU TÀI CHÍNH',
      },
      {
        role: '@CMO',
        text: `Phòng Marketing sẽ đẩy ngay video AI có MC giới thiệu các mã tồn kho tốt nhất lên TikTok để kéo khách về trang shop ạ.`,
        screen: '🎬 ĐẨY VIDEO MARKETING',
      },
      {
        role: '@Sales',
        text: `Đội Sales sẽ chăm sóc ngay các đơn chờ thanh toán và chốt combo ưu đãi. Trạng thái kho hiện tại: ${lowNames}. Xin hết ạ!`,
        screen: '📈 KẾ HOẠCH CHỐT ĐƠN',
      },
    ],
  };
}
