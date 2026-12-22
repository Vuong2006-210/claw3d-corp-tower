import fs from 'fs';
import { dataFilePath } from './dataDir.js';
import { callGeminiProMultimodal } from './aiBrain.js';
import { knowledgeBase } from './knowledgeBase.js';

const WORKFLOWS_FILE = dataFilePath('claw3d_workflows.json');

export const TRIGGER_TYPES = [
  { id: 'ORDER_CREATED', label: '🛒 Khi có Đơn hàng mới (/shop / POS)' },
  { id: 'PAYMENT_CONFIRMED', label: '💸 Khi tiền về Ngân hàng (VietQR/SePay)' },
  { id: 'LOW_STOCK', label: '📦 Khi tồn kho chạm ngưỡng thấp' },
  { id: 'SCHEDULE_DAILY', label: '⏰ Chạy định kỳ hằng ngày' },
  { id: 'MANUAL', label: '▶ Kích hoạt thủ công 1-Click' },
];

export const NODE_CATALOG = [
  { type: 'CHECK_STOCK', defaultRole: '@Warehouse', label: 'Kiểm kho & Giữ hàng' },
  { type: 'AI_DRAFT_CONTRACT', defaultRole: '@Legal', label: 'AI Soạn Hợp đồng / Bảo hành (RAG)' },
  { type: 'GENERATE_VIETQR', defaultRole: '@CFO', label: 'Tạo mã VietQR thanh toán' },
  { type: 'RESTOCK_LOW_ITEMS', defaultRole: '@Warehouse', label: 'Tự động nhập bù tồn kho' },
  { type: 'TRIGGER_AI_VIDEO', defaultRole: '@VideoEditor', label: 'Tự động dựng Video AI có MC' },
  { type: 'AI_AGENT_BRIEF', defaultRole: '@CEO', label: 'AI Phân tích & Ra quyết định (RAG)' },
  { type: 'SEND_ZALO_ALERT', defaultRole: '@Secretary', label: 'Gửi thông báo về Bot Zalo' },
  { type: 'DISPATCH_3D_HANDOFF', defaultRole: '@COO', label: 'Diễn hoạt 3D bàn giao liên phòng' },
];

