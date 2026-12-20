import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Zalo, ThreadType, LoginQRCallbackEventType } from 'zca-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SESSION_FILE = path.join(__dirname, 'zalo_session.json');
const CONFIG_FILE = path.join(__dirname, 'zalo_config.json');

export function normalizeVietnamPhone(rawPhone = '') {
  const digits = String(rawPhone).replace(/[^\d]/g, '');
  if (!digits) {
    return { valid: false, localPhone: '', intlPhone: '', reason: 'Vui lòng nhập số điện thoại.' };
  }

  let localPhone = digits;
  if (digits.startsWith('84') && digits.length === 11) {
    localPhone = '0' + digits.slice(2);
  } else if (digits.startsWith('0084') && digits.length === 13) {
    localPhone = '0' + digits.slice(4);
  }

  const valid = /^0(3|5|7|8|9)\d{8}$/.test(localPhone);
  const intlPhone = valid ? '84' + localPhone.slice(1) : digits;

  return {
    valid,
    localPhone,
    intlPhone,
    reason: valid ? '' : 'Số điện thoại Việt Nam cần đủ 10 số (đầu 03, 05, 07, 08, 09).',
  };
}

const DEFAULT_CONFIG = {
  autoReportPhone: (process.env.ZALO_AUTO_REPORT_PHONE || '').trim(),
  autoReportEnabled: Boolean((process.env.ZALO_AUTO_REPORT_PHONE || '').trim()),
  sendToSelf: true, // Send directly to user's own Zalo account (Cloud/Self) when connected — zero "phone search disabled" errors!
  autoNotifyEvents: {
    orders: true, // Auto-push on new / VIP orders
    alerts: true, // Auto-push on P0 incidents / hardware overload / low stock
    videos: true, // Auto-push when AI Video Studio finishes rendering
    periodicMinutes: 60, // 0 = off, 30 = every 30m, 60 = every 1h, 1440 = daily 17:00
  },
};

function loadAutoConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
      return {
        autoReportPhone: parsed.autoReportPhone ?? DEFAULT_CONFIG.autoReportPhone,
        autoReportEnabled:
          typeof parsed.autoReportEnabled === 'boolean'
            ? parsed.autoReportEnabled
            : DEFAULT_CONFIG.autoReportEnabled,
        sendToSelf: typeof parsed.sendToSelf === 'boolean' ? parsed.sendToSelf : DEFAULT_CONFIG.sendToSelf,
        autoNotifyEvents: {
          orders:
            typeof parsed.autoNotifyEvents?.orders === 'boolean'
              ? parsed.autoNotifyEvents.orders
              : DEFAULT_CONFIG.autoNotifyEvents.orders,
          alerts:
            typeof parsed.autoNotifyEvents?.alerts === 'boolean'
              ? parsed.autoNotifyEvents.alerts
              : DEFAULT_CONFIG.autoNotifyEvents.alerts,
          videos:
            typeof parsed.autoNotifyEvents?.videos === 'boolean'
              ? parsed.autoNotifyEvents.videos
              : DEFAULT_CONFIG.autoNotifyEvents.videos,
          periodicMinutes:
            typeof parsed.autoNotifyEvents?.periodicMinutes === 'number'
              ? parsed.autoNotifyEvents.periodicMinutes
              : DEFAULT_CONFIG.autoNotifyEvents.periodicMinutes,
        },
      };
    }
  } catch {
    // ignore corrupted config
  }
  return structuredClone(DEFAULT_CONFIG);
}

function saveAutoConfig(cfg) {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[ZaloBot] Failed saving zalo_config.json:', err.message);
  }
}

