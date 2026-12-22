import { BACKEND_ORIGIN } from '../config/api';
import { getAuthHeaders } from '../services/authService';
import { AGENTS, AgentRole } from '../shared/officeData';
import {
  AIBrainLiveStatus,
  calcStaffNetSalary,
  LLMProviderType,
  useBusinessStore,
} from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';

export type LLMProvider = LLMProviderType;

export interface LLMReplyResult {
  reply: string;
  providerUsed: string;
  modelUsed?: string;
  latencyMs?: number;
  actionHint?: 'CELEBRATE' | 'WORK' | 'PRESENT';
  citations?: { docTitle: string; category?: string; score?: number }[];
}

const fmtVND = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} đ`;

export function buildCompanyContextSummary(): string {
  const biz = useBusinessStore.getState();
  const office = useOfficeStore.getState();

  const totalThu = biz.cashbook.filter((c) => c.type === 'THU').reduce((s, c) => s + c.amount, 0);
  const totalChi = biz.cashbook.filter((c) => c.type === 'CHI').reduce((s, c) => s + c.amount, 0);
  const closingCash = biz.companyProfile.openingCash + totalThu - totalChi;
  const totalDebt = biz.customers.reduce((s, c) => s + c.debt, 0);
  const debtors = biz.customers.filter((c) => c.debt > 0);
  const lowStock = biz.products.filter((p) => p.stock <= 5);
  const totalStockValue = biz.products.reduce((s, p) => s + p.cost * p.stock, 0);
  const openTickets = biz.techTickets.filter((t) => t.status !== 'Hoàn thành');
  const unreadChats = biz.chats.filter((c) => c.status === 'Chờ trả lời');
  const totalPayroll = biz.staff.reduce((s, st) => s + calcStaffNetSalary(st).net, 0);

  return [
    `CÔNG TY: ${biz.companyProfile.name} (${biz.companyProfile.industry})`,
    `Mục tiêu Sprint: ${biz.companyProfile.sprintGoal}`,
    `Giờ văn phòng: ${office.officeTime} | Chế độ Auto-Pilot: ${office.autoPilotEnabled ? 'BẬT' : 'TẮT'}`,
    `TÀI CHÍNH: Doanh thu thu ${fmtVND(totalThu)} / Mục tiêu ${fmtVND(biz.companyProfile.revenueTarget)} (${Math.round((totalThu / Math.max(1, biz.companyProfile.revenueTarget)) * 100)}%) | Tổng chi ${fmtVND(totalChi)} | Tồn quỹ ${fmtVND(closingCash)} | Công nợ phải thu ${fmtVND(totalDebt)} (${debtors.map((d) => `${d.name}: ${fmtVND(d.debt)}`).join(', ') || 'Không có'}).`,
    `BÁN HÀNG & KHO: ${biz.orders.length} đơn hàng | ${biz.products.length} mã SKU (Giá trị tồn: ${fmtVND(totalStockValue)}) | Mã sắp hết (<=5): ${lowStock.map((p) => `${p.sku} (${p.name}: còn ${p.stock})`).join(', ') || 'Không có'}.`,
    `CRM & MARKETING: ${biz.customers.length} khách hàng | ${unreadChats.length} tin nhắn chưa trả lời | ${biz.marketingVideos.length} video AI Studio đã sản xuất | ${biz.campaigns.length} chiến dịch.`,
    `NHÂN SỰ & KỸ THUẬT: ${biz.staff.length} nhân sự 4 tầng (Quỹ lương dự kiến ${fmtVND(totalPayroll)}) | ${openTickets.length} ticket kỹ thuật đang mở (${openTickets.slice(0, 3).map((t) => `${t.id}: ${t.title}`).join('; ') || 'Sạch bug'}) | Server: ${office.crisisActive ? 'CẢNH BÁO P0' : 'Uptime 99.99%'}.`,
  ].join('\n');
}

function buildSmartExecutiveReply(role: AgentRole, prompt: string): LLMReplyResult {
  const biz = useBusinessStore.getState();
  const office = useOfficeStore.getState();
  const lower = prompt.toLowerCase();

  const totalThu = biz.cashbook.filter((c) => c.type === 'THU').reduce((s, c) => s + c.amount, 0);
  const totalChi = biz.cashbook.filter((c) => c.type === 'CHI').reduce((s, c) => s + c.amount, 0);
  const netProfit = totalThu - totalChi;
  const closingCash = biz.companyProfile.openingCash + netProfit;
  const totalDebt = biz.customers.reduce((s, c) => s + c.debt, 0);
  const debtors = biz.customers.filter((c) => c.debt > 0);
  const lowStock = biz.products.filter((p) => p.stock <= 5);
  const topProd = [...biz.products].sort((a, b) => b.price - a.price)[0];
  const highStockProd = [...biz.products].sort((a, b) => b.stock - a.stock)[0];
  const openTickets = biz.techTickets.filter((t) => t.status !== 'Hoàn thành');
  const unreadChats = biz.chats.filter((c) => c.status === 'Chờ trả lời');
  const pct = Math.round((totalThu / Math.max(1, biz.companyProfile.revenueTarget)) * 100);
  const staffMatch = biz.staff.find((s) => s.role === role);
  const def = AGENTS.find((a) => a.id === role);
  const speakerName = staffMatch?.name || def?.name || role;

  if (lower.includes('doanh thu') || lower.includes('tiền') || lower.includes('quỹ') || lower.includes('công nợ') || lower.includes('lãi') || lower.includes('tài chính')) {
    const debtorNote =
      debtors.length > 0
        ? `Công nợ cần thu gấp: ${fmtVND(totalDebt)} (${debtors.slice(0, 2).map((d) => `${d.name} ${fmtVND(d.debt)}`).join(', ')}).`
        : 'Công nợ khách hàng đã thu sạch 100%.';
    return {
      reply: `Báo cáo Chủ tịch (${speakerName} — ${role}): Thực thu đạt ${fmtVND(totalThu)} (${pct}% mục tiêu), tổng chi ${fmtVND(totalChi)}, lãi ròng ${fmtVND(netProfit)}, tồn quỹ ${fmtVND(closingCash)}. ${debtorNote} Đề xuất: đẩy đơn VietQR trên /shop để tối ưu dòng tiền ngay trong ngày!`,
      providerUsed: 'SMART_ENGINE',
      modelUsed: 'CLAW3D Business AI',
      actionHint: pct >= 100 ? 'CELEBRATE' : 'PRESENT',
    };
  }

  if (lower.includes('kho') || lower.includes('hàng') || lower.includes('tồn') || lower.includes('sản phẩm') || lower.includes('pos')) {
    const lowList =
      lowStock.length > 0
        ? `Cảnh báo ${lowStock.length} mã tồn thấp: ${lowStock.slice(0, 3).map((p) => `${p.sku} (còn ${p.stock})`).join(', ')}.`
        : 'Toàn bộ 16 mã hàng trên kệ kho 3D đều đang ở mức an toàn.';
    return {
      reply: `Thưa Chủ tịch (${speakerName}): Kho hiện quản lý ${biz.products.length} SKU với ${biz.orders.length} đơn đã chốt. ${lowList} Đề xuất nhập nhanh +10 cho nhóm tồn thấp và tạo combo Flash Sale đẩy mạnh mã "${highStockProd?.name ?? topProd?.name ?? 'CLAW3D'}" (tồn ${highStockProd?.stock ?? 10})!`,
      providerUsed: 'SMART_ENGINE',
      modelUsed: 'CLAW3D Business AI',
      actionHint: 'WORK',
    };
  }

  if (lower.includes('video') || lower.includes('tiktok') || lower.includes('marketing') || lower.includes('quảng cáo') || lower.includes('ý tưởng')) {
    const targetProd =
      biz.products.find((p) => lower.includes(p.sku.toLowerCase()) || (lower.includes('pos') && p.sku === 'POS-TERM')) ??
      highStockProd ??
      biz.products[0];
    return {
      reply: `Dạ Chủ tịch (${speakerName} — ${role})! Kế hoạch bùng nổ @nocvuong06 cho "${targetProd?.name ?? 'CLAW3D'}": (1) Video 9:16 Hook 3s đầu mở cảnh trụ sở 3D 4 tầng, (2) Kèm mã giảm giá CLAW10 & QR mua nhanh tại /shop, (3) Remarketing tới ${biz.customers.length} khách CRM. Phòng Marketing đã xuất ${biz.marketingVideos.length} video sẵn sàng đăng!`,
      providerUsed: 'SMART_ENGINE',
      modelUsed: 'CLAW3D Business AI',
      actionHint: 'PRESENT',
    };
  }

  if (lower.includes('kpi') || lower.includes('kế hoạch') || lower.includes('chiến lược') || lower.includes('tăng tốc')) {
    return {
      reply: `Kế hoạch tăng tốc hôm nay cho ${biz.companyProfile.name}: (1) Kinh doanh chốt nhanh ${biz.customers.filter((c) => c.stage === 'Báo giá').length} khách đang báo giá để đẩy doanh thu vượt mốc ${pct}%, (2) Marketing ra 1 video AI cho "${topProd?.name ?? 'CLAW3D'}", (3) Tài chính thu hồi ${fmtVND(totalDebt)} công nợ và (4) Kỹ thuật xử lý dứt điểm ${openTickets.length} ticket còn mở!`,
      providerUsed: 'SMART_ENGINE',
      modelUsed: 'CLAW3D Business AI',
      actionHint: 'PRESENT',
    };
  }

  if (lower.includes('khách') || lower.includes('crm') || lower.includes('inbox') || lower.includes('chat')) {
    return {
      reply: `Thưa Chủ tịch, CRM hiện có ${biz.customers.length} khách (${biz.customers.filter((c) => c.stage === 'Chốt').length} đã chốt, ${biz.customers.filter((c) => c.stage === 'Báo giá').length} đang báo giá) và ${unreadChats.length} hội thoại chờ. Hộp thư Omnichannel AI (FB / Zalo OA) đang tự động tư vấn & gửi mã VietQR 24/7!`,
      providerUsed: 'SMART_ENGINE',
      modelUsed: 'CLAW3D Business AI',
      actionHint: 'WORK',
    };
  }

  if (lower.includes('nhân sự') || lower.includes('lương') || lower.includes('phòng')) {
    const totalPayroll = biz.staff.reduce((s, st) => s + calcStaffNetSalary(st).net, 0);
    return {
      reply: `Báo cáo Chủ tịch: Toàn tòa nhà 4 tầng có ${biz.staff.length} nhân sự AI hoạt động đồng bộ, quỹ lương dự kiến ${fmtVND(totalPayroll)}. Đội ngũ đang duy trì năng lượng ổn định và phối hợp tự động trên 6 phân hệ Business OS.`,
      providerUsed: 'SMART_ENGINE',
      modelUsed: 'CLAW3D Business AI',
      actionHint: 'PRESENT',
    };
  }

  if (lower.includes('server') || lower.includes('bug') || lower.includes('code') || lower.includes('kỹ thuật') || lower.includes('tech')) {
    return {
      reply: `Thưa Chủ tịch, cụm máy chủ 24/7 ${office.crisisActive ? 'đang xử lý khẩn cảnh báo P0' : 'giữ Uptime 99.99%'} cùng ổ đĩa bền vững /data và Bot Thảo Nhyw online. Hiện còn ${openTickets.length} ticket kỹ thuật (${openTickets[0]?.title ?? 'Hệ thống sạch lỗi'}).`,
      providerUsed: 'SMART_ENGINE',
      modelUsed: 'CLAW3D Business AI',
      actionHint: 'WORK',
    };
  }

  return {
    reply: `Rõ thưa Chủ tịch! Em ${speakerName} (${def?.title ?? role}) đã tiếp nhận: "${prompt.slice(0, 72)}". Số liệu hiện tại: Doanh thu ${fmtVND(totalThu)} (${pct}% mục tiêu), ${biz.orders.length} đơn hàng, ${lowStock.length} mã tồn thấp, ${biz.customers.length} khách CRM và ${openTickets.length} ticket kỹ thuật đang vận hành trơn tru!`,
    providerUsed: 'SMART_ENGINE',
    modelUsed: 'CLAW3D Business AI',
    actionHint: 'WORK',
  };
}

function applyServerStatusToStore(data: Record<string, unknown>) {
  if (!data || !data.ok) return;
  const active = (data.activeEngine as { id?: string; label?: string; tier?: string }) || {};
  const stats = (data.stats as { totalQueries?: number; lastLatencyMs?: number | null }) || {};
  const detected = (data.detected as AIBrainLiveStatus['detected']) || {
    gemini: false,
    openai: false,
    groq: false,
    openrouter: false,
    smartEngine: true,
  };

  useBusinessStore.getState().setAiBrainStatus({
    connected: Boolean(data.autoConnected ?? true),
    activeId: active.id || 'AUTO',
    activeLabel: active.label || 'Auto-AI · Sẵn sàng 24/7',
    activeTier: active.tier || 'SMART_ENGINE',
    latencyMs: stats.lastLatencyMs ?? null,
    totalQueries: stats.totalQueries ?? 0,
    hasSavedKey: Boolean(data.hasSavedKey),
    keyPreview: String(data.keyPreview || ''),
    detected,
  });

  // Sync provider preference if server has a saved cloud key/provider and local is default AUTO
  const serverProvider = String(data.provider || 'AUTO') as LLMProvider;
  const biz = useBusinessStore.getState();
  if (serverProvider && !biz.companyProfile.llmApiKey && biz.companyProfile.llmProvider !== serverProvider) {
    biz.updateCompanyProfile({
      llmProvider: serverProvider,
      llmModel: String(data.model || ''),
      llmBaseUrl: String(data.baseUrl || biz.companyProfile.llmBaseUrl || ''),
    });
  }
}

/**
 * Automatically connects and probes the AI Brain on startup (no user click needed!).
 */
export async function autoConnectAIBrain(): Promise<AIBrainLiveStatus> {
  try {
    const resp = await fetch(`${BACKEND_ORIGIN}/api/ai/status`, { signal: AbortSignal.timeout(5000) });
    const data = await resp.json();
    if (data?.ok) {
      applyServerStatusToStore(data);
      return useBusinessStore.getState().aiBrainStatus;
    }
  } catch {
    // Fallback cleanly to local Smart Engine status if backend is offline
    useBusinessStore.getState().setAiBrainStatus({
      connected: true,
      activeId: 'SMART_ENGINE',
      activeLabel: 'CLAW3D Business AI (Offline Ready)',
      activeTier: 'SMART_ENGINE',
    });
  }
  return useBusinessStore.getState().aiBrainStatus;
}

/**
 * Persists AI provider + API key to both localStorage AND persistent Backend Volume (/data).
 */
export async function saveAiBrainConfig(patch: {
  provider: LLMProvider;
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  autoVoiceReply?: boolean;
  clearKey?: boolean;
}): Promise<{ ok: boolean; status?: AIBrainLiveStatus }> {
  const biz = useBusinessStore.getState();
  biz.updateCompanyProfile({
    llmProvider: patch.provider,
    ...(patch.apiKey !== undefined ? { llmApiKey: patch.apiKey } : {}),
    ...(patch.clearKey ? { llmApiKey: '' } : {}),
    ...(patch.model !== undefined ? { llmModel: patch.model } : {}),
    ...(patch.baseUrl !== undefined ? { llmBaseUrl: patch.baseUrl } : {}),
    ...(patch.autoVoiceReply !== undefined ? { llmAutoVoiceReply: patch.autoVoiceReply } : {}),
  });

  try {
    const resp = await fetch(`${BACKEND_ORIGIN}/api/ai/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(patch),
    });
    const data = await resp.json();
    if (data?.ok) {
      applyServerStatusToStore(data);
      return { ok: true, status: useBusinessStore.getState().aiBrainStatus };
    }
  } catch {
    // still saved locally
  }
  return { ok: true, status: useBusinessStore.getState().aiBrainStatus };
}