const DEFAULT_WORKFLOWS = [
  {
    id: 'WF-VIP-ORDER',
    name: '🛒 Luồng Chốt Đơn VIP (> 10 triệu)',
    description: 'Đơn lớn tự giữ kho → @Legal soạn hợp đồng theo RAG → @CFO tạo VietQR → @CS báo Zalo & 3D bàn giao.',
    enabled: true,
    trigger: 'ORDER_CREATED',
    condition: { minAmountVnd: 10_000_000 },
    nodes: [
      { id: 'n1', type: 'CHECK_STOCK', role: '@Warehouse', title: 'Khóa giữ tồn kho đơn VIP' },
      { id: 'n2', type: 'AI_DRAFT_CONTRACT', role: '@Legal', title: 'Soạn tóm tắt hợp đồng & bảo hành' },
      { id: 'n3', type: 'GENERATE_VIETQR', role: '@CFO', title: 'Tạo VietQR đặt cọc 50%' },
      { id: 'n4', type: 'DISPATCH_3D_HANDOFF', role: '@Sales', title: 'Bàn giao hồ sơ sang @CFO & @CS' },
      { id: 'n5', type: 'SEND_ZALO_ALERT', role: '@Secretary', title: 'Báo Chủ tịch duyệt đơn VIP qua Zalo' },
    ],
    runCount: 0,
    lastRunAt: null,
    createdAt: '2026-12-20T09:00:00.000Z',
  },
  {
    id: 'WF-PAY-FULFILL',
    name: '💸 Luồng Tiền Về Tự Động (SePay Auto-Fulfill)',
    description: 'Khi tiền về VietQR → @CFO xác nhận sổ quỹ → @Warehouse xuất kho 3D → @CS soạn thư cảm ơn & bảo hành.',
    enabled: true,
    trigger: 'PAYMENT_CONFIRMED',
    condition: {},
    nodes: [
      { id: 'n1', type: 'AI_AGENT_BRIEF', role: '@CFO', title: 'Đối soát giao dịch & ghi nhận thực thu' },
      { id: 'n2', type: 'DISPATCH_3D_HANDOFF', role: '@Warehouse', title: 'Điều phối xuất kho & bàn giao Shipper 3D' },
      { id: 'n3', type: 'AI_DRAFT_CONTRACT', role: '@CS', title: 'Soạn phiếu kích hoạt bảo hành theo RAG' },
      { id: 'n4', type: 'SEND_ZALO_ALERT', role: '@Secretary', title: 'Thông báo hoàn tất đơn lên Zalo' },
    ],
    runCount: 0,
    lastRunAt: null,
    createdAt: '2026-12-20T09:05:00.000Z',
  },
  {
    id: 'WF-LOW-STOCK',
    name: '📦 Luồng Bù Hàng Tồn Thấp Tự Động',
    description: 'Phát hiện mã tồn <= 5 → @Warehouse kiểm kê → tự cộng bù tồn kho → @CFO tính vốn → báo Zalo.',
    enabled: true,
    trigger: 'LOW_STOCK',
    condition: { maxStock: 5 },
    nodes: [
      { id: 'n1', type: 'CHECK_STOCK', role: '@Warehouse', title: 'Quét toàn bộ mã tồn kho <= 5' },
      { id: 'n2', type: 'RESTOCK_LOW_ITEMS', role: '@Warehouse', title: 'Nhập bổ sung +10 sản phẩm/mã', config: { qty: 10 } },
      { id: 'n3', type: 'DISPATCH_3D_HANDOFF', role: '@Warehouse', title: 'Báo cáo cập nhật kệ kho 3D cho @Sales' },
      { id: 'n4', type: 'SEND_ZALO_ALERT', role: '@CFO', title: 'Báo cáo nhập kho mới qua Bot Zalo' },
    ],
    runCount: 0,
    lastRunAt: null,
    createdAt: '2026-12-20T09:10:00.000Z',
  },
  {
    id: 'WF-DAILY-PROMO',
    name: '🎬 Luồng Đẩy Tồn Kho Bằng Video AI (08:30)',
    description: 'Chọn mã tồn nhiều nhất → @CMO lên ý tưởng Flash Sale → @VideoEditor dựng Video MC → gửi duyệt Zalo.',
    enabled: false,
    trigger: 'SCHEDULE_DAILY',
    condition: { scheduleTime: '08:30' },
    nodes: [
      { id: 'n1', type: 'AI_AGENT_BRIEF', role: '@CMO', title: 'Phân tích sản phẩm tồn cao & viết hook bán hàng' },
      { id: 'n2', type: 'TRIGGER_AI_VIDEO', role: '@VideoEditor', title: 'Tự động dựng 1 Video AI có MC 30 giây' },
      { id: 'n3', type: 'DISPATCH_3D_HANDOFF', role: '@CMO', title: 'Báo cáo hoàn tất lên @CEO trên 3D' },
      { id: 'n4', type: 'SEND_ZALO_ALERT', role: '@Secretary', title: 'Gửi link Video chờ Chủ tịch duyệt đăng' },
    ],
    runCount: 0,
    lastRunAt: null,
    createdAt: '2026-12-20T09:15:00.000Z',
  },
];

function fmtVnd(n) {
  return `${Math.round(Number(n) || 0).toLocaleString('vi-VN')}đ`;
}

class WorkflowEngine {
  constructor() {
    this.workflows = [];
    this.runs = [];
    this.deps = {};
    this.lastDailyRunKey = {};
    this._load();
  }

  bindDependencies(deps) {
    this.deps = { ...this.deps, ...deps };
  }

  _load() {
    try {
      if (fs.existsSync(WORKFLOWS_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(WORKFLOWS_FILE, 'utf-8'));
        if (Array.isArray(parsed?.workflows) && parsed.workflows.length > 0) {
          this.workflows = parsed.workflows;
          this.runs = Array.isArray(parsed.runs) ? parsed.runs.slice(0, 40) : [];
          return;
        }
      }
    } catch (err) {
      console.warn('[WorkflowEngine] Load failed, seeding defaults:', err.message);
    }
    this.workflows = structuredClone(DEFAULT_WORKFLOWS);
    this.runs = [];
    this._save();
  }

  _save() {
    try {
      fs.writeFileSync(
        WORKFLOWS_FILE,
        JSON.stringify(
          {
            version: 1,
            updatedAt: new Date().toISOString(),
            workflows: this.workflows,
            runs: this.runs.slice(0, 40),
          },
          null,
          2
        ),
        'utf-8'
      );
    } catch (err) {
      console.warn('[WorkflowEngine] Save failed:', err.message);
    }
  }

  getOverview() {
    return {
      ok: true,
      triggerTypes: TRIGGER_TYPES,
      nodeCatalog: NODE_CATALOG,
      workflows: this.workflows,
      recentRuns: this.runs.slice(0, 20),
    };
  }