class ZaloBotManager {
  constructor() {
    this.api = null;
    this.connected = false;
    this.ownId = null;
    this.userInfo = null; // { name, avatar }
    this.qrState = 'IDLE'; // IDLE | WAITING_QR | SCANNED | CONNECTED | EXPIRED | DECLINED | ERROR
    this.qrImageDataUrl = null;
    this.qrScannedBy = null;
    this.qrError = null;
    this.activeAbort = null;
    this.loginPromise = null;
    this.autoConfig = loadAutoConfig();
    this.notificationLog = []; // last 20 auto-pushed notifications
    this.lastEventSentAt = new Map(); // anti-spam cooldown per event category
    this.commandHandler = null; // optional callback for 2-way Zalo chat commands (/baocao, /server)
    this.listenerStarted = false;
  }

  setCommandHandler(fn) {
    this.commandHandler = fn;
  }

  getStatus() {
    return {
      connected: this.connected && Boolean(this.api),
      ownId: this.ownId,
      qrState: this.qrState,
      userInfo: this.userInfo,
      qrScannedBy: this.qrScannedBy,
      qrError: this.qrError,
      hasSavedSession: fs.existsSync(SESSION_FILE),
      autoReportPhone: this.autoConfig.autoReportPhone,
      autoReportEnabled: this.autoConfig.autoReportEnabled,
      sendToSelf: this.autoConfig.sendToSelf,
      autoNotifyEvents: this.autoConfig.autoNotifyEvents,
      recentLogs: this.notificationLog.slice(0, 8),
    };
  }

