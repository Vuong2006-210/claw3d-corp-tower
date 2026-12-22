import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { resolveDataDir } from './dataDir.js';

const RAG_DIR = path.join(resolveDataDir(), 'rag_kb');
const RAG_INDEX_FILE = path.join(RAG_DIR, 'knowledge_base.json');

if (!fs.existsSync(RAG_DIR)) {
  fs.mkdirSync(RAG_DIR, { recursive: true });
}

const VI_STOPWORDS = new Set([
  'và', 'của', 'cho', 'các', 'là', 'có', 'được', 'trong', 'với', 'này', 'đó', 'một', 'những', 'khi',
  'tại', 'từ', 'đến', 'về', 'theo', 'như', 'hay', 'hoặc', 'nếu', 'thì', 'để', 'bằng', 'trên', 'dưới',
  'the', 'and', 'for', 'with', 'this', 'that', 'from', 'are', 'was', 'were', 'not', 'but', 'you',
]);

function stripDiacritics(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function tokenize(text) {
  const clean = stripDiacritics(text).replace(/[^a-z0-9]+/g, ' ').trim();
  if (!clean) return [];
  return clean
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !VI_STOPWORDS.has(w));
}

function buildBigrams(tokens) {
  const out = [];
  for (let i = 0; i < tokens.length - 1; i++) {
    out.push(`${tokens[i]}_${tokens[i + 1]}`);
  }
  return out;
}

/**
 * Splits a document into overlapping semantic chunks (paragraphs/lines preserved, ~420-620 chars each)
 */
function splitIntoChunks(text, maxChars = 560, overlapChars = 90) {
  const normalized = String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!normalized) return [];

  const paragraphs = normalized.split(/\n\n+/);
  const chunks = [];
  let buf = '';

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    if ((buf + '\n\n' + trimmed).trim().length <= maxChars) {
      buf = buf ? `${buf}\n\n${trimmed}` : trimmed;
    } else {
      if (buf) chunks.push(buf);
      if (trimmed.length <= maxChars) {
        buf = trimmed;
      } else {
        // Hard-wrap long single paragraph with clean word boundary & overlap
        let start = 0;
        while (start < trimmed.length) {
          let end = Math.min(trimmed.length, start + maxChars);
          if (end < trimmed.length) {
            const spaceIdx = trimmed.lastIndexOf(' ', end);
            if (spaceIdx > start + 200) end = spaceIdx;
          }
          chunks.push(trimmed.slice(start, end).trim());
          if (end >= trimmed.length) break;
          start = Math.max(0, end - overlapChars);
        }
        buf = '';
      }
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

/**
 * Pure-Node lightweight PDF text extractor (handles uncompressed & FlateDecode PDF streams without native binaries)
 */
export function extractTextFromPdfBuffer(buf) {
  const latin = buf.toString('latin1');
  const pieces = [];

  const extractPdfLiterals = (str) => {
    const matches = str.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g);
    for (const m of matches) {
      const unesc = m[1]
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, ' ')
        .replace(/\\t/g, ' ')
        .replace(/\\\(/g, '(')
        .replace(/\\\)/g, ')')
        .replace(/\\\\/g, '\\');
      if (unesc.trim()) pieces.push(unesc);
    }
    const arrayMatches = str.matchAll(/\[([\s\S]*?)\]\s*TJ/g);
    for (const am of arrayMatches) {
      const inner = am[1].matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g);
      let line = '';
      for (const im of inner) {
        line += im[1].replace(/\\\(/g, '(').replace(/\\\)/g, ')').replace(/\\\\/g, '\\');
      }
      if (line.trim()) pieces.push(line);
    }
  };

  // 1. Direct uncompressed streams
  extractPdfLiterals(latin);

  // 2. FlateDecode compressed streams
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match;
  let streamLimit = 0;
  while ((match = streamRegex.exec(latin)) !== null && streamLimit < 120) {
    streamLimit++;
    try {
      const rawBytes = Buffer.from(match[1], 'latin1');
      const inflated = zlib.inflateSync(rawBytes).toString('utf-8');
      extractPdfLiterals(inflated);
    } catch {
      // not zlib stream or encrypted stream — skip safely
    }
  }

  return pieces.join(' ').replace(/\s{2,}/g, ' ').trim();
}

