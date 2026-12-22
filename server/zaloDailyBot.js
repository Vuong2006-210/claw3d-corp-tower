import fs from 'fs';
import path from 'path';
import cron from 'node-cron';
import { renderZaloKpiCardPng } from './zaloReportCard.js';
import { dataFilePath } from './dataDir.js';
import { callGeminiProMultimodal, getSharedGeminiKey, getSharedOpenAIKey } from './aiBrain.js';
import { knowledgeBase } from './knowledgeBase.js';

const BOT_CONFIG_FILE = dataFilePath('zalo_bot_config.json');
const REPORT_CACHE_FILE = dataFilePath('daily_report_cache.json');
const REPORT_HISTORY_FILE = dataFilePath('zalo_report_history.json');
const DELIVERY_LOG_FILE = dataFilePath('zalo_delivery_log.json');

const ZALO_BOT_API_ORIGIN = 'https://bot-api.zaloplatforms.com';
const OFFICE_3D_ORIGIN = (process.env.OFFICE_3D_ORIGIN || 'http://localhost:3001').replace(/\/+$/, '');

const VALID_MODES = ['morning', 'midday', 'eod', 'weekly'];
const VALID_ROLES = ['chairman', 'finance', 'tech'];

const DEFAULT_SCHEDULE_ENTRIES = [
  { time: '08:30', mode: 'morning' },
  { time: '12:30', mode: 'midday' },
  { time: '17:30', mode: 'eod' },
];

const DEFAULT_ALERT_RULES = {
  vipOrder: true,
  vipOrderMinVnd: 30_000_000,
  revenueMilestone: true,
  lowStock: true,
  serverP0: true,
  videoDone: true,
  overdueDebt: true,
  cooldownMinutes: {
    order: 1,
    milestone: 30,
    stock: 30,
    alert: 15,
    video: 2,
    debt: 720,
    system: 5,
  },
};

const DEFAULT_QUIET_HOURS = {
  enabled: true,
  start: '22:00',
  end: '07:00',
  allowP0Bypass: true,
};

const DEFAULT_WEEKLY_SCHEDULE = {
  enabled: true,
  dayOfWeek: 5, // Friday
  time: '18:00',
};

const DEFAULT_BOT_CONFIG = {
  targetChatId: (process.env.ZALO_BOT_CHAT_ID || '').trim(),
  targetUserName: '',
  targetPhone: (process.env.ZALO_AUTO_REPORT_PHONE || '').trim(),
  scheduleTimes: ['08:30', '12:30', '17:30'],
  scheduleEntries: DEFAULT_SCHEDULE_ENTRIES,
  weeklySchedule: DEFAULT_WEEKLY_SCHEDULE,
  autoEnabled: true,
  sendPhotoCard: true,
  recipients: [],
  pendingRegistrations: [],
  alertRules: DEFAULT_ALERT_RULES,
  quietHours: DEFAULT_QUIET_HOURS,
};

function getIctDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    dateKey: `${map.year}-${map.month}-${map.day}`,
    dateDisplay: `${map.day}/${map.month}/${map.year}`,
    timeStr: `${map.hour}:${map.minute}`,
    minutesOfDay: Number(map.hour) * 60 + Number(map.minute),
  };
}

function parseHhmm(str) {
  const m = String(str || '').trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (!m) return null;
  return {
    normalized: `${m[1].padStart(2, '0')}:${m[2]}`,
    minutes: Number(m[1]) * 60 + Number(m[2]),
  };
}

function inferModeFromTime(hhmm) {
  const p = parseHhmm(hhmm);
  if (!p) return 'eod';
  if (p.minutes < 11 * 60) return 'morning';
  if (p.minutes < 15 * 60) return 'midday';
  return 'eod';
}

function sanitizeScheduleEntries(rawEntries, rawTimes) {
  const out = [];
  const seen = new Set();

  if (Array.isArray(rawEntries) && rawEntries.length > 0) {
    for (const item of rawEntries) {
      const p = parseHhmm(item?.time);
      if (!p || seen.has(p.normalized)) continue;
      seen.add(p.normalized);
      const mode = VALID_MODES.includes(item?.mode) ? item.mode : inferModeFromTime(p.normalized);
      out.push({ time: p.normalized, mode });
    }
  } else if (Array.isArray(rawTimes) && rawTimes.length > 0) {
    for (const item of rawTimes) {
      const p = parseHhmm(item);
      if (!p || seen.has(p.normalized)) continue;
      seen.add(p.normalized);
      out.push({ time: p.normalized, mode: inferModeFromTime(p.normalized) });
    }
  }

  return out.length > 0 ? out.slice(0, 6) : [...DEFAULT_SCHEDULE_ENTRIES];
}

function sanitizeRecipients(rawRecipients, legacyChatId, legacyName) {
  const list = [];
  const seen = new Set();

  if (Array.isArray(rawRecipients)) {
    for (const r of rawRecipients) {
      const chatId = String(r?.chatId || '').trim();
      if (!chatId || seen.has(chatId)) continue;
      seen.add(chatId);
      list.push({
        chatId,
        name: String(r?.name || 'Người nhận Zalo').trim().slice(0, 48),
        role: VALID_ROLES.includes(r?.role) ? r.role : 'chairman',
        enabled: typeof r?.enabled === 'boolean' ? r.enabled : true,
        addedAt: String(r?.addedAt || new Date().toLocaleDateString('vi-VN')),
      });
    }
  }

  const primary = String(legacyChatId || '').trim();
  if (primary && !seen.has(primary)) {
    list.unshift({
      chatId: primary,
      name: String(legacyName || 'Chủ tịch').trim().slice(0, 48),
      role: 'chairman',
      enabled: true,
      addedAt: new Date().toLocaleDateString('vi-VN'),
    });
  }

  return list.slice(0, 20);
}

function loadBotConfig() {
  try {
    if (fs.existsSync(BOT_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(BOT_CONFIG_FILE, 'utf-8'));
      const targetChatId = String(parsed.targetChatId || DEFAULT_BOT_CONFIG.targetChatId || '').trim();
      const targetUserName = String(parsed.targetUserName || '').trim();
      const scheduleEntries = sanitizeScheduleEntries(parsed.scheduleEntries, parsed.scheduleTimes);
      const recipients = sanitizeRecipients(parsed.recipients, targetChatId, targetUserName);
      const primaryChairman = recipients.find((r) => r.role === 'chairman') || recipients[0];

      return {
        targetChatId: targetChatId || primaryChairman?.chatId || '',
        targetUserName: targetUserName || primaryChairman?.name || '',
        targetPhone: String(parsed.targetPhone || '').trim(),
        scheduleEntries,
        scheduleTimes: scheduleEntries.map((e) => e.time),
        weeklySchedule: {
          enabled:
            typeof parsed.weeklySchedule?.enabled === 'boolean'
              ? parsed.weeklySchedule.enabled
              : DEFAULT_WEEKLY_SCHEDULE.enabled,
          dayOfWeek:
            Number.isInteger(parsed.weeklySchedule?.dayOfWeek) &&
            parsed.weeklySchedule.dayOfWeek >= 0 &&
            parsed.weeklySchedule.dayOfWeek <= 6
              ? parsed.weeklySchedule.dayOfWeek
              : DEFAULT_WEEKLY_SCHEDULE.dayOfWeek,
          time: parseHhmm(parsed.weeklySchedule?.time)?.normalized || DEFAULT_WEEKLY_SCHEDULE.time,
        },
        autoEnabled: typeof parsed.autoEnabled === 'boolean' ? parsed.autoEnabled : true,
        sendPhotoCard: typeof parsed.sendPhotoCard === 'boolean' ? parsed.sendPhotoCard : true,
        recipients,
        pendingRegistrations: Array.isArray(parsed.pendingRegistrations)
          ? parsed.pendingRegistrations.slice(0, 12)
          : [],
        alertRules: {
          ...DEFAULT_ALERT_RULES,
          ...(parsed.alertRules || {}),
          cooldownMinutes: {
            ...DEFAULT_ALERT_RULES.cooldownMinutes,
            ...(parsed.alertRules?.cooldownMinutes || {}),
          },
        },
        quietHours: {
          ...DEFAULT_QUIET_HOURS,
          ...(parsed.quietHours || {}),
          start: parseHhmm(parsed.quietHours?.start)?.normalized || DEFAULT_QUIET_HOURS.start,
          end: parseHhmm(parsed.quietHours?.end)?.normalized || DEFAULT_QUIET_HOURS.end,
        },
      };
    }
  } catch {
    // ignore corrupt config
  }
  const initialRecipients = sanitizeRecipients([], DEFAULT_BOT_CONFIG.targetChatId, '');
  return {
    ...DEFAULT_BOT_CONFIG,
    recipients: initialRecipients,
  };
}

