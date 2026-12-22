import 'dotenv/config';
import http from 'http';
import express from 'express';
import cors from 'cors';
import cron from 'node-cron';
import WebSocket, { WebSocketServer } from 'ws';
import { HardwareCollector } from './collector.js';
import { OpsTelegramBot } from './telegramBot.js';
import { sendZaloByPhone, zaloBotManager } from './zaloBot.js';
import { zaloDailyBot } from './zaloDailyBot.js';
import { authManager } from './auth.js';
import { clawDb } from './db.js';
import { calendarSync } from './calendarSync.js';
import { omnichannelAI } from './omnichannelAI.js';
import { aiBrain } from './aiBrain.js';
import { videoProConfig } from './videoProConfig.js';
import { executeAgentToolCommand, generateLiveExecutiveMeeting } from './agentTools.js';
import { knowledgeBase } from './knowledgeBase.js';
import { workflowEngine } from './workflowEngine.js';
import {
  deletePresenterById,
  getPresentersDir,
  listPresenters,
  savePresenterUpload,
} from './presenterManager.js';
import {
  buildVietQrUrl,
  extractOrderCode,
  parseBankWebhookPayload,
  verifyWebhookAuth,
} from './paymentWebhook.js';
import { generateVietnameseTTSBuffer } from './ttsService.js';
import {
  isFfmpegAvailable,
  RENDERED_VIDEOS_DIR,
  renderFastVideoWithFFmpeg,
} from './videoRenderer.js';
import {
  AI_OUTPUTS_DIR,
  AI_TEMP_ROOT,
  generateAiVideoScript,
  generateAllSceneVisuals,
  generateSingleSceneVisual,
  getAiVideoCapabilities,
  getAiVideoJobProgress,
  listRecentAiVideos,
  openVideoFolderInExplorer,
  saveUploadedSceneVisual,
  setAiVideoProgressBroadcaster,
  startAiVideoRenderJob,
  startAutoCreateAiVideoJob,
} from './aiVideoPipeline.js';
import path from 'path';
import fs from 'fs';

const PORT = Number(process.env.PORT) || 4000;
const OFFICE_3D_ORIGIN = (process.env.OFFICE_3D_ORIGIN || 'http://127.0.0.1:3001').replace(/\/+$/, '');
const OFFICE_3D_WS_URL = `${OFFICE_3D_ORIGIN.replace(/^http/i, 'ws')}/ws`;
const WS_BROADCAST_MS = 3000;

const app = express();
app.set('trust proxy', 1);

function resolvePublicBaseUrl(req) {
  const configured = (process.env.PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (req) {
    const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http');
    const proto = rawProto.split(',')[0].trim() || 'http';
    const host = req.get('host');
    if (host) return `${proto}://${host}`;
  }
  return `http://localhost:${PORT}`;
}
app.use(
  cors({
    origin: true,
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  })
);
app.use(express.json({ limit: '50mb' }));
// Serve final AI-generated MP4 videos with Range + Cross-Origin headers for smooth playback across ports (5173/5174 -> 4000)
app.use(
  '/outputs',
  express.static(AI_OUTPUTS_DIR, {
    setHeaders: (res, filePath) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Accept-Ranges', 'bytes');
      if (filePath.endsWith('.mp4')) {
        res.setHeader('Content-Type', 'video/mp4');
      }
    },
  })
);

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });
const wss3DProxy = new WebSocketServer({ noServer: true });

server.on('upgrade', (req, socket, head) => {
  const pathname = String(req.url || '/').split('?')[0];
  if (pathname === '/ws') {
    wss3DProxy.handleUpgrade(req, socket, head, (clientWs) => {
      const upstream = new WebSocket(OFFICE_3D_WS_URL);
      const pendingToUpstream = [];

      upstream.on('open', () => {
        while (pendingToUpstream.length > 0 && upstream.readyState === WebSocket.OPEN) {
          upstream.send(pendingToUpstream.shift());
        }
      });

      upstream.on('message', (data, isBinary) => {
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(data, { binary: isBinary });
        }
      });

      clientWs.on('message', (data, isBinary) => {
        if (upstream.readyState === WebSocket.OPEN) {
          upstream.send(data, { binary: isBinary });
        } else if (upstream.readyState === WebSocket.CONNECTING) {
          pendingToUpstream.push(isBinary ? data : data.toString());
        }
      });

      const closeBoth = () => {
        try {
          if (clientWs.readyState === WebSocket.OPEN || clientWs.readyState === WebSocket.CONNECTING) {
            clientWs.close();
          }
        } catch {
          // ignore
        }
        try {
          if (upstream.readyState === WebSocket.OPEN || upstream.readyState === WebSocket.CONNECTING) {
            upstream.close();
          }
        } catch {
          // ignore
        }
      };

      clientWs.on('close', closeBoth);
      clientWs.on('error', closeBoth);
      upstream.on('close', closeBoth);
      upstream.on('error', closeBoth);
    });
    return;
  }

  if (pathname === '/ws-ops' || pathname === '/') {
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
    return;
  }

  socket.destroy();
});

setAiVideoProgressBroadcaster((payload) => {
  const data = JSON.stringify(payload);
  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(data);
    }
  });
});

const collector = new HardwareCollector();
const telegramBot = new OpsTelegramBot(collector);

function buildMetricsPayload() {
  const snap = collector.getSnapshot();
  return {
    type: 'OPS_METRICS',
    verdict: snap.verdict,
    onlineCount: snap.onlineCount,
    totalNodes: snap.totalNodes,
    p0Count: snap.p0Count,
    p1Count: snap.p1Count,
    nodes: snap.nodes,
    incidents: snap.incidents,
    openIncidents: snap.openIncidents,
    delta24h: snap.delta24h,
    topProcesses: snap.topProcesses,
    updatedAt: snap.updatedAt,
    timestamp: snap.timestamp,
    telegramReady: telegramBot.ready && Boolean(telegramBot.chatId),
  };
}

// REST Endpoints
app.get('/api/ops/status', (_req, res) => {
  res.json({
    ok: true,
    ...buildMetricsPayload(),
    dashboardUrl: telegramBot.dashboardUrl,
  });
});

app.get('/api/ops/history', (_req, res) => {
  res.json({
    ok: true,
    samples: collector.history.length,
    delta24h: collector.computeDelta24h(),
    history: collector.history,
  });
});

app.post('/api/ops/send-brief', async (_req, res) => {
  try {
    const result = await telegramBot.sendExecutiveBrief();
    res.json({
      ok: true,
      sent: result.sent,
      reason: result.reason,
      brief: result.brief,
      updatedAt: collector.workstation.lastSeen,
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      sent: false,
      reason: err.message || 'Lỗi tạo báo cáo',
    });
  }
});

app.post('/api/ops/resolve-incident', (req, res) => {
  const { id } = req.body || {};
  if (!id) {
    return res.status(400).json({ ok: false, reason: 'Thiếu incident id' });
  }
  const resolved = collector.resolveIncidentById(String(id));
  if (!resolved) {
    return res.status(404).json({ ok: false, reason: `Không tìm thấy sự cố ${id}` });
  }
  broadcastMetrics();
  return res.json({ ok: true, incident: resolved });
});

// Zalo QR Auto-Login & Silent Messaging Endpoints (zca-js)
app.get('/api/zalo/status', (_req, res) => {
  res.json({ ok: true, ...zaloBotManager.getStatus() });
});

app.get('/api/zalo/qr', async (req, res) => {
  try {
    const force = req.query.force === '1' || req.query.force === 'true';
    const result = await zaloBotManager.startQrLogin(force);
    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || 'Lỗi tạo mã QR Zalo' });
  }
});

app.post('/api/zalo/logout', (_req, res) => {
  res.json(zaloBotManager.logout());
});

app.post('/api/zalo/config', (req, res) => {
  const { phone, enabled, sendToSelf, autoNotifyEvents } = req.body || {};
  const result = zaloBotManager.setAutoReportConfig({ phone, enabled, sendToSelf, autoNotifyEvents });
  if (!result.ok) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/zalo/notify', async (req, res) => {
  try {
    const { category, title, body, severity, amountVnd, bypassCooldown, bypassQuietHours } = req.body || {};
    if (!body && !title) {
      return res.status(400).json({ success: false, error: 'Thiếu nội dung thông báo.' });
    }
    // Primary: route through official Zalo Bot Platform (Bot Thảo Nhyw) with Smart Alert filter, cooldowns & Quiet Hours
    const botStatus = zaloDailyBot.getStatus();
    if (botStatus.connected && botStatus.autoEnabled) {
      const smartRes = await zaloDailyBot.pushSmartAlert({
        category: category || 'system',
        title: title || 'THÔNG BÁO CLAW3D TOWER',
        body: body || '',
        severity: severity || (category === 'alert' ? 'P0' : 'INFO'),
        amountVnd: typeof amountVnd === 'number' ? amountVnd : undefined,
        bypassCooldown: Boolean(bypassCooldown),
        bypassQuietHours: Boolean(bypassQuietHours),
      });
      if (smartRes.success || smartRes.skipped || smartRes.queuedForMorning) {
        return res.json(smartRes);
      }
    }
    const result = await zaloBotManager.sendAutoNotification({
      category: category || 'system',
      title: title || 'THÔNG BÁO CLAW3D HQ',
      body: body || '',
      bypassCooldown: Boolean(bypassCooldown),
    });
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message || 'Lỗi đẩy thông báo Zalo' });
  }
});

