/**
 * VietQR Generator + SePay / Casso Automatic Banking Webhook Handler
 * - Generates official img.vietqr.io QR URLs with exact amount & transfer memo (`CLAW3D ORD-XXXX`)
 * - Parses SePay and Casso webhook payloads, extracts `ORD-XXXX`, auto-settles order & notifies Bot Thảo Nhyw
 */

export function buildVietQrUrl({ bankId, accountNo, accountName, amount, memo }) {
  const bank = encodeURIComponent(String(bankId || 'MB').trim().toUpperCase());
  const acc = encodeURIComponent(String(accountNo || '0798431026').trim());
  const amt = Math.max(0, Math.round(Number(amount) || 0));
  const addInfo = encodeURIComponent(String(memo || 'CLAW3D').trim());
  const accName = encodeURIComponent(String(accountName || 'CLAW3D CORP HQ').trim());
  return `https://img.vietqr.io/image/${bank}-${acc}-compact2.png?amount=${amt}&addInfo=${addInfo}&accountName=${accName}`;
}

export function extractOrderCode(text) {
  const raw = String(text || '').toUpperCase();
  const match = raw.match(/ORD[-_\s]?(\d{3,6})/);
  if (!match) return null;
  return `ORD-${match[1]}`;
}

/**
 * Normalizes incoming webhook payloads from SePay, Casso, or manual simulator
 * into a standard list of credit transactions: [{ externalTxId, amount, content, gateway }]
 */
export function parseBankWebhookPayload(body = {}) {
  // 1. Casso format: { error: 0, data: [{ id, amount, description, ... }] }
  if (Array.isArray(body?.data)) {
    return body.data
      .filter((tx) => Number(tx?.amount) > 0)
      .map((tx) => ({
        externalTxId: String(tx.id || tx.tid || `CASSO-${Date.now()}`),
        amount: Number(tx.amount) || 0,
        content: String(tx.description || tx.content || ''),
        gateway: 'CASSO',
      }));
  }

  // 2. SePay format: { id, gateway, transferType: 'in', transferAmount, content, referenceCode }
  const transferType = String(body?.transferType || 'in').toLowerCase();
  const amount = Number(body?.transferAmount ?? body?.amount ?? 0);
  if (transferType === 'in' && amount > 0) {
    return [
      {
        externalTxId: String(body.id || body.referenceCode || `SEPAY-${Date.now()}`),
        amount,
        content: String(body.content || body.description || body.code || ''),
        gateway: String(body.gateway || 'SEPAY').toUpperCase(),
      },
    ];
  }

  return [];
}

export function verifyWebhookAuth(req, expectedSecret) {
  const secret = String(expectedSecret || '').trim();
  if (!secret) return true;

  const authHeader = String(req.headers['authorization'] || '').trim();
  const secureToken = String(req.headers['secure-token'] || req.headers['x-webhook-secret'] || '').trim();
  const querySecret = String(req.query?.secret || '').trim();

  // SePay sends: Authorization: Apikey <SECRET>
  if (authHeader.toLowerCase().startsWith('apikey ')) {
    return authHeader.slice(7).trim() === secret;
  }
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim() === secret;
  }
  if (secureToken && secureToken === secret) return true;
  if (querySecret && querySecret === secret) return true;
  return false;
}