function saveBotConfig(cfg) {
  try {
    fs.writeFileSync(BOT_CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[ZaloDailyBot] Failed writing zalo_bot_config.json:', err.message);
  }
}

function loadReportCache() {
  try {
    if (fs.existsSync(REPORT_CACHE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(REPORT_CACHE_FILE, 'utf-8'));
      return {
        companyName: 'CLAW3D CORP TOWER',
        activeStaffCount: 60,
        lowStockItems: [],
        topProducts: [],
        recentOrders: [],
        floorBreakdown: [],
        departments: [],
        highlights: [],
        ...parsed,
      };
    }
  } catch {
    // ignore
  }
  return {
    companyName: 'CLAW3D CORP TOWER',
    sprintGoal: '',
    revenueToday: 0,
    totalExpense: 0,
    netProfit: 0,
    revenueTarget: 15_000_000_000,
    debtCollected: 0,
    outstandingDebt: 0,
    overdueDebtCount: 0,
    overdueDebtAmount: 0,
    overdueList: [],
    totalOrders: 0,
    vipOrdersCount: 0,
    newCustomers: 0,
    videosProduced: 0,
    videoSummary: { total: 0, totalViews: 0, totalLeads: 0, latestTitle: '' },
    tasksDone: 0,
    tasksTotal: 0,
    activeStaffCount: 60,
    totalInventoryValue: 0,
    totalSkuCount: 0,
    lowStockItems: [],
    topProducts: [],
    recentOrders: [],
    crmFunnel: { moi: 0, tuVan: 0, baoGia: 0, chot: 0, hotLeads: [] },
    floorBreakdown: [],
    departments: [],
    techSummary: { fixed: 0, total: 0, openP0: 0, openP1: 0, uptimePct: 99.99, openTickets: [] },
    highlights: [],
    syncedAt: null,
  };
}

function saveReportCache(data) {
  try {
    // Never persist raw API keys to disk cache
    const safeCopy = { ...data };
    delete safeCopy.llmConfig;
    fs.writeFileSync(REPORT_CACHE_FILE, JSON.stringify(safeCopy, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[ZaloDailyBot] Failed writing daily_report_cache.json:', err.message);
  }
}

function loadReportHistory() {
  try {
    if (fs.existsSync(REPORT_HISTORY_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(REPORT_HISTORY_FILE, 'utf-8'));
      if (Array.isArray(parsed)) return parsed.slice(-30);
    }
  } catch {
    // ignore
  }
  return [];
}

function saveReportHistory(list) {
  try {
    fs.writeFileSync(REPORT_HISTORY_FILE, JSON.stringify(list.slice(-30), null, 2), 'utf-8');
  } catch (err) {
    console.warn('[ZaloDailyBot] Failed writing zalo_report_history.json:', err.message);
  }
}

function loadDeliveryLogs() {
  try {
    if (fs.existsSync(DELIVERY_LOG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DELIVERY_LOG_FILE, 'utf-8'));
      if (Array.isArray(parsed)) return parsed.slice(0, 50);
    }
  } catch {
    // ignore
  }
  return [];
}

function saveDeliveryLogs(logs) {
  try {
    fs.writeFileSync(DELIVERY_LOG_FILE, JSON.stringify(logs.slice(0, 50), null, 2), 'utf-8');
  } catch (err) {
    console.warn('[ZaloDailyBot] Failed writing zalo_delivery_log.json:', err.message);
  }
}

function formatVnd(num) {
  const n = Number(num) || 0;
  if (Math.abs(n) >= 1_000_000_000) {
    return `${(n / 1_000_000_000).toFixed(2)} tỷ đ`;
  }
  if (Math.abs(n) >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')} tr đ`;
  }
  return `${Math.round(n).toLocaleString('vi-VN')} đ`;
}

function formatExactVnd(num) {
  return `${Math.round(Number(num) || 0).toLocaleString('vi-VN')} đ`;
}

function roleLabel(role) {
  if (role === 'finance') return 'Tài chính / KD';
  if (role === 'tech') return 'Kỹ thuật / LabOps';
  return 'Chủ tịch (Tất cả)';
}

function categoryAllowedForRole(role, category) {
  if (role === 'chairman') return true;
  if (role === 'finance') {
    return ['order', 'milestone', 'stock', 'debt', 'report'].includes(category);
  }
  if (role === 'tech') {
    return ['alert', 'system', 'report'].includes(category);
  }
  return false;
}

/**
 * Official Zalo Bot Platform Engine (Bot Thảo Nhyw) — v2 Enterprise Edition:
 * - Phase 1: Rich 60-agent / 4-floor sync, 30-day history & day-over-day % delta, 4 report modes (Morning/Midday/EOD/Weekly)
 * - Phase 2: Realtime smart alerts with toggles, per-category anti-spam cooldowns, Quiet Hours + morning digest flush
 * - Phase 3: Full 2-way interactive commands (/doanhthu, /kho, /donhang, /crm, /nhanvien, /tang 1..4, /server, /giao, /hop) + AI Q&A
 * - Phase 4: Role-based multi-recipient routing, /dangky approval queue, KPI PNG Card (sendPhoto + text fallback), Retry Queue & persistent logs
 */
class ZaloDailyBot {
  constructor() {
    this.token = (process.env.ZALO_BOT_TOKEN || '').trim();
    this.secretToken = (process.env.ZALO_BOT_SECRET_TOKEN || '').trim();
    this.connected = false;
    this.botInfo = null;
    this.lastError = null;
    this.config = loadBotConfig();
    this.reportCache = loadReportCache();
    this.reportHistory = loadReportHistory();
    this.historyLogs = loadDeliveryLogs();
    this.hardwareProvider = null;
    this.calendarProvider = null;
    this.calendarAdder = null;
    this.videoApproveHandler = null;
    this.cronJobs = [];
    this.lastSentAt = this.historyLogs.find((l) => l.ok && l.type === 'SEND')?.time || null;
    this.pollingActive = false;
    this.pollAbort = null;
    this.processedMsgIds = new Set();

    // Runtime anti-spam, quiet digest, retry queue & anomaly trackers
    this.alertCooldownMap = new Map();
    this.quietDigestQueue = [];
    this.retryTimers = [];
    this.runtimeLlmConfig = null;
    this.lastMilestoneBillion = Math.floor((Number(this.reportCache.revenueToday || 0)) / 1_000_000_000);
    this.alertedLowStockSkus = new Set(
      (this.reportCache.lowStockItems || []).filter((i) => i.stock <= 3).map((i) => i.sku)
    );
  }

  setHardwareProvider(fn) {
    this.hardwareProvider = fn;
  }

  setCalendarHandlers({ getToday, addEvent } = {}) {
    this.calendarProvider = typeof getToday === 'function' ? getToday : null;
    this.calendarAdder = typeof addEvent === 'function' ? addEvent : null;
  }

  setVideoApprovalHandler(fn) {
    this.videoApproveHandler = typeof fn === 'function' ? fn : null;
  }

  _log(entry) {
    const { dateDisplay } = getIctDateParts();
    const record = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: dateDisplay,
      time: new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        timeZone: 'Asia/Ho_Chi_Minh',
      }),
      ...entry,
    };
    this.historyLogs = [record, ...this.historyLogs].slice(0, 50);
    saveDeliveryLogs(this.historyLogs);
  }

  async _callApi(method, body = {}, signal = undefined) {
    if (!this.token) {
      return { ok: false, error_code: 401, description: 'Chưa cấu hình ZALO_BOT_TOKEN trong file .env' };
    }
    const url = `${ZALO_BOT_API_ORIGIN}/bot${this.token}/${method}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
    const text = await resp.text();
    try {
      return JSON.parse(text);
    } catch {
      return { ok: false, error_code: resp.status, description: text.slice(0, 200) };
    }
  }

  async _callSendPhoto(chatId, imagePath, caption = '') {
    if (!this.token) return { ok: false, error: 'Thiếu token' };
    const publicBase = (process.env.PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
    const safeCaption = String(caption || '').slice(0, 950);

    // Path A: Public HTTPS URL if configured
    if (publicBase.startsWith('https://')) {
      const fileName = path.basename(imagePath);
      const photoUrl = `${publicBase}/outputs/${encodeURIComponent(fileName)}?t=${Date.now()}`;
      const res = await this._callApi('sendPhoto', {
        chat_id: String(chatId),
        photo: photoUrl,
        caption: safeCaption,
      });
      if (res?.ok) return { ok: true, result: res.result };
    }

    // Path B: Multipart FormData upload (supported by Bot APIs compatible with Telegram/Zalo)
    try {
      if (fs.existsSync(imagePath) && typeof FormData !== 'undefined' && typeof Blob !== 'undefined') {
        const buf = fs.readFileSync(imagePath);
        const form = new FormData();
        form.append('chat_id', String(chatId));
        form.append('caption', safeCaption);
        form.append('photo', new Blob([buf], { type: 'image/png' }), path.basename(imagePath));
        const resp = await fetch(`${ZALO_BOT_API_ORIGIN}/bot${this.token}/sendPhoto`, {
          method: 'POST',
          body: form,
        });
        const text = await resp.text();
        try {
          const parsed = JSON.parse(text);
          if (parsed?.ok) return { ok: true, result: parsed.result };
          return { ok: false, error: parsed?.description || `HTTP ${resp.status}` };
        } catch {
          return { ok: false, error: text.slice(0, 140) };
        }
      }
    } catch (err) {
      return { ok: false, error: err?.message || 'Lỗi tải ảnh lên sendPhoto' };
    }

    return { ok: false, error: 'Chưa hỗ trợ gửi ảnh trực tiếp' };
  }

  async startOfficialBot() {
    this.token = (process.env.ZALO_BOT_TOKEN || this.token || '').trim();
    this.secretToken = (process.env.ZALO_BOT_SECRET_TOKEN || this.secretToken || '').trim();

    if (!this.token) {
      console.log('[ZaloDailyBot] ZALO_BOT_TOKEN trống — chờ cấu hình token.');
      this.connected = false;
      return false;
    }

    try {
      const me = await this._callApi('getMe', {});
      if (me?.ok && me?.result) {
        this.connected = true;
        this.botInfo = me.result;
        this.lastError = null;
        console.log(
          `[ZaloDailyBot] Connected official Zalo Bot: ${me.result.display_name} (id=${me.result.id}, account=${me.result.account_name})`
        );
        this._log({ type: 'INIT', ok: true, detail: `Kết nối thành công ${me.result.display_name}` });

        const publicBase = (process.env.PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
        if (publicBase.startsWith('https://')) {
          try {
            const whUrl = `${publicBase}/api/zalo-bot/webhook`;
            const whRes = await this._callApi('setWebhook', {
              url: whUrl,
              ...(this.secretToken ? { secret_token: this.secretToken } : {}),
            });
            if (whRes?.ok) {
              console.log(`[ZaloDailyBot] Cloud Webhook mode active: ${whUrl}`);
              return true;
            }
          } catch {
            // fallback to long-polling below
          }
        }

        try {
          await this._callApi('deleteWebhook', {});
        } catch {
          // ignore
        }

        this.startPolling();
        return true;
      }
      this.connected = false;
      this.lastError = me?.description || 'Token Zalo Bot không hợp lệ';
      console.warn('[ZaloDailyBot] getMe failed:', this.lastError);
      return false;
    } catch (err) {
      this.connected = false;
      this.lastError = err?.message || 'Không kết nối được bot-api.zaloplatforms.com';
      console.warn('[ZaloDailyBot] Startup connection error:', this.lastError);
      return false;
    }
  }

  startPolling() {
    if (this.pollingActive || !this.connected) return;
    this.pollingActive = true;
    console.log('[ZaloDailyBot] Long-polling (getUpdates) active — sẵn sàng nhận lệnh 2 chiều trên Zalo.');

    const loop = async () => {
      while (this.pollingActive && this.connected) {
        const controller = new AbortController();
        this.pollAbort = controller;
        try {
          const data = await this._callApi('getUpdates', { timeout: 25 }, controller.signal);
          if (data?.ok && data?.result) {
            const updates = Array.isArray(data.result) ? data.result : [data.result];
            for (const upd of updates) {
              if (upd) await this.handleIncomingUpdate(upd);
            }
          } else if (data?.error_code && data.error_code !== 408) {
            await new Promise((r) => setTimeout(r, 3500));
          }
        } catch {
          if (!this.pollingActive) break;
          await new Promise((r) => setTimeout(r, 3000));
        }
      }
    };

    void loop();
  }

  stopPolling() {
    this.pollingActive = false;
    try {
      this.pollAbort?.abort();
    } catch {
      // ignore
    }
    this.pollAbort = null;
  }

  _isChairmanChat(chatId) {
    const id = String(chatId || '').trim();
    if (!id) return false;
    if (id === this.config.targetChatId) return true;
    return this.config.recipients.some((r) => r.chatId === id && r.role === 'chairman' && r.enabled);
  }

  _isRegisteredChat(chatId) {
    const id = String(chatId || '').trim();
    if (!id) return false;
    if (id === this.config.targetChatId) return true;
    return this.config.recipients.some((r) => r.chatId === id && r.enabled);
  }

  async _dispatchRemote3DCommand(payload) {
    try {
      const resp = await fetch(`${OFFICE_3D_ORIGIN}/api/remote-command`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      return data;
    } catch (err) {
      return { ok: false, error: `Không kết nối được Văn phòng 3D (${OFFICE_3D_ORIGIN}): ${err?.message || ''}` };
    }
  }

  async _answerWithAiOrFallback(question) {
    const c = this.reportCache || loadReportCache();
    const hw = typeof this.hardwareProvider === 'function' ? this.hardwareProvider() : null;
    const ws = hw?.nodes?.[0];

    const compactContext = {
      company: c.companyName,
      staff: c.activeStaffCount || 60,
      revenueToday: c.revenueToday,
      netProfit: c.netProfit,
      revenueTarget: c.revenueTarget,
      overdueDebtCount: c.overdueDebtCount,
      overdueDebtAmount: c.overdueDebtAmount,
      totalOrders: c.totalOrders,
      vipOrdersCount: c.vipOrdersCount,
      lowStock: (c.lowStockItems || []).slice(0, 5),
      topProducts: (c.topProducts || []).slice(0, 3),
      crmFunnel: c.crmFunnel,
      videosProduced: c.videosProduced,
      tasksDone: c.tasksDone,
      tasksTotal: c.tasksTotal,
      floors: c.floorBreakdown,
      tech: c.techSummary,
      server: ws ? { cpu: ws.cpu, ramUsedGb: ws.ramUsedGb, ramTotalGb: ws.ramTotalGb, gpuTemp: ws.gpuTemp, p0: hw?.p0Count } : null,
    };

    const geminiKey =
      (this.runtimeLlmConfig?.provider === 'GEMINI' && this.runtimeLlmConfig?.apiKey) ||
      getSharedGeminiKey();
    const openaiKey =
      (this.runtimeLlmConfig?.provider === 'OPENAI' && this.runtimeLlmConfig?.apiKey) ||
      getSharedOpenAIKey();

    const rag = knowledgeBase.buildRagContext(question, 2);
    const systemPrompt =
      'Bạn là Bot Thảo Nhyw — Trợ lý điều hành AI của CLAW3D CORP TOWER (4 tầng, 60 AI Agents). ' +
      'Trả lời ngắn gọn, sắc bén bằng tiếng Việt có dấu (tối đa 900 ký tự), dựa hoàn toàn vào dữ liệu thực tế JSON và Kho Tri Thức nội bộ bên dưới (ghi rõ [Nguồn: Tên_File] nếu trích tài liệu).';

    if (geminiKey) {
      try {
        const gemRes = await callGeminiProMultimodal({
          parts: [
            {
              text: `${systemPrompt}\n\n${rag.contextBlock ? rag.contextBlock + '\n\n' : ''}DỮ LIỆU HIỆN TẠI:\n${JSON.stringify(compactContext)}\n\nCÂU HỎI CỦA CHỦ TỊCH: ${question}`,
            },
          ],
          responseMimeType: '',
          maxOutputTokens: 800,
        });
        if (gemRes?.text) return `🤖 ${gemRes.text.slice(0, 1500)}`;
      } catch {
        // fall through to OpenAI or offline analyzer
      }
    }

    if (openaiKey) {
      try {
        const resp = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: [
              { role: 'system', content: systemPrompt },
              {
                role: 'user',
                content: `DỮ LIỆU HIỆN TẠI: ${JSON.stringify(compactContext)}\n\nCÂU HỎI: ${question}`,
              },
            ],
            max_tokens: 380,
          }),
        });
        const data = await resp.json();
        const reply = data?.choices?.[0]?.message?.content?.trim();
        if (reply) return `🤖 ${reply.slice(0, 1500)}`;
      } catch {
        // fall through to offline smart analyzer
      }
    }

    // Smart offline Vietnamese intent analyzer
    const q = question.toLowerCase();
    if (q.includes('doanh thu') || q.includes('lãi') || q.includes('tiền') || q.includes('nợ')) {
      return this.buildFinanceReport();
    }
    if (q.includes('kho') || q.includes('tồn') || q.includes('bán chạy') || q.includes('sản phẩm')) {
      return this.buildInventoryReport();
    }
    if (q.includes('đơn') || q.includes('ship') || q.includes('giao hàng')) {
      return this.buildOrdersReport();
    }
    if (q.includes('khách') || q.includes('crm') || q.includes('chốt')) {
      return this.buildCrmReport();
    }
    if (q.includes('nhân viên') || q.includes('nhân sự') || q.includes('tầng')) {
      const m = q.match(/tầng\s*([1-4])/);
      return m ? this.buildFloorReport(Number(m[1])) : this.buildStaffReport();
    }
    if (q.includes('server') || q.includes('máy chủ') || q.includes('cpu') || q.includes('gpu') || q.includes('ram')) {
      return this.buildHardwareSummary();
    }
    if (q.includes('cần xử lý') || q.includes('gấp') || q.includes('cảnh báo') || q.includes('vấn đề')) {
      return this.buildReportByMode('morning', 'Việc cần chú ý');
    }

    return [
      `🤖 Trợ lý Thảo Nhyw — Trả lời nhanh:`,
      `• Doanh thu hôm nay: ${formatVnd(c.revenueToday)} (Lãi: ${formatVnd(c.netProfit)})`,
      `• Đơn hàng: ${c.totalOrders} đơn | Công nợ quá hạn: ${c.overdueDebtCount || 0} khoản`,
      `• Kho sắp hết: ${(c.lowStockItems || []).length} mã | Task: ${c.tasksDone}/${c.tasksTotal}`,
      `• Kỹ thuật: ${c.techSummary?.openP0 || 0} P0 đang mở · Uptime ${c.techSummary?.uptimePct || 99.99}%`,
      '',
      '💡 Gõ /help để xem tất cả lệnh tra cứu (/doanhthu, /kho, /tang 1..4) hoặc điều khiển 3D (/giao @Role ...).',
    ].join('\n');
  }

  async handleIncomingUpdate(update) {
    try {
      console.log('[ZaloDailyBot] Incoming update:', JSON.stringify(update).slice(0, 320));
      const msg = update?.message || update?.result?.message || update;
      const msgId = String(msg?.message_id || msg?.msg_id || update?.update_id || '');
      if (msgId && this.processedMsgIds.has(msgId)) return;
      if (msgId) {
        this.processedMsgIds.add(msgId);
        if (this.processedMsgIds.size > 200) {
          const first = this.processedMsgIds.values().next().value;
          if (first) this.processedMsgIds.delete(first);
        }
      }

      const chatId = String(
        msg?.chat?.id ||
          msg?.from?.id ||
          update?.sender?.id ||
          update?.chat?.id ||
          update?.from?.id ||
          ''
      ).trim();
      if (!chatId) return;

      const senderName = String(
        msg?.from?.display_name ||
          msg?.from?.name ||
          update?.sender?.display_name ||
          update?.sender?.name ||
          msg?.chat?.title ||
          'Ngọc Vương'
      ).trim();
      const rawText = String(msg?.text || msg?.content || '').trim();
      const lower = rawText.toLowerCase();

      // First-ever link when no chairman exists yet
      const hadNoTarget = !this.config.targetChatId && this.config.recipients.length === 0;
      if (hadNoTarget) {
        this.config.targetChatId = chatId;
        this.config.targetUserName = senderName;
        this.config.recipients = sanitizeRecipients(this.config.recipients, chatId, senderName);
        saveBotConfig(this.config);
        this._log({ type: 'LINK', ok: true, recipient: senderName, detail: `Tự động liên kết Chủ tịch ${senderName} (${chatId})` });
      }

      // Registration request for additional users or Zalo groups
      if (lower === '/dangky' || lower.startsWith('/dangky ')) {
        if (this._isRegisteredChat(chatId)) {
          await this.sendTextToChat(chatId, `✅ Tài khoản "${senderName}" đã có trong danh sách nhận báo cáo CLAW3D CORP TOWER!`);
          return;
        }
        const exists = this.config.pendingRegistrations.some((p) => p.chatId === chatId);
        if (!exists) {
          this.config.pendingRegistrations.unshift({
            chatId,
            name: senderName,
            requestedAt: new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
          });
          this.config.pendingRegistrations = this.config.pendingRegistrations.slice(0, 12);
          saveBotConfig(this.config);
          this._log({ type: 'REG', ok: true, recipient: senderName, detail: `Yêu cầu /dangky từ ${senderName} (#${chatId.slice(-6)})` });
        }
        await this.sendTextToChat(
          chatId,
          `📝 Đã ghi nhận yêu cầu đăng ký nhận báo cáo của "${senderName}"!\nChủ tịch có thể bấm "Duyệt 1-click" trong mục Người nhận trên Web CLAW3D HQ để kích hoạt.`
        );
        return;
      }

      // Help command
      if (lower === '/help' || lower === '/lenh' || lower === 'hướng dẫn') {
        await this.sendTextToChat(chatId, this.buildHelpMessage());
        return;
      }

      // Hardware status
      if (lower === '/server' || lower === 'server') {
        await this.sendTextToChat(chatId, this.buildHardwareSummary());
        this._log({ type: 'REPLY', ok: true, recipient: senderName, detail: `Trả lời /server cho ${senderName}` });
        return;
      }

      // Domain-specific instant reports
      if (lower === '/doanhthu' || lower === '/taichinh') {
        await this.sendTextToChat(chatId, this.buildFinanceReport());
        this._log({ type: 'REPLY', ok: true, recipient: senderName, detail: `Trả lời /doanhthu cho ${senderName}` });
        return;
      }
      if (lower === '/kho') {
        await this.sendTextToChat(chatId, this.buildInventoryReport());
        this._log({ type: 'REPLY', ok: true, recipient: senderName, detail: `Trả lời /kho cho ${senderName}` });
        return;
      }
      if (lower === '/donhang') {
        await this.sendTextToChat(chatId, this.buildOrdersReport());
        this._log({ type: 'REPLY', ok: true, recipient: senderName, detail: `Trả lời /donhang cho ${senderName}` });
        return;
      }
      if (lower === '/crm') {
        await this.sendTextToChat(chatId, this.buildCrmReport());
        this._log({ type: 'REPLY', ok: true, recipient: senderName, detail: `Trả lời /crm cho ${senderName}` });
        return;
      }
      if (lower === '/nhanvien' || lower === '/nhansu') {
        await this.sendTextToChat(chatId, this.buildStaffReport());
        this._log({ type: 'REPLY', ok: true, recipient: senderName, detail: `Trả lời /nhanvien cho ${senderName}` });
        return;
      }

      // Video AI Approval via Zalo: /duyetvideo or /taovideo
      if (lower === '/duyetvideo' || lower === '/taovideo') {
        if (!this._isChairmanChat(chatId)) {
          await this.sendTextToChat(chatId, '🔒 Lệnh duyệt/tạo Video AI (/duyetvideo) chỉ dành cho Chủ tịch.');
          return;
        }
        if (this.videoApproveHandler) {
          const res = await this.videoApproveHandler();
          if (res?.ok) {
            await this.sendTextToChat(
              chatId,
              `🎬 ĐÃ KHỞI CHẠY SẢN XUẤT VIDEO AI (@nocvuong06)!\n• Chủ đề: ${res.topic}\n• Mã Job: ${res.jobId}\n🔔 Khi xuất xong file .MP4, Bot Thảo Nhyw sẽ báo ngay về máy bạn!`
            );
            this._log({ type: 'VIDEO', ok: true, recipient: senderName, detail: `/duyetvideo → Job ${res.jobId}` });
          } else {
            await this.sendTextToChat(chatId, `⚠️ Không chạy được Video AI: ${res?.error || 'Lỗi pipeline.'}`);
          }
        }
        return;
      }

      // Personal Calendar & Reminders: /lich & /nhac HH:mm <content>
      if (lower === '/lich' || lower === 'lịch' || lower === 'lịch hôm nay') {
        await this.sendTextToChat(chatId, this.buildCalendarReport());
        this._log({ type: 'REPLY', ok: true, recipient: senderName, detail: `Trả lời /lich cho ${senderName}` });
        return;
      }
      const remindMatch = rawText.match(/^\/nhac\s+([01]?\d|2[0-3]):([0-5]\d)\s+(.+)$/i);
      if (remindMatch && this.calendarAdder) {
        const hhmm = `${remindMatch[1].padStart(2, '0')}:${remindMatch[2]}`;
        const title = remindMatch[3].trim();
        const added = this.calendarAdder({ title, startTime: hhmm, source: 'ZALO' });
        if (added?.ok) {
          await this.sendTextToChat(
            chatId,
            `⏰ ĐÃ ĐẶT NHẮC LỊCH THÀNH CÔNG!\n• Giờ: ${hhmm} hôm nay\n• Nội dung: ${title}\n🔔 Bot Thảo Nhyw sẽ tự nhắc bạn trước 15 phút!`
          );
          this._log({ type: 'CAL', ok: true, recipient: senderName, detail: `Đặt nhắc ${hhmm}: ${title.slice(0, 36)}` });
        } else {
          await this.sendTextToChat(chatId, `⚠️ ${added?.error || 'Không đặt được lịch nhắc.'}`);
        }
        return;
      }

      // Floor report: /tang 1 .. /tang 4
      const floorMatch = lower.match(/^\/?tang\s*([1-4])$/);
      if (floorMatch) {
        const floorNum = Number(floorMatch[1]);
        await this.sendTextToChat(chatId, this.buildFloorReport(floorNum));
        this._log({ type: 'REPLY', ok: true, recipient: senderName, detail: `Trả lời /tang ${floorNum} cho ${senderName}` });
        return;
      }

      // 3D Remote Control: /giao @Role <task>
      const assignMatch = rawText.match(/^\/giao\s+(@\w+)\s+(.+)$/i);
      if (assignMatch) {
        if (!this._isChairmanChat(chatId)) {
          await this.sendTextToChat(chatId, '🔒 Lệnh điều khiển 3D (/giao) chỉ dành cho tài khoản Chủ tịch.');
          return;
        }
        const role = assignMatch[1];
        const title = assignMatch[2].trim();
        const res = await this._dispatchRemote3DCommand({ action: 'assign', role, title, priority: 'P1' });
        if (res?.ok) {
          await this.sendTextToChat(
            chatId,
            `✅ ĐÃ GIAO VIỆC VÀO VĂN PHÒNG 3D!\n• Nhân sự: ${res.role || role}\n• Mã việc: ${res.taskId || 'Kanban'}\n• Nội dung: ${title}\n🏃 Nhân vật 3D đang di chuyển thực hiện trên màn hình!`
          );
          this._log({ type: 'CMD3D', ok: true, recipient: senderName, detail: `/giao ${role}: ${title.slice(0, 40)}` });
        } else {
          await this.sendTextToChat(chatId, `⚠️ Không giao được việc vào 3D: ${res?.error || 'Server 3D chưa sẵn sàng.'}`);
        }
        return;
      }

      // 3D Remote Control: /hop [topic] or /standup
      if (lower === '/hop' || lower.startsWith('/hop ') || lower === '/standup' || lower.startsWith('/standup ')) {
        if (!this._isChairmanChat(chatId)) {
          await this.sendTextToChat(chatId, '🔒 Lệnh triệu tập họp 3D (/hop) chỉ dành cho tài khoản Chủ tịch.');
          return;
        }
        const topic = rawText.replace(/^\/(hop|standup)\s*/i, '').trim() || 'Họp điều hành nhanh từ Zalo Chủ tịch';
        const res = await this._dispatchRemote3DCommand({ action: 'meeting', text: topic });
        if (res?.ok) {
          await this.sendTextToChat(
            chatId,
            `📣 ĐÃ TRIỆU TẬP HỌP STANDUP TRONG VĂN PHÒNG 3D!\n• Chủ đề: ${topic}\n🏃 Các trưởng phòng AI đang tiến vào phòng họp.`
          );
          this._log({ type: 'CMD3D', ok: true, recipient: senderName, detail: `/hop: ${topic.slice(0, 40)}` });
        } else {
          await this.sendTextToChat(chatId, `⚠️ Không triệu tập được cuộc họp: ${res?.error || 'Server 3D offline.'}`);
        }
        return;
      }

      // Explicit report modes: /baocao [sang|trua|toi|tuan] or "báo cáo"
      if (lower === 'báo cáo' || lower === 'bao cao' || lower.startsWith('/baocao') || hadNoTarget) {
        let mode = 'eod';
        if (lower.includes('sáng') || lower.includes('sang') || lower.includes('morning')) mode = 'morning';
        else if (lower.includes('trưa') || lower.includes('trua') || lower.includes('midday')) mode = 'midday';
        else if (lower.includes('tuần') || lower.includes('tuan') || lower.includes('weekly')) mode = 'weekly';

        const body = this.buildReportByMode(mode, 'Theo yêu cầu');
        const prefix = hadNoTarget
          ? `✅ ĐÃ LIÊN KẾT THÀNH CÔNG VỚI ${this.botInfo?.display_name || 'BOT THẢO NHYW'}!\nLịch gửi tự động: ${this.config.scheduleEntries.map((e) => e.time).join(', ')} hằng ngày.\n\n`
          : '';
        await this.sendTextToChat(chatId, `${prefix}${body}`);
        this._log({ type: 'REPLY', ok: true, mode, recipient: senderName, detail: `Gửi báo cáo (${mode}) cho ${senderName}` });
        return;
      }

      // Free-text AI Q&A
      const aiReply = await this._answerWithAiOrFallback(rawText);
      await this.sendTextToChat(chatId, aiReply);
      this._log({ type: 'AI_QA', ok: true, recipient: senderName, detail: `Trả lời câu hỏi "${rawText.slice(0, 32)}"` });
    } catch (err) {
      console.warn('[ZaloDailyBot] handleIncomingUpdate error:', err?.message || err);
    }
  }

  _recordDailyHistory(snapshot) {
    const { dateKey } = getIctDateParts();
    const entry = {
      date: dateKey,
      revenueToday: Number(snapshot.revenueToday || 0),
      netProfit: Number(snapshot.netProfit || 0),
      totalOrders: Number(snapshot.totalOrders || 0),
      videosProduced: Number(snapshot.videosProduced || 0),
      tasksDone: Number(snapshot.tasksDone || 0),
      tasksTotal: Number(snapshot.tasksTotal || 0),
      newCustomers: Number(snapshot.newCustomers || 0),
    };

    const idx = this.reportHistory.findIndex((h) => h.date === dateKey);
    const prev = idx >= 0 ? this.reportHistory[idx] : null;
    const changed =
      !prev ||
      prev.revenueToday !== entry.revenueToday ||
      prev.totalOrders !== entry.totalOrders ||
      prev.videosProduced !== entry.videosProduced ||
      prev.tasksDone !== entry.tasksDone;

    if (idx >= 0) {
      this.reportHistory[idx] = entry;
    } else {
      this.reportHistory.push(entry);
      if (this.reportHistory.length > 30) this.reportHistory.shift();
    }

    if (changed || !fs.existsSync(REPORT_HISTORY_FILE)) {
      saveReportHistory(this.reportHistory);
    }
  }

  getYesterdayDeltaPct() {
    const { dateKey } = getIctDateParts();
    const prior = [...this.reportHistory].reverse().find((h) => h.date < dateKey && h.revenueToday > 0);
    if (!prior) return null;
    const todayRev = Number(this.reportCache.revenueToday || 0);
    return ((todayRev - prior.revenueToday) / prior.revenueToday) * 100;
  }

  syncReport(payload = {}) {
    if (payload.llmConfig?.apiKey) {
      this.runtimeLlmConfig = payload.llmConfig;
    }

    const next = {
      ...this.reportCache,
      companyName: String(payload.companyName || this.reportCache.companyName || 'CLAW3D CORP TOWER'),
      sprintGoal: String(payload.sprintGoal ?? this.reportCache.sprintGoal ?? ''),
      revenueToday: Number(payload.revenueToday ?? this.reportCache.revenueToday ?? 0),
      totalExpense: Number(payload.totalExpense ?? this.reportCache.totalExpense ?? 0),
      netProfit: Number(payload.netProfit ?? this.reportCache.netProfit ?? 0),
      revenueTarget: Number(payload.revenueTarget ?? this.reportCache.revenueTarget ?? 15_000_000_000),
      debtCollected: Number(payload.debtCollected ?? this.reportCache.debtCollected ?? 0),
      outstandingDebt: Number(payload.outstandingDebt ?? this.reportCache.outstandingDebt ?? 0),
      overdueDebtCount: Number(payload.overdueDebtCount ?? this.reportCache.overdueDebtCount ?? 0),
      overdueDebtAmount: Number(payload.overdueDebtAmount ?? this.reportCache.overdueDebtAmount ?? 0),
      overdueList: Array.isArray(payload.overdueList) ? payload.overdueList.slice(0, 5) : this.reportCache.overdueList || [],
      totalOrders: Number(payload.totalOrders ?? this.reportCache.totalOrders ?? 0),
      vipOrdersCount: Number(payload.vipOrdersCount ?? this.reportCache.vipOrdersCount ?? 0),
      newCustomers: Number(payload.newCustomers ?? this.reportCache.newCustomers ?? 0),
      videosProduced: Number(payload.videosProduced ?? this.reportCache.videosProduced ?? 0),
      videoSummary: payload.videoSummary || this.reportCache.videoSummary || { total: 0, totalViews: 0, totalLeads: 0, latestTitle: '' },
      tasksDone: Number(payload.tasksDone ?? this.reportCache.tasksDone ?? 0),
      tasksTotal: Number(payload.tasksTotal ?? this.reportCache.tasksTotal ?? 0),
      activeStaffCount: Number(payload.activeStaffCount ?? this.reportCache.activeStaffCount ?? 60),
      totalInventoryValue: Number(payload.totalInventoryValue ?? this.reportCache.totalInventoryValue ?? 0),
      totalSkuCount: Number(payload.totalSkuCount ?? this.reportCache.totalSkuCount ?? 0),
      lowStockItems: Array.isArray(payload.lowStockItems) ? payload.lowStockItems.slice(0, 8) : this.reportCache.lowStockItems || [],
      topProducts: Array.isArray(payload.topProducts) ? payload.topProducts.slice(0, 5) : this.reportCache.topProducts || [],
      recentOrders: Array.isArray(payload.recentOrders) ? payload.recentOrders.slice(0, 6) : this.reportCache.recentOrders || [],
      crmFunnel: payload.crmFunnel || this.reportCache.crmFunnel || { moi: 0, tuVan: 0, baoGia: 0, chot: 0, hotLeads: [] },
      floorBreakdown: Array.isArray(payload.floorBreakdown) ? payload.floorBreakdown.slice(0, 4) : this.reportCache.floorBreakdown || [],
      departments: Array.isArray(payload.departments) ? payload.departments.slice(0, 16) : this.reportCache.departments || [],
      techSummary: payload.techSummary || this.reportCache.techSummary || { fixed: 0, total: 0, openP0: 0, openP1: 0, uptimePct: 99.99, openTickets: [] },
      highlights: Array.isArray(payload.highlights)
        ? payload.highlights.slice(0, 8).map((h) => ({
            role: String(h.role || '@AI'),
            department: String(h.department || 'CLAW3D'),
            content: String(h.content || '').slice(0, 120),
            status: String(h.status || 'Hoàn thành'),
          }))
        : this.reportCache.highlights || [],
      syncedAt: new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
    };

    const prevSig = JSON.stringify({
      r: this.reportCache.revenueToday,
      o: this.reportCache.totalOrders,
      v: this.reportCache.videosProduced,
      td: this.reportCache.tasksDone,
      tt: this.reportCache.tasksTotal,
      ls: (this.reportCache.lowStockItems || []).length,
      od: this.reportCache.overdueDebtCount,
      h: this.reportCache.highlights?.[0]?.content,
    });
    const nextSig = JSON.stringify({
      r: next.revenueToday,
      o: next.totalOrders,
      v: next.videosProduced,
      td: next.tasksDone,
      tt: next.tasksTotal,
      ls: (next.lowStockItems || []).length,
      od: next.overdueDebtCount,
      h: next.highlights?.[0]?.content,
    });

    this.reportCache = next;
    if (prevSig !== nextSig || !fs.existsSync(REPORT_CACHE_FILE)) {
      saveReportCache(next);
    }
    this._recordDailyHistory(next);
    this._checkSmartSyncTriggers(next);

    return { ok: true, syncedAt: next.syncedAt };
  }

  _checkSmartSyncTriggers(snap) {
    if (!this.connected || !this.config.autoEnabled) return;

    // 1. Revenue milestone crossing (every 1B VND step)
    const curBillion = Math.floor((Number(snap.revenueToday) || 0) / 1_000_000_000);
    if (curBillion > this.lastMilestoneBillion && this.lastMilestoneBillion > 0) {
      this.lastMilestoneBillion = curBillion;
      void this.pushSmartAlert({
        category: 'milestone',
        title: `🎯 CHẠM MỐC DOANH THU ${curBillion} TỶ VNĐ!`,
        body: `Doanh thu hôm nay đạt ${formatVnd(snap.revenueToday)} (${snap.totalOrders} đơn hàng · Lãi ròng ${formatVnd(snap.netProfit)}).`,
        severity: 'INFO',
      });
    } else if (this.lastMilestoneBillion === 0 && curBillion > 0) {
      this.lastMilestoneBillion = curBillion;
    }

    // 2. Newly critical low-stock SKUs (<= 3)
    const criticalSkus = (snap.lowStockItems || []).filter((item) => item.stock <= 3);
    const newlyCritical = criticalSkus.filter((item) => !this.alertedLowStockSkus.has(item.sku));
    if (newlyCritical.length > 0) {
      newlyCritical.forEach((i) => this.alertedLowStockSkus.add(i.sku));
      const lines = newlyCritical.map((i) => `• ${i.sku} — ${i.name}: chỉ còn ${i.stock} cái`).join('\n');
      void this.pushSmartAlert({
        category: 'stock',
        title: `📦 CẢNH BÁO TỒN KHO SẮP HẾT (${newlyCritical.length} MÃ)`,
        body: `${lines}\n💡 Đề xuất @Warehouse & @Sales tạo phiếu nhập bổ sung ngay.`,
        severity: 'P1',
      });
    }
  }

  // ==================== REPORT FORMATTERS ====================

  buildHelpMessage() {
    const times = this.config.scheduleEntries.map((e) => `${e.time} (${e.mode})`).join(', ');
    return [
      `🤖 ${this.botInfo?.display_name || 'Bot Thảo Nhyw'} — CLAW3D CORP TOWER`,
      '📋 LỆNH TRA CỨU NHANH:',
      '• báo cáo / /baocao [sáng|trưa|tối|tuần]',
      '• /doanhthu — Tài chính, lãi ròng & công nợ',
      '• /kho — Mã sắp hết & top bán chạy',
      '• /donhang — 5 đơn hàng mới nhất',
      '• /crm — Phễu khách hàng & khách nóng',
      '• /nhanvien hoặc /tang 1..4 — 60 AI Agents',
      '• /lich — Xem lịch họp & nhắc việc hôm nay',
      '• /nhac 14:30 <việc> — Đặt nhắc lịch (báo trước 15p)',
      '• /server — CPU / RAM / GPU máy chủ thật',
      '',
      '🎮 ĐIỀU KHIỂN 3D TỪ XA (Chủ tịch):',
      '• /giao @Role <nội dung> — Giao việc thật cho nhân vật 3D',
      '• /hop [chủ đề] — Triệu tập họp Standup 3D',
      '• /duyetvideo — Duyệt & tự render Video AI (@nocvuong06)',
      '• Hoặc nhắn câu hỏi tự do để Trợ lý AI phân tích!',
      '',
      `⏰ Lịch tự động: ${this.config.autoEnabled ? times : 'Đang tạm tắt'}`,
    ].join('\n');
  }

  buildCalendarReport() {
    const { dateDisplay } = getIctDateParts();
    const events = typeof this.calendarProvider === 'function' ? this.calendarProvider() : [];
    const lines = [`📅 LỊCH LÀM VIỆC HÔM NAY (${dateDisplay})`];
    if (events.length === 0) {
      lines.push('• Chưa có sự kiện nào trong lịch hôm nay.');
    } else {
      events.slice(0, 10).forEach((e, i) => {
        const src = e.source === 'ICS' ? 'Google Cal' : e.source === 'ZALO' ? 'Zalo' : 'Web';
        lines.push(`${i + 1}. ⏰ ${e.startTime} — ${e.title} [${src}]`);
      });
    }
    lines.push('', '💡 Nhắn "/nhac 14:30 Họp khách hàng VIP" để Bot tự nhắc trước 15 phút!');
    return lines.join('\n').slice(0, 1950);
  }

  buildHardwareSummary() {
    const hw = typeof this.hardwareProvider === 'function' ? this.hardwareProvider() : null;
    const ws = hw?.nodes?.[0];
    if (!ws) return '🖥️ Máy chủ CLAW3D LabOps: 🟢 Đang hoạt động ổn định 99.99%';

    const diskStr =
      ws.diskUsedTb !== undefined && ws.diskTotalTb !== undefined
        ? `${ws.diskUsedTb}/${ws.diskTotalTb}TB`
        : ws.diskUsedGb !== undefined && ws.diskTotalGb !== undefined
        ? `${ws.diskUsedGb}/${ws.diskTotalGb}GB`
        : 'Ổn định';
    const gpuStr =
      ws.gpuTemp !== undefined && ws.gpuTemp !== null && ws.gpuTemp !== 'N/A'
        ? `${ws.gpuLoad ?? 0}% (${ws.gpuTemp}°C)`
        : 'Tích hợp';

    return [
      `🖥️ MÁY CHỦ LABOPS (${hw.verdict || 'HEALTHY'})`,
      `• CPU: ${ws.cpu ?? 0}% | RAM: ${ws.ramUsedGb ?? 0}/${ws.ramTotalGb ?? 0}GB`,
      `• GPU: ${gpuStr} | Disk: ${diskStr}`,
      hw.p0Count > 0 ? `• 🚨 CẢNH BÁO P0: ${hw.p0Count} sự cố cần xử lý!` : '• Cảnh báo P0: 0 (Hệ thống mượt mà)',
    ].join('\n');
  }

  buildFinanceReport() {
    const c = this.reportCache || loadReportCache();
    const targetPct = c.revenueTarget > 0 ? Math.round((c.revenueToday / c.revenueTarget) * 100) : 0;
    const delta = this.getYesterdayDeltaPct();
    const deltaTxt = delta !== null ? ` (${delta >= 0 ? '+' : ''}${delta.toFixed(1)}% vs hôm qua)` : '';

    const lines = [
      `💰 BÁO CÁO TÀI CHÍNH & CÔNG NỢ`,
      `• Doanh thu: ${formatExactVnd(c.revenueToday)}${deltaTxt}`,
      `• Chi phí: ${formatExactVnd(c.totalExpense)} | Lãi ròng: ${formatExactVnd(c.netProfit)}`,
      `• Tiến độ mục tiêu: ${targetPct}% (${formatVnd(c.revenueTarget)})`,
      `• Đã thu nợ: ${formatExactVnd(c.debtCollected)} | Còn phải thu: ${formatExactVnd(c.outstandingDebt)}`,
    ];

    if ((c.overdueList || []).length > 0) {
      lines.push('', `⚠️ CÔNG NỢ QUÁ HẠN (${c.overdueDebtCount} khoản · ${formatVnd(c.overdueDebtAmount)}):`);
      c.overdueList.slice(0, 4).forEach((o, i) => {
        lines.push(`${i + 1}. ${o.name} (${o.company}): ${formatVnd(o.debt)}`);
      });
    } else {
      lines.push('• ✅ Không có khoản công nợ quá hạn.');
    }
    return lines.join('\n').slice(0, 1950);
  }

  buildInventoryReport() {
    const c = this.reportCache || loadReportCache();
    const lines = [
      `📦 BÁO CÁO KHO & SẢN PHẨM (${c.totalSkuCount || 0} SKU)`,
      `• Tổng giá trị tồn kho: ${formatVnd(c.totalInventoryValue)}`,
    ];
    if ((c.lowStockItems || []).length > 0) {
      lines.push('', `⚠️ MÃ SẮP HẾT HÀNG (tồn <= 5):`);
      c.lowStockItems.slice(0, 6).forEach((p, i) => {
        lines.push(`${i + 1}. [${p.sku}] ${p.name} — còn ${p.stock} (${formatVnd(p.price)})`);
      });
    } else {
      lines.push('• ✅ Tất cả sản phẩm đều đủ tồn kho an toàn.');
    }
    if ((c.topProducts || []).length > 0) {
      lines.push('', '🏆 TOP BÁN CHẠY:');
      c.topProducts.slice(0, 3).forEach((p, i) => {
        lines.push(`${i + 1}. ${p.name} — SL: ${p.qty} (${formatVnd(p.revenue)})`);
      });
    }
    return lines.join('\n').slice(0, 1950);
  }

  buildOrdersReport() {
    const c = this.reportCache || loadReportCache();
    const lines = [
      `🧾 ĐƠN HÀNG MỚI NHẤT (Tổng: ${c.totalOrders} đơn · VIP: ${c.vipOrdersCount || 0})`,
    ];
    if ((c.recentOrders || []).length > 0) {
      c.recentOrders.slice(0, 5).forEach((o, i) => {
        const debtTag = o.debt > 0 ? ` | Nợ: ${formatVnd(o.debt)}` : ' | Đã TT';
        lines.push(`${i + 1}. ${o.id} — ${o.customerName}: ${formatVnd(o.total)}${debtTag} [${o.shippingStatus}]`);
      });
    } else {
      lines.push('• Chưa có đơn hàng mới phát sinh.');
    }
    return lines.join('\n').slice(0, 1950);
  }

  buildCrmReport() {
    const c = this.reportCache || loadReportCache();
    const f = c.crmFunnel || { moi: 0, tuVan: 0, baoGia: 0, chot: 0, hotLeads: [] };
    const lines = [
      `👥 PHỄU KHÁCH HÀNG CRM (Tổng: ${c.newCustomers})`,
      `• Mới: ${f.moi} → Tư vấn: ${f.tuVan} → Báo giá: ${f.baoGia} → Chốt: ${f.chot}`,
    ];
    if ((f.hotLeads || []).length > 0) {
      lines.push('', '🔥 KHÁCH NÓNG CẦN ĐẨY CHỐT:');
      f.hotLeads.slice(0, 5).forEach((l, i) => {
        lines.push(`${i + 1}. ${l.name} (${l.company}) — [${l.stage}]`);
      });
    }
    return lines.join('\n').slice(0, 1950);
  }

  buildStaffReport() {
    const c = this.reportCache || loadReportCache();
    const pct = c.tasksTotal > 0 ? Math.round((c.tasksDone / c.tasksTotal) * 100) : 100;
    const lines = [
      `🏢 VẬN HÀNH TOÀN TÒA NHÀ (${c.activeStaffCount || 60} AI Agents · 4 Tầng)`,
      `• Tổng tiến độ Task: ${c.tasksDone}/${c.tasksTotal} (${pct}%)`,
      '',
    ];
    (c.floorBreakdown || []).forEach((f) => {
      lines.push(`• ${f.label} (${f.headcount} NV): ${f.tasksDone}/${f.tasksTotal} (${f.completionPct}%)`);
    });
    lines.push('', '💡 Nhắn "/tang 1", "/tang 2", "/tang 3" hoặc "/tang 4" để xem chi tiết từng tầng.');
    return lines.join('\n').slice(0, 1950);
  }

  buildFloorReport(floorNum) {
    const c = this.reportCache || loadReportCache();
    const prefix = `T${floorNum} ·`;
    const depts = (c.departments || []).filter((d) => String(d.name || '').startsWith(prefix));
    const fl = (c.floorBreakdown || []).find((f) => f.floor === floorNum);
    const lines = [
      `🏢 CHI TIẾT TẦNG ${floorNum}${fl ? ` — ${fl.label}` : ''}`,
      fl ? `• Nhân sự: ${fl.headcount} AI Agents | Tiến độ: ${fl.tasksDone}/${fl.tasksTotal} (${fl.completionPct}%)` : '',
      '',
    ].filter(Boolean);

    if (depts.length > 0) {
      depts.forEach((d) => {
        const dpct = d.tasksTotal > 0 ? Math.round((d.tasksDone / d.tasksTotal) * 100) : 100;
        lines.push(`• ${d.name} (${d.headcount} NV): ${dpct}% · Năng lượng ${d.avgEnergy}%`);
        if (d.highlight) lines.push(`  ↳ ${d.highlight}`);
      });
    } else {
      lines.push('• Các phòng ban đang vận hành ổn định. Hãy đồng bộ lại từ Web để cập nhật chi tiết.');
    }
    return lines.join('\n').slice(0, 1950);
  }

  buildReportByMode(mode = 'eod', reasonTag = '') {
    const { dateDisplay, timeStr } = getIctDateParts();
    const c = this.reportCache || loadReportCache();
    const staff = c.activeStaffCount || 60;
    const targetPct = c.revenueTarget > 0 ? Math.round((c.revenueToday / c.revenueTarget) * 100) : 0;
    const taskPct = c.tasksTotal > 0 ? Math.round((c.tasksDone / c.tasksTotal) * 100) : 100;
    const delta = this.getYesterdayDeltaPct();
    const deltaStr = delta !== null ? ` (${delta >= 0 ? '+' : ''}${delta.toFixed(1)}% vs hôm qua)` : '';
    const tag = reasonTag ? ` · ${reasonTag}` : '';

    if (mode === 'morning') {
      const todayCal = typeof this.calendarProvider === 'function' ? this.calendarProvider() : [];
      const lines = [
        `🌅 BẢN TIN SÁNG ${dateDisplay} (${timeStr}${tag})`,
        `🏢 ${c.companyName} · ${staff} AI Agents (4 Tầng · 15 Phòng)`,
        c.sprintGoal ? `🎯 Mục tiêu: ${c.sprintGoal.slice(0, 90)}` : '',
        '',
        '📌 VIỆC CẦN CHÚ Ý ĐẦU NGÀY:',
        `• Công nợ quá hạn: ${c.overdueDebtCount || 0} khoản (${formatVnd(c.overdueDebtAmount)})`,
        `• Kho sắp hết (<=5): ${(c.lowStockItems || []).length} mã${(c.lowStockItems || []).length > 0 ? ` (${c.lowStockItems.slice(0, 2).map((i) => `${i.sku}:${i.stock}`).join(', ')})` : ''}`,
        `• Ticket kỹ thuật mở: P0=${c.techSummary?.openP0 || 0} | P1=${c.techSummary?.openP1 || 0}`,
        `• Khách CRM nóng chờ chốt: ${(c.crmFunnel?.hotLeads || []).length} khách`,
        ...(todayCal.length > 0
          ? [
              '',
              `📅 LỊCH CÁ NHÂN HÔM NAY (${todayCal.length} sự kiện):`,
              ...todayCal.slice(0, 4).map((e) => `• ${e.startTime} — ${e.title}`),
            ]
          : []),
        '',
        this.buildHardwareSummary(),
        '',
        '💬 Nhắn /lich, /nhac 14:30 ..., hoặc /giao @Role <việc> để điều hành 24/7!',
      ].filter((x) => x !== '');
      return lines.join('\n').slice(0, 1950);
    }

    if (mode === 'midday') {
      const f = c.crmFunnel || { moi: 0, tuVan: 0, baoGia: 0, chot: 0 };
      const lines = [
        `☀️ NHỊP ĐẬP GIỮA NGÀY ${dateDisplay} (${timeStr}${tag})`,
        `🏢 ${c.companyName} · ${staff} AI Agents`,
        '',
        '📈 TIẾN ĐỘ NỬA NGÀY:',
        `• Doanh thu: ${formatVnd(c.revenueToday)} (Đạt ${targetPct}% mục tiêu)`,
        `• Đơn hàng: ${c.totalOrders} đơn (VIP: ${c.vipOrdersCount || 0}) | Lãi: ${formatVnd(c.netProfit)}`,
        `• Phễu CRM: ${f.moi} mới → ${f.tuVan} tư vấn → ${f.baoGia} báo giá → ${f.chot} chốt`,
        `• Video AI (@nocvuong06): ${c.videosProduced} video (${(c.videoSummary?.totalViews || 0).toLocaleString('vi-VN')} views)`,
        `• Tiến độ Task: ${c.tasksDone}/${c.tasksTotal} (${taskPct}%)`,
        '',
        '🏢 4 TẦNG ĐANG CHẠY:',
        ...((c.floorBreakdown || []).length > 0
          ? c.floorBreakdown.map((fl) => `• T${fl.floor} (${fl.headcount} NV): ${fl.completionPct}%`)
          : ['• Toàn bộ 4 tầng đang vận hành đúng nhịp Auto-Pilot.']),
      ];
      return lines.join('\n').slice(0, 1950);
    }

    if (mode === 'weekly') {
      const last7 = this.reportHistory.slice(-7);
      const sumRev = last7.reduce((s, d) => s + Number(d.revenueToday || 0), 0) || c.revenueToday;
      const sumOrders = last7.reduce((s, d) => s + Number(d.totalOrders || 0), 0) || c.totalOrders;
      const sumVideos = last7.reduce((s, d) => s + Number(d.videosProduced || 0), 0) || c.videosProduced;
      const avgRev = last7.length > 0 ? sumRev / last7.length : sumRev;
      const bestDay = last7.reduce((best, cur) => (!best || cur.revenueToday > best.revenueToday ? cur : best), null);
      const lines = [
        `📅 TỔNG KẾT TUẦN (${dateDisplay} · ${last7.length || 1} ngày ghi nhận${tag})`,
        `🏢 ${c.companyName} · ${staff} AI Agents (4 Tầng)`,
        '',
        '🏆 HIỆU SUẤT TUẦN:',
        `• Tổng doanh thu tích lũy: ${formatVnd(sumRev)}`,
        `• Trung bình/ngày: ${formatVnd(avgRev)}`,
        bestDay ? `• Ngày cao điểm nhất: ${bestDay.date} (${formatVnd(bestDay.revenueToday)})` : '',
        `• Tổng đơn hàng: ${sumOrders} đơn | Video AI: ${sumVideos} video`,
        `• Công nợ hiện tại: ${formatVnd(c.outstandingDebt)} (Quá hạn: ${c.overdueDebtCount || 0} khoản)`,
        '',
        this.buildHardwareSummary(),
      ].filter((x) => x !== '');
      return lines.join('\n').slice(0, 1950);
    }

    // Default: 'eod' (Tổng kết cuối ngày)
    const f = c.crmFunnel || { moi: 0, chot: 0 };
    const lines = [
      `📊 TỔNG KẾT NGÀY ${dateDisplay} (${timeStr}${tag})`,
      `🏢 ${c.companyName} · ${staff} AI Agents (4 Tầng · 15 Phòng)`,
      '',
      '💰 TÀI CHÍNH & DOANH SỐ:',
      `• Doanh thu: ${formatVnd(c.revenueToday)}${deltaStr} | Đạt ${targetPct}% mục tiêu`,
      `• Lãi ròng: ${formatVnd(c.netProfit)} | Công nợ quá hạn: ${c.overdueDebtCount || 0} khoản (${formatVnd(c.overdueDebtAmount)})`,
      `• Đơn hàng: ${c.totalOrders} đơn (VIP: ${c.vipOrdersCount || 0}) | CRM: ${f.moi} mới → ${f.chot} chốt`,
      '',
      '📦 KHO & MARKETING:',
      (c.lowStockItems || []).length > 0
        ? `• ⚠️ Tồn kho thấp (${c.lowStockItems.length} mã): ${c.lowStockItems.slice(0, 3).map((i) => `${i.sku} (${i.stock})`).join(', ')}`
        : '• ✅ Tồn kho ổn định trên toàn bộ SKU',
      `• 🎬 Video AI (@nocvuong06): ${c.videosProduced} video (${(c.videoSummary?.totalLeads || 0)} leads)`,
      '',
      `🏢 VẬN HÀNH 4 TẦNG (Task: ${c.tasksDone}/${c.tasksTotal} · ${taskPct}%):`,
    ];

    if ((c.floorBreakdown || []).length > 0) {
      const f12 = c.floorBreakdown.slice(0, 2).map((fl) => `T${fl.floor}: ${fl.completionPct}%`).join(' | ');
      const f34 = c.floorBreakdown.slice(2, 4).map((fl) => `T${fl.floor}: ${fl.completionPct}%`).join(' | ');
      if (f12) lines.push(`• ${f12}`);
      if (f34) lines.push(`• ${f34}`);
    }

    lines.push('', '✅ ĐẦU VIỆC NỔI BẬT:');
    if (c.highlights && c.highlights.length > 0) {
      c.highlights.slice(0, 4).forEach((h, idx) => {
        lines.push(`${idx + 1}. ${h.role} (${h.department}): ${h.content}`);
      });
    } else {
      lines.push(`• Toàn bộ ${staff} nhân sự AI vận hành ổn định trên 4 tầng.`);
    }

    lines.push('', this.buildHardwareSummary());
    lines.push('', '💬 Lệnh nhanh: /doanhthu · /kho · /tang 1..4 · /giao @Role <việc> · /help');

    return lines.join('\n').slice(0, 1950);
  }

  buildDailyReportMessage(reasonTag = '') {
    return this.buildReportByMode('eod', reasonTag);
  }

  // ==================== QUIET HOURS & SMART ALERTS ====================

  isInQuietHours() {
    const qh = this.config.quietHours;
    if (!qh?.enabled) return false;
    const start = parseHhmm(qh.start)?.minutes ?? 22 * 60;
    const end = parseHhmm(qh.end)?.minutes ?? 7 * 60;
    const nowMin = getIctDateParts().minutesOfDay;
    if (start > end) {
      return nowMin >= start || nowMin < end;
    }
    return nowMin >= start && nowMin < end;
  }

  _isAlertCategoryEnabled(category, amountVnd) {
    const r = this.config.alertRules || DEFAULT_ALERT_RULES;
    if (category === 'order') {
      if (!r.vipOrder) return false;
      if (typeof amountVnd === 'number' && amountVnd > 0 && amountVnd < (r.vipOrderMinVnd || 0)) {
        return false;
      }
      return true;
    }
    if (category === 'milestone') return Boolean(r.revenueMilestone);
    if (category === 'stock') return Boolean(r.lowStock);
    if (category === 'alert') return Boolean(r.serverP0);
    if (category === 'video') return Boolean(r.videoDone);
    if (category === 'debt') return Boolean(r.overdueDebt);
    return true;
  }

  _getTargetRecipients(category = 'report', targetChatIdOverride = '') {
    if (targetChatIdOverride) {
      return [{ chatId: String(targetChatIdOverride).trim(), name: 'Đích chỉ định', role: 'chairman', enabled: true }];
    }
    const active = this.config.recipients.filter(
      (r) => r.enabled && categoryAllowedForRole(r.role, category)
    );
    if (active.length > 0) return active;
    if (this.config.targetChatId) {
      return [{ chatId: this.config.targetChatId, name: this.config.targetUserName || 'Chủ tịch', role: 'chairman', enabled: true }];
    }
    return [];
  }

  async pushSmartAlert({
    category = 'system',
    title = '',
    body = '',
    severity = 'INFO',
    amountVnd,
    bypassCooldown = false,
    bypassQuietHours = false,
  } = {}) {
    if (!this.connected || !this.config.autoEnabled) {
      return { success: false, skipped: true, reason: 'bot_disabled_or_disconnected' };
    }

    if (!bypassCooldown && !this._isAlertCategoryEnabled(category, amountVnd)) {
      return { success: false, skipped: true, reason: 'category_filtered' };
    }

    const recipients = this._getTargetRecipients(category);
    if (recipients.length === 0) {
      return { success: false, skipped: true, reason: 'no_recipients' };
    }

    // Cooldown anti-spam
    const cooldownMins = Number(this.config.alertRules?.cooldownMinutes?.[category] ?? 5);
    const lastSent = this.alertCooldownMap.get(category) || 0;
    if (!bypassCooldown && cooldownMins > 0 && Date.now() - lastSent < cooldownMins * 60_000) {
      return { success: false, skipped: true, reason: 'cooldown_active' };
    }

    // Quiet Hours check
    const allowP0 = severity === 'P0' && Boolean(this.config.quietHours?.allowP0Bypass);
    if (!bypassQuietHours && this.isInQuietHours() && !allowP0) {
      this.quietDigestQueue.push({
        time: getIctDateParts().timeStr,
        category,
        title,
        body,
      });
      if (this.quietDigestQueue.length > 20) this.quietDigestQueue.shift();
      this._log({ type: 'QUIET', ok: true, detail: `Tạm giữ cảnh báo [${category}] vào hàng đợi Giờ yên lặng` });
      return { success: true, queuedForMorning: true, detail: 'Đang trong Giờ yên lặng — đã gom vào bản tin sáng.' };
    }

    this.alertCooldownMap.set(category, Date.now());
    const text = `${title ? `${title}\n` : ''}${body || ''}`.trim().slice(0, 1950);

    let sentCount = 0;
    for (const r of recipients) {
      const res = await this.sendTextToChat(r.chatId, text);
      if (res.ok) sentCount++;
    }

    this._log({
      type: 'ALERT',
      ok: sentCount > 0,
      mode: category,
      recipient: recipients.map((r) => r.name).join(', '),
      detail: `${title || category} → gửi ${sentCount}/${recipients.length} người nhận`,
    });

    return {
      success: sentCount > 0,
      mode: 'official_bot',
      sentCount,
      detail: `Đã đẩy cảnh báo [${category}] tới ${sentCount} người nhận qua Bot Thảo Nhyw.`,
    };
  }

  async flushQuietDigest() {
    if (this.quietDigestQueue.length === 0 || !this.connected || !this.config.autoEnabled) return;
    const batch = this.quietDigestQueue.splice(0, 20);
    const lines = [
      `🔔 TỔNG HỢP ${batch.length} CẢNH BÁO TRONG GIỜ YÊN LẶNG:`,
      ...batch.slice(0, 10).map((b, i) => `${i + 1}. [${b.time}] ${b.title || b.category}: ${String(b.body || '').slice(0, 90)}`),
    ];
    const recipients = this._getTargetRecipients('report');
    for (const r of recipients) {
      await this.sendTextToChat(r.chatId, lines.join('\n'));
    }
    this._log({ type: 'DIGEST', ok: true, detail: `Đã gửi tổng hợp ${batch.length} cảnh báo sau giờ yên lặng` });
  }

  // ==================== RETRY QUEUE & DELIVERY ====================

  _enqueueRetry(taskFn, label, attempt = 1) {
    const delaysMs = [60_000, 180_000, 300_000];
    if (attempt > delaysMs.length) {
      this._log({ type: 'RETRY_FAIL', ok: false, detail: `Hết 3 lần thử lại: ${label}` });
      return;
    }
    const timer = setTimeout(async () => {
      const res = await taskFn();
      if (res?.ok) {
        this._log({ type: 'RETRY_OK', ok: true, detail: `Gửi lại thành công (lần ${attempt}): ${label}` });
      } else {
        this._enqueueRetry(taskFn, label, attempt + 1);
      }
    }, delaysMs[attempt - 1]);
    this.retryTimers.push(timer);
  }

  async sendTextToChat(chatId, text) {
    const cleanText = String(text || '').trim().slice(0, 1950);
    try {
      const res = await this._callApi('sendMessage', {
        chat_id: String(chatId),
        text: cleanText,
      });
      if (res?.ok) {
        this.lastSentAt = new Date().toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
        return { ok: true, result: res.result };
      }
      return {
        ok: false,
        error: res?.description || `Lỗi Zalo Bot API (code ${res?.error_code ?? 'unknown'})`,
      };
    } catch (err) {
      return { ok: false, error: err?.message || 'Lỗi kết nối mạng tới Zalo Bot API' };
    }
  }

  async generateKpiCardPng() {
    const hw = typeof this.hardwareProvider === 'function' ? this.hardwareProvider() : null;
    return renderZaloKpiCardPng({
      reportCache: this.reportCache,
      history7d: this.reportHistory.slice(-7),
      hardware: hw,
      deltaPct: this.getYesterdayDeltaPct(),
    });
  }

  async sendDailyReportNow({ targetChatIdOverride, reasonTag = 'Gửi ngay', mode = 'eod', includePhoto } = {}) {
    const safeMode = VALID_MODES.includes(mode) ? mode : 'eod';
    if (!this.connected) {
      await this.startOfficialBot();
      if (!this.connected) {
        return {
          ok: false,
          error: this.lastError || 'Chưa kết nối được Bot Thảo Nhyw (kiểm tra ZALO_BOT_TOKEN trong .env).',
        };
      }
    }

    const recipients = this._getTargetRecipients('report', targetChatIdOverride);
    if (recipients.length === 0) {
      return {
        ok: false,
        error:
          'Chưa có người nhận nào! Hãy mở Zalo, vào đoạn chat với "Bot Thảo Nhyw" và nhắn "báo cáo" — Bot sẽ tự nhận máy bạn!',
      };
    }

    const reportText = this.buildReportByMode(safeMode, reasonTag);
    const shouldTryPhoto = typeof includePhoto === 'boolean' ? includePhoto : Boolean(this.config.sendPhotoCard);

    let cardPath = null;
    if (shouldTryPhoto) {
      const cardRes = await this.generateKpiCardPng();
      if (cardRes.ok) cardPath = cardRes.filePath;
    }

    let okCount = 0;
    let photoSentCount = 0;
    let lastErr = '';

    for (const r of recipients) {
      if (cardPath) {
        const photoRes = await this._callSendPhoto(
          r.chatId,
          cardPath,
          `📊 Thẻ KPI ${this.reportCache.companyName || 'CLAW3D CORP TOWER'} (${safeMode.toUpperCase()})`
        );
        if (photoRes.ok) photoSentCount++;
      }

      const res = await this.sendTextToChat(r.chatId, reportText);
      if (res.ok) {
        okCount++;
      } else {
        lastErr = res.error || 'Lỗi gửi tin nhắn';
        this._enqueueRetry(
          () => this.sendTextToChat(r.chatId, reportText),
          `Báo cáo ${safeMode} → ${r.name}`
        );
      }
    }

    const targetNames = recipients.map((r) => r.name).join(', ');
    if (okCount > 0) {
      this._log({
        type: 'SEND',
        ok: true,
        mode: safeMode,
        recipient: targetNames,
        detail: `Gửi mẫu [${safeMode}] tới ${okCount}/${recipients.length} người nhận${photoSentCount > 0 ? ' (+Ảnh KPI)' : ''}`,
      });
      return {
        ok: true,
        sentTo: targetNames,
        photoSent: photoSentCount > 0,
        detail: `✅ ${this.botInfo?.display_name || 'Bot Thảo Nhyw'} đã gửi báo cáo (${safeMode}) tới ${targetNames}${photoSentCount > 0 ? ' kèm ảnh thẻ KPI' : ''}!`,
      };
    }

    this._log({ type: 'ERR', ok: false, mode: safeMode, recipient: targetNames, detail: lastErr });
    return { ok: false, error: lastErr || 'Không gửi được báo cáo Zalo (đã xếp hàng đợi thử lại).' };
  }

  // ==================== CONFIG & RECIPIENT MANAGEMENT ====================

  updateConfig({
    targetChatId,
    targetPhone,
    scheduleTimes,
    scheduleEntries,
    weeklySchedule,
    autoEnabled,
    sendPhotoCard,
  }) {
    const nextChatId =
      targetChatId !== undefined ? String(targetChatId).trim() : this.config.targetChatId;
    const nextPhone =
      targetPhone !== undefined ? String(targetPhone).trim() : this.config.targetPhone;
    const nextEntries =
      scheduleEntries !== undefined || scheduleTimes !== undefined
        ? sanitizeScheduleEntries(scheduleEntries, scheduleTimes)
        : this.config.scheduleEntries;
    const nextEnabled = typeof autoEnabled === 'boolean' ? autoEnabled : this.config.autoEnabled;
    const nextPhoto = typeof sendPhotoCard === 'boolean' ? sendPhotoCard : this.config.sendPhotoCard;
    const nextWeekly = weeklySchedule
      ? {
          enabled: typeof weeklySchedule.enabled === 'boolean' ? weeklySchedule.enabled : this.config.weeklySchedule.enabled,
          dayOfWeek:
            Number.isInteger(weeklySchedule.dayOfWeek) && weeklySchedule.dayOfWeek >= 0 && weeklySchedule.dayOfWeek <= 6
              ? weeklySchedule.dayOfWeek
              : this.config.weeklySchedule.dayOfWeek,
          time: parseHhmm(weeklySchedule.time)?.normalized || this.config.weeklySchedule.time,
        }
      : this.config.weeklySchedule;

    const nextRecipients = sanitizeRecipients(this.config.recipients, nextChatId, this.config.targetUserName);

    this.config = {
      ...this.config,
      targetChatId: nextChatId,
      targetPhone: nextPhone,
      scheduleEntries: nextEntries,
      scheduleTimes: nextEntries.map((e) => e.time),
      weeklySchedule: nextWeekly,
      autoEnabled: nextEnabled,
      sendPhotoCard: nextPhoto,
      recipients: nextRecipients,
    };
    saveBotConfig(this.config);
    this.rescheduleCrons();
    return { ok: true, ...this.getStatus() };
  }

  updateAlertsConfig({ alertRules, quietHours }) {
    if (alertRules && typeof alertRules === 'object') {
      this.config.alertRules = {
        ...this.config.alertRules,
        ...alertRules,
        vipOrderMinVnd: Math.max(0, Number(alertRules.vipOrderMinVnd ?? this.config.alertRules.vipOrderMinVnd ?? 30_000_000)),
        cooldownMinutes: {
          ...this.config.alertRules.cooldownMinutes,
          ...(alertRules.cooldownMinutes || {}),
        },
      };
    }
    if (quietHours && typeof quietHours === 'object') {
      this.config.quietHours = {
        ...this.config.quietHours,
        ...quietHours,
        start: parseHhmm(quietHours.start)?.normalized || this.config.quietHours.start,
        end: parseHhmm(quietHours.end)?.normalized || this.config.quietHours.end,
      };
    }
    saveBotConfig(this.config);
    this.rescheduleCrons();
    return { ok: true, alertRules: this.config.alertRules, quietHours: this.config.quietHours };
  }

  manageRecipient({ action, chatId, name, role, enabled }) {
    const cleanId = String(chatId || '').trim();
    if (!cleanId) return { ok: false, error: 'Thiếu mã phòng chat (chat_id).' };

    if (action === 'remove') {
      this.config.recipients = this.config.recipients.filter((r) => r.chatId !== cleanId);
      if (this.config.targetChatId === cleanId) {
        this.config.targetChatId = this.config.recipients[0]?.chatId || '';
        this.config.targetUserName = this.config.recipients[0]?.name || '';
      }
      saveBotConfig(this.config);
      return { ok: true, recipients: this.config.recipients };
    }

    if (action === 'reject_pending') {
      this.config.pendingRegistrations = this.config.pendingRegistrations.filter((p) => p.chatId !== cleanId);
      saveBotConfig(this.config);
      return { ok: true, pendingRegistrations: this.config.pendingRegistrations };
    }

    if (action === 'approve_pending') {
      const pending = this.config.pendingRegistrations.find((p) => p.chatId === cleanId);
      this.config.pendingRegistrations = this.config.pendingRegistrations.filter((p) => p.chatId !== cleanId);
      const safeRole = VALID_ROLES.includes(role) ? role : 'finance';
      const displayName = String(name || pending?.name || 'Thành viên Zalo').trim();
      this.config.recipients = sanitizeRecipients(
        [...this.config.recipients, { chatId: cleanId, name: displayName, role: safeRole, enabled: true }],
        this.config.targetChatId,
        this.config.targetUserName
      );
      saveBotConfig(this.config);
      void this.sendTextToChat(
        cleanId,
        `✅ Chào mừng ${displayName}! Chủ tịch đã duyệt bạn nhận báo cáo CLAW3D CORP TOWER (Vai trò: ${roleLabel(safeRole)}).`
      );
      this._log({ type: 'REG_OK', ok: true, recipient: displayName, detail: `Duyệt ${displayName} (${roleLabel(safeRole)})` });
      return {
        ok: true,
        recipients: this.config.recipients,
        pendingRegistrations: this.config.pendingRegistrations,
      };
    }

    // Add or update recipient
    const safeRole = VALID_ROLES.includes(role) ? role : 'chairman';
    const existing = this.config.recipients.find((r) => r.chatId === cleanId);
    if (existing) {
      if (name !== undefined) existing.name = String(name).trim().slice(0, 48) || existing.name;
      if (role !== undefined) existing.role = safeRole;
      if (typeof enabled === 'boolean') existing.enabled = enabled;
    } else {
      this.config.recipients.push({
        chatId: cleanId,
        name: String(name || 'Người nhận mới').trim().slice(0, 48),
        role: safeRole,
        enabled: typeof enabled === 'boolean' ? enabled : true,
        addedAt: new Date().toLocaleDateString('vi-VN'),
      });
    }
    if (!this.config.targetChatId && safeRole === 'chairman') {
      this.config.targetChatId = cleanId;
      this.config.targetUserName = String(name || 'Chủ tịch').trim();
    }
    saveBotConfig(this.config);
    return { ok: true, recipients: this.config.recipients };
  }

  // ==================== CRON SCHEDULER ====================

  rescheduleCrons() {
    for (const job of this.cronJobs) {
      try {
        job.stop();
      } catch {
        // ignore
      }
    }
    this.cronJobs = [];

    if (!this.config.autoEnabled) {
      console.log('[ZaloDailyBot] Auto cron paused by config.');
      return;
    }

    // 1. Daily scheduled reports (each with its own mode: morning / midday / eod)
    for (const entry of this.config.scheduleEntries) {
      const [hh, mm] = entry.time.split(':');
      const expr = `${Number(mm)} ${Number(hh)} * * *`;
      const job = cron.schedule(
        expr,
        async () => {
          if (!this.connected || !this.config.autoEnabled) return;
          console.log(`[ZaloDailyBot Cron] Sending ${entry.mode} report (${entry.time})...`);
          await this.sendDailyReportNow({ mode: entry.mode, reasonTag: `Lịch ${entry.time}` });
        },
        { timezone: 'Asia/Ho_Chi_Minh' }
      );
      this.cronJobs.push(job);
    }

    // 2. Weekly Executive Digest
    if (this.config.weeklySchedule?.enabled) {
      const [hh, mm] = (this.config.weeklySchedule.time || '18:00').split(':');
      const dow = this.config.weeklySchedule.dayOfWeek ?? 5;
      const weeklyJob = cron.schedule(
        `${Number(mm)} ${Number(hh)} * * ${dow}`,
        async () => {
          if (!this.connected || !this.config.autoEnabled) return;
          console.log('[ZaloDailyBot Cron] Sending Weekly Executive Digest...');
          await this.sendDailyReportNow({ mode: 'weekly', reasonTag: 'Tổng kết Tuần' });
        },
        { timezone: 'Asia/Ho_Chi_Minh' }
      );
      this.cronJobs.push(weeklyJob);
    }

    // 3. Quiet Hours End Digest Flush (5 minutes after quietHours.end)
    if (this.config.quietHours?.enabled) {
      const endParsed = parseHhmm(this.config.quietHours.end) || { minutes: 7 * 60 };
      const flushMin = (endParsed.minutes + 5) % (24 * 60);
      const fh = Math.floor(flushMin / 60);
      const fm = flushMin % 60;
      const flushJob = cron.schedule(
        `${fm} ${fh} * * *`,
        async () => {
          await this.flushQuietDigest();
        },
        { timezone: 'Asia/Ho_Chi_Minh' }
      );
      this.cronJobs.push(flushJob);
    }

    // 4. Daily Overdue Debt Reminder at 09:00 ICT
    const debtJob = cron.schedule(
      '0 9 * * *',
      async () => {
        if (!this.connected || !this.config.autoEnabled) return;
        const c = this.reportCache;
        if ((c.overdueDebtCount || 0) > 0) {
          const list = (c.overdueList || [])
            .slice(0, 4)
            .map((o, i) => `${i + 1}. ${o.name} (${o.company}): ${formatVnd(o.debt)}`)
            .join('\n');
          await this.pushSmartAlert({
            category: 'debt',
            title: `💳 NHẮC CÔNG NỢ QUÁ HẠN (${c.overdueDebtCount} KHOẢN · ${formatVnd(c.overdueDebtAmount)})`,
            body: list || 'Đề nghị @CFO kiểm tra và đôn đốc thu hồi công nợ quá hạn hôm nay.',
            severity: 'P1',
          });
        }
      },
      { timezone: 'Asia/Ho_Chi_Minh' }
    );
    this.cronJobs.push(debtJob);

    console.log(
      `[ZaloDailyBot] Scheduled reports: [${this.config.scheduleEntries.map((e) => `${e.time}:${e.mode}`).join(', ')}] + weekly=${this.config.weeklySchedule?.enabled}`
    );
  }

  stopCrons() {
    this.stopPolling();
    for (const t of this.retryTimers) clearTimeout(t);
    this.retryTimers = [];
    for (const job of this.cronJobs) {
      try {
        job.stop();
      } catch {
        // ignore
      }
    }
    this.cronJobs = [];
  }

  getStatus() {
    const botId = this.botInfo?.id || '1908956506080666159';
    return {
      ok: true,
      mode: 'official_bot',
      status: this.connected ? 'connected' : 'disconnected',
      connected: this.connected,
      botInfo: this.botInfo,
      botDeeplink: `https://bot.zaloplatforms.com/bots/${botId}`,
      targetChatId: this.config.targetChatId,
      targetUserName: this.config.targetUserName,
      targetPhone: this.config.targetPhone,
      scheduleTimes: this.config.scheduleTimes,
      scheduleEntries: this.config.scheduleEntries,
      weeklySchedule: this.config.weeklySchedule,
      autoEnabled: this.config.autoEnabled,
      sendPhotoCard: this.config.sendPhotoCard,
      recipients: this.config.recipients,
      pendingRegistrations: this.config.pendingRegistrations,
      alertRules: this.config.alertRules,
      quietHours: this.config.quietHours,
      inQuietHoursNow: this.isInQuietHours(),
      quietQueueCount: this.quietDigestQueue.length,
      lastSyncedAt: this.reportCache?.syncedAt || null,
      lastSentAt: this.lastSentAt,
      lastError: this.lastError,
      deltaPct: this.getYesterdayDeltaPct(),
      historyLogs: this.historyLogs.slice(0, 20),
      history7d: this.reportHistory.slice(-7),
    };
  }

  verifyWebhookSecret(headerVal) {
    if (!this.secretToken) return true;
    return String(headerVal || '').trim() === this.secretToken;
  }
}

export const zaloDailyBot = new ZaloDailyBot();