  createWorkflow({ name, description = '', trigger = 'MANUAL', condition = {}, nodes = [], enabled = true }) {
    const cleanName = String(name || '').trim();
    if (!cleanName) throw new Error('Tên Workflow không được để trống.');
    const cleanNodes = Array.isArray(nodes)
      ? nodes
          .filter((n) => n?.type)
          .map((n, idx) => ({
            id: n.id || `n${idx + 1}`,
            type: String(n.type).toUpperCase(),
            role: String(n.role || '@COO'),
            title: String(n.title || n.type).trim().slice(0, 90),
            config: n.config || {},
          }))
      : [];
    if (cleanNodes.length === 0) throw new Error('Workflow phải có ít nhất 1 bước (Node).');

    const wf = {
      id: `WF-${Date.now().toString(36).toUpperCase()}`,
      name: cleanName.slice(0, 90),
      description: String(description || '').trim().slice(0, 220),
      enabled: Boolean(enabled),
      trigger: String(trigger || 'MANUAL').toUpperCase(),
      condition: condition && typeof condition === 'object' ? condition : {},
      nodes: cleanNodes,
      runCount: 0,
      lastRunAt: null,
      createdAt: new Date().toISOString(),
    };
    this.workflows.unshift(wf);
    this._save();
    return wf;
  }

  toggleWorkflow(id, enabled) {
    const wf = this.workflows.find((w) => w.id === id);
    if (!wf) return null;
    wf.enabled = typeof enabled === 'boolean' ? enabled : !wf.enabled;
    this._save();
    return wf;
  }

  deleteWorkflow(id) {
    const before = this.workflows.length;
    this.workflows = this.workflows.filter((w) => w.id !== id);
    if (this.workflows.length === before) return false;
    this._save();
    return true;
  }

  _matchesCondition(wf, payload = {}) {
    const cond = wf.condition || {};
    if (cond.minAmountVnd && Number(payload.amount || payload.total || 0) < Number(cond.minAmountVnd)) {
      return false;
    }
    if (cond.maxStock !== undefined && payload.minStock !== undefined && Number(payload.minStock) > Number(cond.maxStock)) {
      return false;
    }
    return true;
  }