const DEFAULT_SEED_DOCS = [
  {
    id: 'KB-PRICING-2026',
    title: 'BangGia_ChietKhau_CLAW3D_2026.md',
    category: 'Bảng giá & Chiết khấu',
    tags: ['giá', 'chiết khấu', 'voucher', 'b2b', 'enterprise'],
    content: `# BẢNG GIÁ & CHÍNH SÁCH CHIẾT KHẤU CHÍNH THỨC 2026 — CLAW3D CORP TOWER

1. Gói Phần Mềm Chủ Lực:
- [CLAW-ENT] Gói CLAW3D Enterprise HQ (Năm): 15.000.000 VNĐ/năm. Bao gồm Tòa nhà 3D 4 tầng, 60 AI Agents tự chủ, Business OS 6 phân hệ, Bot Zalo 24/7 và AI Video Studio.
- [AI-AGENT-5] Gói Mở rộng 5 AI Agents: 4.500.000 VNĐ.
- [VID-PRO] AI Video Studio Pro License: 5.900.000 VNĐ/năm (hỗ trợ MC Talking Head & xuất MP4 30 FPS).
- [BOT-CS247] Hệ thống Chatbot CSKH 24/7: 3.800.000 VNĐ.

2. Chính Sách Mã Giảm Giá & Chiết Khấu B2B:
- Mã CLAW10: Giảm trực tiếp 10% cho mọi đơn đặt qua /shop hoặc POS.
- Mã VIP500K: Giảm ngay 500.000 VNĐ cho đơn hàng đầu tiên.
- Hợp đồng B2B từ 30.000.000 VNĐ trở lên: Chiết khấu thêm 12% + tặng gói Triển khai & Training trị giá 8.000.000 VNĐ.
- Thanh toán cọc hợp đồng B2B: Cọc 50% qua VietQR (MB Bank) để kích hoạt triển khai ngay trong 2 giờ, 50% còn lại thanh toán sau khi nghiệm thu.`,
    createdAt: '2026-12-20T09:00:00.000Z',
  },
  {
    id: 'KB-WARRANTY-2026',
    title: 'ChinhSach_BaoHanh_VanChuyen_2026.md',
    category: 'Bảo hành & Giao vận',
    tags: ['bảo hành', 'đổi trả', 'ship', 'giao hàng', 'pos', 'server'],
    content: `# CHÍNH SÁCH BẢO HÀNH, ĐỔI TRẢ & GIAO VẬN CLAW3D

1. Bảo Hành Phần Cứng (Thiết bị POS 3D, Màn hình LED 4K, Server Rack Mini ClawNode X1):
- Bảo hành chính hãng 24 tháng (1 đổi 1 trong 30 ngày đầu nếu có lỗi từ nhà sản xuất).
- Hỗ trợ kỹ thuật từ xa 24/7 bởi đội ngũ @CTO & @CloudArch trong vòng 15 phút từ khi báo lỗi.
- Miễn phí vệ sinh & nâng cấp firmware định kỳ 6 tháng/lần.

2. Bảo Hành & SLA Phần Mềm Cloud:
- Cam kết Uptime 99.95% trên hạ tầng Cloud 24/7 + sao lưu dữ liệu tự động mỗi ngày lúc 03:00 sáng.

3. Phí Giao Hàng & Thời Gian Giao Nhận:
- Phần mềm & License số: Kích hoạt tức thời (0 VNĐ phí ship) ngay sau khi VietQR báo tiền về.
- Thiết bị phần cứng: Miễn phí vận chuyển toàn quốc cho đơn từ 5.000.000 VNĐ. Dưới 5 triệu: Nội thành Hà Nội / TP.HCM / Đà Nẵng 25.000 VNĐ (giao trong 24h), liên tỉnh 38.000 VNĐ (2–3 ngày qua GHN/GHTK).`,
    createdAt: '2026-12-20T09:05:00.000Z',
  },
  {
    id: 'KB-SOP-VIP-2026',
    title: 'QuyTrinh_SOP_ChotDon_VIP.md',
    category: 'Quy trình SOP',
    tags: ['sop', 'quy trình', 'vip', 'hợp đồng', 'pháp lý', 'công nợ'],
    content: `# QUY TRÌNH VẬN HÀNH CHUẨN (SOP) XỬ LÝ ĐƠN HÀNG VIP > 10 TRIỆU

Bước 1 (@Warehouse — Giữ kho): Ngay khi đơn hàng > 10.000.000 VNĐ phát sinh từ /shop hoặc POS, Thủ kho tự động kiểm tra tồn kho thực tế và khóa giữ hàng trong 24 giờ.
Bước 2 (@Legal — Hợp đồng & Hóa đơn): Soạn thảo nhanh bản tóm tắt hợp đồng điện tử, điều khoản bảo hành 24 tháng và hóa đơn VAT 8% gửi khách hàng.
Bước 3 (@CFO — VietQR & Đối soát): Tạo mã VietQR chính xác theo mã đơn (CLAW3D ORD-xxxx), theo dõi tự động qua Webhook SePay/Casso. Khi tiền về lập tức ghi Sổ Quỹ và gạch nợ.
Bước 4 (@CS & @Sales_B2B — Chăm sóc VIP): Nhắn xác nhận qua Zalo trong 5 phút và phân công chuyên viên hỗ trợ triển khai riêng trong 7 ngày đầu.`,
    createdAt: '2026-12-20T09:10:00.000Z',
  },
];

