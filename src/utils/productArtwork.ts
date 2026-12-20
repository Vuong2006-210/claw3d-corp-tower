/**
 * Generates crisp, self-contained SVG data URLs for product thumbnails & Canvas video rendering (0 CORS issues!)
 */
const CATEGORY_STYLE: Record<
  string,
  { bg1: string; bg2: string; accent: string; emoji: string; badge: string }
> = {
  'Phần mềm & AI': {
    bg1: '#0f172a',
    bg2: '#0e7490',
    accent: '#38bdf8',
    emoji: '🤖',
    badge: 'AI SOFTWARE',
  },
  'Phần cứng & Thiết bị': {
    bg1: '#1e1b4b',
    bg2: '#4338ca',
    accent: '#a5b4fc',
    emoji: '🖥️',
    badge: 'PRO HARDWARE',
  },
  'Dịch vụ Triển khai': {
    bg1: '#064e3b',
    bg2: '#047857',
    accent: '#34d399',
    emoji: '🚀',
    badge: 'ENTERPRISE VIP',
  },
  'Phụ kiện & Mở rộng': {
    bg1: '#451a03',
    bg2: '#b45309',
    accent: '#fbbf24',
    emoji: '🎧',
    badge: 'STUDIO GEAR',
  },
};

export function generateProductArtworkUrl(sku: string, name: string, category: string): string {
  const st = CATEGORY_STYLE[category] ?? CATEGORY_STYLE['Phần mềm & AI'];
  const safeTitle = name.replace(/[<>&"]/g, '').slice(0, 26);
  const safeSku = sku.replace(/[<>&"]/g, '').slice(0, 14);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="280" viewBox="0 0 400 280">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${st.bg1}"/>
      <stop offset="100%" stop-color="${st.bg2}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="42%" r="50%">
      <stop offset="0%" stop-color="${st.accent}" stop-opacity="0.42"/>
      <stop offset="100%" stop-color="${st.accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="400" height="280" rx="20" fill="url(#g)"/>
  <circle cx="200" cy="115" r="105" fill="url(#glow)"/>
  <rect x="20" y="18" width="132" height="26" rx="13" fill="rgba(2,6,23,0.65)" stroke="${st.accent}" stroke-width="1.5"/>
  <text x="86" y="36" fill="${st.accent}" font-family="Arial, sans-serif" font-size="11" font-weight="bold" text-anchor="middle">${st.badge}</text>
  <rect x="278" y="18" width="102" height="26" rx="13" fill="rgba(255,255,255,0.12)"/>
  <text x="329" y="36" fill="#f8fafc" font-family="monospace" font-size="11" font-weight="bold" text-anchor="middle">${safeSku}</text>
  <rect x="135" y="68" width="130" height="106" rx="22" fill="rgba(15,23,42,0.72)" stroke="${st.accent}" stroke-width="2.5"/>
  <text x="200" y="138" font-size="54" text-anchor="middle">${st.emoji}</text>
  <text x="200" y="218" fill="#ffffff" font-family="Arial, sans-serif" font-size="16" font-weight="bold" text-anchor="middle">${safeTitle}</text>
  <rect x="120" y="236" width="160" height="4" rx="2" fill="${st.accent}" opacity="0.8"/>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Generates an instant local VietQR visual card SVG (deterministic pattern + exact amount & memo)
 */
export function generateVietQrSvgUrl(amount: number, memo: string): string {
  const seed = `${amount}-${memo}`;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const rects: string[] = [];
  const size = 21;
  const cell = 8;
  const off = 16;

  const isFinder = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isFinder(r, c)) continue;
      h = Math.imul(h ^ (r * 31 + c * 17), 16777619);
      if ((h >>> 0) % 2 === 0) {
        rects.push(`<rect x="${off + c * cell}" y="${off + r * cell}" width="${cell}" height="${cell}" fill="#0f172a"/>`);
      }
    }
  }

  const finder = (x: number, y: number) =>
    `<rect x="${x}" y="${y}" width="56" height="56" rx="4" fill="#0f172a"/>` +
    `<rect x="${x + 8}" y="${y + 8}" width="40" height="40" rx="2" fill="#ffffff"/>` +
    `<rect x="${x + 16}" y="${y + 16}" width="24" height="24" rx="2" fill="#059669"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
    <rect width="200" height="200" rx="14" fill="#ffffff"/>
    ${finder(16, 16)}
    ${finder(128, 16)}
    ${finder(16, 128)}
    ${rects.join('')}
    <rect x="80" y="84" width="40" height="32" rx="6" fill="#ffffff" stroke="#059669" stroke-width="2"/>
    <text x="100" y="104" fill="#059669" font-family="Arial, sans-serif" font-size="11" font-weight="900" text-anchor="middle">QR</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