  async _executeNode(node, wf, context) {
    const t0 = Date.now();
    const { clawDb, zaloDailyBot, buildVietQrUrl, listPresenters, startAutoCreateAiVideoJob, broadcastWsEvent } =
      this.deps;
    const baseUrl = context.baseUrl || (process.env.PUBLIC_BASE_URL || 'http://localhost:4000').replace(/\/+$/, '');

    try {
      let output = '';
      let extra = {};

      if (node.type === 'CHECK_STOCK') {
        const products = clawDb?.data?.products || [];
        const low = products.filter((p) => Number(p.stock) <= 5);
        context.lowStock = low;
        output = low.length
          ? `Phát hiện ${low.length} mã tồn thấp: ${low.slice(0, 4).map((p) => `${p.sku}(${p.stock})`).join(', ')}.`
          : `Toàn bộ ${products.length} mã hàng trong kho đều đủ tồn an toàn (>5).`;
      } else if (node.type === 'RESTOCK_LOW_ITEMS') {
        const qty = Math.min(100, Math.max(1, Number(node.config?.qty) || 10));
        const products = clawDb?.data?.products || [];
        const restocked = [];
        for (const p of products) {
          if (Number(p.stock) <= 5) {
            p.stock = Number(p.stock) + qty;
            restocked.push(`${p.sku}→${p.stock}`);
          }
        }
        if (restocked.length > 0) {
          clawDb._persistLocal();
          void clawDb.pushToSupabase();
          output = `Đã nhập bổ sung +${qty} vào kho thật cho ${restocked.length} mã: ${restocked.slice(0, 5).join(', ')}.`;
        } else {
          output = 'Kho hiện đã đủ hàng, không cần nhập bổ sung.';
        }
      } else if (node.type === 'AI_DRAFT_CONTRACT' || node.type === 'AI_AGENT_BRIEF') {
        const queryTopic =
          node.type === 'AI_DRAFT_CONTRACT'
            ? `Hợp đồng bảo hành chiết khấu cho đơn ${context.order?.id || 'VIP'} khách ${context.order?.customerName || 'Doanh nghiệp'} trị giá ${fmtVnd(context.amount || 15000000)}`
            : `${node.title} — ${wf.name}`;
        const rag = knowledgeBase.buildRagContext(queryTopic, 2);
        const promptText = [
          `Bạn là ${node.role} tại CLAW3D CORP TOWER đang chạy bước tự động "${node.title}" trong quy trình "${wf.name}".`,
          rag.contextBlock,
          `Dữ liệu sự kiện: ${JSON.stringify({
            orderId: context.order?.id,
            customer: context.order?.customerName,
            amount: context.amount,
            lowStockCount: (context.lowStock || []).length,
          })}`,
          'Viết ngắn gọn 2–3 câu tiếng Việt cụ thể, trích dẫn [Nguồn: ...] nếu dùng tài liệu nội bộ.',
        ]
          .filter(Boolean)
          .join('\n\n');

        const gem = await callGeminiProMultimodal({
          parts: [{ text: promptText }],
          responseMimeType: '',
          maxOutputTokens: 360,
        });
        output =
          gem?.text ||
          `${node.role} đã hoàn tất bước "${node.title}" theo quy chuẩn SOP nội bộ${rag.citations[0] ? ` [Nguồn: ${rag.citations[0].docTitle}]` : ''}.`;
        extra = { citations: rag.citations.map((c) => c.docTitle) };
        context.lastAiText = output;
      } else if (node.type === 'GENERATE_VIETQR') {
        const bank = clawDb?.getBankConfig?.() || { bankId: 'MB', accountNo: '0912345678', accountName: 'CLAW3D CORP HQ' };
        const amt = Math.round(Number(context.amount || context.order?.total || 15_000_000) * 0.5);
        const memo = `COC ${context.order?.id || 'VIP-' + Date.now().toString().slice(-4)}`;
        const qr = buildVietQrUrl
          ? buildVietQrUrl({ ...bank, amount: amt, memo })
          : { qrUrl: '' };
        const qrUrl = typeof qr === 'string' ? qr : qr?.qrUrl || '';
        context.vietQrUrl = qrUrl;
        output = `Đã sinh VietQR cọc 50% (${fmtVnd(amt)} · ND: ${memo}).`;
        extra = { qrUrl, amount: amt, memo };
      } else if (node.type === 'TRIGGER_AI_VIDEO') {
        const products = clawDb?.data?.products || [];
        const topProd = [...products].sort((a, b) => Number(b.stock || 0) - Number(a.stock || 0))[0];
        if (context.dryRun) {
          output = `[Chạy thử] Đã chọn sản phẩm "${topProd?.name || 'CLAW-ENT'}" (tồn ${topProd?.stock ?? 0}) để dựng Video AI có MC (tắt render thật khi Test nhanh).`;
        } else if (startAutoCreateAiVideoJob && topProd) {
          const presenters = listPresenters ? listPresenters(baseUrl) : [];
          const mc = presenters[0] || null;
          const job = startAutoCreateAiVideoJob(
            {
              topic: `Flash Sale ${topProd.name} — Ưu đãi đặc biệt hôm nay`,
              template: 'flash_sale',
              aspectRatio: '9:16',
              style: 'Điện ảnh 3D (UE5)',
              voice: mc?.voice || 'vi-VN-NamMinhNeural',
              durationTarget: 30,
              presenterId: mc?.id,
              presenterName: mc?.name,
              presenterRole: mc?.roleTitle,
              productInfo: topProd,
            },
            baseUrl
          );
          output = `Đã khởi chạy dựng Video AI (${job.jobId}) cho "${topProd.name}"${mc ? ` cùng MC ${mc.name}` : ''}.`;
          extra = { jobId: job.jobId };
        } else {
          output = 'Chưa có sản phẩm để khởi chạy Video AI.';
        }
      } else if (node.type === 'SEND_ZALO_ALERT') {
        const summaryBody = [
          `• Quy trình: ${wf.name}`,
          context.order?.id ? `• Đơn hàng: ${context.order.id} (${fmtVnd(context.order.total)})` : '',
          context.lastAiText ? `• Ghi chú AI: ${context.lastAiText.slice(0, 260)}` : '',
          context.vietQrUrl ? `• Link VietQR: ${context.vietQrUrl}` : '',
        ]
          .filter(Boolean)
          .join('\n');

        if (zaloDailyBot && !context.dryRun) {
          const r = await zaloDailyBot.pushSmartAlert({
            category: 'system',
            title: `🔗 [WORKFLOW] ${wf.name}`,
            body: summaryBody || 'Workflow tự động đã thực thi thành công!',
            severity: 'INFO',
            bypassCooldown: true,
          });
          output = r?.ok ? 'Đã bắn thông báo về Bot Zalo Thảo Nhyw.' : `Ghi nhận log Zalo (${r?.reason || 'queued'}).`;
        } else {
          output = `Đã chuẩn bị bản tin Zalo: ${summaryBody.replace(/\n/g, ' | ').slice(0, 140)}`;
        }
      } else if (node.type === 'DISPATCH_3D_HANDOFF') {
        const eventPayload = {
          type: 'WORKFLOW_STEP_EVENT',
          workflowId: wf.id,
          workflowName: wf.name,
          role: node.role,
          title: node.title,
          detail: context.lastAiText?.slice(0, 90) || `${node.role} thực thi "${node.title}"`,
          timestamp: new Date().toISOString(),
        };
        if (typeof broadcastWsEvent === 'function') {
          broadcastWsEvent(eventPayload);
        }
        output = `Đã phát lệnh 3D Handoff tới ${node.role} trên bản đồ tòa nhà 4 tầng.`;
      } else {
        output = `${node.role} đã hoàn thành bước "${node.title}".`;
      }

      return {
        nodeId: node.id,
        type: node.type,
        role: node.role,
        title: node.title,
        status: 'SUCCESS',
        durationMs: Math.max(1, Date.now() - t0),
        output,
        ...extra,
      };
    } catch (err) {
      return {
        nodeId: node.id,
        type: node.type,
        role: node.role,
        title: node.title,
        status: 'ERROR',
        durationMs: Math.max(1, Date.now() - t0),
        output: err?.message || 'Lỗi thực thi bước Workflow',
      };
    }
  }