function buildChunksForDoc(doc) {
  const parts = splitIntoChunks(doc.content);
  return parts.map((text, idx) => {
    const tokens = tokenize(`${doc.title} ${doc.category} ${(doc.tags || []).join(' ')} ${text}`);
    const tf = {};
    for (const tok of tokens) tf[tok] = (tf[tok] || 0) + 1;
    const bigrams = buildBigrams(tokens);
    for (const bg of bigrams) tf[bg] = (tf[bg] || 0) + 1.4;
    return {
      chunkId: `${doc.id}#c${idx + 1}`,
      docId: doc.id,
      docTitle: doc.title,
      category: doc.category,
      chunkIndex: idx + 1,
      text,
      tokenCount: Math.max(1, tokens.length),
      tf,
    };
  });
}

class KnowledgeBaseManager {
  constructor() {
    this.docs = [];
    this.chunks = [];
    this.df = {};
    this.avgDocLen = 60;
    this.queryStats = { totalSearches: 0, totalHits: 0, lastQueryAt: null };
    this._load();
  }

  _load() {
    try {
      if (fs.existsSync(RAG_INDEX_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(RAG_INDEX_FILE, 'utf-8'));
        if (Array.isArray(parsed?.docs) && parsed.docs.length > 0) {
          this.docs = parsed.docs;
          this._rebuildIndex();
          return;
        }
      }
    } catch (err) {
      console.warn('[RAG_KB] Failed reading knowledge_base.json, reseeding:', err.message);
    }
    this.docs = DEFAULT_SEED_DOCS.map((d) => ({ ...d, sizeBytes: Buffer.byteLength(d.content, 'utf-8') }));
    this._rebuildIndex();
    this._save();
  }

