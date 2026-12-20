import { ProductItem } from '../store/businessStore';
import {
  exportStoryboardWithServerFFmpeg,
  exportStoryboardWithWebCodecs,
  RenderEngineMode,
  triggerFileDownload,
  TtsVoiceId,
} from './FastVideoExporter';

export type { RenderEngineMode, TtsVoiceId } from './FastVideoExporter';
export {
  checkFastServerAvailable,
  liveStudioAudio,
  triggerFileDownload,
} from './FastVideoExporter';

export type VideoStyle = 'Review' | 'Bắt trend' | 'Flash Sale';
export type VideoAspect = '9:16' | '16:9' | '1:1';
export type VideoDurationSec = 15 | 60 | 120 | 180 | 300;
export type VideoQuality = '480p' | '720p' | '1080p';
export type VideoThemeId = 'CYBERPUNK' | 'LUXURY_CORP' | 'FLASH_FIRE' | 'MINIMAL_LIGHT';
export type MusicTrackId = 'FLASH_UPBEAT' | 'MODERN_TECH' | 'CORP_PRO' | 'LOFI_CHILL' | 'CUSTOM';
export type SubtitleStyle = 'OUTLINE_BOLD' | 'GLASS_BOX' | 'TREND_YELLOW';
export type SceneImageLayout = 'FULLSCREEN' | 'SPLIT' | 'PIP';
export type SceneStickerId = 'NONE' | 'FLASH_SALE' | 'FIVE_STAR' | 'BEST_SELLER' | 'FREE_GIFT' | 'TODAY_ONLY';
export type SceneTransitionId = 'FADE' | 'SLIDE_LEFT' | 'ZOOM_IN' | 'GLITCH';

export const STICKER_OPTIONS: Record<SceneStickerId, { label: string; bg: string; fg: string }> = {
  NONE: { label: 'Không gắn sticker', bg: 'transparent', fg: '#ffffff' },
  FLASH_SALE: { label: '🔥 FLASH SALE', bg: '#ef4444', fg: '#ffffff' },
  FIVE_STAR: { label: '⭐ 5.0 ĐÁNH GIÁ', bg: '#eab308', fg: '#0f172a' },
  BEST_SELLER: { label: '🚀 BÁN CHẠY #1', bg: '#06b6d4', fg: '#020617' },
  FREE_GIFT: { label: '🎁 TẶNG KÈM', bg: '#10b981', fg: '#022c22' },
  TODAY_ONLY: { label: '⏰ CHỈ HÔM NAY', bg: '#f97316', fg: '#ffffff' },
};

export const TRANSITION_LABELS: Record<SceneTransitionId, string> = {
  FADE: 'Fade (Mờ dần)',
  SLIDE_LEFT: 'Slide Left (Trượt ngang)',
  ZOOM_IN: 'Zoom In (Phóng to)',
  GLITCH: 'Glitch (Công nghệ)',
};

export type SceneType =
  | 'HOOK'
  | 'PAIN'
  | 'SOLUTION'
  | 'FEATURE'
  | 'COMPARISON'
  | 'CHART'
  | 'TESTIMONIAL'
  | 'PRICING'
  | 'FAQ'
  | 'CTA';

export interface StoryboardScene {
  id: string;
  type: SceneType;
  title: string;
  subtitle: string;
  bullets?: string[];
  durationSec: number;
  useOfficeBRoll?: boolean;
  imageUrl?: string;
  imageLayout?: SceneImageLayout;
  sticker?: SceneStickerId;
}

export interface VideoScript {
  hook: string;
  intro: string;
  features: [string, string, string];
  offer: string;
  cta: string;
}

export interface VideoStudioConfig {
  product: ProductItem;
  companyName: string;
  style: VideoStyle;
  aspect: VideoAspect;
  quality: VideoQuality;
  theme: VideoThemeId;
  scenes: StoryboardScene[];
  showSubtitles: boolean;
  subtitleStyle: SubtitleStyle;
  transition?: SceneTransitionId;
  musicTrack: MusicTrackId;
  musicVolume: number; // 0..1
  useOfficeBRoll: boolean;
  productImage?: HTMLImageElement | null;
  logoImage?: HTMLImageElement | null;
  bRollImage?: HTMLImageElement | null;
  sceneImages?: Record<string, HTMLImageElement>;
  customAudioBuffer?: ArrayBuffer | null;
  ttsApiKey?: string;
  voiceoverEnabled?: boolean;
  ttsVoice?: TtsVoiceId;
  renderEngine?: RenderEngineMode;
  autoDownload?: boolean;
}

export interface RenderProgressInfo {
  pct: number;
  currentTimeSec: number;
  totalDurationSec: number;
  sceneIndex: number;
  totalScenes: number;
  sceneTitle: string;
  frameIndex?: number;
  totalFrames?: number;
  etaSec?: number;
  phaseLabel?: string;
}

export interface GeneratedVideoResult {
  blobUrl: string;
  mimeType: string;
  hasAudio: boolean;
  script: VideoScript;
  durationSec: number;
  width: number;
  height: number;
  fileName: string;
}

export interface VideoRenderOptions {
  product: ProductItem;
  companyName: string;
  style: VideoStyle;
  aspect: VideoAspect;
  externalApiKey?: string;
  onProgress?: (pct: number) => void;
}

export interface ThemePalette {
  id: VideoThemeId;
  label: string;
  bg1: string;
  bg2: string;
  cardBg: string;
  accent: string;
  secondary: string;
  textPrimary: string;
  textMuted: string;
  isLight?: boolean;
}

export const VIDEO_THEMES: Record<VideoThemeId, ThemePalette> = {
  CYBERPUNK: {
    id: 'CYBERPUNK',
    label: 'Cyberpunk Neon',
    bg1: '#09071a',
    bg2: '#1e1145',
    cardBg: 'rgba(15, 10, 38, 0.88)',
    accent: '#22d3ee',
    secondary: '#f43f5e',
    textPrimary: '#f8fafc',
    textMuted: '#cbd5e1',
  },
  LUXURY_CORP: {
    id: 'LUXURY_CORP',
    label: 'Doanh nghiệp Sang trọng',
    bg1: '#071124',
    bg2: '#102447',
    cardBg: 'rgba(11, 22, 46, 0.90)',
    accent: '#fbbf24',
    secondary: '#38bdf8',
    textPrimary: '#f8fafc',
    textMuted: '#cbd5e1',
  },
  FLASH_FIRE: {
    id: 'FLASH_FIRE',
    label: 'Flash Sale Rực Lửa',
    bg1: '#3b0712',
    bg2: '#9a3412',
    cardBg: 'rgba(42, 8, 14, 0.88)',
    accent: '#facc15',
    secondary: '#fb7185',
    textPrimary: '#ffffff',
    textMuted: '#fed7aa',
  },
  MINIMAL_LIGHT: {
    id: 'MINIMAL_LIGHT',
    label: 'Tối giản Sáng',
    bg1: '#f8fafc',
    bg2: '#e0f2fe',
    cardBg: 'rgba(255, 255, 255, 0.94)',
    accent: '#0284c7',
    secondary: '#10b981',
    textPrimary: '#0f172a',
    textMuted: '#475569',
    isLight: true,
  },
};

export const SCENE_TYPE_META: Record<SceneType, { label: string; color: string }> = {
  HOOK: { label: 'Intro Hook', color: '#f43f5e' },
  PAIN: { label: 'Nỗi đau', color: '#f97316' },
  SOLUTION: { label: 'Giải pháp', color: '#06b6d4' },
  FEATURE: { label: 'Tính năng', color: '#3b82f6' },
  COMPARISON: { label: 'Trước / Sau', color: '#8b5cf6' },
  CHART: { label: 'Biểu đồ KPI', color: '#10b981' },
  TESTIMONIAL: { label: 'Đánh giá 5★', color: '#eab308' },
  PRICING: { label: 'Bảng giá', color: '#ec4899' },
  FAQ: { label: 'Hỏi đáp FAQ', color: '#6366f1' },
  CTA: { label: 'CTA & Outro', color: '#14b8a6' },
};

export const MUSIC_TRACK_LABELS: Record<MusicTrackId, string> = {
  FLASH_UPBEAT: '⚡ Sôi động Flash Sale (128 BPM)',
  MODERN_TECH: '🤖 Công nghệ Hiện đại (116 BPM)',
  CORP_PRO: '🏢 Doanh nghiệp Chuyên nghiệp (104 BPM)',
  LOFI_CHILL: '☕ Lofi Nhẹ nhàng (84 BPM)',
  CUSTOM: '🎵 File nhạc / Giọng thu riêng (.mp3/.wav)',
};