export async function askAgentLLM(role: AgentRole, userPrompt: string): Promise<LLMReplyResult> {
  const profile = useBusinessStore.getState().companyProfile;
  const provider: LLMProvider = profile.llmProvider ?? 'AUTO';
  const apiKey = (profile.llmApiKey ?? '').trim();

  if (provider === 'OFFLINE') {
    return buildSmartExecutiveReply(role, userPrompt);
  }

  const agentDef = AGENTS.find((a) => a.id === role);
  const staffMatch = useBusinessStore.getState().staff.find((s) => s.role === role);
  const contextSummary = buildCompanyContextSummary();

  try {
    const res = await fetch(`${BACKEND_ORIGIN}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        role,
        roleTitle: staffMatch?.title || agentDef?.title || 'Trợ lý điều hành',
        companyName: profile.name,
        prompt: userPrompt,
        contextSummary,
        providerOverride: provider,
        apiKeyOverride: apiKey || undefined,
        modelOverride: profile.llmModel || undefined,
        baseUrlOverride: profile.llmBaseUrl || undefined,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data?.ok && !data.fallbackToSmartEngine && data.reply) {
        useBusinessStore.getState().setAiBrainStatus({
          connected: true,
          activeId: data.providerUsed || provider,
          activeLabel: data.modelUsed || data.providerUsed || 'Auto AI',
          activeTier: data.tier || 'CLOUD_KEY',
          latencyMs: data.latencyMs ?? null,
          totalQueries: useBusinessStore.getState().aiBrainStatus.totalQueries + 1,
        });
        return {
          reply: String(data.reply).trim(),
          providerUsed: String(data.providerUsed || provider),
          modelUsed: data.modelUsed,
          latencyMs: data.latencyMs,
          actionHint: 'PRESENT',
          citations: Array.isArray(data.citations) ? data.citations : undefined,
        };
      }
      if (data?.latencyMs != null) {
        useBusinessStore.getState().setAiBrainStatus({
          latencyMs: data.latencyMs,
          totalQueries: useBusinessStore.getState().aiBrainStatus.totalQueries + 1,
        });
      }
    }
  } catch {
    // Graceful fallback to local Smart Executive Engine
  }

  return buildSmartExecutiveReply(role, userPrompt);
}

export async function testLLMConnection(
  provider: LLMProvider,
  apiKey: string,
  model?: string,
  baseUrl?: string
): Promise<{ ok: boolean; message: string; latencyMs?: number }> {
  try {
    const res = await fetch(`${BACKEND_ORIGIN}/api/ai/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        provider,
        apiKey: apiKey.trim(),
        model: model?.trim() || undefined,
        baseUrl: baseUrl?.trim() || undefined,
      }),
    });
    const data = await res.json();
    if (typeof data?.ok === 'boolean') {
      void autoConnectAIBrain();
      return {
        ok: data.ok,
        message: data.message || (data.ok ? '✅ Kết nối AI thành công!' : '❌ Kết nối AI thất bại.'),
        latencyMs: data.latencyMs,
      };
    }
  } catch {
    // Offline fallback test
  }

  if (provider === 'OFFLINE' || provider === 'AUTO') {
    return {
      ok: true,
      message: '✅ Chế độ AI Thông Minh sẵn sàng 100% (đọc trực tiếp dữ liệu Business OS).',
    };
  }
  return {
    ok: false,
    message: 'Không kết nối được máy chủ AI Gateway. Vui lòng kiểm tra kết nối mạng.',
  };
}