  _save() {
    try {
      fs.writeFileSync(
        RAG_INDEX_FILE,
        JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), docs: this.docs }, null, 2),
        'utf-8'
      );
    } catch (err) {
      console.warn('[RAG_KB] Save failed:', err.message);
    }
  }

  _rebuildIndex() {
    this.chunks = [];
    this.df = {};
    let totalLen = 0;

    for (const doc of this.docs) {
      const docChunks = buildChunksForDoc(doc);
      doc.chunkCount = docChunks.length;
      for (const ch of docChunks) {
        this.chunks.push(ch);
        totalLen += ch.tokenCount;
        for (const term of Object.keys(ch.tf)) {
          this.df[term] = (this.df[term] || 0) + 1;
        }
      }
    }
    this.avgDocLen = this.chunks.length > 0 ? totalLen / this.chunks.length : 60;
  }

  listDocuments() {
    return {
      ok: true,
      storageDir: RAG_DIR,
      totalDocs: this.docs.length,
      totalChunks: this.chunks.length,
      queryStats: this.queryStats,
      docs: this.docs.map((d) => ({
        id: d.id,
        title: d.title,
        category: d.category,
        tags: d.tags || [],
        chunkCount: d.chunkCount || 1,
        sizeBytes: d.sizeBytes || Buffer.byteLength(d.content || '', 'utf-8'),
        preview: String(d.content || '').slice(0, 180),
        createdAt: d.createdAt,
      })),
    };
  }

  getDocument(id) {
    return this.docs.find((d) => d.id === id) || null;
  }

  addDocument({ title, category = 'Tài liệu nội bộ', tags = [], content = '', fileBase64 = '', fileName = '' }) {
    let resolvedText = String(content || '').trim();
    const resolvedTitle = String(title || fileName || `TaiLieu_${Date.now().toString(36)}.txt`).trim().slice(0, 120);

    if (!resolvedText && fileBase64) {
      const rawB64 = String(fileBase64).includes(',') ? String(fileBase64).split(',').pop() : String(fileBase64);
      const buf = Buffer.from(rawB64 || '', 'base64');
      if (resolvedTitle.toLowerCase().endsWith('.pdf')) {
        resolvedText = extractTextFromPdfBuffer(buf);
        if (!resolvedText || resolvedText.length < 20) {
          throw new Error(
            'Không trích xuất được chữ từ PDF này (có thể là PDF dạng ảnh scan). Hãy dán nội dung văn bản hoặc tải file .txt/.md/.csv!'
          );
        }
      } else {
        resolvedText = buf.toString('utf-8').trim();
      }
    }

    if (!resolvedText || resolvedText.length < 15) {
      throw new Error('Nội dung tài liệu quá ngắn (cần tối thiểu 15 ký tự).');
    }

    const cleanTags = Array.isArray(tags)
      ? tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 10)
      : String(tags || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 10);

    const doc = {
      id: `KB-${Date.now().toString(36).toUpperCase()}`,
      title: resolvedTitle,
      category: String(category || 'Tài liệu nội bộ').trim().slice(0, 50),
      tags: cleanTags,
      content: resolvedText.slice(0, 120_000),
      sizeBytes: Buffer.byteLength(resolvedText, 'utf-8'),
      createdAt: new Date().toISOString(),
    };

    this.docs.unshift(doc);
    this._rebuildIndex();
    this._save();
    return doc;
  }

  deleteDocument(id) {
    const before = this.docs.length;
    this.docs = this.docs.filter((d) => d.id !== id);
    if (this.docs.length === before) return false;
    this._rebuildIndex();
    this._save();
    return true;
  }

  /**
   * Hybrid BM25 + Phrase/Bigram semantic retrieval (fast <2ms, zero external dependency, works 100% Vietnamese/English)
   */
  search(query, { topK = 3, minScore = 0.65, category = '' } = {}) {
    const qTokens = tokenize(query);
    if (qTokens.length === 0 || this.chunks.length === 0) return [];
    const qTerms = [...qTokens, ...buildBigrams(qTokens)];

    const N = this.chunks.length;
    const k1 = 1.5;
    const b = 0.72;
    const normQuery = stripDiacritics(query);

    const scored = [];
    for (const ch of this.chunks) {
      if (category && ch.category !== category) continue;
      let score = 0;
      const matchedTerms = [];

      for (const term of qTerms) {
        const freq = ch.tf[term] || 0;
        if (!freq) continue;
        const df = this.df[term] || 1;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        const tfNorm = (freq * (k1 + 1)) / (freq + k1 * (1 - b + b * (ch.tokenCount / this.avgDocLen)));
        score += idf * tfNorm;
        if (!term.includes('_')) matchedTerms.push(term);
      }

      // Bonus for exact phrase substring match
      if (normQuery.length >= 6 && stripDiacritics(ch.text).includes(normQuery)) {
        score += 3.5;
      }

      if (score >= minScore) {
        scored.push({
          chunkId: ch.chunkId,
          docId: ch.docId,
          docTitle: ch.docTitle,
          category: ch.category,
          chunkIndex: ch.chunkIndex,
          text: ch.text,
          score: Number(score.toFixed(2)),
          matchedTerms: Array.from(new Set(matchedTerms)).slice(0, 8),
        });
      }
    }

    scored.sort((a, b2) => b2.score - a.score);
    const hits = scored.slice(0, topK);

    this.queryStats.totalSearches += 1;
    if (hits.length > 0) this.queryStats.totalHits += 1;
    this.queryStats.lastQueryAt = new Date().toISOString();

    return hits;
  }

  /**
   * Builds a ready-to-inject RAG context block + structured citations array for Gemini / Agents / Shop / Zalo
   */
  buildRagContext(query, topK = 3) {
    const hits = this.search(query, { topK, minScore: 0.7 });
    if (hits.length === 0) {
      return { contextBlock: '', citations: [] };
    }
    const lines = hits.map(
      (h, idx) => `[Tài liệu #${idx + 1} · Nguồn: ${h.docTitle} (${h.category})]\n${h.text}`
    );
    const contextBlock =
      `KHO TRI THỨC NỘI BỘ CÔNG TY (ƯU TIÊN DÙNG CHÍNH XÁC SỐ LIỆU/ĐIỀU KHOẢN NÀY & GHI RÕ [Nguồn: Tên_File]):\n` +
      lines.join('\n\n');
    const citations = hits.map((h) => ({
      docId: h.docId,
      docTitle: h.docTitle,
      category: h.category,
      chunkIndex: h.chunkIndex,
      score: h.score,
      snippet: h.text.slice(0, 160),
    }));
    return { contextBlock, citations };
  }
}

export const knowledgeBase = new KnowledgeBaseManager();