export function formatTimeMMSS(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getTotalStoryboardDuration(scenes: StoryboardScene[]): number {
  return Math.max(1, scenes.reduce((sum, sc) => sum + Math.max(2, sc.durationSec), 0));
}

export function getSceneAtTime(
  scenes: StoryboardScene[],
  timeSec: number
): { scene: StoryboardScene; index: number; localProgress: number; localTime: number; sceneStart: number } {
  let acc = 0;
  for (let i = 0; i < scenes.length; i++) {
    const dur = Math.max(2, scenes[i].durationSec);
    if (timeSec < acc + dur || i === scenes.length - 1) {
      const localTime = Math.max(0, Math.min(dur, timeSec - acc));
      return {
        scene: scenes[i],
        index: i,
        localProgress: Math.max(0, Math.min(1, localTime / dur)),
        localTime,
        sceneStart: acc,
      };
    }
    acc += dur;
  }
  return {
    scene: scenes[0],
    index: 0,
    localProgress: 0,
    localTime: 0,
    sceneStart: 0,
  };
}

export function generateMarketingScript(
  product: ProductItem,
  style: VideoStyle,
  companyName: string
): VideoScript {
  const priceStr = `${product.price.toLocaleString('vi-VN')}đ`;
  const features: [string, string, string] = [
    'Tự động hóa vận hành 24/7 không cần nhắc việc',
    'Đồng bộ realtime POS, Kho 3D, CRM & Tài chính',
    'Triển khai siêu tốc · Bảo hành & hỗ trợ trọn đời',
  ];

  if (style === 'Flash Sale') {
    return {
      hook: `⚡ ĐỪNG BỎ LỠ! Săn ngay ${product.sku} giảm sốc hôm nay!`,
      intro: `${product.name} — giải pháp giúp doanh nghiệp X3 hiệu suất tức thì.`,
      features,
      offer: `Chỉ còn ${priceStr} · Duy nhất ${product.stock} suất ưu đãi trong kho!`,
      cta: `ĐẶT NGAY HÔM NAY tại ${companyName}!`,
    };
  }
  if (style === 'Bắt trend') {
    return {
      hook: `🔥 POV: Công ty dùng ${product.sku} tự vận hành 24/7!`,
      intro: `Không cần giục từng việc — ${product.name} lo trọn gói từ A-Z.`,
      features,
      offer: `Đầu tư chỉ ${priceStr} · 200+ Doanh nghiệp đã nâng cấp!`,
      cta: `Comment "DEMO" để ${companyName} gửi trải nghiệm ngay!`,
    };
  }
  return {
    hook: `⭐ SIÊU PHẨM MỚI: Review ${product.name} sau 30 ngày!`,
    intro: `Tốc độ mượt mà 60 FPS, kết nối liên phòng ban — đánh giá 4.9/5 sao.`,
    features,
    offer: `Giá ưu đãi ${priceStr} · Tặng kèm gói hỗ trợ 24/7.`,
    cta: `ĐẶT NGAY HÔM NAY — Inbox ${companyName} nhận tư vấn!`,
  };
}

/**
 * Dynamic Multi-Scene Storyboard Generator (4 to 18 structured chapters for 15s – 300s)
 */
export function generateMultiSceneStoryboard(
  product: ProductItem,
  companyName: string,
  style: VideoStyle,
  targetDurationSec: VideoDurationSec
): StoryboardScene[] {
  const base = generateMarketingScript(product, style, companyName);
  const priceStr = `${product.price.toLocaleString('vi-VN')}đ`;

  if (targetDurationSec === 15) {
    return [
      { id: 'SC-1', type: 'HOOK', title: base.hook, subtitle: base.hook, durationSec: 3, useOfficeBRoll: true },
      {
        id: 'SC-2',
        type: 'SOLUTION',
        title: product.name,
        subtitle: base.intro,
        bullets: base.features,
        durationSec: 5,
      },
      {
        id: 'SC-3',
        type: 'PRICING',
        title: `Ưu đãi độc quyền ${priceStr}`,
        subtitle: base.offer,
        durationSec: 4,
      },
      {
        id: 'SC-4',
        type: 'CTA',
        title: `ĐẶT NGAY TẠI ${companyName}`,
        subtitle: base.cta,
        durationSec: 3,
        useOfficeBRoll: true,
      },
    ];
  }

  const featurePool: { title: string; subtitle: string; bullets: string[] }[] = [
    {
      title: 'Tự động hóa vận hành 24/7',
      subtitle: `${product.name} giúp nhân sự AI tự xử lý đơn hàng, trả lời khách và kiểm kho liên tục 24/7 mà không cần giục.`,
      bullets: ['Không bỏ sót tin nhắn khách hàng', 'Tự động đồng bộ dữ liệu theo thời gian thực', 'Giảm 70% thao tác nhập liệu thủ công'],
    },
    {
      title: 'Đồng bộ Liên Phòng Ban Tức Thì',
      subtitle: 'Từ Marketing ra video → CSKH tư vấn → Bán hàng trừ kho → Tài chính ghi sổ quỹ hoàn toàn tự động.',
      bullets: ['Kết nối chặt chẽ 6 phân hệ cốt lõi', 'Báo cáo doanh thu & dòng tiền trực quan', 'Cảnh báo tồn kho thấp & công nợ quá hạn'],
    },
    {
      title: 'Giám sát Trực Quan Chuẩn Doanh Nghiệp',
      subtitle: 'Chủ tịch có thể theo dõi toàn bộ hoạt động kinh doanh, KPI và tiến độ công việc chỉ trên một màn hình duy nhất.',
      bullets: ['Dashboard KPI realtime chính xác 100%', 'Xuất báo cáo Excel (.CSV) & Hóa đơn PDF 1-click', 'Kiểm soát phân quyền phê duyệt minh bạch'],
    },
    {
      title: 'Tích hợp Trí Tuệ AI Thế Hệ Mới',
      subtitle: 'Kết nối trực tiếp Gemini / OpenAI giúp nhân sự phân tích số liệu thật và gợi ý kịch bản chốt đơn thông minh.',
      bullets: ['Trả lời chính xác theo dữ liệu kho & doanh thu', 'Tự động tạo nội dung Marketing & Video AI', 'Hoạt động ổn định cả ở chế độ Offline'],
    },
    {
      title: 'Hiệu Năng Ổn Định & Bảo Mật Cao',
      subtitle: 'Hạ tầng tối ưu đạt Uptime 99.99%, bảo mật dữ liệu doanh nghiệp và sẵn sàng mở rộng quy mô linh hoạt.',
      bullets: ['Chịu tải cao trong mùa Flash Sale', 'Tự động kiểm thử & sao lưu định kỳ', 'Mở rộng phòng ban mới trong 30 giây'],
    },
    {
      title: 'Triển Khai Nhanh & Đồng Hành 1-1',
      subtitle: `Đội ngũ ${companyName} trực tiếp cài đặt, đào tạo đội ngũ và hỗ trợ kỹ thuật VIP 24/7 trọn vòng đời.`,
      bullets: ['Bàn giao vận hành chỉ sau 48 giờ', 'Tài liệu hướng dẫn tiếng Việt trực quan', 'Cam kết hoàn tiền nếu không đạt hiệu quả'],
    },
  ];

  const faqPool: { q: string; a: string }[] = [
    {
      q: `Triển khai ${product.sku} có khó dùng cho nhân viên mới không?`,
      a: 'Hoàn toàn không! Giao diện 100% tiếng Việt trực quan, đội ngũ kỹ thuật đào tạo 1-1 và có trợ lý AI hỗ trợ ngay trong app.',
    },
    {
      q: 'Chi phí đầu tư có phát sinh ẩn hàng tháng không?',
      a: `Cam kết minh bạch trọn gói ${priceStr}, tặng kèm nâng cấp tính năng định kỳ và hỗ trợ kỹ thuật 24/7.`,
    },
    {
      q: 'Doanh nghiệp quy mô vừa và nhỏ có áp dụng ngay được không?',
      a: 'Rất phù hợp! Hệ thống thiết kế theo module linh hoạt, dùng ngay từ 5 nhân sự và dễ dàng mở rộng lên hàng trăm người.',
    },
  ];

  const raw: Omit<StoryboardScene, 'id' | 'durationSec'>[] = [
    {
      type: 'HOOK',
      title: base.hook,
      subtitle: `${base.hook} Hãy dành ít phút khám phá giải pháp đang thay đổi cách vận hành của hàng trăm doanh nghiệp!`,
      useOfficeBRoll: true,
    },
    {
      type: 'PAIN',
      title: '3 Nỗi Đau Khiến Doanh Nghiệp Mất Doanh Thu',
      subtitle: 'Nhân sự chậm trả lời khách, kho sai lệch số liệu, báo cáo tài chính rời rạc khiến sếp lúc nào cũng phải tự đi giục việc.',
      bullets: [
        '❌ Khách hỏi tin nhắn lâu không ai rep → mất đơn vào tay đối thủ',
        '❌ Kho hàng, công nợ và sổ quỹ cập nhật thủ công dễ sai sót',
        '❌ Tốn chi phí nhân sự nhưng hiệu suất không đo lường được',
      ],
    },
    {
      type: 'SOLUTION',
      title: `Giải Pháp Toàn Diện: ${product.name}`,
      subtitle: `${companyName} mang đến ${product.name} (${product.sku}) — chuẩn hóa toàn bộ quy trình bán hàng, chăm sóc khách và vận hành tự động.`,
      bullets: base.features,
      useOfficeBRoll: true,
    },
  ];

  const featureCount =
    targetDurationSec === 60 ? 2 : targetDurationSec === 120 ? 3 : targetDurationSec === 180 ? 4 : 6;
  for (let i = 0; i < featureCount; i++) {
    const f = featurePool[i % featurePool.length];
    raw.push({
      type: 'FEATURE',
      title: `Tính năng #${i + 1}: ${f.title}`,
      subtitle: f.subtitle,
      bullets: f.bullets,
    });
  }

  raw.push({
    type: 'COMPARISON',
    title: 'So Sánh Trước & Sau Khi Áp Dụng',
    subtitle: 'Sự khác biệt rõ rệt chỉ sau 14 ngày triển khai: tốc độ phản hồi nhanh gấp 5 lần và doanh thu tăng trưởng bền vững.',
    bullets: [
      'Quản lý Excel rời rạc, dễ sót đơn|Đồng bộ 100% POS - Kho - CRM - Sổ Quỹ',
      'Trả lời khách mất 15–30 phút|AI & CSKH phản hồi tự động trong 5 giây',
      'Cuối tháng mới tổng hợp được lãi lỗ|Xem doanh thu & lợi nhuận realtime 24/7',
    ],
  });

  if (targetDurationSec >= 120) {
    raw.push({
      type: 'CHART',
      title: 'Hiệu Quả Thực Tế Sau 90 Ngày Triển Khai',
      subtitle: 'Thống kê từ hơn 200 doanh nghiệp đối tác: hiệu suất tăng 280%, tiết kiệm 65% chi phí vận hành và ROI đạt 3.4x.',
      bullets: ['+280% Tốc độ chốt đơn', '-65% Chi phí quản lý', '99.9% Độ chính xác kho', '3.4x Lợi nhuận đầu tư'],
    });
  }

  if (targetDurationSec >= 120) {
    raw.push({
      type: 'TESTIMONIAL',
      title: 'Khách Hàng Nói Gì Về Chúng Tôi?',
      subtitle: '"Từ ngày dùng giải pháp của CLAW3D, doanh số chuỗi cửa hàng bên mình tăng 2.5 lần mà mình hoàn toàn rảnh tay điều hành!"',
      bullets: ['Anh Lê Hoàng Long — CEO Chuỗi F&B Sáng Tạo (★★★★★)', 'Chị Trần Thị Mai — Founder Mỹ Phẩm Aura (★★★★★)'],
    });
  }

  raw.push({
    type: 'PRICING',
    title: `Bảng Giá & Ưu Đãi Độc Quyền ${product.sku}`,
    subtitle: `Đầu tư chỉ ${priceStr} (tiết kiệm 20% so với giá niêm yết). Kho hiện còn ${product.stock} suất ưu đãi triển khai sớm!`,
    bullets: ['Gói Tiêu Chuẩn: Full tính năng cốt lõi', `Gói Khuyên Dùng (${product.sku}): ${priceStr}`, 'Tặng kèm Training 1-1 & Bảo hành VIP'],
  });

  const faqCount = targetDurationSec >= 300 ? 3 : targetDurationSec >= 180 ? 2 : 0;
  for (let i = 0; i < faqCount; i++) {
    const fq = faqPool[i % faqPool.length];
    raw.push({
      type: 'FAQ',
      title: `FAQ #${i + 1}: ${fq.q}`,
      subtitle: fq.a,
      bullets: [`Hỏi: ${fq.q}`, `Đáp: ${fq.a}`],
    });
  }

  raw.push({
    type: 'CTA',
    title: `BẮT ĐẦU NGAY CÙNG ${companyName.toUpperCase()}`,
    subtitle: `${base.cta} Liên hệ ngay hôm nay để nhận tư vấn miễn phí và giữ suất ưu đãi tốt nhất!`,
    useOfficeBRoll: true,
  });

  // Distribute targetDurationSec evenly across scenes with exact integer total
  const baseDur = Math.max(5, Math.floor(targetDurationSec / raw.length));
  let remainder = targetDurationSec - baseDur * raw.length;

  return raw.map((item, idx) => {
    const extra = remainder > 0 ? 1 : 0;
    if (remainder > 0) remainder--;
    return {
      ...item,
      id: `SC-${idx + 1}`,
      durationSec: baseDur + extra,
    };
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
) {
  const words = text.split(/\s+/);
  let line = '';
  let currY = y;
  let lineCount = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, currY);
      lineCount++;
      if (lineCount >= maxLines) return;
      line = words[i];
      currY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line && lineCount < maxLines) ctx.fillText(line, x, currY);
}

/**
 * Draw Karaoke / Auto-Subtitle chunk synchronized with local scene progress
 */
function drawAutoSubtitle(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
  height: number,
  s: number,
  localProgress: number,
  style: SubtitleStyle,
  isVertical: boolean
) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return;

  // Break subtitle into readable 7-9 word chunks
  const chunkSize = isVertical ? 7 : 10;
  const chunks: string[][] = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize));
  }
  const chunkIdx = Math.min(chunks.length - 1, Math.floor(localProgress * chunks.length));
  const activeChunk = chunks[chunkIdx];
  const chunkStart = chunkIdx / chunks.length;
  const chunkLen = 1 / chunks.length;
  const withinChunk = Math.max(0, Math.min(1, (localProgress - chunkStart) / chunkLen));
  const activeWordIdx = Math.min(activeChunk.length - 1, Math.floor(withinChunk * activeChunk.length));

  const subY = isVertical ? height * 0.80 : height - 88 * s;
  const fontSize = Math.round((isVertical ? 24 : 26) * s);
  ctx.font = `800 ${fontSize}px Inter, system-ui, sans-serif`;

  const fullLine = activeChunk.join(' ');
  const maxW = width - (isVertical ? 96 : 140) * s;

  if (style === 'GLASS_BOX') {
    const boxW = Math.min(maxW + 36 * s, ctx.measureText(fullLine).width + 48 * s);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
    ctx.beginPath();
    ctx.roundRect(width / 2 - boxW / 2, subY - 34 * s, boxW, 56 * s, 14 * s);
    ctx.fill();
  }

  // Render karaoke word-by-word highlight centered
  const spaceW = ctx.measureText(' ').width;
  const wordWidths = activeChunk.map((w) => ctx.measureText(w).width);
  const totalW = wordWidths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, activeChunk.length - 1);

  if (totalW <= maxW) {
    let cursorX = width / 2 - totalW / 2;
    ctx.textAlign = 'left';
    activeChunk.forEach((word, wi) => {
      const isActive = wi === activeWordIdx;
      const isSpoken = wi < activeWordIdx;

      if (style === 'OUTLINE_BOLD') {
        ctx.lineWidth = 6 * s;
        ctx.strokeStyle = '#020617';
        ctx.strokeText(word, cursorX, subY);
        ctx.fillStyle = isActive ? '#38bdf8' : isSpoken ? '#ffffff' : '#e2e8f0';
      } else if (style === 'TREND_YELLOW') {
        ctx.lineWidth = 6 * s;
        ctx.strokeStyle = '#020617';
        ctx.strokeText(word, cursorX, subY);
        ctx.fillStyle = isActive ? '#facc15' : '#ffffff';
      } else {
        ctx.fillStyle = isActive ? '#34d399' : '#f8fafc';
      }

      ctx.fillText(word, cursorX, subY);
      cursorX += wordWidths[wi] + spaceW;
    });
  } else {
    ctx.textAlign = 'center';
    if (style === 'OUTLINE_BOLD' || style === 'TREND_YELLOW') {
      ctx.lineWidth = 6 * s;
      ctx.strokeStyle = '#020617';
      ctx.strokeText(fullLine.slice(0, 52), width / 2, subY);
    }
    ctx.fillStyle = style === 'TREND_YELLOW' ? '#facc15' : '#ffffff';
    wrapText(ctx, fullLine, width / 2, subY - 8 * s, maxW, 30 * s, 2);
  }
}

