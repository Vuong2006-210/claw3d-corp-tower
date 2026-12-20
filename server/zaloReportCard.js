import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import ffmpegPath from 'ffmpeg-static';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUTPUTS_DIR = path.join(__dirname, 'outputs');
const TEMP_DIR = path.join(__dirname, 'temp');
export const KPI_CARD_FILENAME = 'zalo-kpi-card.png';
export const KPI_CARD_PATH = path.join(OUTPUTS_DIR, KPI_CARD_FILENAME);

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function stripVietnamese(str) {
  return String(str ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function formatCompactVnd(num) {
  const n = Number(num) || 0;
  if (Math.abs(n) >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)} ty d`;
  if (Math.abs(n) >= 1_000_000) return `${Math.round(n / 1_000_000).toLocaleString('en-US')} tr d`;
  return `${Math.round(n).toLocaleString('en-US')} d`;
}

// ==================== PURE NODE.JS PNG ENCODER + BITMAP FONT (ZERO BINARY DEPS) ====================

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodeRgbPng(width, height, rgb) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 3 + 1);
    raw[rowStart] = 0; // filter None
    rgb.copy(raw, rowStart + 1, y * width * 3, (y + 1) * width * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    sig,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', idat),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Compact 5x7 ASCII pixel font for crisp zero-dependency dashboard rendering
const FONT5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '00100', '00100', '01000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '|': ['00100', '00100', '00100', '00100', '00100', '00100', '00100'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '@': ['01110', '10001', '10111', '10101', '10111', '10000', '01110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function createCanvas(W, H, bgRgb) {
  const buf = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) {
    buf[i * 3] = bgRgb[0];
    buf[i * 3 + 1] = bgRgb[1];
    buf[i * 3 + 2] = bgRgb[2];
  }

  const fillRect = (x, y, w, h, rgb) => {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(W, Math.floor(x + w));
    const y1 = Math.min(H, Math.floor(y + h));
    for (let py = y0; py < y1; py++) {
      let off = (py * W + x0) * 3;
      for (let px = x0; px < x1; px++) {
        buf[off++] = rgb[0];
        buf[off++] = rgb[1];
        buf[off++] = rgb[2];
      }
    }
  };

  const strokeRect = (x, y, w, h, rgb, t = 1) => {
    fillRect(x, y, w, t, rgb);
    fillRect(x, y + h - t, w, t, rgb);
    fillRect(x, y, t, h, rgb);
    fillRect(x + w - t, y, t, h, rgb);
  };

  const drawText = (text, x, y, scale, rgb) => {
    const clean = stripVietnamese(text).toUpperCase();
    let cx = Math.floor(x);
    for (const ch of clean) {
      const glyph = FONT5X7[ch] || FONT5X7[' '];
      for (let r = 0; r < 7; r++) {
        const row = glyph[r];
        for (let c = 0; c < 5; c++) {
          if (row[c] === '1') {
            fillRect(cx + c * scale, y + r * scale, scale, scale, rgb);
          }
        }
      }
      cx += 6 * scale;
      if (cx > W - 12) break;
    }
  };

  return { buf, fillRect, strokeRect, drawText };
}

function renderPureNodeKpiPng({ reportCache = {}, history7d = [], hardware = null, deltaPct = null }) {
  const W = 960;
  const H = 560;
  const { buf, fillRect, strokeRect, drawText } = createCanvas(W, H, [11, 17, 32]);

  const now = new Date();
  const dateLabel = now.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  });
  const timeLabel = now.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  });

  const company = reportCache.companyName || 'CLAW3D CORP TOWER';
  const staffCount = reportCache.activeStaffCount || 60;
  const rev = Number(reportCache.revenueToday || 0);
  const profit = Number(reportCache.netProfit || 0);
  const target = Number(reportCache.revenueTarget || 15_000_000_000);
  const targetPct = target > 0 ? Math.min(999, Math.round((rev / target) * 100)) : 0;
  const orders = Number(reportCache.totalOrders || 0);
  const videos = Number(reportCache.videosProduced || 0);
  const tasksDone = Number(reportCache.tasksDone || 0);
  const tasksTotal = Math.max(1, Number(reportCache.tasksTotal || 1));
  const taskPct = Math.round((tasksDone / tasksTotal) * 100);
  const lowStockCount = Array.isArray(reportCache.lowStockItems) ? reportCache.lowStockItems.length : 0;
  const overdueCount = Number(reportCache.overdueDebtCount || 0);

  const deltaStr =
    typeof deltaPct === 'number'
      ? `${deltaPct >= 0 ? '+' : ''}${deltaPct.toFixed(1)}% VS HOM QUA`
      : `DAT ${targetPct}% MUC TIEU`;

  // Header bar
  fillRect(0, 0, W, 82, [17, 28, 51]);
  fillRect(0, 80, W, 3, [6, 182, 212]);
  drawText(`${company} - KPI DASHBOARD`, 28, 18, 3, [255, 255, 255]);
  drawText(
    `4 TANG | 15 PHONG BAN | ${staffCount} AI AGENTS | ${timeLabel} ${dateLabel}`,
    28,
    52,
    2,
    [148, 163, 184]
  );

  // Live Badge
  fillRect(748, 22, 184, 34, [0, 74, 173]);
  strokeRect(748, 22, 184, 34, [56, 189, 248], 2);
  drawText('BOT THAO NHYW', 762, 32, 2, [186, 230, 253]);

  // 4 KPI Cards
  const kpiCards = [
    { x: 28, accent: [16, 185, 129], label: 'DOANH THU', value: formatCompactVnd(rev), sub: deltaStr },
    {
      x: 256,
      accent: [139, 92, 246],
      label: 'LOI NHUAN',
      value: formatCompactVnd(profit),
      sub: overdueCount > 0 ? `${overdueCount} NO QUA HAN` : 'CONG NO AN TOAN',
    },
    {
      x: 484,
      accent: [56, 189, 248],
      label: 'DON HANG & KHO',
      value: `${orders} DON`,
      sub: lowStockCount > 0 ? `${lowStockCount} SKU SAP HET` : 'TON KHO ON DINH',
    },
    {
      x: 712,
      accent: [245, 158, 11],
      label: 'TASK & VIDEO AI',
      value: `${taskPct}% (${tasksDone}/${tasksTotal})`,
      sub: `${videos} VIDEO @NOCVUONG06`,
    },
  ];

  for (const c of kpiCards) {
    fillRect(c.x, 100, 216, 106, [19, 32, 58]);
    fillRect(c.x, 100, 216, 5, c.accent);
    strokeRect(c.x, 100, 216, 106, [51, 65, 85], 1);
    drawText(c.label, c.x + 12, 116, 2, [148, 163, 184]);
    drawText(c.value, c.x + 12, 142, 2, [255, 255, 255]);
    drawText(c.sub, c.x + 12, 176, 1.5 >= 2 ? 2 : 1, [203, 213, 225]);
  }

  // Left Panel: 7-Day Revenue Bar Chart
  fillRect(28, 224, 456, 246, [17, 28, 51]);
  strokeRect(28, 224, 456, 246, [51, 65, 85], 1);
  drawText('DOANH THU 7 NGAY GAN NHAT', 44, 240, 2, [226, 232, 240]);

  const series =
    Array.isArray(history7d) && history7d.length > 0
      ? history7d.slice(-7)
      : [{ date: dateLabel.slice(0, 5), revenueToday: rev }];
  const maxRev = Math.max(1, ...series.map((s) => Number(s.revenueToday || 0)));
  const chartBaseY = 432;
  const maxBarH = 148;
  const slotW = Math.floor(412 / Math.max(1, series.length));

  series.forEach((item, idx) => {
    const val = Number(item.revenueToday || 0);
    const barH = Math.max(12, Math.round((val / maxRev) * maxBarH));
    const barW = Math.min(40, Math.max(18, slotW - 16));
    const bx = 50 + idx * slotW + Math.floor((slotW - barW) / 2);
    const by = chartBaseY - barH;
    const col = idx === series.length - 1 ? [6, 182, 212] : [59, 130, 246];
    fillRect(bx, by, barW, barH, col);
    drawText(String(item.date || '').slice(-5), bx - 4, chartBaseY + 12, 1, [148, 163, 184]);
  });

  // Right Panel: 4 Floors Progress
  fillRect(504, 224, 424, 246, [17, 28, 51]);
  strokeRect(504, 224, 424, 246, [51, 65, 85], 1);
  drawText('VAN HANH 4 TANG (60 AGENTS)', 520, 240, 2, [226, 232, 240]);

  const floors =
    Array.isArray(reportCache.floorBreakdown) && reportCache.floorBreakdown.length > 0
      ? reportCache.floorBreakdown
      : [
          { floor: 1, label: 'T1 KINH DOANH', headcount: 28, completionPct: taskPct },
          { floor: 2, label: 'T2 R&D AI LAB', headcount: 11, completionPct: taskPct },
          { floor: 3, label: 'T3 CLOUD & MEDIA', headcount: 11, completionPct: taskPct },
          { floor: 4, label: 'T4 HDQT & VIP', headcount: 10, completionPct: taskPct },
        ];
  const floorColors = [
    [16, 185, 129],
    [139, 92, 246],
    [56, 189, 248],
    [245, 158, 11],
  ];

  floors.slice(0, 4).forEach((fl, idx) => {
    const ry = 278 + idx * 46;
    const pct = Math.max(0, Math.min(100, Number(fl.completionPct ?? 85)));
    const barW = Math.max(10, Math.round((388 * pct) / 100));
    drawText(`${String(fl.label).slice(0, 22)} (${fl.headcount})`, 520, ry, 2, [226, 232, 240]);
    drawText(`${pct}%`, 864, ry, 2, [255, 255, 255]);
    fillRect(520, ry + 20, 388, 12, [30, 41, 59]);
    fillRect(520, ry + 20, barW, 12, floorColors[idx % 4]);
  });

  // Footer Hardware Status Bar
  const ws = hardware?.nodes?.[0];
  const cpu = ws?.cpu ?? 0;
  const ramStr = `${ws?.ramUsedGb ?? 0}/${ws?.ramTotalGb ?? 0}GB`;
  const gpuStr =
    ws?.gpuTemp !== undefined && ws?.gpuTemp !== null && ws?.gpuTemp !== 'N/A'
      ? `${ws?.gpuLoad ?? 0}% (${ws?.gpuTemp}C)`
      : 'INTEGRATED';
  const p0 = hardware?.p0Count ?? 0;
  const verdict = hardware?.verdict || 'HEALTHY';

  fillRect(28, 488, 900, 50, [15, 23, 42]);
  strokeRect(28, 488, 900, 50, p0 > 0 ? [239, 68, 68] : [16, 185, 129], 2);
  drawText(
    `LABOPS ${verdict} | CPU ${cpu}% | RAM ${ramStr} | GPU ${gpuStr} | P0: ${p0}`,
    44,
    506,
    2,
    [226, 232, 240]
  );

  const pngBuffer = encodeRgbPng(W, H, buf);
  fs.writeFileSync(KPI_CARD_PATH, pngBuffer);
  return { ok: true, filePath: KPI_CARD_PATH, fileName: KPI_CARD_FILENAME, engine: 'pure-node' };
}

function resolveFont(bold = false) {
  const candidates = bold
    ? ['C:/Windows/Fonts/segoeuib.ttf', 'C:/Windows/Fonts/arialbd.ttf', 'C:/Windows/Fonts/calibrib.ttf']
    : ['C:/Windows/Fonts/segoeui.ttf', 'C:/Windows/Fonts/arial.ttf', 'C:/Windows/Fonts/calibri.ttf'];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p.replace(/:/g, '\\:');
  }
  return '';
}

function escDrawtext(raw) {
  return String(raw ?? '')
    .replace(/\\/g, '')
    .replace(/'/g, '\u2019')
    .replace(/:/g, '\\:')
    .replace(/%/g, '\\%')
    .replace(/\r?\n/g, ' ')
    .slice(0, 96);
}

/**
 * Generates a crisp 960x560 Dark Spatial OS KPI Dashboard PNG card.
 * Uses ffmpeg-static when binary is installed; seamlessly falls back to built-in pure-Node PNG renderer.
 */
export async function renderZaloKpiCardPng({
  reportCache = {},
  history7d = [],
  hardware = null,
  deltaPct = null,
} = {}) {
  ensureDir(OUTPUTS_DIR);
  ensureDir(TEMP_DIR);

  const hasFfmpegBinary = Boolean(ffmpegPath && fs.existsSync(ffmpegPath));
  if (!hasFfmpegBinary) {
    return renderPureNodeKpiPng({ reportCache, history7d, hardware, deltaPct });
  }

  try {
    const fontBold = resolveFont(true);
    const fontReg = resolveFont(false) || fontBold;
    const fontBoldArg = fontBold ? `fontfile='${fontBold}':` : '';
    const fontRegArg = fontReg ? `fontfile='${fontReg}':` : '';

    const now = new Date();
    const dateLabel = now.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'Asia/Ho_Chi_Minh',
    });
    const timeLabel = now.toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    });

    const company = reportCache.companyName || 'CLAW3D CORP TOWER';
    const staffCount = reportCache.activeStaffCount || 60;
    const rev = Number(reportCache.revenueToday || 0);
    const profit = Number(reportCache.netProfit || 0);
    const target = Number(reportCache.revenueTarget || 15_000_000_000);
    const targetPct = target > 0 ? Math.min(999, Math.round((rev / target) * 100)) : 0;
    const orders = Number(reportCache.totalOrders || 0);
    const videos = Number(reportCache.videosProduced || 0);
    const tasksDone = Number(reportCache.tasksDone || 0);
    const tasksTotal = Math.max(1, Number(reportCache.tasksTotal || 1));
    const taskPct = Math.round((tasksDone / tasksTotal) * 100);
    const lowStockCount = Array.isArray(reportCache.lowStockItems) ? reportCache.lowStockItems.length : 0;
    const overdueCount = Number(reportCache.overdueDebtCount || 0);

    const deltaStr =
      typeof deltaPct === 'number'
        ? `${deltaPct >= 0 ? '+' : ''}${deltaPct.toFixed(1)}% vs hom qua`
        : `Dat ${targetPct}% muc tieu`;

    const filters = [
      `drawbox=x=0:y=0:w=960:h=560:color=0x0B1120@1:t=fill`,
      `drawbox=x=0:y=0:w=960:h=82:color=0x111C33@1:t=fill`,
      `drawbox=x=0:y=80:w=960:h=3:color=0x06B6D4@0.9:t=fill`,
      `drawtext=${fontBoldArg}text='${escDrawtext(company)} · EXECUTIVE KPI':fontcolor=0xFFFFFF:fontsize=25:x=28:y=18`,
      `drawtext=${fontRegArg}text='${escDrawtext(`4 Tang · 15 Phong ban · ${staffCount} AI Agents · ${timeLabel} ${dateLabel}`)}':fontcolor=0x94A3B8:fontsize=14:x=28:y=52`,
    ];

    const kpiCards = [
      { x: 28, accent: '0x10B981', label: 'DOANH THU', value: formatCompactVnd(rev), sub: deltaStr },
      {
        x: 256,
        accent: '0x8B5CF6',
        label: 'LOI NHUAN RONG',
        value: formatCompactVnd(profit),
        sub: overdueCount > 0 ? `${overdueCount} no qua han` : 'Cong no an toan',
      },
      {
        x: 484,
        accent: '0x38BDF8',
        label: 'DON HANG & KHO',
        value: `${orders} don`,
        sub: lowStockCount > 0 ? `${lowStockCount} SKU sap het` : 'Ton kho on dinh',
      },
      {
        x: 712,
        accent: '0xF59E0B',
        label: 'TIEN DO & VIDEO',
        value: `${tasksDone}/${tasksTotal} (${taskPct}%)`,
        sub: `${videos} Video AI`,
      },
    ];
    for (const card of kpiCards) {
      filters.push(`drawbox=x=${card.x}:y=100:w=216:h=106:color=0x13203A@1:t=fill`);
      filters.push(`drawbox=x=${card.x}:y=100:w=216:h=4:color=${card.accent}@1:t=fill`);
      filters.push(
        `drawtext=${fontBoldArg}text='${escDrawtext(card.label)}':fontcolor=0x94A3B8:fontsize=11:x=${card.x + 14}:y=116`
      );
      filters.push(
        `drawtext=${fontBoldArg}text='${escDrawtext(card.value)}':fontcolor=0xFFFFFF:fontsize=22:x=${card.x + 14}:y=140`
      );
      filters.push(
        `drawtext=${fontRegArg}text='${escDrawtext(card.sub)}':fontcolor=0xCBD5E1:fontsize=12:x=${card.x + 14}:y=176`
      );
    }

    const filterScriptPath = path.join(TEMP_DIR, 'zalo_kpi_card.ffscript');
    fs.writeFileSync(filterScriptPath, filters.join(',\n'), 'utf-8');

    await execFileAsync(
      ffmpegPath,
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'color=c=0x0B1120:s=960x560:d=1',
        '-filter_script:v',
        filterScriptPath,
        '-frames:v',
        '1',
        KPI_CARD_PATH,
      ],
      { timeout: 10000, windowsHide: true }
    );
    return { ok: true, filePath: KPI_CARD_PATH, fileName: KPI_CARD_FILENAME, engine: 'ffmpeg' };
  } catch {
    return renderPureNodeKpiPng({ reportCache, history7d, hardware, deltaPct });
  }
}