  async runWorkflowById(id, { payload = {}, dryRun = false, baseUrl = '' } = {}) {
    const wf = this.workflows.find((w) => w.id === id);
    if (!wf) throw new Error(`Không tìm thấy Workflow ${id}`);

    const startedAt = Date.now();
    const context = {
      ...payload,
      amount: Number(payload.amount ?? payload.order?.total ?? 15_000_000),
      dryRun,
      baseUrl,
    };

    const stepResults = [];
    for (const node of wf.nodes) {
      const res = await this._executeNode(node, wf, context);
      stepResults.push(res);
    }

    const totalMs = Math.max(1, Date.now() - startedAt);
    const hasErr = stepResults.some((s) => s.status === 'ERROR');
    const runRecord = {
      runId: `RUN-${Date.now().toString(36).toUpperCase()}`,
      workflowId: wf.id,
      workflowName: wf.name,
      trigger: payload.triggerSource || (dryRun ? 'TEST_RUN' : wf.trigger),
      dryRun,
      status: hasErr ? 'PARTIAL' : 'SUCCESS',
      totalDurationMs: totalMs,
      steps: stepResults,
      ranAt: new Date().toISOString(),
    };

    wf.runCount = (wf.runCount || 0) + 1;
    wf.lastRunAt = runRecord.ranAt;
    this.runs.unshift(runRecord);
    this.runs = this.runs.slice(0, 40);
    this._save();
    return runRecord;
  }

  async triggerEvent(eventType, payload = {}, baseUrl = '') {
    const matching = this.workflows.filter(
      (wf) => wf.enabled && wf.trigger === eventType && this._matchesCondition(wf, payload)
    );
    const results = [];
    for (const wf of matching) {
      try {
        const r = await this.runWorkflowById(wf.id, {
          payload: { ...payload, triggerSource: eventType },
          dryRun: false,
          baseUrl,
        });
        results.push(r);
      } catch (err) {
        console.warn(`[WorkflowEngine] Trigger ${eventType} -> ${wf.id} failed:`, err.message);
      }
    }
    return results;
  }

  tickDailySchedules(baseUrl = '') {
    const nowVn = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }));
    const hhmm = `${String(nowVn.getHours()).padStart(2, '0')}:${String(nowVn.getMinutes()).padStart(2, '0')}`;
    const dayKey = `${nowVn.getFullYear()}-${nowVn.getMonth() + 1}-${nowVn.getDate()}`;

    for (const wf of this.workflows) {
      if (!wf.enabled || wf.trigger !== 'SCHEDULE_DAILY') continue;
      const target = wf.condition?.scheduleTime || '08:30';
      if (target === hhmm && this.lastDailyRunKey[wf.id] !== dayKey) {
        this.lastDailyRunKey[wf.id] = dayKey;
        void this.runWorkflowById(wf.id, { payload: { triggerSource: `SCHEDULE_${hhmm}` }, baseUrl });
      }
    }
  }
}

export const workflowEngine = new WorkflowEngine();
