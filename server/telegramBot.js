import { createRequire } from 'module';
import cron from 'node-cron';

const require = createRequire(import.meta.url);
const TelegramBot = require('node-telegram-bot-api');

const ALERT_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes per alert key

function formatSigned(val, suffix = '') {
  const num = Number(val) || 0;
  const sign = num > 0 ? '+' : '';
  return `${sign}${num}${suffix}`;
}

function normalizeCmd(text = '') {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export class OpsTelegramBot {
  constructor(collector) {
    this.collector = collector;
    this.token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    this.chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
    this.dashboardUrl = (process.env.DASHBOARD_URL || 'http://localhost:5173').trim();
    this.bot = null;
    this.cronTasks = [];
    this.alertCooldowns = new Map();
    this.ready = false;
  }

  buildExecutiveBrief() {
    const snap = this.collector.getSnapshot();
    const verdictLabel =
      snap.verdict === 'OK'
        ? 'ỔN ĐỊNH (OK)'
        : snap.verdict === 'WARNING'
        ? 'CHÚ Ý (WARNING)'
        : 'CẢNH BÁO (CRITICAL)';

    const nodeLines = snap.nodes.map((n) => {
      if (n.role === 'WORKSTATION') {
        const gpuText =
          n.gpuLoadPct !== null || n.gpuTempC !== null
            ? `${n.gpuLoadPct ?? 'N/A'}% / ${n.gpuTempC ?? 'N/A'}°C (${n.gpuName})`
            : `N/A (${n.gpuName})`;
        return (
          `• [WS] ${n.name} (${n.status})\n` +
          `  - CPU: ${n.cpuPct}% (${n.cpuCores} cores) | Jobs nặng: ${n.activeJobs}\n` +
          `  - RAM: ${n.ramUsedGB} / ${n.ramTotalGB} GB (${n.ramPct}%)\n` +
          `  - Disk: ${n.diskUsedTB} / ${n.diskTotalTB} TB (${n.diskPct}%)\n` +
          `  - GPU: ${gpuText}`
        );
      }
      const pingInfo = n.latencyMs !== null ? `${n.latencyMs} ms` : `Mất kết nối (${n.missedPings} lần)`;
      return `• [RACK] ${n.name} (${n.host}) — ${n.status} | Ping: ${pingInfo}`;
    });

    const d = snap.delta24h;
    const incidentLines =
      snap.openIncidents.length === 0
        ? ['• Không có sự cố P0/P1 nào đang mở. Hệ thống vận hành tốt.']
        : snap.openIncidents.map(
            (inc) => `• [${inc.severity}] ${inc.id} (${inc.nodeId}): ${inc.title} — ${inc.detail}`
          );

    return [
      `1. CLAW3D OPS | DAILY EXECUTIVE BRIEF — ${snap.updatedAt} ICT`,
      '',
      `2. VERDICT: ${verdictLabel}`,
      `• Node Online: ${snap.onlineCount}/${snap.totalNodes} | Sự cố mở: ${snap.p0Count} P0, ${snap.p1Count} P1`,
      '',
      '3. TÌNH TRẠNG MÁY CHỦ (WS & RACK):',
      ...nodeLines,
      '',
      '4. THAY ĐỔI 24H:',
      `• Số mẫu ghi nhận: ${d.samples} samples (${d.windowHours}h)`,
      `• CPU TB: ${d.cpuAvgPct}% (${formatSigned(d.cpuDeltaPct, '%')})`,
      `• RAM TB: ${d.ramAvgGiB} GiB (${formatSigned(d.ramDeltaGiB, ' GiB')})`,
      `• Disk: ${formatSigned(d.diskDeltaGB, ' GB')}`,
      '',
      '5. VIỆC CẦN ADMIN XỬ LÝ:',
      ...incidentLines,
      '',
      '6. TRUY VẤN NHANH:',
      '• Gõ: "bao cao 24h" | "/brief" | "chi tiet ws" | "chi tiet rack" | "xem gpu" | "xem canh bao" | "xem jobs"',
      `• Dashboard 3D: ${this.dashboardUrl}`,
    ].join('\n');
  }

  buildWsDetail() {
    const ws = this.collector.workstation;
    const gpuText =
      ws.gpuLoadPct !== null || ws.gpuTempC !== null
        ? `${ws.gpuName} — Load ${ws.gpuLoadPct ?? 'N/A'}% | Temp ${ws.gpuTempC ?? 'N/A'}°C` +
          (ws.gpuVramTotalMB ? ` | VRAM ${ws.gpuVramUsedMB}/${ws.gpuVramTotalMB} MB` : '')
        : `${ws.gpuName} (N/A)`;
    return [
      `🖥️ CHI TIẾT WORKSTATION (${ws.name})`,
      `• Trạng thái: ${ws.status} | Uptime: ${ws.uptimeHours} giờ`,
      `• CPU: ${ws.cpuPct}% — ${ws.cpuBrand} (${ws.cpuCores} luồng)`,
      `• RAM: ${ws.ramUsedGB} / ${ws.ramTotalGB} GB (${ws.ramPct}%)`,
      `• Disk: ${ws.diskUsedTB} / ${ws.diskTotalTB} TB (${ws.diskUsedGB}/${ws.diskTotalGB} GB — ${ws.diskPct}%)`,
      `• GPU: ${gpuText}`,
      `• Tiến trình: ${ws.activeJobs} jobs nặng / ${ws.totalProcesses} tổng tiến trình`,
      `• Cập nhật: ${ws.lastSeen} ICT`,
    ].join('\n');
  }

  buildRackDetail() {
    const remotes = this.collector.remoteNodes;
    if (remotes.length === 0) {
      return [
        '🗄️ CHI TIẾT CỤM MÁY PHỤ (RACK)',
        '• Hiện chưa cấu hình REMOTE_NODES trong file .env.',
        '• Ví dụ: REMOTE_NODES=[{"id":"rack-01","name":"aiotlab-rack","host":"192.168.1.100"}]',
      ].join('\n');
    }
    const lines = remotes.map((n) => {
      const pingText = n.latencyMs !== null ? `${n.latencyMs} ms` : `Timeout (${n.missedPings} lần)`;
      return `• ${n.name} (${n.host}): ${n.status} | Ping: ${pingText} | Last seen: ${n.lastSeen || 'Chưa thấy'}`;
    });
    const openRackInc = this.collector.incidents.filter(
      (i) => i.status === 'OPEN' && i.nodeId !== 'workstation'
    );
    return [
      `🗄️ CHI TIẾT CỤM MÁY PHỤ (${remotes.length} nodes)`,
      ...lines,
      '',
      openRackInc.length > 0
        ? `⚠️ Sự cố Rack đang mở (${openRackInc.length}):\n` +
          openRackInc.map((i) => `- [${i.severity}] ${i.id}: ${i.title}`).join('\n')
        : '✅ Không có sự cố Rack đang mở.',
    ].join('\n');
  }

  buildGpuDetail() {
    const ws = this.collector.workstation;
    return [
      `🎮 THÔNG SỐ GPU (${ws.name})`,
      `• Thiết bị: ${ws.gpuName} (nguồn: ${ws.gpuSource})`,
      `• GPU Load: ${ws.gpuLoadPct !== null ? `${ws.gpuLoadPct}%` : 'N/A'}`,
      `• Nhiệt độ GPU: ${ws.gpuTempC !== null ? `${ws.gpuTempC}°C` : 'N/A'}`,
      `• VRAM: ${
        ws.gpuVramTotalMB !== null
          ? `${ws.gpuVramUsedMB ?? 0} / ${ws.gpuVramTotalMB} MB`
          : 'N/A'
      }`,
    ].join('\n');
  }

  buildAlertsDetail() {
    const open = this.collector.incidents.filter((i) => i.status === 'OPEN');
    if (open.length === 0) {
      return '✅ HIỆN KHÔNG CÓ CẢNH BÁO P0/P1 NÀO ĐANG MỞ.';
    }
    return [
      `🚨 DANH SÁCH CẢNH BÁO ĐANG MỞ (${open.length})`,
      ...open.map(
        (i) => `• [${i.severity}] ${i.id} | ${i.nodeId}\n  ${i.title}\n  Chi tiết: ${i.detail} (${i.createdAt})`
      ),
    ].join('\n\n');
  }

  buildJobsDetail() {
    const procs = this.collector.topProcesses || [];
    if (procs.length === 0) {
      return '⚙️ Chưa có dữ liệu tiến trình đang chạy.';
    }
    return [
      `⚙️ TOP 5 TIẾN TRÌNH ĂN CPU / RAM CAO NHẤT (${this.collector.workstation.name})`,
      ...procs.map(
        (p, idx) =>
          `${idx + 1}. ${p.name} (PID ${p.pid}) — CPU: ${p.cpuPct}% | RAM: ${p.memPct}% (${p.memMB} MB)`
      ),
    ].join('\n');
  }

  async sendMessage(text, targetChatId = this.chatId) {
    if (!this.bot || !targetChatId) {
      return {
        sent: false,
        reason: !this.token
          ? 'Chưa cấu hình TELEGRAM_BOT_TOKEN trong file .env'
          : 'Chưa cấu hình TELEGRAM_CHAT_ID trong file .env',
      };
    }
    try {
      await this.bot.sendMessage(targetChatId, text, { disable_web_page_preview: true });
      return { sent: true, reason: 'Đã gửi thành công tới Telegram!' };
    } catch (err) {
      console.error('[LabOps Telegram] sendMessage failed:', err.message);
      return { sent: false, reason: `Lỗi gửi Telegram: ${err.message}` };
    }
  }

  async sendExecutiveBrief(targetChatId = this.chatId) {
    const brief = this.buildExecutiveBrief();
    const res = await this.sendMessage(brief, targetChatId);
    return { ...res, brief };
  }

  async handleRealtimeAlert(alert) {
    const now = Date.now();
    const lastSent = this.alertCooldowns.get(alert.key) || 0;
    if (now - lastSent < ALERT_COOLDOWN_MS) {
      return;
    }
    this.alertCooldowns.set(alert.key, now);

    const text = [
      `🔴 CẢNH BÁO KHẨN CẤP [${alert.severity}] — CLAW3D LABOPS`,
      `• Mã sự cố: ${alert.incident?.id || 'inc-auto'}`,
      `• Nội dung: ${alert.message}`,
      `• Thời gian: ${alert.incident?.updatedAt || new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })} ICT`,
      `• Dashboard 3D: ${this.dashboardUrl}`,
    ].join('\n');

    console.warn(`[LabOps P0 Alert] ${alert.message}`);
    await this.sendMessage(text);
  }

  handleIncomingCommand(rawText) {
    const cmd = normalizeCmd(rawText);
    if (cmd === '/brief' || cmd.includes('bao cao 24h') || cmd === 'brief') {
      return this.buildExecutiveBrief();
    }
    if (cmd.includes('chi tiet ws') || cmd === '/ws') {
      return this.buildWsDetail();
    }
    if (cmd.includes('chi tiet rack') || cmd === '/rack') {
      return this.buildRackDetail();
    }
    if (cmd.includes('xem gpu') || cmd === '/gpu') {
      return this.buildGpuDetail();
    }
    if (cmd.includes('xem canh bao') || cmd === '/alerts' || cmd === '/canhbao') {
      return this.buildAlertsDetail();
    }
    if (cmd.includes('xem jobs') || cmd === '/jobs') {
      return this.buildJobsDetail();
    }
    if (cmd === '/start' || cmd === '/help' || cmd === 'help') {
      return [
        '🤖 CLAW3D LABOPS AI ASSISTANT',
        'Các lệnh truy vấn nhanh:',
        '• bao cao 24h / /brief — Báo cáo tổng kết 6 mục',
        '• chi tiet ws — Thông số máy Workstation',
        '• chi tiet rack — Trạng thái ping cụm máy phụ',
        '• xem gpu — Tải và nhiệt độ GPU',
        '• xem canh bao — Danh sách sự cố P0/P1 đang mở',
        '• xem jobs — Top 5 tiến trình ăn CPU/RAM nhất',
      ].join('\n');
    }
    return null;
  }

  start() {
    // Wire realtime P0 alert listener regardless of Telegram config so logs always fire
    this.collector.onAlert((alert) => {
      this.handleRealtimeAlert(alert);
    });

    if (!this.token) {
      console.log(
        '[LabOps Telegram] TELEGRAM_BOT_TOKEN trống — chạy chế độ Standby (hãy điền token & chat_id trong .env để kích hoạt Bot).'
      );
    } else {
      try {
        this.bot = new TelegramBot(this.token, { polling: true });
        this.ready = true;
        console.log('[LabOps Telegram] Bot polling started successfully.');

        this.bot.on('polling_error', (err) => {
          console.warn('[LabOps Telegram] Polling warning:', err.message);
        });

        this.bot.on('message', async (msg) => {
          if (!msg?.text) return;
          const reply = this.handleIncomingCommand(msg.text);
          if (reply) {
            await this.sendMessage(reply, String(msg.chat.id));
          }
        });
      } catch (err) {
        console.error('[LabOps Telegram] Failed to initialize bot:', err.message);
      }
    }

    // Schedule 08:00 & 17:00 ICT daily Executive Briefs
    const morningCron = cron.schedule(
      '0 8 * * *',
      () => {
        console.log('[LabOps Cron] Triggering 08:00 ICT Executive Brief...');
        this.sendExecutiveBrief();
      },
      { timezone: 'Asia/Ho_Chi_Minh' }
    );

    const eveningCron = cron.schedule(
      '0 17 * * *',
      () => {
        console.log('[LabOps Cron] Triggering 17:00 ICT Executive Brief...');
        this.sendExecutiveBrief();
      },
      { timezone: 'Asia/Ho_Chi_Minh' }
    );

    this.cronTasks.push(morningCron, eveningCron);
    console.log('[LabOps Cron] Scheduled daily briefs at 08:00 & 17:00 (Asia/Ho_Chi_Minh).');
  }

  stop() {
    for (const t of this.cronTasks) t.stop();
    if (this.bot) {
      try {
        this.bot.stopPolling();
      } catch {
        // ignore
      }
    }
  }
}