app.post('/api/zalo/test-self', async (_req, res) => {
  try {
    const snap = collector.getSnapshot();
    const ws = snap.nodes?.[0];
    const body = [
      `🔔 TEST BOT ZALO TỰ ĐỘNG THÀNH CÔNG!`,
      `⏰ Giờ máy chủ: ${new Date().toLocaleTimeString('vi-VN')}`,
      `🖥️ Máy trạm: CPU ${ws?.cpu ?? 0}% | RAM ${ws?.ramUsedGb ?? 0}/${ws?.ramTotalGb ?? 0}GB`,
      `🏢 Trụ sở CLAW3D: 4 Tầng · 15 Phòng ban · 60 AI Agents đang vận hành.`,
      `💡 Gõ /baocao, /doanhthu, /kho hoặc /server trực tiếp trong Zalo này để Bot tự phản hồi!`,
    ].join('\n');
    const result = await zaloBotManager.sendAutoNotification({
      category: 'system',
      title: '✅ KẾT NỐI BOT THÔNG BÁO TỰ ĐỘNG',
      body,
      bypassCooldown: true,
    });
    if (!result.success) return res.status(400).json(result);
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message || 'Lỗi gửi test Zalo' });
  }
});

app.post('/api/zalo/send-by-phone', async (req, res) => {
  try {
    const { phone, message } = req.body || {};
    const result = await sendZaloByPhone(phone, message);
    if (!result.success) {
      return res.status(400).json(result);
    }
    return res.json(result);
  } catch (err) {
    return res.status(500).json({
      success: false,
      mode: 'error',
      error: err.message || 'Lỗi xử lý gửi Zalo',
    });
  }
});

// ============================================================================
// OFFICIAL ZALO BOT PLATFORM (Bot Thảo Nhyw — Token, getUpdates, sendMessage, Webhook)
// ============================================================================
app.get('/api/zalo-bot/status', (_req, res) => {
  return res.json(zaloDailyBot.getStatus());
});

app.post('/api/zalo-bot/reconnect', async (_req, res) => {
  try {
    const ok = await zaloDailyBot.startOfficialBot();
    return res.json({ ok, ...zaloDailyBot.getStatus() });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi kết nối Bot Zalo' });
  }
});

app.post('/api/zalo-bot/config', (req, res) => {
  const {
    targetChatId,
    targetPhone,
    scheduleTimes,
    scheduleEntries,
    weeklySchedule,
    autoEnabled,
    sendPhotoCard,
  } = req.body || {};
  const result = zaloDailyBot.updateConfig({
    targetChatId,
    targetPhone,
    scheduleTimes,
    scheduleEntries,
    weeklySchedule,
    autoEnabled,
    sendPhotoCard,
  });
  if (!result.ok) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/zalo-bot/alerts', (req, res) => {
  const { alertRules, quietHours } = req.body || {};
  const result = zaloDailyBot.updateAlertsConfig({ alertRules, quietHours });
  return res.json(result);
});

app.post('/api/zalo-bot/recipients', (req, res) => {
  const { action, chatId, name, role, enabled } = req.body || {};
  const result = zaloDailyBot.manageRecipient({ action, chatId, name, role, enabled });
  if (!result.ok) return res.status(400).json(result);
  return res.json(result);
});

app.get('/api/zalo-bot/preview', (req, res) => {
  const mode = String(req.query.mode || 'eod');
  const text = zaloDailyBot.buildReportByMode(mode, 'Xem trước');
  return res.json({ ok: true, mode, text });
});

app.get('/api/zalo-bot/kpi-card.png', async (_req, res) => {
  try {
    const result = await zaloDailyBot.generateKpiCardPng();
    if (!result.ok || !result.filePath) {
      return res.status(500).json({ ok: false, error: result.error || 'Không tạo được ảnh KPI Card' });
    }
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'no-store');
    return res.sendFile(result.filePath);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi tạo ảnh KPI Card' });
  }
});

app.get('/api/zalo-bot/history', (_req, res) => {
  const st = zaloDailyBot.getStatus();
  return res.json({
    ok: true,
    historyLogs: st.historyLogs,
    history7d: st.history7d,
    deltaPct: st.deltaPct,
  });
});

app.post('/api/zalo-bot/test-alert', async (req, res) => {
  try {
    const category = String(req.body?.category || 'alert');
    const result = await zaloDailyBot.pushSmartAlert({
      category,
      title: `🔔 TEST CẢNH BÁO REALTIME [${category.toUpperCase()}]`,
      body: 'Bộ lọc cảnh báo thông minh CLAW3D CORP TOWER (60 AI Agents · 4 Tầng) đang hoạt động bình thường!',
      severity: category === 'alert' ? 'P0' : 'INFO',
      bypassCooldown: true,
      bypassQuietHours: true,
    });
    if (!result.success) return res.status(400).json(result);
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi gửi test cảnh báo' });
  }
});

app.post('/api/zalo-bot/sync-report', (req, res) => {
  try {
    const result = zaloDailyBot.syncReport(req.body || {});
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi đồng bộ dữ liệu báo cáo' });
  }
});

app.post('/api/zalo-bot/send-now', async (req, res) => {
  try {
    const { targetChatId, mode, includePhoto } = req.body || {};
    const result = await zaloDailyBot.sendDailyReportNow({
      targetChatIdOverride: targetChatId,
      mode: mode || 'eod',
      includePhoto,
      reasonTag: 'Gửi ngay',
    });
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi gửi báo cáo Zalo ngay' });
  }
});

app.post('/api/zalo-bot/send-custom', async (req, res) => {
  try {
    const text = String(req.body?.text || req.body?.body || '').trim();
    const title = String(req.body?.title || '🧠 BÁO CÁO TỪ AI BRAIN CLAW3D').trim();
    if (!text) return res.status(400).json({ ok: false, error: 'Thiếu nội dung tin nhắn' });
    const result = await zaloDailyBot.pushSmartAlert({
      category: 'brief',
      title,
      body: text.slice(0, 1400),
      severity: 'INFO',
      bypassCooldown: true,
      bypassQuietHours: true,
    });
    if (!result.success) return res.status(400).json({ ok: false, ...result });
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi gửi tin nhắn tùy chỉnh qua Bot Zalo' });
  }
});

// Optional Webhook endpoint if user registers a public HTTPS URL in Zalo Bot Creator
app.post('/api/zalo-bot/webhook', async (req, res) => {
  const secret = req.headers['x-bot-api-secret-token'];
  if (!zaloDailyBot.verifyWebhookSecret(secret)) {
    return res.status(403).json({ ok: false, error: 'Invalid Secret Token' });
  }
  res.json({ ok: true });
  void zaloDailyBot.handleIncomingUpdate(req.body);
});

// ============================================================================
// RBAC AUTHENTICATION & SECURITY GATE (Chairman / Finance / Sales / Tech)
// ============================================================================
app.get('/api/auth/status', (req, res) => {
  return res.json(authManager.getStatus(req));
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const result = authManager.login(username, password);
  if (!result.ok) return res.status(401).json(result);
  return res.json(result);
});

app.get('/api/auth/users', authManager.requireRole('chairman'), (_req, res) => {
  return res.json({ ok: true, users: authManager.listUsers() });
});

app.post('/api/auth/users', authManager.requireRole('chairman'), (req, res) => {
  const result = authManager.upsertUser(req.body || {});
  if (!result.ok) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/auth/toggle-gate', authManager.requireRole('chairman'), (req, res) => {
  const result = authManager.setGateEnabled(Boolean(req.body?.enabled));
  return res.json(result);
});

// ============================================================================
// REAL 24/7 DATABASE (Supabase Postgres + Local Persistent Store), /shop, VietQR & SePay Webhook, Calendar
// ============================================================================
app.get('/api/db/status', (_req, res) => {
  return res.json({
    ok: true,
    ...clawDb.getDriverInfo(),
    bankConfig: {
      ...clawDb.getBankConfig(),
      webhookUrl: `${(process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '')}/api/payments/webhook`,
    },
  });
});

app.get('/api/db/state', (_req, res) => {
  return res.json({ ok: true, ...clawDb.getState() });
});

app.post('/api/db/sync', (req, res) => {
  try {
    const result = clawDb.mergeFrontendState(req.body || {});
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi đồng bộ Database' });
  }
});

app.post('/api/db/push-supabase', async (_req, res) => {
  const result = await clawDb.pushToSupabase();
  return res.json(result);
});

// Public Storefront (/shop) API
app.get('/api/shop/catalog', (_req, res) => {
  return res.json({ ok: true, ...clawDb.getPublicCatalog() });
});