  _recordLog(entry) {
    this.notificationLog = [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        ...entry,
      },
      ...this.notificationLog,
    ].slice(0, 20);
  }

  setAutoReportConfig({ phone, enabled, sendToSelf, autoNotifyEvents }) {
    let nextPhone = this.autoConfig.autoReportPhone;
    if (phone !== undefined) {
      const trimmed = String(phone).trim();
      if (trimmed === '') {
        nextPhone = '';
      } else {
        const norm = normalizeVietnamPhone(trimmed);
        if (!norm.valid) {
          return { ok: false, error: 'Số điện thoại nhận thông báo không hợp lệ (cần đúng 10 số VN).' };
        }
        nextPhone = norm.localPhone;
      }
    }

    const nextSendToSelf = typeof sendToSelf === 'boolean' ? sendToSelf : this.autoConfig.sendToSelf;
    const nextEvents = {
      ...this.autoConfig.autoNotifyEvents,
      ...(autoNotifyEvents && typeof autoNotifyEvents === 'object' ? autoNotifyEvents : {}),
    };

    const nextEnabled =
      typeof enabled === 'boolean'
        ? enabled
        : this.autoConfig.autoReportEnabled || Boolean(nextPhone) || nextSendToSelf;

    this.autoConfig = {
      autoReportPhone: nextPhone,
      autoReportEnabled: nextEnabled,
      sendToSelf: nextSendToSelf,
      autoNotifyEvents: nextEvents,
    };
    saveAutoConfig(this.autoConfig);
    return { ok: true, ...this.autoConfig };
  }

  _attachSession(api, userInfo) {
    this.api = api;
    this.connected = true;
    this.qrState = 'CONNECTED';
    this.userInfo = userInfo || { name: 'Tài khoản Zalo đã kết nối', avatar: '' };
    try {
      this.ownId = typeof api.getOwnId === 'function' ? String(api.getOwnId()) : null;
    } catch {
      this.ownId = null;
    }
    this._startCommandListener();
  }

  _startCommandListener() {
    if (!this.api || !this.api.listener || this.listenerStarted) return;
    try {
      this.listenerStarted = true;
      this.api.listener.on('message', async (message) => {
        try {
          const content = typeof message?.data?.content === 'string' ? message.data.content.trim() : '';
          if (!content || content.startsWith('[CLAW3D BOT]')) return;
          if (!content.startsWith('/')) return;

          const cmd = content.split(/\s+/)[0].toLowerCase();
          const threadId = message.threadId;
          const threadType = message.type ?? ThreadType.User;
          if (!threadId) return;

          if (this.commandHandler) {
            const reply = await this.commandHandler(cmd, content);
            if (reply) {
              await this.api.sendMessage(`[CLAW3D BOT]\n${reply}`, threadId, threadType);
              this._recordLog({ kind: 'CMD', target: String(threadId), ok: true, summary: `Trả lời lệnh ${cmd}` });
            }
          }
        } catch (err) {
          console.warn('[ZaloBot Listener] Command error:', err?.message || err);
        }
      });
      this.api.listener.start();
      console.log('[ZaloBot zca-js] 2-way command listener active (/baocao, /server, /help)');
    } catch (err) {
      this.listenerStarted = false;
      console.warn('[ZaloBot zca-js] Listener unavailable (push notifications still work):', err?.message || err);
    }
  }

  async restoreSavedSession() {
    if (!fs.existsSync(SESSION_FILE)) return false;
    try {
      const saved = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf-8'));
      if (!saved?.cookie || !saved?.imei || !saved?.userAgent) return false;
      const zalo = new Zalo({ selfListen: true, logging: false });
      const api = await zalo.login({
        cookie: saved.cookie,
        imei: saved.imei,
        userAgent: saved.userAgent,
      });
      this._attachSession(api, saved.userInfo || { name: 'Zalo Session Đã Lưu', avatar: '' });
      console.log(`[ZaloBot zca-js] Auto-restored saved session (${this.userInfo.name}, ownId=${this.ownId})`);
      return true;
    } catch (err) {
      console.warn('[ZaloBot zca-js] Saved session expired or invalid:', err.message);
      this.connected = false;
      this.api = null;
      this.ownId = null;
      return false;
    }
  }

  async startQrLogin(forceNew = false) {
    if (this.connected && this.api && !forceNew) {
      return {
        ok: true,
        connected: true,
        qrState: 'CONNECTED',
        ownId: this.ownId,
        userInfo: this.userInfo,
        qrImage: null,
      };
    }

    if (this.activeAbort && forceNew) {
      try {
        this.activeAbort();
      } catch {
        // ignore
      }
      this.activeAbort = null;
      this.qrImageDataUrl = null;
      this.loginPromise = null;
    }

    if (this.qrImageDataUrl && this.qrState === 'WAITING_QR' && !forceNew) {
      return {
        ok: true,
        connected: false,
        qrState: this.qrState,
        qrImage: this.qrImageDataUrl,
        qrScannedBy: this.qrScannedBy,
      };
    }

    this.qrState = 'WAITING_QR';
    this.qrImageDataUrl = null;
    this.qrScannedBy = null;
    this.qrError = null;

    let pendingCreds = null;
    let scannedProfile = null;

    return new Promise((resolve) => {
      let resolved = false;
      const finishInit = (payload) => {
        if (resolved) return;
        resolved = true;
        resolve(payload);
      };

      const timeout = setTimeout(() => {
        finishInit({
          ok: false,
          connected: false,
          qrState: 'ERROR',
          error: 'Hết thời gian tạo mã QR Zalo (15s). Vui lòng thử lại.',
        });
      }, 15000);

      const zalo = new Zalo({ selfListen: true, logging: false });
      this.loginPromise = zalo
        .loginQR(
          {
            userAgent:
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            language: 'vi',
          },
          (event) => {
            if (event.type === LoginQRCallbackEventType.QRCodeGenerated) {
              const rawImg = event.data?.image || '';
              this.qrImageDataUrl = rawImg.startsWith('data:')
                ? rawImg
                : `data:image/png;base64,${rawImg}`;
              this.qrState = 'WAITING_QR';
              this.activeAbort = event.actions?.abort || null;
              clearTimeout(timeout);
              finishInit({
                ok: true,
                connected: false,
                qrState: 'WAITING_QR',
                qrImage: this.qrImageDataUrl,
              });
            } else if (event.type === LoginQRCallbackEventType.QRCodeScanned) {
              this.qrState = 'SCANNED';
              scannedProfile = {
                name: event.data?.display_name || 'Người dùng Zalo',
                avatar: event.data?.avatar || '',
              };
              this.qrScannedBy = scannedProfile;
              console.log(`[ZaloBot zca-js] QR scanned by ${scannedProfile.name}`);
            } else if (event.type === LoginQRCallbackEventType.GotLoginInfo) {
              pendingCreds = {
                cookie: event.data?.cookie,
                imei: event.data?.imei,
                userAgent: event.data?.userAgent,
              };
            } else if (event.type === LoginQRCallbackEventType.QRCodeExpired) {
              this.qrState = 'EXPIRED';
              this.qrImageDataUrl = null;
              this.qrError = 'Mã QR đã hết hạn. Vui lòng bấm Tạo mã QR mới.';
            } else if (event.type === LoginQRCallbackEventType.QRCodeDeclined) {
              this.qrState = 'DECLINED';
              this.qrImageDataUrl = null;
              this.qrError = 'Bạn đã từ chối đăng nhập trên điện thoại.';
            }
          }
        )
        .then((api) => {
          clearTimeout(timeout);
          this.qrImageDataUrl = null;
          this.activeAbort = null;
          this.listenerStarted = false;
          this._attachSession(api, scannedProfile || { name: 'Tài khoản Zalo đã kết nối', avatar: '' });

          // Auto-enable self-notification immediately upon first QR connect
          if (!this.autoConfig.autoReportEnabled) {
            this.autoConfig.autoReportEnabled = true;
            this.autoConfig.sendToSelf = true;
            saveAutoConfig(this.autoConfig);
          }

          if (pendingCreds) {
            try {
              fs.writeFileSync(
                SESSION_FILE,
                JSON.stringify({ ...pendingCreds, userInfo: this.userInfo, savedAt: new Date().toISOString() }, null, 2),
                'utf-8'
              );
              console.log('[ZaloBot zca-js] Session saved to server/zalo_session.json');
            } catch (err) {
              console.warn('[ZaloBot zca-js] Failed saving session:', err.message);
            }
          }

          // Welcome ping right to user's phone!
          void this.sendAutoNotification({
            category: 'system',
            title: '🤖 BOT ZALO CLAW3D ĐÃ KÍCH HOẠT!',
            body: `Xin chào ${this.userInfo.name}!\nBot đã kết nối thành công với Trụ sở CLAW3D 4 Tầng (60 AI Agents).\n\nTừ giờ máy của bạn sẽ tự động nhận thông báo:\n• 💰 Đơn hàng & Chốt deal VIP\n• 🚨 Cảnh báo sự cố P0 / Kho thấp / Server\n• 🎬 Hoàn tất xuất Video AI\n• 📊 Báo cáo định kỳ tự động\n\nGõ /baocao hoặc /server ngay trên Zalo để tra cứu bất cứ lúc nào!`,
            bypassCooldown: true,
          });

          finishInit({
            ok: true,
            connected: true,
            ownId: this.ownId,
            qrState: 'CONNECTED',
            userInfo: this.userInfo,
            qrImage: null,
          });
        })
        .catch((err) => {
          clearTimeout(timeout);
          this.qrState = 'ERROR';
          this.qrError = err?.message || 'Đăng nhập QR Zalo thất bại.';
          this.qrImageDataUrl = null;
          this.activeAbort = null;
          console.warn('[ZaloBot zca-js] QR login error:', this.qrError);
          finishInit({
            ok: false,
            connected: false,
            qrState: 'ERROR',
            error: this.qrError,
          });
        });
    });
  }

  logout() {
    if (this.activeAbort) {
      try {
        this.activeAbort();
      } catch {
        // ignore
      }
    }
    try {
      this.api?.listener?.stop?.();
    } catch {
      // ignore
    }
    this.api = null;
    this.connected = false;
    this.ownId = null;
    this.listenerStarted = false;
    this.userInfo = null;
    this.qrState = 'IDLE';
    this.qrImageDataUrl = null;
    this.qrScannedBy = null;
    this.qrError = null;
    try {
      if (fs.existsSync(SESSION_FILE)) fs.unlinkSync(SESSION_FILE);
    } catch {
      // ignore
    }
    return { ok: true };
  }

  async sendToSelf(message) {
    if (!this.connected || !this.api || !this.ownId) {
      return {
        success: false,
        mode: 'not_connected',
        error: 'Chưa kết nối Zalo QR. Hãy quét mã QR 1 lần để Bot tự gửi về máy bạn.',
      };
    }
    try {
      await this.api.sendMessage(String(message || '').trim(), this.ownId, ThreadType.User);
      this._recordLog({ kind: 'SELF', target: this.userInfo?.name || 'Máy của tôi', ok: true, summary: String(message).slice(0, 64) });
      return {
        success: true,
        mode: 'zca_self',
        displayName: this.userInfo?.name || 'Zalo của tôi',
        detail: `✅ Bot đã bắn thông báo trực tiếp về máy bạn (${this.userInfo?.name || 'Zalo'})!`,
      };
    } catch (err) {
      const errMsg = err?.message || 'Không gửi được tới tài khoản chính.';
      this._recordLog({ kind: 'SELF', target: 'Máy của tôi', ok: false, summary: errMsg });
      return {
        success: false,
        mode: 'zca_error',
        error: `Lỗi gửi tự động về máy: ${errMsg}`,
      };
    }
  }

  async sendAutoNotification({ category = 'system', title = '', body = '', bypassCooldown = false }) {
    if (!this.connected || !this.api) {
      return { success: false, skipped: true, reason: 'Zalo Bot chưa quét QR kết nối.' };
    }
    if (!bypassCooldown && !this.autoConfig.autoReportEnabled) {
      return { success: false, skipped: true, reason: 'Đang tắt chế độ tự động gửi thông báo.' };
    }

    // Check per-category toggle
    const ev = this.autoConfig.autoNotifyEvents;
    if (!bypassCooldown) {
      if (category === 'order' && !ev.orders) return { success: false, skipped: true, reason: 'Đã tắt thông báo đơn hàng.' };
      if (category === 'alert' && !ev.alerts) return { success: false, skipped: true, reason: 'Đã tắt thông báo cảnh báo.' };
      if (category === 'video' && !ev.videos) return { success: false, skipped: true, reason: 'Đã tắt thông báo video.' };
    }

    // Anti-spam cooldown (25s per category unless bypassed)
    const now = Date.now();
    const lastSent = this.lastEventSentAt.get(category) || 0;
    if (!bypassCooldown && now - lastSent < 25_000) {
      return { success: false, skipped: true, reason: 'Đang chống spam (cooldown 25s).' };
    }
    this.lastEventSentAt.set(category, now);

    const text = `[CLAW3D BOT] ${title ? `${title}\n` : ''}${body}`.trim();

    // Priority 1: If sendToSelf is enabled and no custom phone override, or fallback to ownId
    if (this.autoConfig.sendToSelf && this.ownId) {
      return this.sendToSelf(text);
    }

    // Priority 2: Configured target phone number
    if (this.autoConfig.autoReportPhone) {
      const res = await this.sendByPhone(this.autoConfig.autoReportPhone, text);
      if (res.success) return res;
      // Fallback to ownId if phone search is disabled on receiver's Zalo
      if (this.ownId) return this.sendToSelf(text);
      return res;
    }

    // Priority 3: Own Zalo account
    if (this.ownId) {
      return this.sendToSelf(text);
    }

    return { success: false, skipped: true, reason: 'Chưa có SĐT nhận hoặc tài khoản Zalo đích.' };
  }

  async sendByPhone(rawPhone, message) {
    const norm = normalizeVietnamPhone(rawPhone);
    if (!norm.valid) {
      return {
        success: false,
        mode: 'invalid',
        error: norm.reason,
        phone: norm.localPhone,
        intlPhone: norm.intlPhone,
      };
    }

    const cleanMessage = String(message || '').trim();
    const zaloUrl = `https://zalo.me/${norm.localPhone}`;

    // TIER 0 (PRIMARY): Silent Direct Send via zca-js (ZERO browser tab opened!)
    if (this.connected && this.api) {
      try {
        let user = null;
        try {
          user = await this.api.findUser(norm.localPhone);
        } catch {
          user = await this.api.findUser(norm.intlPhone);
        }

        const uid = user?.uid || user?.userId || user?.id;
        if (!uid) {
          return {
            success: false,
            mode: 'zca_not_found',
            error: `Không tìm thấy tài khoản Zalo cho số ${norm.localPhone} (hãy bật "Nhận thông báo về chính máy của tôi" nếu bạn tắt tìm kiếm qua SĐT).`,
            phone: norm.localPhone,
            intlPhone: norm.intlPhone,
            zaloUrl,
          };
        }

        await this.api.sendMessage(cleanMessage, uid, ThreadType.User);
        const displayName = user?.display_name || user?.zalo_name || norm.localPhone;
        this._recordLog({ kind: 'PHONE', target: `${displayName} (${norm.localPhone})`, ok: true, summary: cleanMessage.slice(0, 64) });
        console.log(`[ZaloBot zca-js] Sent silent message to ${displayName} (${norm.localPhone}, uid=${uid})`);
        return {
          success: true,
          mode: 'zca',
          phone: norm.localPhone,
          intlPhone: norm.intlPhone,
          uid,
          displayName,
          detail: `✅ Đã gửi ngầm thành công tới Zalo ${displayName} (${norm.localPhone})!`,
        };
      } catch (err) {
        console.error('[ZaloBot zca-js] sendByPhone error:', err?.message || err);
        this._recordLog({ kind: 'PHONE', target: norm.localPhone, ok: false, summary: err?.message || 'Lỗi gửi' });
        return {
          success: false,
          mode: 'zca_error',
          error: `Lỗi gửi qua Zalo tự động: ${err?.message || 'Phiên đăng nhập hết hạn, vui lòng quét lại QR.'}`,
          phone: norm.localPhone,
          intlPhone: norm.intlPhone,
          zaloUrl,
        };
      }
    }

    // TIER 1: Optional Webhook / Zalo OA if configured in .env
    const webhookUrl = (process.env.ZALO_WEBHOOK_URL || '').trim();
    const oaToken = (process.env.ZALO_OA_ACCESS_TOKEN || '').trim();
    if (webhookUrl) {
      try {
        const resp = await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(oaToken ? { Authorization: `Bearer ${oaToken}` } : {}),
          },
          body: JSON.stringify({
            phone: norm.localPhone,
            intlPhone: norm.intlPhone,
            message: cleanMessage,
            source: 'CLAW3D_CORP_HQ',
            sentAt: new Date().toISOString(),
          }),
        });
        if (resp.ok) {
          return {
            success: true,
            mode: 'api',
            phone: norm.localPhone,
            intlPhone: norm.intlPhone,
            zaloUrl,
            detail: `✅ Đã gửi tự động qua Zalo Webhook tới ${norm.localPhone}`,
          };
        }
      } catch (err) {
        console.warn('[ZaloBot] Webhook failed, falling back to deeplink:', err.message);
      }
    }

    // TIER 2: Fallback Deeplink ONLY when QR session is NOT connected yet
    return {
      success: true,
      mode: 'deeplink',
      phone: norm.localPhone,
      intlPhone: norm.intlPhone,
      zaloUrl,
      detail: 'Chưa kết nối Zalo QR — mở nhanh zalo.me kèm copy báo cáo.',
    };
  }
}

export const zaloBotManager = new ZaloBotManager();

export async function sendZaloByPhone(rawPhone, message) {
  return zaloBotManager.sendByPhone(rawPhone, message);
}