/**
 * Draw any timestamp of the Multi-Scene Storyboard (used for live scrubbing AND 720p/1080p render)
 */
export function drawStoryboardFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  currentTimeSec: number,
  config: VideoStudioConfig
) {
  const {
    scenes,
    product,
    companyName,
    theme,
    showSubtitles,
    subtitleStyle,
    transition = 'FADE',
    useOfficeBRoll,
    productImage,
    logoImage,
    bRollImage,
    sceneImages,
    musicVolume,
  } = config;
  const pal = VIDEO_THEMES[theme] ?? VIDEO_THEMES.CYBERPUNK;
  const totalDur = getTotalStoryboardDuration(scenes);
  const overallProgress = Math.max(0, Math.min(1, currentTimeSec / totalDur));
  const { scene, index, localProgress, localTime } = getSceneAtTime(scenes, currentTimeSec);

  const isVertical = height > width;
  const isSquare = Math.abs(width - height) < 10;
  const s = isVertical ? width / 720 : height / 720;
  const cx = width / 2;
  const cy = height / 2;
  const t = currentTimeSec;

  // Resolve visual image for this scene: Per-Scene custom upload > Auto Product Artwork (on Solution/Feature/Pricing)
  const customSceneImg = sceneImages?.[scene.id] ?? null;
  const autoProductEligible = scene.type === 'SOLUTION' || scene.type === 'FEATURE' || scene.type === 'PRICING';
  const activeVisualImg =
    customSceneImg && customSceneImg.complete && customSceneImg.naturalWidth > 0
      ? customSceneImg
      : autoProductEligible && productImage && productImage.complete && productImage.naturalWidth > 0
      ? productImage
      : null;
  const imgLayout: SceneImageLayout = scene.imageLayout ?? (customSceneImg ? 'FULLSCREEN' : 'SPLIT');

  // Helper to draw an image with smooth Ken Burns zoom & pan inside a rounded clip rect
  const drawKenBurnsImage = (
    img: HTMLImageElement,
    rx: number,
    ry: number,
    rw: number,
    rh: number,
    radius: number,
    alpha = 1
  ) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, radius);
    ctx.clip();
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = rw / rh;
    let dw = rw;
    let dh = rh;
    if (imgRatio > boxRatio) dw = rh * imgRatio;
    else dh = rw / imgRatio;
    const zoom = 1.02 + localProgress * 0.12;
    const panX = Math.sin(localProgress * Math.PI) * 14 * s;
    const panY = (localProgress - 0.5) * 12 * s;
    ctx.translate(rx + rw / 2 + panX, ry + rh / 2 + panY);
    ctx.scale(zoom, zoom);
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  };

  // 1. Background Gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, pal.bg1);
  grad.addColorStop(1, pal.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // 2. Fullscreen Ken Burns Per-Scene Image OR 3D Office Live B-Roll Background
  if (activeVisualImg && imgLayout === 'FULLSCREEN') {
    drawKenBurnsImage(activeVisualImg, 0, 0, width, height, 0, pal.isLight ? 0.35 : 0.44);
    ctx.fillStyle = pal.isLight ? 'rgba(248, 250, 252, 0.52)' : 'rgba(2, 6, 23, 0.52)';
    ctx.fillRect(0, 0, width, height);
  } else if (useOfficeBRoll && scene.useOfficeBRoll && bRollImage && bRollImage.complete && bRollImage.naturalWidth > 0) {
    drawKenBurnsImage(bRollImage, 0, 0, width, height, 0, pal.isLight ? 0.25 : 0.36);
    ctx.fillStyle = pal.isLight ? 'rgba(248, 250, 252, 0.55)' : 'rgba(2, 6, 23, 0.52)';
    ctx.fillRect(0, 0, width, height);
  }

  // Ambient Bokeh Particles
  for (let i = 0; i < 14; i++) {
    const px = ((Math.sin(t * (0.35 + (i % 5) * 0.1) + i * 2.1) + 1) / 2) * width;
    const py = ((Math.cos(t * (0.3 + (i % 4) * 0.12) + i * 1.7) + 1) / 2) * height;
    const r = (22 + (i % 6) * 22) * s;
    const rg = ctx.createRadialGradient(px, py, 2, px, py, r);
    rg.addColorStop(0, i % 2 === 0 ? `${pal.accent}40` : `${pal.secondary}28`);
    rg.addColorStop(1, 'transparent');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Top Brand Header + Chapter Pill + Uploaded Company Logo
  const padX = isVertical ? 32 * s : 44 * s;
  const headerY = isVertical ? 48 * s : 24 * s;
  ctx.fillStyle = pal.isLight ? 'rgba(255,255,255,0.88)' : 'rgba(2, 6, 23, 0.72)';
  ctx.beginPath();
  ctx.roundRect(padX, headerY, width - padX * 2, 56 * s, 14 * s);
  ctx.fill();

  const meta = SCENE_TYPE_META[scene.type];
  ctx.fillStyle = meta.color;
  ctx.beginPath();
  ctx.roundRect(padX + 12 * s, headerY + 12 * s, 148 * s, 32 * s, 10 * s);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(15 * s)}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`CH.${index + 1} · ${meta.label.toUpperCase()}`, padX + 86 * s, headerY + 33 * s);

  // Company Logo or Brand Name on Top Right
  if (logoImage && logoImage.complete && logoImage.naturalWidth > 0) {
    const lh = 38 * s;
    const lw = Math.min(120 * s, (logoImage.naturalWidth / logoImage.naturalHeight) * lh);
    ctx.drawImage(logoImage, width - padX - lw - 14 * s, headerY + 9 * s, lw, lh);
  } else {
    ctx.fillStyle = pal.textPrimary;
    ctx.font = `800 ${Math.round(18 * s)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(companyName.toUpperCase(), width - padX - 16 * s, headerY + 35 * s);
  }

  // 4. Scene Transition Transform (Fade / Slide Left / Zoom In / Glitch during opening 0.45s)
  const transT = Math.min(1, localTime / 0.45);
  const eased = 1 - Math.pow(1 - transT, 3);
  ctx.save();
  if (transition === 'FADE') {
    ctx.globalAlpha = Math.max(0.05, eased);
    ctx.translate(0, (1 - eased) * 28 * s);
  } else if (transition === 'SLIDE_LEFT') {
    ctx.translate((1 - eased) * width * 0.42, 0);
    ctx.globalAlpha = Math.max(0.15, eased);
  } else if (transition === 'ZOOM_IN') {
    const zScale = 0.72 + eased * 0.28;
    ctx.translate(cx, cy);
    ctx.scale(zScale, zScale);
    ctx.translate(-cx, -cy);
    ctx.globalAlpha = Math.max(0.1, eased);
  } else if (transition === 'GLITCH') {
    const jitter = transT < 0.9 ? Math.sin(t * 95) * (1 - transT) * 22 * s : 0;
    ctx.translate(jitter, 0);
  }

  const safeW = width - padX * 2;
  const contentTop = headerY + 84 * s;
  const contentH = (isVertical ? height * 0.72 : height - 140 * s) - contentTop;
  const midY = contentTop + contentH / 2;

  // 4. Scene-Specific Layout Renderers
  if (scene.type === 'HOOK') {
    const zoom = 0.92 + Math.min(1, localProgress * 2.5) * 0.1;
    ctx.save();
    ctx.translate(cx, midY);
    ctx.scale(zoom, zoom);

    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.roundRect(-165 * s, -135 * s, 330 * s, 44 * s, 22 * s);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(20 * s)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`🎬 ${product.sku} · PRO EDITION`, 0, -106 * s);

    ctx.fillStyle = pal.textPrimary;
    ctx.font = `900 ${Math.round((isVertical ? 44 : 52) * s)}px Inter, system-ui, sans-serif`;
    wrapText(ctx, scene.title, 0, -28 * s, safeW - 40 * s, 60 * s, 4);
    ctx.restore();
  } else if (scene.type === 'PAIN') {
    const cardH = Math.min(contentH - 20 * s, isVertical ? 520 * s : 390 * s);
    const cardTop = midY - cardH / 2;
    ctx.fillStyle = pal.cardBg;
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.roundRect(padX, cardTop, safeW, cardH, 26 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fb923c';
    ctx.font = `900 ${Math.round((isVertical ? 30 : 34) * s)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    wrapText(ctx, scene.title, cx, cardTop + 58 * s, safeW - 60 * s, 42 * s, 2);

    const bullets = scene.bullets?.length
      ? scene.bullets
      : ['Chậm phản hồi khách hàng', 'Sai lệch dữ liệu kho & công nợ', 'Thiếu báo cáo realtime'];
    bullets.forEach((b, bi) => {
      const reveal = Math.max(0, Math.min(1, (localProgress - bi * 0.18) * 4));
      if (reveal <= 0) return;
      ctx.save();
      ctx.globalAlpha = reveal;
      const by = cardTop + 145 * s + bi * (isVertical ? 96 * s : 72 * s);
      ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
      ctx.beginPath();
      ctx.roundRect(padX + 28 * s, by - 30 * s, safeW - 56 * s, 58 * s, 14 * s);
      ctx.fill();
      ctx.fillStyle = pal.textPrimary;
      ctx.font = `700 ${Math.round((isVertical ? 20 : 22) * s)}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'left';
      wrapText(ctx, b, padX + 44 * s, by + 6 * s, safeW - 88 * s, 26 * s, 2);
      ctx.restore();
    });
  } else if (scene.type === 'SOLUTION' || scene.type === 'FEATURE') {
    const cardH = Math.min(contentH - 16 * s, isVertical ? 580 * s : 420 * s);
    const cardTop = midY - cardH / 2;
    ctx.fillStyle = pal.cardBg;
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.roundRect(padX, cardTop, safeW, cardH, 28 * s);
    ctx.fill();
    ctx.stroke();

    const hasProdImg = Boolean(activeVisualImg && imgLayout === 'SPLIT');
    const splitSide = hasProdImg && !isVertical && !isSquare;
    const textLeft = padX + 32 * s;
    const textW = splitSide ? safeW * 0.56 : safeW - 64 * s;

    // Draw Auto Product Artwork or Per-Scene Split Image with Ken Burns!
    if (hasProdImg && activeVisualImg) {
      if (splitSide) {
        drawKenBurnsImage(activeVisualImg, padX + safeW * 0.61, cardTop + 38 * s, safeW * 0.35, cardH - 76 * s, 20 * s, 1);
      } else {
        const imgH = 160 * s;
        const imgW = Math.min(safeW - 80 * s, 260 * s);
        drawKenBurnsImage(activeVisualImg, cx - imgW / 2, cardTop + 24 * s, imgW, imgH, 18 * s, 1);
      }
    }

    const titleY = cardTop + (hasProdImg && !splitSide ? 222 * s : 62 * s);
    ctx.fillStyle = pal.accent;
    ctx.font = `800 ${Math.round(18 * s)}px monospace`;
    ctx.textAlign = 'left';
    ctx.fillText(`SKU: ${product.sku} · ${product.category.toUpperCase()}`, textLeft, titleY - 14 * s);

    ctx.fillStyle = pal.textPrimary;
    ctx.font = `900 ${Math.round((isVertical ? 30 : 34) * s)}px Inter, system-ui, sans-serif`;
    wrapText(ctx, scene.title, textLeft, titleY + 26 * s, textW, 40 * s, 2);

    const bullets = scene.bullets ?? [scene.subtitle];
    const startY = titleY + 112 * s;
    const stepY = isVertical ? 68 * s : 58 * s;
    bullets.slice(0, 3).forEach((b, bi) => {
      const reveal = Math.max(0, Math.min(1, (localProgress - bi * 0.16) * 4));
      if (reveal <= 0) return;
      ctx.save();
      ctx.globalAlpha = reveal;
      ctx.fillStyle = pal.isLight ? 'rgba(2, 132, 199, 0.1)' : 'rgba(56, 189, 248, 0.14)';
      ctx.beginPath();
      ctx.roundRect(textLeft, startY + bi * stepY - 24 * s, textW, 48 * s, 12 * s);
      ctx.fill();
      ctx.fillStyle = '#10b981';
      ctx.font = `900 ${Math.round(20 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText('✓', textLeft + 14 * s, startY + bi * stepY + 6 * s);
      ctx.fillStyle = pal.textPrimary;
      ctx.font = `600 ${Math.round(18 * s)}px Inter, system-ui, sans-serif`;
      wrapText(ctx, b, textLeft + 42 * s, startY + bi * stepY + 5 * s, textW - 56 * s, 22 * s, 2);
      ctx.restore();
    });
  } else if (scene.type === 'COMPARISON') {
    // Split-Screen Before vs After
    ctx.fillStyle = pal.textPrimary;
    ctx.font = `900 ${Math.round((isVertical ? 30 : 34) * s)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(scene.title, cx, contentTop + 34 * s);

    const colGap = 18 * s;
    const colW = (safeW - colGap) / 2;
    const boxTop = contentTop + 66 * s;
    const boxH = Math.min(contentH - 86 * s, isVertical ? 450 * s : 340 * s);

    // Left: BEFORE (Red)
    ctx.fillStyle = 'rgba(127, 29, 29, 0.65)';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.roundRect(padX, boxTop, colW, boxH, 20 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fca5a5';
    ctx.font = `900 ${Math.round(22 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText('❌ TRƯỚC ĐÂY', padX + colW / 2, boxTop + 42 * s);

    // Right: AFTER (Emerald)
    ctx.fillStyle = 'rgba(6, 78, 59, 0.72)';
    ctx.strokeStyle = '#10b981';
    ctx.beginPath();
    ctx.roundRect(padX + colW + colGap, boxTop, colW, boxH, 20 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#6ee7b7';
    ctx.fillText('✅ SAU KHI DÙNG', padX + colW + colGap + colW / 2, boxTop + 42 * s);

    const pairs = (scene.bullets ?? []).map((row) => row.split('|'));
    pairs.forEach(([beforeTxt, afterTxt], idx) => {
      const ry = boxTop + 98 * s + idx * (isVertical ? 105 * s : 78 * s);
      ctx.font = `600 ${Math.round((isVertical ? 17 : 19) * s)}px Inter, system-ui, sans-serif`;
      ctx.fillStyle = '#fee2e2';
      wrapText(ctx, beforeTxt || '', padX + colW / 2, ry, colW - 28 * s, 24 * s, 3);
      ctx.fillStyle = '#d1fae5';
      wrapText(ctx, afterTxt || '', padX + colW + colGap + colW / 2, ry, colW - 28 * s, 24 * s, 3);
    });
  } else if (scene.type === 'CHART') {
    // Animated KPI Bar Chart Scene
    const cardH = Math.min(contentH - 16 * s, isVertical ? 510 * s : 390 * s);
    const cardTop = midY - cardH / 2;
    ctx.fillStyle = pal.cardBg;
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.roundRect(padX, cardTop, safeW, cardH, 26 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.textPrimary;
    ctx.font = `900 ${Math.round((isVertical ? 28 : 32) * s)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(scene.title, cx, cardTop + 52 * s);

    const bars = [
      { label: 'Chốt đơn', val: '+280%', pct: 0.92, color: '#10b981' },
      { label: 'Tiết kiệm', val: '-65%', pct: 0.72, color: '#38bdf8' },
      { label: 'Chuẩn kho', val: '99.9%', pct: 0.98, color: '#fbbf24' },
      { label: 'ROI 90 ngày', val: '3.4x', pct: 0.85, color: '#f43f5e' },
    ];
    const growth = Math.min(1, localProgress * 1.9);
    const chartBottom = cardTop + cardH - 64 * s;
    const maxBarH = cardH - 180 * s;
    const slotW = (safeW - 80 * s) / bars.length;

    bars.forEach((b, bi) => {
      const bx = padX + 40 * s + bi * slotW + slotW * 0.18;
      const bw = slotW * 0.64;
      const bh = maxBarH * b.pct * growth;

      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.roundRect(bx, chartBottom - bh, bw, Math.max(8 * s, bh), [12 * s, 12 * s, 4 * s, 4 * s]);
      ctx.fill();

      ctx.fillStyle = pal.textPrimary;
      ctx.font = `900 ${Math.round(22 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(b.val, bx + bw / 2, chartBottom - bh - 12 * s);

      ctx.fillStyle = pal.textMuted;
      ctx.font = `700 ${Math.round(16 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(b.label, bx + bw / 2, chartBottom + 28 * s);
    });
  } else if (scene.type === 'TESTIMONIAL') {
    const cardH = Math.min(contentH - 20 * s, isVertical ? 480 * s : 370 * s);
    const cardTop = midY - cardH / 2;
    ctx.fillStyle = pal.cardBg;
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.roundRect(padX, cardTop, safeW, cardH, 28 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.font = `900 ${Math.round(42 * s)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('★ ★ ★ ★ ★', cx, cardTop + 72 * s);

    ctx.fillStyle = pal.textPrimary;
    ctx.font = `700 ${Math.round((isVertical ? 26 : 30) * s)}px Inter, system-ui, sans-serif`;
    wrapText(ctx, scene.subtitle, cx, cardTop + 140 * s, safeW - 84 * s, 38 * s, 4);

    (scene.bullets ?? []).slice(0, 2).forEach((author, ai) => {
      ctx.fillStyle = pal.accent;
      ctx.font = `700 ${Math.round(19 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(author, cx, cardTop + cardH - (66 - ai * 32) * s);
    });
  } else if (scene.type === 'PRICING') {
    const origPrice = Math.round(product.price * 1.25);
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.textMuted;
    ctx.font = `700 ${Math.round(28 * s)}px Inter, system-ui, sans-serif`;
    const origText = `Giá niêm yết: ${origPrice.toLocaleString('vi-VN')}đ`;
    ctx.fillText(origText, cx, midY - 125 * s);
    const ow = ctx.measureText(origText).width;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(cx - ow / 2, midY - 134 * s);
    ctx.lineTo(cx + ow / 2, midY - 134 * s);
    ctx.stroke();

    const pulse = 1 + Math.sin(t * 8) * 0.03;
    ctx.save();
    ctx.translate(cx, midY - 12 * s);
    ctx.scale(pulse, pulse);
    const pillW = Math.min(520 * s, safeW - 24 * s);
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.roundRect(-pillW / 2, -78 * s, pillW, 156 * s, 30 * s);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = `900 ${Math.round(22 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText('GIÁ ƯU ĐÃI ĐỘC QUYỀN HÔM NAY', 0, -28 * s);
    ctx.font = `900 ${Math.round(50 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText(`${product.price.toLocaleString('vi-VN')}đ`, 0, 38 * s);
    ctx.restore();

    ctx.fillStyle = pal.textPrimary;
    ctx.font = `700 ${Math.round(20 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText(`Kho còn ${product.stock} suất · Tặng kèm Training 1-1 & Hỗ trợ 24/7`, cx, midY + 128 * s);
  } else if (scene.type === 'FAQ') {
    const cardH = Math.min(contentH - 20 * s, isVertical ? 470 * s : 360 * s);
    const cardTop = midY - cardH / 2;
    ctx.fillStyle = pal.cardBg;
    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.roundRect(padX, cardTop, safeW, cardH, 26 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#818cf8';
    ctx.font = `900 ${Math.round(22 * s)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText('❓ CÂU HỎI THƯỜNG GẶP', padX + 36 * s, cardTop + 54 * s);

    ctx.fillStyle = pal.textPrimary;
    ctx.font = `900 ${Math.round((isVertical ? 28 : 32) * s)}px Inter, system-ui, sans-serif`;
    wrapText(ctx, scene.title, padX + 36 * s, cardTop + 108 * s, safeW - 72 * s, 38 * s, 3);

    ctx.fillStyle = '#34d399';
    ctx.font = `700 ${Math.round((isVertical ? 22 : 24) * s)}px Inter, system-ui, sans-serif`;
    wrapText(ctx, `💡 ${scene.subtitle}`, padX + 36 * s, cardTop + 235 * s, safeW - 72 * s, 32 * s, 4);
  } else {
    // CTA & Outro
    const pulse = 1 + Math.sin(t * 10) * 0.05;
    ctx.fillStyle = pal.cardBg;
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 4 * s;
    const boxW = Math.min(440 * s, safeW - 40 * s);
    ctx.beginPath();
    ctx.roundRect(cx - boxW / 2, midY - 155 * s, boxW, 100 * s, 24 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.accent;
    ctx.font = `900 ${Math.round(34 * s)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(companyName.toUpperCase(), cx, midY - 94 * s);

    ctx.save();
    ctx.translate(cx, midY + 18 * s);
    ctx.scale(pulse, pulse);
    const btnW = Math.min(480 * s, safeW - 32 * s);
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.roundRect(-btnW / 2, -48 * s, btnW, 96 * s, 48 * s);
    ctx.fill();
    ctx.fillStyle = '#022c22';
    ctx.font = `900 ${Math.round(28 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText('🚀 ĐẶT NGAY HÔM NAY', 0, 10 * s);
    ctx.restore();

    ctx.fillStyle = pal.textPrimary;
    ctx.font = `700 ${Math.round(21 * s)}px Inter, system-ui, sans-serif`;
    wrapText(ctx, scene.title, cx, midY + 115 * s, safeW - 60 * s, 28 * s, 2);
  }

  ctx.restore(); // end scene enter transform

  // 4b. Floating 3D Picture-in-Picture (PiP) Image Card if layout === 'PIP' (or on PRICING/other scenes with custom image)
  if (activeVisualImg && (imgLayout === 'PIP' || (scene.type !== 'SOLUTION' && scene.type !== 'FEATURE' && imgLayout === 'SPLIT'))) {
    const pipW = isVertical ? 210 * s : 240 * s;
    const pipH = isVertical ? 148 * s : 168 * s;
    const pipX = width - padX - pipW - 10 * s;
    const pipY = headerY + 74 * s;
    const floatY = Math.sin(t * 3.2) * 5 * s;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 24 * s;
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 4 * s;
    drawKenBurnsImage(activeVisualImg, pipX, pipY + floatY, pipW, pipH, 18 * s, 1);
    ctx.beginPath();
    ctx.roundRect(pipX, pipY + floatY, pipW, pipH, 18 * s);
    ctx.stroke();
    ctx.restore();
  }

  // 4c. Glitch Chromatic Scan Bars during Glitch transition
  if (transition === 'GLITCH' && transT < 0.85) {
    ctx.save();
    ctx.globalAlpha = (1 - transT) * 0.45;
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(0, ((t * 900) % height), width, 12 * s);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(0, ((t * 1300 + 180) % height), width, 8 * s);
    ctx.restore();
  }

  // 4d. Animated Sticker Overlay (🔥 FLASH SALE, ⭐ 5.0 ĐÁNH GIÁ, etc.)
  if (scene.sticker && scene.sticker !== 'NONE') {
    const stk = STICKER_OPTIONS[scene.sticker];
    const bounce = 1 + Math.sin(t * 9) * 0.065;
    const tilt = Math.sin(t * 4.5) * 0.05;
    ctx.save();
    ctx.translate(padX + 125 * s, headerY + 96 * s);
    ctx.rotate(tilt);
    ctx.scale(bounce, bounce);
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 16 * s;
    ctx.fillStyle = stk.bg;
    ctx.beginPath();
    ctx.roundRect(-115 * s, -22 * s, 230 * s, 44 * s, 22 * s);
    ctx.fill();
    ctx.fillStyle = stk.fg;
    ctx.font = `900 ${Math.round(18 * s)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(stk.label, 0, 6 * s);
    ctx.restore();
  }

  // 5. Auto Subtitles / Karaoke Strip
  if (showSubtitles) {
    drawAutoSubtitle(ctx, scene.subtitle, width, height, s, localProgress, subtitleStyle, isVertical);
  }

  // 5b. Reactive Audio Waveform Visualizer above progress bar
  const barY = height - 24 * s;
  const barCount = 28;
  const waveW = safeW * 0.55;
  const waveX = cx - waveW / 2;
  const stepW = waveW / barCount;
  const energy = Math.max(0.25, musicVolume);
  ctx.save();
  for (let wi = 0; wi < barCount; wi++) {
    const norm = Math.abs(Math.sin(t * 7.5 + wi * 0.55) * Math.cos(t * 3.8 + wi * 0.3));
    const h = (6 + norm * 24 * energy) * s;
    ctx.fillStyle = wi % 2 === 0 ? pal.accent : pal.secondary;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.roundRect(waveX + wi * stepW, barY - h - 6 * s, Math.max(3 * s, stepW * 0.58), h, 3 * s);
    ctx.fill();
  }
  ctx.restore();

  // 6. Overall Progress Bar
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(padX, barY, safeW, 8 * s);
  ctx.fillStyle = pal.accent;
  ctx.fillRect(padX, barY, safeW * overallProgress, 8 * s);
}

/**
 * Export a sharp high-res Cover Thumbnail (.PNG) with Hook headline + Product Image + Brand Kit
 */
export function exportVideoThumbnailPNG(config: VideoStudioConfig): string {
  const { width, height } = getResolutionForAspect(config.aspect, '720p');
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Render a crisp showcase frame combining Hook + Product Card
  const thumbScenes: StoryboardScene[] = [
    {
      id: 'THUMB',
      type: 'SOLUTION',
      title: config.scenes[0]?.title || config.product.name,
      subtitle: `${config.product.name} — Chỉ ${config.product.price.toLocaleString('vi-VN')}đ`,
      bullets: [
        `🔥 ${config.product.name}`,
        `💎 Ưu đãi chỉ ${config.product.price.toLocaleString('vi-VN')}đ`,
        `⭐ Đánh giá 4.9/5 · ${config.companyName}`,
      ],
      durationSec: 10,
      imageLayout: 'SPLIT',
      sticker: config.scenes[0]?.sticker && config.scenes[0].sticker !== 'NONE' ? config.scenes[0].sticker : 'FLASH_SALE',
      useOfficeBRoll: config.useOfficeBRoll,
    },
  ];

  drawStoryboardFrame(ctx, width, height, 4.5, {
    ...config,
    scenes: thumbScenes,
    transition: 'FADE',
    showSubtitles: false,
  });

  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  const safeSku = config.product.sku.toLowerCase().replace(/[^a-z0-9-]/g, '');
  a.download = `thumbnail-${safeSku}-${config.aspect.replace(':', 'x')}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return a.download;
}

/**
 * Legacy helper kept for backward compatibility
 */
export function drawMarketingFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  product: ProductItem,
  companyName: string,
  style: VideoStyle,
  script: VideoScript,
  progress: number,
  t: number
) {
  const scenes: StoryboardScene[] = [
    { id: 'SC-1', type: 'HOOK', title: script.hook, subtitle: script.hook, durationSec: 2.2 },
    { id: 'SC-2', type: 'SOLUTION', title: product.name, subtitle: script.intro, bullets: script.features, durationSec: 3.0 },
    { id: 'SC-3', type: 'PRICING', title: script.offer, subtitle: script.offer, durationSec: 2.0 },
    { id: 'SC-4', type: 'CTA', title: script.cta, subtitle: script.cta, durationSec: 1.8 },
  ];
  const theme: VideoThemeId = style === 'Flash Sale' ? 'FLASH_FIRE' : style === 'Review' ? 'LUXURY_CORP' : 'CYBERPUNK';
  drawStoryboardFrame(ctx, width, height, progress * 9.0 + (t * 0), {
    product,
    companyName,
    style,
    aspect: height > width ? '9:16' : '16:9',
    quality: '720p',
    theme,
    scenes,
    showSubtitles: true,
    subtitleStyle: 'GLASS_BOX',
    musicTrack: 'MODERN_TECH',
    musicVolume: 0.4,
    useOfficeBRoll: false,
  });
}

function pickSupportedMimeType(hasAudio: boolean): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = hasAudio
    ? [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
        'video/mp4',
      ]
    : [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
        'video/mp4',
      ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

/**
 * Dynamic Web Audio API 4-Style Synth Generator + Custom Audio Upload Mixer (memory safe for 1–5 min!)
 */
async function createMixedAudioStream(
  track: MusicTrackId,
  volume: number,
  durationSec: number,
  customAudioBuffer?: ArrayBuffer | null
): Promise<{ stream: MediaStream | null; cleanup: () => void }> {
  if (volume <= 0.01) return { stream: null, cleanup: () => {} };
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return { stream: null, cleanup: () => {} };

    const audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume().catch(() => {});
    }
    const dest = audioCtx.createMediaStreamDestination();
    const masterGain = audioCtx.createGain();
    masterGain.gain.value = Math.max(0, Math.min(1, volume)) * 0.35;
    masterGain.connect(dest);

    let intervalId: number | null = null;
    let customSource: AudioBufferSourceNode | null = null;

    if (track === 'CUSTOM' && customAudioBuffer) {
      try {
        const cloned = customAudioBuffer.slice(0);
        const decoded = await audioCtx.decodeAudioData(cloned);
        customSource = audioCtx.createBufferSource();
        customSource.buffer = decoded;
        customSource.loop = true;
        customSource.connect(masterGain);
        customSource.start();
      } catch {
        // Fallback to synth below if audio decode fails
      }
    }

    if (!customSource) {
      const presets: Record<
        Exclude<MusicTrackId, 'CUSTOM'>,
        { bpm: number; notes: number[]; wave: OscillatorType; kick: boolean }
      > = {
        FLASH_UPBEAT: {
          bpm: 128,
          notes: [261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, 392.0],
          wave: 'triangle',
          kick: true,
        },
        MODERN_TECH: {
          bpm: 116,
          notes: [220.0, 261.63, 329.63, 392.0, 329.63, 261.63, 293.66, 329.63],
          wave: 'sine',
          kick: true,
        },
        CORP_PRO: {
          bpm: 104,
          notes: [196.0, 246.94, 293.66, 392.0, 329.63, 293.66, 246.94, 220.0],
          wave: 'triangle',
          kick: false,
        },
        LOFI_CHILL: {
          bpm: 84,
          notes: [174.61, 220.0, 261.63, 329.63, 196.0, 246.94, 293.66, 261.63],
          wave: 'sine',
          kick: false,
        },
      };

      const cfg = presets[track === 'CUSTOM' ? 'MODERN_TECH' : track];
      const stepMs = Math.round((60 / cfg.bpm / 2) * 1000);
      let step = 0;

      // Real-time scheduler avoids allocating thousands of oscillator nodes up-front for 5-minute videos!
      const playStep = () => {
        if (audioCtx.state === 'closed') return;
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = cfg.wave;
        osc.frequency.setValueAtTime(cfg.notes[step % cfg.notes.length], now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(0.32, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + (stepMs / 1000) * 0.92);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + stepMs / 1000);

        if (cfg.kick && step % 2 === 0) {
          const kick = audioCtx.createOscillator();
          const kg = audioCtx.createGain();
          kick.type = 'sine';
          kick.frequency.setValueAtTime(132, now);
          kick.frequency.exponentialRampToValueAtTime(42, now + 0.12);
          kg.gain.setValueAtTime(0.65, now);
          kg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
          kick.connect(kg);
          kg.connect(masterGain);
          kick.start(now);
          kick.stop(now + 0.15);
        }
        step++;
      };

      playStep();
      intervalId = window.setInterval(playStep, stepMs);
      // Safety stop after duration + 2s
      window.setTimeout(() => {
        if (intervalId !== null) window.clearInterval(intervalId);
      }, (durationSec + 2) * 1000);
    }

    return {
      stream: dest.stream,
      cleanup: () => {
        if (intervalId !== null) window.clearInterval(intervalId);
        try {
          customSource?.stop();
        } catch {
          // ignore
        }
        try {
          void audioCtx.close();
        } catch {
          // ignore
        }
      },
    };
  } catch {
    return { stream: null, cleanup: () => {} };
  }
}

export function getResolutionForAspect(aspect: VideoAspect, quality: VideoQuality): { width: number; height: number } {
  if (quality === '480p') {
    if (aspect === '9:16') return { width: 480, height: 854 };
    if (aspect === '1:1') return { width: 480, height: 480 };
    return { width: 854, height: 480 };
  }
  const is1080 = quality === '1080p';
  if (aspect === '9:16') return is1080 ? { width: 1080, height: 1920 } : { width: 720, height: 1280 };
  if (aspect === '1:1') return is1080 ? { width: 1080, height: 1080 } : { width: 720, height: 720 };
  return is1080 ? { width: 1920, height: 1080 } : { width: 1280, height: 720 };
}

/**
 * Ultra-Fast Video Renderer:
 * 1. SERVER_FFMPEG (default when Backend :4000 is running): 5–10s for 2–5 min MP4 (H.264 + AAC + TTS)
 * 2. BROWSER_WEBCODECS: 22050Hz Mono OfflineAudioContext + 15/20/24 FPS WebCodecs
 * 3. MediaRecorder fallback for legacy browsers
 */
export async function renderStoryboardVideo(
  config: VideoStudioConfig,
  callbacks?: {
    onProgress?: (info: RenderProgressInfo) => void;
    signal?: AbortSignal;
  }
): Promise<GeneratedVideoResult> {
  const { width, height } = getResolutionForAspect(config.aspect, config.quality);
  const totalDurationSec = getTotalStoryboardDuration(config.scenes);
  const safeSku = config.product.sku.toLowerCase().replace(/[^a-z0-9-]/g, '');
  const durLabel = totalDurationSec >= 60 ? `${Math.round(totalDurationSec / 60)}m` : `${Math.round(totalDurationSec)}s`;

  // 1. ULTRA-FAST SERVER FFMPEG (5–10s for 2–5 minute videos!)
  if (config.renderEngine !== 'BROWSER_WEBCODECS') {
    try {
      const serverRes = await exportStoryboardWithServerFFmpeg(
        config,
        width,
        height,
        totalDurationSec,
        `nocvuong06-${safeSku}-${durLabel}-${config.quality}.mp4`,
        (ctx, w, h, tSec) => drawStoryboardFrame(ctx, w, h, tSec, config),
        callbacks
      );
      if (serverRes && serverRes.blob.size > 0) {
        const blobUrl = URL.createObjectURL(serverRes.blob);
        const fileName = `nocvuong06-${safeSku}-${durLabel}-${config.quality}.mp4`;
        if (config.autoDownload !== false) {
          triggerFileDownload(blobUrl, fileName);
        }
        const fallbackScript = generateMarketingScript(config.product, config.style, config.companyName);
        return {
          blobUrl,
          mimeType: serverRes.mimeType,
          hasAudio: serverRes.hasAudio,
          script: {
            ...fallbackScript,
            hook: config.scenes[0]?.title ?? fallbackScript.hook,
            cta: config.scenes[config.scenes.length - 1]?.subtitle ?? fallbackScript.cta,
          },
          durationSec: totalDurationSec,
          width,
          height,
          fileName,
        };
      }
    } catch (err) {
      if (err instanceof Error && err.message === 'RENDER_CANCELLED') {
        throw err;
      }
      console.warn('[VideoGenerator] Server FFmpeg unavailable, falling back to Browser WebCodecs:', err);
    }
  }

  // 2. BROWSER OFFLINE WEBCODECS (22050Hz Mono + Parallel TTS — never stalls!)
  try {
    const fastRes = await exportStoryboardWithWebCodecs(
      config,
      width,
      height,
      totalDurationSec,
      (ctx, w, h, tSec) => drawStoryboardFrame(ctx, w, h, tSec, config),
      (tSec) => getSceneAtTime(config.scenes, tSec),
      callbacks
    );

    if (fastRes && fastRes.blob.size > 0) {
      const blobUrl = URL.createObjectURL(fastRes.blob);
      const fileName = `nocvuong06-${safeSku}-${durLabel}-${config.quality}.${fastRes.ext}`;
      if (config.autoDownload !== false) {
        triggerFileDownload(blobUrl, fileName);
      }
      const fallbackScript = generateMarketingScript(config.product, config.style, config.companyName);
      return {
        blobUrl,
        mimeType: fastRes.mimeType,
        hasAudio: fastRes.hasAudio,
        script: {
          ...fallbackScript,
          hook: config.scenes[0]?.title ?? fallbackScript.hook,
          cta: config.scenes[config.scenes.length - 1]?.subtitle ?? fallbackScript.cta,
        },
        durationSec: totalDurationSec,
        width,
        height,
        fileName,
      };
    }
  } catch (err) {
    if (err instanceof Error && err.message === 'RENDER_CANCELLED') {
      throw err;
    }
    console.warn('[VideoGenerator] WebCodecs offline export failed, falling back to MediaRecorder:', err);
  }

  // 3. FALLBACK: MediaRecorder (legacy browsers)
  const fps = 24;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  drawStoryboardFrame(ctx, width, height, 0, config);

  const videoStream = canvas.captureStream(fps);
  const { stream: audioStream, cleanup: cleanupAudio } = await createMixedAudioStream(
    config.musicTrack,
    config.musicVolume,
    totalDurationSec,
    config.customAudioBuffer
  );

  const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
  let hasAudio = false;
  if (audioStream && audioStream.getAudioTracks().length > 0) {
    tracks.push(...audioStream.getAudioTracks());
    hasAudio = true;
  }
  const combinedStream = new MediaStream(tracks);
  const mimeType = pickSupportedMimeType(hasAudio);
  const chunks: BlobPart[] = [];

  const bitrate = config.quality === '1080p' ? 5_000_000 : 2_800_000;
  const recorder = mimeType
    ? new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: bitrate })
    : new MediaRecorder(combinedStream);

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  let aborted = false;

  const stopped = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      cleanupAudio();
      videoStream.getTracks().forEach((tr) => tr.stop());
      if (aborted) {
        reject(new Error('RENDER_CANCELLED'));
        return;
      }
      const finalMime = recorder.mimeType || mimeType || 'video/webm';
      const blob = new Blob(chunks, { type: finalMime });
      if (chunks.length === 0 || blob.size === 0) {
        reject(new Error('Empty video blob'));
        return;
      }
      resolve(blob);
    };
    recorder.onerror = (err) => {
      cleanupAudio();
      reject(err);
    };
  });

  // Flush chunks every 1000ms (timeslice = 1000) to avoid RAM spikes on 3–5 minute renders!
  recorder.start(1000);

  const startTs = performance.now();
  const durationMs = totalDurationSec * 1000;

  await new Promise<void>((resolveDone) => {
    let finished = false;
    let rafId = 0;

    const finish = () => {
      if (finished) return;
      finished = true;
      window.clearInterval(intervalId);
      window.cancelAnimationFrame(rafId);
      callbacks?.signal?.removeEventListener('abort', onAbort);
      resolveDone();
    };

    const onAbort = () => {
      aborted = true;
      finish();
    };
    callbacks?.signal?.addEventListener('abort', onAbort);

    const paint = () => {
      if (finished) return;
      if (callbacks?.signal?.aborted) {
        aborted = true;
        finish();
        return;
      }
      const elapsed = performance.now() - startTs;
      const currentTimeSec = Math.min(totalDurationSec, elapsed / 1000);
      const pct = Math.min(99, Math.round((elapsed / durationMs) * 100));
      const { index, scene } = getSceneAtTime(config.scenes, currentTimeSec);

      callbacks?.onProgress?.({
        pct,
        currentTimeSec,
        totalDurationSec,
        sceneIndex: index,
        totalScenes: config.scenes.length,
        sceneTitle: scene.title,
      });

      if (recorder.state === 'recording') {
        drawStoryboardFrame(ctx, width, height, currentTimeSec, config);
      }

      if (elapsed >= durationMs) {
        finish();
      }
    };

    const rafLoop = () => {
      paint();
      if (!finished) rafId = window.requestAnimationFrame(rafLoop);
    };

    const intervalId = window.setInterval(paint, 33);
    rafId = window.requestAnimationFrame(rafLoop);
  });

  if (recorder.state === 'recording') {
    try {
      recorder.requestData();
    } catch {
      // ignore
    }
    recorder.stop();
  }

  const blob = await stopped;
  const blobUrl = URL.createObjectURL(blob);
  const ext = (blob.type || mimeType).includes('mp4') ? 'mp4' : 'webm';
  const fileName = `nocvuong06-${safeSku}-${durLabel}-${config.quality}.${ext}`;
  if (config.autoDownload !== false) {
    triggerFileDownload(blobUrl, fileName);
  }

  const fallbackScript = generateMarketingScript(config.product, config.style, config.companyName);
  return {
    blobUrl,
    mimeType: blob.type || mimeType || 'video/webm',
    hasAudio,
    script: {
      ...fallbackScript,
      hook: config.scenes[0]?.title ?? fallbackScript.hook,
      cta: config.scenes[config.scenes.length - 1]?.subtitle ?? fallbackScript.cta,
    },
    durationSec: totalDurationSec,
    width,
    height,
    fileName,
  };
}

/**
 * Fast 9s Auto-Pilot video wrapper (keeps @CMO autonomous production working seamlessly)
 */
export async function renderMarketingVideo(opts: VideoRenderOptions): Promise<GeneratedVideoResult> {
  const scenes = generateMultiSceneStoryboard(opts.product, opts.companyName, opts.style, 15).map((sc) => ({
    ...sc,
    durationSec: sc.durationSec * 0.6, // ~9s quick autonomous clip
  }));
  const theme: VideoThemeId =
    opts.style === 'Flash Sale' ? 'FLASH_FIRE' : opts.style === 'Review' ? 'LUXURY_CORP' : 'CYBERPUNK';
  return renderStoryboardVideo(
    {
      product: opts.product,
      companyName: opts.companyName,
      style: opts.style,
      aspect: opts.aspect,
      quality: '720p',
      theme,
      scenes,
      showSubtitles: true,
      subtitleStyle: 'GLASS_BOX',
      musicTrack: opts.style === 'Flash Sale' ? 'FLASH_UPBEAT' : 'MODERN_TECH',
      musicVolume: 0.45,
      useOfficeBRoll: false,
      voiceoverEnabled: true,
      ttsVoice: 'vi-VN-HoaiMyNeural',
      autoDownload: false,
    },
    {
      onProgress: (info) => opts.onProgress?.(info.pct),
    }
  );
}