app.post('/api/shop/orders', async (req, res) => {
  try {
    const result = clawDb.createShopOrder(req.body || {});
    if (!result.ok) return res.status(400).json(result);
    const { order } = result;
    const bank = clawDb.getBankConfig();
    const qrUrl = buildVietQrUrl({
      bankId: bank.bankId,
      accountNo: bank.accountNo,
      accountName: bank.accountName,
      amount: order.total,
      memo: order.paymentRef,
    });

    // Notify Bot Thảo Nhyw immediately about the new real /shop order
    const itemsLine = (order.items || []).map((i) => `${i.name} x${i.qty}`).join(', ');
    void zaloDailyBot.pushSmartAlert({
      category: 'order',
      title: `🛒 ĐƠN HÀNG MỚI TỪ /SHOP (${order.id})`,
      body: [
        `• Khách: ${order.customerName} (${order.customerPhone})`,
        `• Sản phẩm: ${itemsLine}`,
        `• Tổng tiền: ${Math.round(order.total).toLocaleString('vi-VN')} đ (${order.paymentMethod})`,
        `• Trạng thái: Chờ chuyển khoản (${order.paymentRef})`,
      ].join('\n'),
      amountVnd: order.total,
      bypassCooldown: true,
    });

    // Trigger Multi-Agent Workflow Engine on ORDER_CREATED & LOW_STOCK
    const publicBase = resolvePublicBaseUrl(req);
    void workflowEngine.triggerEvent('ORDER_CREATED', { order, amount: order.total }, publicBase);
    const minItemStock = Math.min(
      ...(order.items || []).map((it) => {
        const p = clawDb.data.products.find((pr) => pr.id === it.productId || pr.sku === it.sku);
        return p ? Number(p.stock) : 99;
      })
    );
    if (Number.isFinite(minItemStock) && minItemStock <= 5) {
      void workflowEngine.triggerEvent('LOW_STOCK', { order, minStock: minItemStock }, publicBase);
    }

    return res.json({
      ok: true,
      order,
      vietQr: {
        qrUrl,
        bankId: bank.bankId,
        accountNo: bank.accountNo,
        accountName: bank.accountName,
        amount: order.total,
        memo: order.paymentRef,
      },
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi tạo đơn hàng /shop' });
  }
});

app.get('/api/shop/orders/:orderId', (req, res) => {
  const order = clawDb.getOrderById(req.params.orderId);
  if (!order) return res.status(404).json({ ok: false, error: 'Không tìm thấy đơn hàng.' });
  return res.json({
    ok: true,
    order: {
      id: order.id,
      total: order.total,
      paid: order.paid,
      debt: order.debt,
      paymentStatus: order.paymentStatus || (order.debt <= 0 ? 'PAID' : 'PENDING'),
      paidAt: order.paidAt || null,
      shippingStatus: order.shippingStatus,
    },
  });
});

// VietQR Config & SePay / Casso Automatic Banking Webhook
app.get('/api/payments/config', (_req, res) => {
  const bank = clawDb.getBankConfig();
  return res.json({
    ok: true,
    bankConfig: bank,
    webhookUrl: `${(process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '')}/api/payments/webhook`,
    recentTransactions: (clawDb.data.bankTransactions || []).slice(0, 15),
  });
});

app.post('/api/payments/config', authManager.requireRole('chairman', 'finance'), (req, res) => {
  const updated = clawDb.updateBankConfig(req.body || {});
  return res.json({ ok: true, bankConfig: updated });
});

app.post('/api/payments/webhook', async (req, res) => {
  try {
    const bank = clawDb.getBankConfig();
    if (!verifyWebhookAuth(req, bank.webhookSecret)) {
      return res.status(401).json({ ok: false, error: 'Invalid webhook secret / Apikey' });
    }
    const txs = parseBankWebhookPayload(req.body || {});
    if (txs.length === 0) {
      return res.json({ ok: true, processed: 0, message: 'Không có giao dịch tiền vào cần xử lý.' });
    }

    const settled = [];
    for (const tx of txs) {
      const orderId = extractOrderCode(tx.content);
      if (!orderId) continue;
      const result = clawDb.confirmOrderPayment({
        orderId,
        amount: tx.amount,
        externalTxId: tx.externalTxId,
        gateway: tx.gateway,
        content: tx.content,
      });
      if (result.ok && !result.duplicate && result.order) {
        settled.push(result.order.id);
        void zaloDailyBot.pushSmartAlert({
          category: 'order',
          title: `💸 TIỀN VỀ NGÂN HÀNG — ĐÃ XÁC NHẬN ${result.order.id}!`,
          body: [
            `• Số tiền nhận: +${Math.round(tx.amount).toLocaleString('vi-VN')} đ (${tx.gateway})`,
            `• Khách hàng: ${result.order.customerName}`,
            `• Nội dung CK: ${tx.content}`,
            `• Trạng thái: ✅ Đã thanh toán & tự ghi sổ quỹ!`,
          ].join('\n'),
          severity: 'P1',
          bypassCooldown: true,
        });
        void workflowEngine.triggerEvent(
          'PAYMENT_CONFIRMED',
          { order: result.order, amount: tx.amount },
          resolvePublicBaseUrl(req)
        );
      }
    }
    return res.json({ ok: true, processed: txs.length, settledOrders: settled });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi xử lý webhook ngân hàng' });
  }
});

app.post('/api/payments/simulate', async (req, res) => {
  try {
    const { orderId, amount } = req.body || {};
    const targetOrder = orderId
      ? clawDb.getOrderById(orderId)
      : clawDb.data.orders.find((o) => o.debt > 0 || o.paymentStatus !== 'PAID');
    if (!targetOrder) {
      return res.status(404).json({ ok: false, error: 'Không có đơn hàng nào đang chờ thanh toán để giả lập.' });
    }
    const payAmt = Number(amount) > 0 ? Number(amount) : targetOrder.debt || targetOrder.total;
    const result = clawDb.confirmOrderPayment({
      orderId: targetOrder.id,
      amount: payAmt,
      externalTxId: `SIM-${Date.now()}`,
      gateway: 'SEPAY_TEST',
      content: `CLAW3D ${targetOrder.id} (Test Webhook)`,
    });
    if (result.ok && result.order) {
      void zaloDailyBot.pushSmartAlert({
        category: 'order',
        title: `💸 [TEST WEBHOOK] TIỀN VỀ +${Math.round(payAmt).toLocaleString('vi-VN')} đ`,
        body: `Đơn ${result.order.id} (${result.order.customerName}) đã tự động chuyển sang ĐÃ THANH TOÁN & ghi nhận Sổ quỹ!`,
        severity: 'INFO',
        bypassCooldown: true,
        bypassQuietHours: true,
      });
      void workflowEngine.triggerEvent(
        'PAYMENT_CONFIRMED',
        { order: result.order, amount: payAmt },
        resolvePublicBaseUrl(req)
      );
    }
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi giả lập thanh toán' });
  }
});

// Personal Calendar & Google Calendar ICS Sync
app.get('/api/calendar/status', (_req, res) => {
  return res.json(calendarSync.getStatus());
});

app.post('/api/calendar/ics', async (req, res) => {
  const result = await calendarSync.setIcsUrl(req.body?.icsUrl || '');
  return res.json({ ...result, status: calendarSync.getStatus() });
});

app.post('/api/calendar/sync', async (_req, res) => {
  const result = await calendarSync.syncFromIcs();
  return res.json({ ...result, status: calendarSync.getStatus() });
});

app.post('/api/calendar/events', (req, res) => {
  const { title, startTime, eventDate } = req.body || {};
  const result = calendarSync.addEvent({ title, startTime, eventDate, source: 'MANUAL' });
  if (!result.ok) return res.status(400).json(result);
  return res.json({ ...result, status: calendarSync.getStatus() });
});

app.delete('/api/calendar/events/:id', (req, res) => {
  calendarSync.removeEvent(req.params.id);
  return res.json({ ok: true, status: calendarSync.getStatus() });
});

// ============================================================================
// OMNICHANNEL AI SALES CLOSER (Facebook Messenger / Zalo OA / TikTok Shop / Web)
// & AUTO-VIDEO ZALO APPROVAL (@nocvuong06)
// ============================================================================
app.get('/api/omnichannel/webhook/:channel', (req, res) => {
  // Meta / Facebook Messenger webhook verification challenge
  const verifyToken = (process.env.FB_VERIFY_TOKEN || 'claw3d-fb-verify').trim();
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token === verifyToken) {
    return res.status(200).send(String(challenge || ''));
  }
  return res.json({ ok: true, channel: req.params.channel, status: 'ready' });
});

app.post('/api/omnichannel/webhook/:channel', async (req, res) => {
  try {
    const result = await omnichannelAI.handleInbound(req.params.channel, req.body || {});
    if (result.ok && result.order) {
      void zaloDailyBot.pushSmartAlert({
        category: 'order',
        title: `🤖 @CS AI TỰ CHỐT ĐƠN QUA ${String(result.channel).toUpperCase()} (${result.order.id})`,
        body: `• Khách: ${result.customerName}\n• Tổng: ${Math.round(result.order.total).toLocaleString('vi-VN')} đ\n• Đã gửi mã VietQR tự động cho khách!`,
        amountVnd: result.order.total,
        bypassCooldown: true,
      });
    }
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi xử lý Omnichannel AI' });
  }
});

app.post('/api/omnichannel/simulate', async (req, res) => {
  try {
    const { channel = 'facebook', customerName, customerPhone, text, autoCreateOrder } = req.body || {};
    const result = await omnichannelAI.handleInbound(channel, {
      customerName,
      customerPhone,
      text,
      autoCreateOrder,
    });
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi mô phỏng AI chốt đơn' });
  }
});

app.get('/api/omnichannel/threads', (_req, res) => {
  return res.json({ ok: true, threads: omnichannelAI.getThreads() });
});

app.post('/api/ai-video/propose-zalo', async (_req, res) => {
  try {
    const proposal = omnichannelAI.createAutoVideoProposal();
    const alertRes = await zaloDailyBot.pushSmartAlert({
      category: 'video',
      title: `🎬 @CMO XIN DUYỆT QUAY VIDEO TIKTOK (@nocvuong06)`,
      body: [
        `• Sản phẩm đề xuất (tồn kho cao): [${proposal.sku}] ${proposal.productName}`,
        `• Giá bán: ${Math.round(proposal.price).toLocaleString('vi-VN')} đ | Tồn: ${proposal.stock}`,
        `• Ý tưởng: ${proposal.topic}`,
        `👉 Nhắn "/duyetvideo" ngay trong Zalo này để AI tự dựng & xuất file .MP4!`,
      ].join('\n'),
      bypassCooldown: true,
      bypassQuietHours: true,
    });
    return res.json({ ok: true, proposal, zaloNotified: Boolean(alertRes?.success) });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi gửi đề xuất video lên Zalo' });
  }
});

// AI Video Studio Providers Status (Fal.ai Kling · Replicate · Gemini Veo · Free Zero-Key)
app.get('/api/ai-video/providers', (_req, res) => {
  return res.json({
    ok: true,
    providers: [
      { id: 'fal', name: 'Fal.ai (Kling / Wan / Luma)', ready: Boolean((process.env.FAL_KEY || '').trim()), tier: 'PRO' },
      { id: 'replicate', name: 'Replicate (Wan / MiniMax)', ready: Boolean((process.env.REPLICATE_API_TOKEN || '').trim()), tier: 'PRO' },
      { id: 'gemini', name: 'Google Gemini (Script + Veo)', ready: Boolean((process.env.GEMINI_API_KEY || '').trim()), tier: 'PRO' },
      { id: 'openai', name: 'OpenAI (GPT + DALL-E)', ready: Boolean((process.env.OPENAI_API_KEY || '').trim()), tier: 'PRO' },
      { id: 'free', name: 'Zero-Key Studio (Edge TTS + FFmpeg)', ready: true, tier: 'FREE' },
    ],
    tiktokChannel: '@nocvuong06',
    savedVideosCount: (clawDb.data.videos || []).length,
  });
});

// Vietnamese Neural TTS Endpoint (msedge-tts — Free, No API Key)
app.post('/api/tts/generate', async (req, res) => {
  try {
    const { text, voice, rate, pitch } = req.body || {};
    if (!text || !String(text).trim()) {
      return res.status(400).json({ ok: false, error: 'Thiếu nội dung text để đọc TTS.' });
    }
    const mp3Buffer = await generateVietnameseTTSBuffer(text, voice, { rate, pitch });
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', String(mp3Buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(mp3Buffer);
  } catch (err) {
    console.warn('[LabOps TTS] Error:', err.message);
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi tạo giọng đọc TTS' });
  }
});

// Ultra-Fast Server FFmpeg Video Renderer (5–10s for 2–5 min MP4 with Music + Vietnamese TTS)
app.get('/api/video/capabilities', (_req, res) => {
  res.json({
    ok: true,
    ffmpegReady: isFfmpegAvailable(),
  });
});

app.post('/api/video/render-fast', async (req, res) => {
  try {
    const result = await renderFastVideoWithFFmpeg(req.body);
    return res.json({
      ...result,
      downloadUrl: `${resolvePublicBaseUrl(req)}/api/video/download/${encodeURIComponent(result.fileName)}`,
    });
  } catch (err) {
    console.error('[LabOps VideoRenderer] Error:', err.message);
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi render video FFmpeg' });
  }
});

app.get('/api/video/download/:fileName', (req, res) => {
  const safeName = path.basename(req.params.fileName || '');
  const fullPath = path.join(RENDERED_VIDEOS_DIR, safeName);
  if (!safeName.endsWith('.mp4') || !fs.existsSync(fullPath)) {
    return res.status(404).json({ ok: false, error: 'Không tìm thấy file video.' });
  }
  res.setHeader('Content-Type', 'video/mp4');
  res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
  return res.sendFile(fullPath);
});

// ============================================================================
// END-TO-END AI VIDEO STUDIO PIPELINE (Script -> AI Images -> TTS -> .ASS -> MP4)
// ============================================================================
app.post('/api/ai-video/script', async (req, res) => {
  try {
    const result = await generateAiVideoScript(req.body);
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi sinh kịch bản AI' });
  }
});

app.post('/api/ai-video/generate-visuals', async (req, res) => {
  try {
    const { jobId, visuals } = await generateAllSceneVisuals(req.body);
    const baseUrl = resolvePublicBaseUrl(req);
    return res.json({
      ok: true,
      jobId,
      visuals: visuals.map((v) => ({
        ...v,
        imageUrl: `${baseUrl}/api/ai-video/temp/${encodeURIComponent(jobId)}/${encodeURIComponent(v.fileName)}`,
      })),
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi tạo ảnh AI cho các cảnh' });
  }
});

app.post('/api/ai-video/regenerate-visual', async (req, res) => {
  try {
    const v = await generateSingleSceneVisual(req.body);
    const baseUrl = resolvePublicBaseUrl(req);
    return res.json({
      ok: true,
      ...v,
      imageUrl: `${baseUrl}/api/ai-video/temp/${encodeURIComponent(v.jobId)}/${encodeURIComponent(v.fileName)}`,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi vẽ lại ảnh cảnh' });
  }
});

app.post('/api/ai-video/upload-visual', (req, res) => {
  try {
    const v = saveUploadedSceneVisual(req.body);
    const baseUrl = resolvePublicBaseUrl(req);
    return res.json({
      ok: true,
      ...v,
      imageUrl: `${baseUrl}/api/ai-video/temp/${encodeURIComponent(v.jobId)}/${encodeURIComponent(v.fileName)}`,
    });
  } catch (err) {
    return res.status(400).json({ ok: false, error: err.message || 'Lỗi tải ảnh lên' });
  }
});

app.post('/api/ai-video/auto-create', (req, res) => {
  try {
    const baseUrl = resolvePublicBaseUrl(req);
    const result = startAutoCreateAiVideoJob(req.body, baseUrl);
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi khởi chạy tạo Video AI tự động' });
  }
});

app.get('/api/ai-video/capabilities', (_req, res) => {
  return res.json({ ok: true, ...getAiVideoCapabilities() });
});

app.get('/api/ai-video/recent', (req, res) => {
  const baseUrl = resolvePublicBaseUrl(req);
  return res.json({
    ok: true,
    outputDir: AI_OUTPUTS_DIR,
    videos: listRecentAiVideos(baseUrl),
  });
});

app.post('/api/ai-video/open-folder', (req, res) => {
  try {
    const result = openVideoFolderInExplorer(req.body?.fileName);
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Không thể mở thư mục lưu video.' });
  }
});

app.post('/api/ai-video/render', (req, res) => {
  try {
    const baseUrl = resolvePublicBaseUrl(req);
    const result = startAiVideoRenderJob(req.body, baseUrl);
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lỗi khởi chạy render AI Video' });
  }
});

app.get('/api/ai-video/progress/:jobId', (req, res) => {
  return res.json({ ok: true, ...getAiVideoJobProgress(req.params.jobId) });
});

app.get('/api/ai-video/temp/:jobId/:file', (req, res) => {
  const safeJob = path.basename(req.params.jobId || '');
  const safeFile = path.basename(req.params.file || '');
  const fullPath = path.join(AI_TEMP_ROOT, safeJob, safeFile);
  if (!fs.existsSync(fullPath)) return res.status(404).end();
  return res.sendFile(fullPath);
});

app.get('/api/ai-video/output/:file', (req, res) => {
  const safeFile = path.basename(req.params.file || '');
  const fullPath = path.join(AI_OUTPUTS_DIR, safeFile);
  if (!safeFile.endsWith('.mp4') || !fs.existsSync(fullPath)) {
    return res.status(404).json({ ok: false, error: 'Không tìm thấy file video thành phẩm.' });
  }
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Content-Type', 'video/mp4');
  res.setHeader('Content-Disposition', `inline; filename="${safeFile}"`);
  return res.sendFile(fullPath);
});

// Forced attachment download route so browser immediately downloads .MP4 to Windows Downloads folder
app.get('/api/ai-video/download/:filename', (req, res) => {
  const safeFile = path.basename(req.params.filename || '');
  if (!safeFile || (!safeFile.endsWith('.mp4') && !safeFile.endsWith('.webm'))) {
    return res.status(400).json({ ok: false, error: 'Tên file tải về không hợp lệ.' });
  }

  let fullPath = path.join(AI_OUTPUTS_DIR, safeFile);
  if (!fs.existsSync(fullPath)) {
    const altPath = path.join(RENDERED_VIDEOS_DIR, safeFile);
    if (fs.existsSync(altPath)) fullPath = altPath;
  }

  if (!fs.existsSync(fullPath)) {
    console.warn(`[AIVideo Download] Missing file requested: ${safeFile}`);
    return res.status(404).json({ ok: false, error: `Không tìm thấy file "${safeFile}" trên máy chủ.` });
  }

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
  res.setHeader('Content-Type', safeFile.endsWith('.webm') ? 'video/webm' : 'video/mp4');
  res.setHeader('Content-Disposition', `attachment; filename="${safeFile}"`);
  return res.download(fullPath, safeFile, (err) => {
    if (err && !res.headersSent) {
      console.error(`[AIVideo Download] Error sending ${safeFile}:`, err.message);
      res.status(500).json({ ok: false, error: `Lỗi khi gửi file tải về: ${err.message}` });
    }
  });
});

function runStorageCleanup() {
  const MAX_TEMP_AGE_MS = 48 * 3600 * 1000;
  const MAX_KEEP_OUTPUTS = 30;
  const now = Date.now();
  let removedTemp = 0;
  let removedOutputs = 0;

  // 1. Prune server/temp entries older than 48h
  try {
    if (fs.existsSync(AI_TEMP_ROOT)) {
      for (const entry of fs.readdirSync(AI_TEMP_ROOT)) {
        const full = path.join(AI_TEMP_ROOT, entry);
        try {
          const stat = fs.statSync(full);
          if (now - stat.mtimeMs > MAX_TEMP_AGE_MS) {
            fs.rmSync(full, { recursive: true, force: true });
            removedTemp += 1;
          }
        } catch {
          // ignore individual cleanup errors
        }
      }
    }
  } catch {
    // ignore
  }

  // 2. Keep newest 30 video outputs across AI_OUTPUTS_DIR and RENDERED_VIDEOS_DIR
  for (const dir of [AI_OUTPUTS_DIR, RENDERED_VIDEOS_DIR]) {
    try {
      if (!fs.existsSync(dir)) continue;
      const files = fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.mp4') || f.endsWith('.webm'))
        .map((name) => {
          const full = path.join(dir, name);
          const stat = fs.statSync(full);
          return { full, mtimeMs: stat.mtimeMs };
        })
        .sort((a, b) => b.mtimeMs - a.mtimeMs);

      for (const stale of files.slice(MAX_KEEP_OUTPUTS)) {
        try {
          fs.unlinkSync(stale.full);
          removedOutputs += 1;
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore
    }
  }

  return { removedTemp, removedOutputs, ranAt: new Date().toISOString() };
}

// Human Presenter (MC) Persistent Photo Library for AI Video Studio
app.get('/api/ai-video/presenters', (req, res) => {
  const baseUrl = resolvePublicBaseUrl(req);
  return res.json({ ok: true, presenters: listPresenters(baseUrl) });
});

app.post('/api/ai-video/presenters', (req, res) => {
  try {
    const baseUrl = resolvePublicBaseUrl(req);
    const presenter = savePresenterUpload({ ...(req.body || {}), baseUrl });
    return res.json({ ok: true, presenter, presenters: listPresenters(baseUrl) });
  } catch (err) {
    return res.status(400).json({ ok: false, error: err?.message || 'Không lưu được ảnh MC.' });
  }
});

app.delete('/api/ai-video/presenters/:id', (req, res) => {
  const ok = deletePresenterById(req.params.id);
  const baseUrl = resolvePublicBaseUrl(req);
  return res.json({ ok, presenters: listPresenters(baseUrl) });
});

app.get('/api/ai-video/presenter-file/:fileName', (req, res) => {
  const safe = path.basename(req.params.fileName || '');
  const full = path.join(getPresentersDir(), safe);
  if (!safe || !fs.existsSync(full)) {
    return res.status(404).json({ ok: false, error: 'Không tìm thấy ảnh người đại diện.' });
  }
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.sendFile(full);
});

// Unified AI Brain (Auto-Connect Multi-Provider LLM Gateway + Persistent Volume Config)
app.get('/api/ai/status', (_req, res) => {
  return res.json(aiBrain.getStatus());
});

app.post('/api/ai/config', authManager.requireRole('chairman'), (req, res) => {
  const status = aiBrain.updateConfig(req.body || {});
  return res.json(status);
});

app.post('/api/ai/test', async (req, res) => {
  const result = await aiBrain.testConnection(req.body || {});
  return res.json(result);
});

app.post('/api/ai/chat', async (req, res) => {
  try {
    const result = await aiBrain.chat(req.body || {});
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Lỗi xử lý AI Brain' });
  }
});

// Pillar 1: Studio Pro (Fal Lip-Sync Key, ElevenLabs Voice Clone & Auto-Daily Video Scheduler)
app.get('/api/ai-video/pro-config', (_req, res) => {
  return res.json(videoProConfig.getPublicStatus());
});

app.post('/api/ai-video/pro-config', authManager.requireRole('chairman'), (req, res) => {
  return res.json(videoProConfig.updateConfig(req.body || {}));
});

function triggerScheduledPromoVideo(baseUrl, presenterIdOverride) {
  const products = clawDb.data.products || [];
  const topProd = [...products].sort((a, b) => Number(b.stock || 0) - Number(a.stock || 0))[0] || {
    id: 'P1',
    sku: 'CLAW-ENT',
    name: 'Gói CLAW3D Enterprise HQ (Năm)',
    price: 15000000,
    category: 'Phần mềm & AI',
  };
  const presenters = listPresenters(baseUrl);
  const mc =
    (presenterIdOverride ? presenters.find((p) => p.id === presenterIdOverride) : null) ||
    presenters[0] ||
    null;
  const company = clawDb.data.companyProfile?.name || 'CLAW3D CORP TOWER';
  const title = `Quảng bá ${topProd.name} — ${company}`;
  const job = startAutoCreateAiVideoJob(
    {
      topic: title,
      template: 'tiktok_ad',
      aspectRatio: '9:16',
      style: 'Điện ảnh 3D (UE5)',
      voice: mc?.voice || 'vi-VN-NamMinhNeural',
      speechRate: 1.05,
      musicMood: 'tech_upbeat',
      subtitleStyle: 'karaoke',
      durationTarget: 30,
      showWatermark: true,
      enableSfx: true,
      presenterId: mc?.id,
      presenterName: mc?.name,
      presenterRole: mc?.roleTitle,
      presenterLayout: 'auto_aroll_pip',
      productInfo: {
        name: topProd.name,
        price: topProd.price,
        sku: topProd.sku,
        category: topProd.category,
      },
    },
    baseUrl
  );
  const proStatus = videoProConfig.setPendingApproval({
    jobId: job.jobId,
    title,
    sku: topProd.sku,
    mcName: mc?.name || 'AI Studio',
    videoUrl: null,
    status: 'RENDERING',
    createdAt: new Date().toISOString(),
  });
  return { ok: true, jobId: job.jobId, title, proStatus };
}

app.post('/api/ai-video/pro-scheduler/run-now', authManager.requireRole('chairman', 'sales'), (req, res) => {
  try {
    const baseUrl = resolvePublicBaseUrl(req);
    const result = triggerScheduledPromoVideo(baseUrl, req.body?.presenterId);
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Không khởi chạy được video tự động.' });
  }
});

app.post('/api/ai-video/pro-scheduler/approve', authManager.requireRole('chairman'), (req, res) => {
  const result = videoProConfig.approvePending(req.body?.note || '');
  if (result.ok && result.pendingApproval) {
    void zaloDailyBot.pushSmartAlert({
      category: 'video',
      title: '✅ CHỦ TỊCH ĐÃ DUYỆT ĐĂNG VIDEO AI',
      body: `🎬 ${result.pendingApproval.title}\n🔗 ${result.pendingApproval.videoUrl || 'Sẵn sàng đăng kênh'}`,
      severity: 'INFO',
      bypassCooldown: true,
    });
  }
  return res.json(result);
});

// Pillar 2: Gemini 3 Real Tool-Calling Agents & Live Voice-to-Voice 3D Executive Meeting
app.post('/api/ai/agent-action', async (req, res) => {
  try {
    const baseUrl = resolvePublicBaseUrl(req);
    const result = await executeAgentToolCommand({
      prompt: req.body?.prompt,
      baseUrl,
      clawDb,
      zaloDailyBot,
      listPresenters,
      startAutoCreateAiVideoJob,
      buildVietQrUrl,
    });
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Lỗi thực thi tác vụ AI.' });
  }
});

app.post('/api/ai/live-meeting', async (req, res) => {
  try {
    const result = await generateLiveExecutiveMeeting({
      question: req.body?.question,
      clawDb,
    });
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Lỗi khởi tạo cuộc họp AI.' });
  }
});

// Pillar 3: Live Supabase PostgreSQL Cloud Configuration
app.post('/api/db/supabase-config', authManager.requireRole('chairman'), async (req, res) => {
  try {
    const result = await clawDb.configureSupabase(req.body || {});
    return res.status(result.ok ? 200 : 400).json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Lỗi kết nối Supabase.' });
  }
});

// Pillar 4: Public /shop AI Sales Consultant, Order Tracking & Smart Shipping Estimator
app.post('/api/shop/ai-chat', async (req, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    if (!message) return res.status(400).json({ ok: false, error: 'Tin nhắn trống.' });

    const catalog = clawDb.getPublicCatalog();
    const products = catalog.products || [];
    const prodListText = products
      .map((p) => `- [${p.sku}] ${p.name}: ${Math.round(Number(p.price)).toLocaleString('vi-VN')}đ (còn ${p.stock} · ${p.category})`)
      .join('\n');

    const rag = knowledgeBase.buildRagContext(message, 2);
    const sysPrompt = `Bạn là Trợ lý Tư vấn Bán hàng AI thân thiện của ${catalog.companyName}.
Danh mục sản phẩm thật hiện có trong kho:
${prodListText}

${rag.contextBlock ? `${rag.contextBlock}\n` : ''}Chính sách:
- Mã giảm giá đang mở: CLAW10 (giảm 10%), VIP500K (giảm 500.000đ).
- Giao hàng: Miễn phí ship cho phần mềm số và đơn từ 5.000.000đ; nội thành HN/HCM 25.000đ; toàn quốc 38.000đ.
- Thanh toán: VietQR tự động xác nhận sau 3 giây hoặc Tiền mặt COD.
Trả lời tiếng Việt tự nhiên, ngắn gọn (2–4 câu), tư vấn đúng giá/tồn kho/chính sách thật (ghi rõ [Nguồn: ...] nếu trích tài liệu) và gợi ý 1–2 sản phẩm phù hợp nhất.`;

    const aiRes = await aiBrain.chat({
      prompt: `${sysPrompt}\n\nKhách hàng hỏi: ${message}`,
      role: '@CS',
      companyName: catalog.companyName,
    });

    const lower = message.toLowerCase();
    const matchedProducts = products
      .filter(
        (p) =>
          p.stock > 0 &&
          (lower.includes(p.sku.toLowerCase()) ||
            lower.includes(p.category.toLowerCase().slice(0, 6)) ||
            p.name.toLowerCase().split(/\s+/).some((w) => w.length >= 4 && lower.includes(w)))
      )
      .slice(0, 2);

    const recommended =
      matchedProducts.length > 0 ? matchedProducts : products.filter((p) => p.stock > 0).slice(0, 2);

    return res.json({
      ok: true,
      reply: aiRes.reply,
      providerUsed: aiRes.modelUsed || aiRes.providerUsed,
      citations: rag.citations,
      recommended,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Lỗi tư vấn AI.' });
  }
});

app.get('/api/shop/track/:query', (req, res) => {
  const q = decodeURIComponent(req.params.query || '').trim();
  const matches = clawDb.trackOrders(q);
  const bank = clawDb.getBankConfig();
  return res.json({
    ok: true,
    query: q,
    orders: matches.map((o) => ({
      ...o,
      vietQr:
        Number(o.debt || 0) > 0
          ? buildVietQrUrl({ ...bank, amount: Number(o.debt || o.total), memo: o.paymentRef || o.id })
          : null,
    })),
  });
});

app.post('/api/shop/shipping-estimate', (req, res) => {
  const subtotal = Math.max(0, Number(req.body?.subtotal || 0));
  const address = String(req.body?.address || '').toLowerCase();
  const hasHardware = Boolean(req.body?.hasHardware);

  if (!hasHardware) {
    return res.json({
      ok: true,
      fee: 0,
      carrier: 'Kích hoạt số tức thời (0đ)',
      eta: 'Ngay sau khi thanh toán',
    });
  }
  if (subtotal >= 5_000_000) {
    return res.json({
      ok: true,
      fee: 0,
      carrier: 'GHN Express — Miễn phí đơn từ 5 triệu',
      eta: '1–2 ngày làm việc',
    });
  }
  const isMetro = /(hà nội|ha noi|hcm|hồ chí minh|ho chi minh|sài gòn|sai gon|đà nẵng|da nang)/i.test(address);
  return res.json({
    ok: true,
    fee: isMetro ? 25000 : 38000,
    carrier: isMetro ? 'GHN Nội thành nhanh' : 'GHTK Toàn quốc',
    eta: isMetro ? 'Trong 24 giờ' : '2–3 ngày làm việc',
  });
});

app.get('/api/mobile/alerts', (_req, res) => {
  const st = clawDb.getState();
  const recentOrders = (st.orders || []).slice(0, 6).map((o) => ({
    id: o.id,
    customerName: o.customerName,
    total: o.total,
    paid: Number(o.debt || 0) <= 0,
    source: o.source || 'SHOP',
    createdAt: o.createdAt || o.date || '',
  }));
  const lowStock = (st.products || [])
    .filter((p) => Number(p.stock) <= 5)
    .map((p) => ({ sku: p.sku, name: p.name, stock: p.stock }));
  const proSt = videoProConfig.getPublicStatus();
  return res.json({
    ok: true,
    latestOrderId: recentOrders[0]?.id || null,
    totalOrders: (st.orders || []).length,
    recentOrders,
    lowStock,
    pendingVideo: proSt.pendingApproval || null,
    serverTime: new Date().toISOString(),
  });
});

// ============================================================================
// DEEP FEATURE 1: COMPANY KNOWLEDGE BRAIN (RAG) API
// ============================================================================
app.get('/api/kb/docs', (_req, res) => {
  return res.json(knowledgeBase.listDocuments());
});

app.get('/api/kb/docs/:id', (req, res) => {
  const doc = knowledgeBase.getDocument(req.params.id);
  if (!doc) return res.status(404).json({ ok: false, error: 'Không tìm thấy tài liệu.' });
  return res.json({ ok: true, doc });
});

app.post('/api/kb/docs', authManager.requireRole('chairman', 'sales', 'tech', 'finance'), (req, res) => {
  try {
    const doc = knowledgeBase.addDocument(req.body || {});
    return res.json({ ok: true, doc, overview: knowledgeBase.listDocuments() });
  } catch (err) {
    return res.status(400).json({ ok: false, error: err?.message || 'Không lưu được tài liệu tri thức.' });
  }
});

app.delete('/api/kb/docs/:id', authManager.requireRole('chairman'), (req, res) => {
  const ok = knowledgeBase.deleteDocument(req.params.id);
  return res.json({ ok, overview: knowledgeBase.listDocuments() });
});

app.post('/api/kb/search', async (req, res) => {
  try {
    const query = String(req.body?.query || '').trim();
    const askAi = Boolean(req.body?.askAi);
    if (!query) return res.status(400).json({ ok: false, error: 'Vui lòng nhập từ khóa hoặc câu hỏi.' });

    const hits = knowledgeBase.search(query, { topK: Number(req.body?.topK) || 4, minScore: 0.45 });
    let aiAnswer = null;
    if (askAi) {
      const chatRes = await aiBrain.chat({
        role: '@CEO',
        roleTitle: 'Trợ lý Tri Thức Nội Bộ',
        companyName: clawDb.data.companyProfile?.name || 'CLAW3D CORP TOWER',
        prompt: query,
      });
      aiAnswer = {
        reply: chatRes.reply || 'Đã truy xuất tài liệu liên quan bên dưới.',
        modelUsed: chatRes.modelUsed || chatRes.providerUsed,
        citations: chatRes.citations || [],
      };
    }
    return res.json({ ok: true, query, hits, aiAnswer });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Lỗi tìm kiếm kho tri thức.' });
  }
});

// ============================================================================
// DEEP FEATURE 2: MULTI-AGENT AI WORKFLOW ENGINE (n8n-style + 3D Handoff)
// ============================================================================
app.get('/api/workflows', (_req, res) => {
  return res.json(workflowEngine.getOverview());
});

app.post('/api/workflows', authManager.requireRole('chairman', 'tech', 'sales'), (req, res) => {
  try {
    const wf = workflowEngine.createWorkflow(req.body || {});
    return res.json({ ok: true, workflow: wf, overview: workflowEngine.getOverview() });
  } catch (err) {
    return res.status(400).json({ ok: false, error: err?.message || 'Không tạo được Workflow.' });
  }
});

app.post('/api/workflows/:id/toggle', authManager.requireRole('chairman', 'tech', 'sales'), (req, res) => {
  const wf = workflowEngine.toggleWorkflow(req.params.id, req.body?.enabled);
  if (!wf) return res.status(404).json({ ok: false, error: 'Không tìm thấy Workflow.' });
  return res.json({ ok: true, workflow: wf, overview: workflowEngine.getOverview() });
});

app.delete('/api/workflows/:id', authManager.requireRole('chairman'), (req, res) => {
  const ok = workflowEngine.deleteWorkflow(req.params.id);
  return res.json({ ok, overview: workflowEngine.getOverview() });
});

app.post('/api/workflows/:id/run', async (req, res) => {
  try {
    const baseUrl = resolvePublicBaseUrl(req);
    const run = await workflowEngine.runWorkflowById(req.params.id, {
      payload: req.body?.payload || {},
      dryRun: req.body?.dryRun !== false,
      baseUrl,
    });
    return res.json({ ok: true, run, overview: workflowEngine.getOverview() });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Lỗi chạy thử Workflow.' });
  }
});

// 5-Service Live Health Check Strip
app.get('/api/system/health', async (_req, res) => {
  let engine3d = { status: 'OFFLINE', detail: 'Chưa khởi động (:3001)' };
  try {
    const r = await fetch(`${OFFICE_3D_ORIGIN}/api/players`, { signal: AbortSignal.timeout(2000) });
    if (r.ok) {
      const data = await r.json().catch(() => ({}));
      const count = Array.isArray(data.players) ? data.players.length : 0;
      engine3d = { status: 'OK', detail: `60 Agents · ${count} Multiplayer online` };
    }
  } catch {
    // offline
  }

  const zaloSt = zaloDailyBot.getStatus();
  const dbInfo = clawDb.getDriverInfo();
  const bankCfg = clawDb.data.bankConfig || {};

  let tempCount = 0;
  let outputCount = 0;
  try {
    if (fs.existsSync(AI_TEMP_ROOT)) tempCount = fs.readdirSync(AI_TEMP_ROOT).length;
    if (fs.existsSync(AI_OUTPUTS_DIR)) {
      outputCount = fs.readdirSync(AI_OUTPUTS_DIR).filter((f) => f.endsWith('.mp4') || f.endsWith('.webm')).length;
    }
  } catch {
    // ignore
  }

  return res.json({
    ok: true,
    uptimeSec: Math.round(process.uptime()),
    storage: {
      dataDir: dbInfo.dataDir,
      tempCount,
      outputCount,
    },
    services: [
      {
        id: 'web_api',
        name: 'Web & API',
        status: 'OK',
        detail: `Port :${PORT} · ${Math.max(1, Math.round(process.uptime() / 60))}p online`,
      },
      {
        id: 'engine_3d',
        name: '3D Engine :3001',
        status: engine3d.status,
        detail: engine3d.detail,
      },
      {
        id: 'zalo_bot',
        name: 'Bot Thảo Nhyw',
        status: zaloSt.connected && zaloSt.targetChatId ? 'OK' : zaloSt.tokenConfigured ? 'WARN' : 'OFFLINE',
        detail: zaloSt.connected
          ? `${zaloSt.botInfo?.displayName || 'Bot'} · ${zaloSt.mode === 'webhook' ? 'Webhook 24/7' : 'Polling'}`
          : 'Chưa kết nối token',
      },
      {
        id: 'storage',
        name: 'Persistent Storage',
        status: dbInfo.supabaseConnected || (dbInfo.dataDir && dbInfo.dataDir !== '') ? 'OK' : 'WARN',
        detail: dbInfo.supabaseConnected ? 'Supabase Cloud + Local' : `Volume ${dbInfo.dataDir}`,
      },
      {
        id: 'vietqr',
        name: 'VietQR Webhook',
        status: bankCfg.accountNo ? 'OK' : 'WARN',
        detail: bankCfg.accountNo ? `${bankCfg.bankId || 'MB'} · ${bankCfg.accountNo}` : 'Chưa điền STK',
      },
    ],
  });
});

app.post('/api/system/cleanup', authManager.requireRole('chairman'), (_req, res) => {
  const result = runStorageCleanup();
  return res.json({ ok: true, ...result });
});

// 1-Click Full Company Backup & Restore (.JSON)
app.get('/api/backup/export', authManager.requireRole('chairman'), (_req, res) => {
  const zaloSt = zaloDailyBot.getStatus();
  const payload = {
    version: '4.0',
    exportedAt: new Date().toISOString(),
    db: clawDb.data,
    zaloBot: {
      targetChatId: zaloSt.targetChatId,
      targetUserName: zaloSt.targetUserName,
      targetPhone: zaloSt.targetPhone,
      scheduleEntries: zaloSt.scheduleEntries,
      weeklySchedule: zaloSt.weeklySchedule,
      autoEnabled: zaloSt.autoEnabled,
      sendPhotoCard: zaloSt.sendPhotoCard,
      alertRules: zaloSt.alertRules,
      quietHours: zaloSt.quietHours,
      recipients: zaloSt.recipients,
    },
    calendar: calendarSync.getStatus(),
    omnichannelThreads: omnichannelAI.getThreads(),
  };
  return res.json({ ok: true, backup: payload });
});

app.post('/api/backup/restore', authManager.requireRole('chairman'), async (req, res) => {
  try {
    const body = req.body?.backup || req.body || {};
    const dbRes = await clawDb.restoreFullBackup(body);
    if (!dbRes.ok) {
      return res.status(400).json(dbRes);
    }
    if (body.zaloBot && typeof body.zaloBot === 'object') {
      zaloDailyBot.updateConfig(body.zaloBot);
    }
    return res.json({ ok: true, restoredCounts: dbRes.counts });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Lỗi khôi phục backup.' });
  }
});

// Proxy 3D Simulation HTTP endpoints (:3001) so Railway single-port works identically to local dev
app.get('/api/players', async (_req, res) => {
  try {
    const r = await fetch(`${OFFICE_3D_ORIGIN}/api/players`, { signal: AbortSignal.timeout(4000) });
    const data = await r.json();
    return res.status(r.status).json(data);
  } catch (err) {
    return res.status(503).json({ ok: false, players: [], error: `3D Engine unavailable: ${err.message}` });
  }
});

app.post('/api/remote-command', async (req, res) => {
  try {
    const r = await fetch(`${OFFICE_3D_ORIGIN}/api/remote-command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body || {}),
      signal: AbortSignal.timeout(4000),
    });
    const data = await r.json();
    return res.status(r.status).json(data);
  } catch (err) {
    return res.status(503).json({ ok: false, error: `3D Engine unavailable: ${err.message}` });
  }
});

// Serve built Vite SPA (/, /shop, /mobile) when running unified production container on Railway/Cloud
const DIST_DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../dist');
if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  app.use(express.static(DIST_DIR));
  app.get(/^(?!\/api\/|\/outputs\/|\/ws).*/, (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

function broadcastMetrics() {
  const data = JSON.stringify(buildMetricsPayload());
  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(data);
    }
  });
}

wss.on('connection', (ws) => {
  ws.send(JSON.stringify(buildMetricsPayload()));
});

async function bootstrap() {
  await clawDb.init();
  await collector.start();
  telegramBot.start();
  // Auto-restore saved Zalo QR session if server/zalo_session.json exists
  zaloBotManager.setCommandHandler(async (cmd) => {
    if (cmd === '/baocao' || cmd === '/report' || cmd === '/status') {
      return telegramBot.buildExecutiveBrief();
    }
    if (cmd === '/server' || cmd === '/ops') {
      const snap = collector.getSnapshot();
      const ws = snap.nodes?.[0];
      return [
        `🖥️ TRẠNG THÁI MÁY CHỦ THẬT (${snap.verdict})`,
        `• Online: ${snap.onlineCount}/${snap.totalNodes} nodes`,
        `• CPU: ${ws?.cpu ?? 0}% | RAM: ${ws?.ramUsedGb ?? 0}/${ws?.ramTotalGb ?? 0}GB | GPU: ${ws?.gpuTemp ?? 'N/A'}°C`,
        `• Cảnh báo P0: ${snap.p0Count} | P1: ${snap.p1Count}`,
      ].join('\n');
    }
    if (cmd === '/help' || cmd === '/lenh') {
      return [
        `🤖 DANH SÁCH LỆNH BOT ZALO CLAW3D:`,
        `• /baocao — Nhận báo cáo tổng hợp tức thì`,
        `• /server — Kiểm tra CPU / RAM / GPU máy thật`,
        `• /help — Xem hướng dẫn lệnh`,
      ].join('\n');
    }
    return null;
  });
  void zaloBotManager.restoreSavedSession();

  // Initialize Official Zalo Daily Report Bot (Bot Thảo Nhyw — Token, getUpdates polling/Webhook, Cron)
  zaloDailyBot.setHardwareProvider(() => collector.getSnapshot());
  zaloDailyBot.setCalendarHandlers({
    getToday: () => calendarSync.getTodayEvents(),
    addEvent: (ev) => calendarSync.addEvent(ev),
  });
  zaloDailyBot.setVideoApprovalHandler(async () => {
    const prop = omnichannelAI.getPendingVideoProposal() || omnichannelAI.createAutoVideoProposal();
    const baseUrl = (process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
    const job = startAutoCreateAiVideoJob(
      {
        topic: prop.topic,
        aspectRatio: prop.aspectRatio || '9:16',
        style: prop.style || 'cinematic_3d',
        voice: 'vi-VN-HoaiMyNeural',
        durationTarget: 24,
        watermarkText: '@nocvuong06',
      },
      baseUrl
    );
    omnichannelAI.clearVideoProposal();
    return { ok: true, jobId: job.jobId, topic: prop.topic };
  });
  calendarSync.setReminderCallback(async (ev, diffMins) => {
    await zaloDailyBot.pushSmartAlert({
      category: 'system',
      title: `⏰ NHẮC LỊCH TRƯỚC ${diffMins} PHÚT (${ev.startTime})`,
      body: `📅 ${ev.title}\nChúc bạn có một buổi làm việc hiệu quả!`,
      severity: 'P1',
      bypassCooldown: true,
    });
  });
  calendarSync.startWatcher();
  void zaloDailyBot.startOfficialBot();
  zaloDailyBot.rescheduleCrons();

  // Record completed AI videos to real DB & notify Bot Thảo Nhyw
  const notifiedVideoJobs = new Set();
  setAiVideoProgressBroadcaster((evt) => {
    const payload = JSON.stringify({ type: 'AI_VIDEO_PROGRESS', ...evt });
    wss.clients.forEach((client) => {
      if (client.readyState === 1) client.send(payload);
    });
    if (evt?.status === 'DONE' && evt?.fileName && !notifiedVideoJobs.has(evt.jobId)) {
      notifiedVideoJobs.add(evt.jobId);
      clawDb.recordRenderedVideo({
        jobId: evt.jobId,
        fileName: evt.fileName,
        topic: evt.topic || evt.fileName,
        downloadUrl: evt.downloadUrl || `/api/ai-video/download/${encodeURIComponent(evt.fileName)}`,
      });
      // If this finished job matches the auto-scheduled pending video, attach the final HTTPS URL for 1-click Chairman approval
      const curPro = videoProConfig.getPublicStatus();
      if (curPro.pendingApproval?.jobId === evt.jobId) {
        videoProConfig.setPendingApproval({
          ...curPro.pendingApproval,
          fileName: evt.fileName,
          videoUrl: evt.videoUrl || `/outputs/${encodeURIComponent(evt.fileName)}`,
          status: 'PENDING_APPROVAL',
        });
      }
      void zaloDailyBot.pushSmartAlert({
        category: 'video',
        title: '🎬 VIDEO AI XUẤT XONG (.MP4 — @nocvuong06)',
        body: `• File: ${evt.fileName}\n• Xem ngay: ${evt.videoUrl || 'Mở Tab 3 Marketing & AI'}\n• Sẵn sàng duyệt đăng lên TikTok / Reels / Shorts!`,
        severity: 'INFO',
      });
    }
  });

  // Bind live dependencies into Multi-Agent AI Workflow Engine (including 3D WebSocket handoff broadcaster)
  workflowEngine.bindDependencies({
    clawDb,
    zaloDailyBot,
    buildVietQrUrl,
    listPresenters,
    startAutoCreateAiVideoJob,
    broadcastWsEvent: (evt) => {
      const serialized = JSON.stringify(evt);
      wss.clients.forEach((client) => {
        if (client.readyState === 1) client.send(serialized);
      });
    },
  });

  // Pillar 1 & Deep Feature 2: Daily Auto-Video + Daily Workflow Scheduler (1-minute tick in ICT)
  let lastAutoVideoDateKey = '';
  const autoDailyVideoTimer = setInterval(() => {
    const baseUrl = resolvePublicBaseUrl(null);
    workflowEngine.tickDailySchedules(baseUrl);
    const proSt = videoProConfig.getPublicStatus();
    if (!proSt.autoDailyEnabled || !proSt.scheduleTime) return;
    const nowVn = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }));
    const hh = String(nowVn.getHours()).padStart(2, '0');
    const mm = String(nowVn.getMinutes()).padStart(2, '0');
    const dayKey = `${nowVn.getFullYear()}-${nowVn.getMonth() + 1}-${nowVn.getDate()}`;
    if (`${hh}:${mm}` === proSt.scheduleTime && lastAutoVideoDateKey !== dayKey) {
      lastAutoVideoDateKey = dayKey;
      try {
        const started = triggerScheduledPromoVideo(baseUrl);
        console.log(`[AutoVideo Scheduler] Triggered daily promo video: ${started.title} (${started.jobId})`);
      } catch (err) {
        console.warn('[AutoVideo Scheduler] Failed:', err?.message);
      }
    }
  }, 60_000);

  // Nightly 03:00 ICT Auto-Cleanup Cron (prunes server/temp > 48h & keeps newest 30 videos)
  const cleanupCron = cron.schedule(
    '0 3 * * *',
    () => {
      const res = runStorageCleanup();
      console.log(
        `[CLAW3D Cleanup 03:00] Pruned ${res.removedTemp} temp items & ${res.removedOutputs} old videos.`
      );
    },
    { timezone: 'Asia/Ho_Chi_Minh' }
  );

  // Automatic 17:00 ICT daily Zalo report (sent to self or configured phone)
  const zaloAutoCron = cron.schedule(
    '0 17 * * *',
    async () => {
      const st = zaloBotManager.getStatus();
      if (st.connected && st.autoReportEnabled) {
        console.log('[ZaloBot Cron] Sending 17:00 ICT daily report...');
        const brief = telegramBot.buildExecutiveBrief();
        await zaloBotManager.sendAutoNotification({
          category: 'system',
          title: '📊 BÁO CÁO TỔNG KẾT CUỐI NGÀY (17:00)',
          body: brief,
          bypassCooldown: true,
        });
      }
    },
    { timezone: 'Asia/Ho_Chi_Minh' }
  );

  // Periodic automatic Zalo heartbeat (every 30m / 60m if user enabled periodicMinutes)
  let lastPeriodicSentMs = Date.now();
  const periodicZaloTimer = setInterval(async () => {
    const st = zaloBotManager.getStatus();
    const mins = st.autoNotifyEvents?.periodicMinutes ?? 0;
    if (!st.connected || !st.autoReportEnabled || !mins || mins >= 1440) return;
    if (Date.now() - lastPeriodicSentMs < mins * 60_000) return;
    lastPeriodicSentMs = Date.now();
    const brief = telegramBot.buildExecutiveBrief();
    await zaloBotManager.sendAutoNotification({
      category: 'system',
      title: `⏰ BÁO CÁO ĐỊNH KỲ (${mins} PHÚT)`,
      body: brief,
      bypassCooldown: true,
    });
  }, 60_000);

  // Hardware P0 / Overheat Auto-Alert to Official Bot Thảo Nhyw + Legacy Zalo
  let lastP0Notified = 0;
  const hardwareAlertTimer = setInterval(async () => {
    const snap = collector.getSnapshot();
    const ws = snap.nodes?.[0];
    const cpuHigh = (ws?.cpu ?? 0) >= 90;
    const gpuHot = typeof ws?.gpuTemp === 'number' && ws.gpuTemp >= 85;
    const hasCritical = snap.p0Count > 0 || cpuHigh || gpuHot;

    if (hasCritical && Date.now() - lastP0Notified > 5 * 60_000) {
      lastP0Notified = Date.now();
      const openList = (snap.openIncidents || []).slice(0, 3).map((inc) => `• ${inc.title || inc.message}`).join('\n');
      const hwLine = `CPU: ${ws?.cpu ?? 0}% | RAM: ${ws?.ramUsedGb ?? 0}/${ws?.ramTotalGb ?? 0}GB | GPU: ${ws?.gpuTemp ?? 'N/A'}°C`;
      const bodyText = openList ? `${openList}\n${hwLine}` : `Phát hiện quá tải phần cứng!\n${hwLine}`;

      // Route to Official Bot Thảo Nhyw (enforces toggles, cooldown & P0 quiet-hours bypass)
      await zaloDailyBot.pushSmartAlert({
        category: 'alert',
        title: `🚨 CẢNH BÁO PHẦN CỨNG P0 (${snap.p0Count || 1} sự cố)`,
        body: bodyText,
        severity: 'P0',
      });

      const st = zaloBotManager.getStatus();
      if (st.connected && st.autoReportEnabled && st.autoNotifyEvents?.alerts) {
        await zaloBotManager.sendAutoNotification({
          category: 'alert',
          title: `🚨 CẢNH BÁO SỰ CỐ P0 (${snap.p0Count || 1} cảnh báo)`,
          body: bodyText,
        });
      }
    }
  }, 30_000);

  const broadcastTimer = setInterval(broadcastMetrics, WS_BROADCAST_MS);

  server.listen(PORT, () => {
    console.log(`[CLAW3D LABOPS] Monitoring, Zalo (zca-js) & Neural TTS live on http://localhost:${PORT}`);
    console.log(`[CLAW3D LABOPS] Status endpoint: http://localhost:${PORT}/api/ops/status`);
  });

  const shutdown = () => {
    clearInterval(broadcastTimer);
    clearInterval(periodicZaloTimer);
    clearInterval(hardwareAlertTimer);
    clearInterval(autoDailyVideoTimer);
    zaloAutoCron.stop();
    cleanupCron.stop();
    calendarSync.stopWatcher();
    zaloDailyBot.stopCrons();
    collector.stop();
    telegramBot.stop();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[CLAW3D LABOPS] Fatal startup error:', err);
  process.exit(1);
});
