import fs from 'fs';
import { clawDb } from './db.js';
import { buildVietQrUrl } from './paymentWebhook.js';
import { dataFilePath } from './dataDir.js';
import { callGeminiProMultimodal, getSharedGeminiKey } from './aiBrain.js';

const THREADS_FILE = dataFilePath('claw3d_omnichannel.json');

function loadThreads() {
  try {
    if (fs.existsSync(THREADS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(THREADS_FILE, 'utf-8'));
      if (Array.isArray(parsed)) return parsed.slice(0, 80);
    }
  } catch {
    // ignore
  }
  return [];
}

function saveThreads(list) {
  try {
    fs.writeFileSync(THREADS_FILE, JSON.stringify(list.slice(0, 80), null, 2), 'utf-8');
  } catch (err) {
    console.warn('[OmnichannelAI] Failed saving claw3d_omnichannel.json:', err.message);
  }
}

function fmtVnd(n) {
  return `${Math.round(Number(n) || 0).toLocaleString('vi-VN')} đ`;
}

function matchProductsFromText(text, products) {
  const q = String(text || '').toLowerCase();
  const scored = products
    .map((p) => {
      let score = 0;
      const nameL = p.name.toLowerCase();
      const skuL = p.sku.toLowerCase();
      const catL = String(p.category || '').toLowerCase();
      if (q.includes(skuL)) score += 10;
      for (const tok of nameL.split(/\s+/).filter((t) => t.length >= 3)) {
        if (q.includes(tok)) score += 3;
      }
      if (q.includes('pos') && (skuL.includes('pos') || nameL.includes('pos'))) score += 8;
      if (q.includes('video') && (skuL.includes('vid') || nameL.includes('video'))) score += 8;
      if (q.includes('server') && (skuL.includes('node') || nameL.includes('server'))) score += 8;
      if ((q.includes('zalo') || q.includes('crm')) && skuL.includes('crm')) score += 8;
      if ((q.includes('3d') || q.includes('văn phòng') || q.includes('enterprise')) && skuL.includes('claw')) score += 6;
      if (q.includes(catL)) score += 2;
      return { product: p, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length > 0) return scored.slice(0, 3).map((s) => s.product);
  return products.filter((p) => p.stock > 0).slice(0, 3);
}

class OmnichannelAIManager {
  constructor() {
    this.threads = loadThreads();
    this.pendingVideoProposal = null;
  }

  getThreads() {
    return this.threads.slice(0, 40);
  }

  getPendingVideoProposal() {
    return this.pendingVideoProposal;
  }

  /**
   * Builds a viral TikTok @nocvuong06 video proposal from the highest-stock product in real DB.
   */
  createAutoVideoProposal() {
    const products = (clawDb.data.products || []).filter((p) => p.stock > 0);
    const topStock = [...products].sort((a, b) => b.stock - a.stock)[0] || {
      id: 'P1',
      sku: 'CLAW-ENT',
      name: 'Gói CLAW3D Enterprise HQ (Năm)',
      price: 15_000_000,
      stock: 18,
    };

    this.pendingVideoProposal = {
      id: `VID-PROP-${Date.now().toString().slice(-5)}`,
      productId: topStock.id,
      sku: topStock.sku,
      productName: topStock.name,
      price: topStock.price,
      stock: topStock.stock,
      topic: `Flash Sale ${topStock.name} (${topStock.sku}) — Tự động hóa doanh nghiệp 24/7, ưu đãi mã CLAW10 giảm 10%`,
      aspectRatio: '9:16',
      style: 'cinematic_3d',
      createdAt: new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
    };

    return this.pendingVideoProposal;
  }

  clearVideoProposal() {
    this.pendingVideoProposal = null;
  }

  /**
   * Normalizes incoming webhook payload from Facebook Messenger, Zalo OA, TikTok Shop, or Web Simulator.
   */
  extractIncomingMessage(channel, body = {}) {
    const ch = String(channel || 'web').toLowerCase();
    if (ch === 'facebook') {
      const messaging = body?.entry?.[0]?.messaging?.[0];
      if (messaging?.message?.text) {
        return {
          channel: 'Facebook',
          senderId: String(messaging.sender?.id || 'fb-user'),
          customerName: String(body?.customerName || `Khách FB #${String(messaging.sender?.id || '').slice(-4)}`),
          customerPhone: String(body?.customerPhone || ''),
          text: String(messaging.message.text).trim(),
        };
      }
    }
    if (ch === 'zalo_oa') {
      if (body?.message?.text) {
        return {
          channel: 'Zalo OA',
          senderId: String(body?.sender?.id || 'zalo-oa-user'),
          customerName: String(body?.customerName || `Khách Zalo OA #${String(body?.sender?.id || '').slice(-4)}`),
          customerPhone: String(body?.customerPhone || ''),
          text: String(body.message.text).trim(),
        };
      }
    }
    return {
      channel: ch === 'tiktok_shop' ? 'TikTok Shop' : ch === 'zalo_oa' ? 'Zalo OA' : ch === 'facebook' ? 'Facebook' : 'Web',
      senderId: String(body?.senderId || body?.customerPhone || `guest-${Date.now().toString().slice(-4)}`),
      customerName: String(body?.customerName || 'Khách hàng tiềm năng').trim(),
      customerPhone: String(body?.customerPhone || '0900000000').trim(),
      text: String(body?.text || body?.message || '').trim(),
    };
  }

  async generateSalesReply({ customerName, text, matchedProducts, createdOrder, vietQr }) {
    const shopBase = (process.env.DASHBOARD_URL || 'http://localhost:5173').replace(/\/+$/, '');
    const shopUrl = `${shopBase}/shop`;

    if (createdOrder && vietQr) {
      return [
        `Dạ em cảm ơn anh/chị ${customerName}! Em đã lên đơn ${createdOrder.id} thành công:`,
        `• Sản phẩm: ${createdOrder.items.map((i) => `${i.name} x${i.qty}`).join(', ')}`,
        `• Tổng thanh toán: ${fmtVnd(createdOrder.total)} (đã áp ưu đãi nếu có)`,
        `• Chuyển khoản VietQR: ${vietQr.bankId} ${vietQr.accountNo} (${vietQr.accountName})`,
        `• Nội dung CK: ${vietQr.memo}`,
        `• Mã QR thanh toán nhanh: ${vietQr.qrUrl}`,
        `Ngay khi chuyển khoản, hệ thống sẽ tự động xác nhận trong 3 giây ạ!`,
      ].join('\n');
    }

    const geminiKey = getSharedGeminiKey();
    if (geminiKey) {
      try {
        const catalogSummary = matchedProducts
          .map((p) => `[${p.sku}] ${p.name}: ${fmtVnd(p.price)} (còn ${p.stock})`)
          .join('; ');
        const gemRes = await callGeminiProMultimodal({
          parts: [
            {
              text:
                `Bạn là @CS chuyên viên tư vấn bán hàng của CLAW3D CORP TOWER. Trả lời khách "${customerName}" thật thân thiện, ngắn gọn (<= 5 dòng tiếng Việt), báo đúng giá & tồn kho sau: ${catalogSummary}. ` +
                `Nhắc khách có mã CLAW10 giảm 10% và đặt nhanh tại ${shopUrl}. Tin nhắn khách: "${text}"`,
            },
          ],
          responseMimeType: '',
          maxOutputTokens: 512,
        });
        if (gemRes?.text) return gemRes.text;
      } catch {
        // fallback below
      }
    }

    const prodLines = matchedProducts.map(
      (p) => `• [${p.sku}] ${p.name}: ${fmtVnd(p.price)} (Sẵn kho: ${p.stock})`
    );
    return [
      `Chào anh/chị ${customerName} 👋 Em là @CS từ CLAW3D CORP TOWER!`,
      'Sản phẩm phù hợp đang sẵn kho tại công ty:',
      ...prodLines,
      `🎁 Nhập mã CLAW10 giảm ngay 10% khi đặt tại: ${shopUrl}`,
      `👉 Anh/chị nhắn "Chốt đơn + SĐT" để em tạo mã VietQR thanh toán tự động ngay nhé!`,
    ].join('\n');
  }

  async handleInbound(channel, body = {}) {
    const incoming = this.extractIncomingMessage(channel, body);
    if (!incoming.text) {
      return { ok: false, error: 'Thiếu nội dung tin nhắn khách hàng.' };
    }

    const products = clawDb.data.products || [];
    const matchedProducts = matchProductsFromText(incoming.text, products);
    const lower = incoming.text.toLowerCase();
    const wantsToBuy =
      lower.includes('chốt') ||
      lower.includes('chot don') ||
      lower.includes('chot ') ||
      lower.includes('đặt hàng') ||
      lower.includes('dat hang') ||
      lower.includes('mua ngay') ||
      lower.includes('lên đơn') ||
      lower.includes('len don') ||
      lower.includes('lấy 1') ||
      Boolean(body?.autoCreateOrder);

    let createdOrder = null;
    let vietQr = null;

    if (wantsToBuy && matchedProducts[0] && matchedProducts[0].stock > 0) {
      const orderRes = clawDb.createShopOrder({
        customerName: incoming.customerName,
        customerPhone: incoming.customerPhone || '0900000000',
        customerAddress: `Đơn chốt tự động qua ${incoming.channel}`,
        items: [{ productId: matchedProducts[0].id, sku: matchedProducts[0].sku, qty: 1 }],
        voucherCode: lower.includes('claw10') ? 'CLAW10' : undefined,
        paymentMethod: 'Chuyển khoản',
      });
      if (orderRes.ok) {
        createdOrder = orderRes.order;
        const bank = clawDb.getBankConfig();
        vietQr = {
          qrUrl: buildVietQrUrl({
            bankId: bank.bankId,
            accountNo: bank.accountNo,
            accountName: bank.accountName,
            amount: createdOrder.total,
            memo: createdOrder.paymentRef,
          }),
          bankId: bank.bankId,
          accountNo: bank.accountNo,
          accountName: bank.accountName,
          amount: createdOrder.total,
          memo: createdOrder.paymentRef,
        };
      }
    }

    const replyText = await this.generateSalesReply({
      customerName: incoming.customerName,
      text: incoming.text,
      matchedProducts,
      createdOrder,
      vietQr,
    });

    const nowTime = new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    });

    const threadId = `${incoming.channel}:${incoming.senderId}`;
    let thread = this.threads.find((t) => t.id === threadId);
    if (!thread) {
      thread = {
        id: threadId,
        channel: incoming.channel,
        customerName: incoming.customerName,
        customerPhone: incoming.customerPhone,
        status: createdOrder ? 'Đã chốt' : 'Đang tư vấn',
        lastOrderId: createdOrder?.id || null,
        messages: [],
        updatedAt: nowTime,
      };
      this.threads.unshift(thread);
    }
    thread.messages.push(
      { sender: 'Khách', text: incoming.text, time: nowTime },
      { sender: '@CS AI', text: replyText, time: nowTime }
    );
    thread.messages = thread.messages.slice(-20);
    thread.updatedAt = nowTime;
    if (createdOrder) {
      thread.status = 'Đã chốt';
      thread.lastOrderId = createdOrder.id;
    }
    saveThreads(this.threads);

    return {
      ok: true,
      channel: incoming.channel,
      customerName: incoming.customerName,
      replyText,
      matchedProducts: matchedProducts.map((p) => ({ sku: p.sku, name: p.name, price: p.price, stock: p.stock })),
      order: createdOrder,
      vietQr,
      thread,
    };
  }
}

export const omnichannelAI = new OmnichannelAIManager();
