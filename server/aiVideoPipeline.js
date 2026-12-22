import fs from 'fs';
import path from 'path';
import { execFile, execFileSync } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import axios from 'axios';
import ffmpegStaticPath from 'ffmpeg-static';
import fluentFfmpeg from 'fluent-ffmpeg';
import { generateVietnameseTTSBuffer } from './ttsService.js';
import { resolveDataDir } from './dataDir.js';
import { videoProConfig } from './videoProConfig.js';
import { callGeminiProMultimodal, getSharedGeminiKey, getSharedOpenAIKey } from './aiBrain.js';
import { getPresenterById, readImageAsGeminiInlineData } from './presenterManager.js';
import {
  renderPresenterCompositeClip,
  saveDataUrlImageToJob,
  tryGenerateLipSyncClip,
} from './presenterSync.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PERSIST_ROOT = resolveDataDir();

export const AI_TEMP_ROOT = path.join(PERSIST_ROOT, 'temp');
export const AI_OUTPUTS_DIR = path.join(PERSIST_ROOT, 'outputs');
export const AI_ASSETS_DIR = path.join(__dirname, 'assets');
const STOCK_CACHE_DIR = path.join(AI_ASSETS_DIR, 'stock');
const HEADSET_3D_DIR = path.join(AI_ASSETS_DIR, '3d_presenter_headset');
const RECENT_INDEX_PATH = path.join(AI_OUTPUTS_DIR, 'recent_videos.json');

function isHeadset3DRequest({ template = '', topic = '', productInfo = null, style = '' } = {}) {
  const hay = `${template} ${topic} ${productInfo?.name || ''} ${productInfo?.sku || ''} ${style}`.toLowerCase();
  const mentionsHeadset =
    hay.includes('tai nghe') || hay.includes('chống ồn') || hay.includes('headset') || hay.includes('hs-pro');
  return template === 'character_3d_product' || mentionsHeadset;
}

function copyBundled3DHeadsetScene(sceneIndex, outPath) {
  const idx = ((Number(sceneIndex) || 0) % 5 + 5) % 5;
  const srcPath = path.join(HEADSET_3D_DIR, `scene_${idx}.jpg`);
  if (fs.existsSync(srcPath) && fs.statSync(srcPath).size > 8000) {
    fs.copyFileSync(srcPath, outPath);
    return true;
  }
  return false;
}

for (const dir of [AI_TEMP_ROOT, AI_OUTPUTS_DIR, AI_ASSETS_DIR, STOCK_CACHE_DIR]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// 20 verified zero-watermark HD scene photographs matched to business/tech/sales/marketing topics
const CURATED_SCENE_PHOTOS = [
  { key: 'office_hq_1', tags: ['văn phòng', 'trụ sở', 'office', 'headquarters', '3d', 'doanh nghiệp', 'mở đầu', 'tầm nhìn', 'building'], url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1080&q=80' },
  { key: 'office_hq_2', tags: ['tòa nhà', 'skyline', 'corporate', 'tower', 'doanh nghiệp', 'headquarters', 'kiến trúc'], url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1080&q=80' },
  { key: 'problem_busy_1', tags: ['vấn đề', 'nỗi đau', 'chậm', 'alert', 'stressed', 'dashboard', 'quá tải', 'phân tích'], url: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1080&q=80' },
  { key: 'problem_busy_2', tags: ['đội ngũ', 'team', 'họp', 'phản hồi', 'vận hành', 'busy', 'work'], url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1080&q=80' },
  { key: 'ai_tech_1', tags: ['ai', 'trí tuệ', 'tự động', 'hologram', 'công nghệ', 'futuristic', 'giải pháp', 'tương lai', '3d'], url: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1080&q=80' },
  { key: 'ai_tech_2', tags: ['server', 'chip', 'tech', 'hệ thống', 'kỹ thuật', 'mạch', 'circuit', 'cloud'], url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1080&q=80' },
  { key: 'sales_growth_1', tags: ['doanh thu', 'bán hàng', 'tăng trưởng', 'biểu đồ', 'chart', 'sales', 'revenue', 'chốt đơn', '300%'], url: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1080&q=80' },
  { key: 'sales_growth_2', tags: ['thanh toán', 'pos', 'mua', 'khách hàng', 'đơn hàng', 'checkout', 'retail', 'chốt đơn'], url: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1080&q=80' },
  { key: 'warehouse_1', tags: ['kho', 'giao hàng', 'vận chuyển', 'warehouse', 'logistics', 'tồn kho', 'shelves'], url: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1080&q=80' },
  { key: 'warehouse_2', tags: ['hàng hóa', 'đóng gói', 'kiểm kho', 'inventory', 'delivery', 'shipping'], url: 'https://images.unsplash.com/photo-1553413077-190dd305871c?auto=format&fit=crop&w=1080&q=80' },
  { key: 'studio_1', tags: ['video', 'marketing', 'studio', 'quay', 'sáng tạo', 'nội dung', 'tiktok', 'camera'], url: 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=1080&q=80' },
  { key: 'studio_2', tags: ['âm thanh', 'thu âm', 'media', 'dựng phim', 'edit', 'creative', 'production'], url: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=1080&q=80' },
  { key: 'mobile_report_1', tags: ['điện thoại', 'mobile', 'báo cáo', 'zalo', 'app', 'smartphone', 'đa nền tảng'], url: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=1080&q=80' },
  { key: 'mobile_report_2', tags: ['laptop', 'quản trị', 'số liệu', 'analytics', 'tức thời', 'minh bạch'], url: 'https://images.unsplash.com/photo-1551434678-e076c223a692?auto=format&fit=crop&w=1080&q=80' },
  { key: 'team_success_1', tags: ['thành công', 'hiệu quả', 'hợp tác', 'celebrat', 'leadership', 'executive', 'đột phá'], url: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1080&q=80' },
  { key: 'team_success_2', tags: ['nhân sự', 'chuyên nghiệp', 'tư vấn', 'review', 'đánh giá', '5 sao'], url: 'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1080&q=80' },
  { key: 'luxury_offer_1', tags: ['sản phẩm', 'ưu đãi', 'flash sale', 'quà', 'vip', 'giá', 'product', 'luxury'], url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1080&q=80' },
  { key: 'luxury_offer_2', tags: ['thiết bị', 'phần cứng', 'hardware', 'gadget', 'showcase', 'cam kết'], url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1080&q=80' },
  { key: 'finale_1', tags: ['kêu gọi', 'hành động', 'cta', 'kết thúc', 'trải nghiệm', 'finale', 'tương lai', 'thành phố'], url: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1080&q=80' },
  { key: 'finale_2', tags: ['đêm', 'ánh sáng', 'city', 'night', 'bứt tốc', 'dẫn đầu', 'đăng ký'], url: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1080&q=80' },
];

export function openVideoFolderInExplorer(fileName) {
  const safeFile = fileName ? path.basename(String(fileName)) : '';
  const targetFile = safeFile ? path.join(AI_OUTPUTS_DIR, safeFile) : '';
  const hasFile = Boolean(targetFile && fs.existsSync(targetFile));

  if (process.platform === 'win32') {
    const explorerArgs = hasFile ? [`/select,${targetFile}`] : [AI_OUTPUTS_DIR];
    execFile('explorer.exe', explorerArgs, { windowsHide: false }, () => {});
    return { ok: true, openedPath: hasFile ? targetFile : AI_OUTPUTS_DIR };
  }
  return { ok: true, openedPath: hasFile ? targetFile : AI_OUTPUTS_DIR };
}

function resolveBin(name, staticCandidate) {
  if (staticCandidate && fs.existsSync(staticCandidate)) {
    try {
      execFileSync(staticCandidate, ['-version'], { stdio: 'ignore', timeout: 3000, windowsHide: true });
      return staticCandidate;
    } catch {
      // fall through
    }
  }
  try {
    execFileSync(name, ['-version'], { stdio: 'ignore', timeout: 3000, windowsHide: true });
    return name;
  } catch {
    return null;
  }
}

const FFMPEG_BIN = resolveBin('ffmpeg', ffmpegStaticPath);
const FFPROBE_BIN = resolveBin('ffprobe', null);

if (FFMPEG_BIN) {
  fluentFfmpeg.setFfmpegPath(FFMPEG_BIN);
}

// Optional realtime WebSocket progress notifier set by server/index.js
let progressBroadcaster = null;
export function setAiVideoProgressBroadcaster(fn) {
  progressBroadcaster = typeof fn === 'function' ? fn : null;
}

// In-memory job progress store (polled by GET /api/ai-video/progress/:jobId & pushed over WS)
const jobProgressMap = new Map();

export function getAiVideoJobProgress(jobId) {
  return (
    jobProgressMap.get(jobId) || {
      jobId,
      status: 'NOT_FOUND',
      pct: 0,
      stageIndex: 0,
      stage: 'Không tìm thấy tác vụ dựng video.',
      videoUrl: null,
      fileName: null,
      resolution: null,
      scenes: [],
      error: null,
    }
  );
}

function updateJobProgress(jobId, patch) {
  const prev = jobProgressMap.get(jobId) || {
    jobId,
    status: 'RUNNING',
    pct: 0,
    stageIndex: 1,
    stage: '',
    videoUrl: null,
    fileName: null,
    resolution: null,
    durationSec: 0,
    elapsedSec: 0,
    sizeBytes: 0,
    scenes: [],
    error: null,
  };
  const next = { ...prev, ...patch, updatedAt: Date.now() };
  jobProgressMap.set(jobId, next);
  if (progressBroadcaster) {
    try {
      progressBroadcaster({ type: 'AI_VIDEO_PROGRESS', ...next });
    } catch {
      // ignore ws errors
    }
  }
  return next;
}

export function getAspectDimensions(aspectRatio = '9:16') {
  if (aspectRatio === '16:9') return { width: 1280, height: 720 };
  if (aspectRatio === '1:1') return { width: 720, height: 720 };
  return { width: 720, height: 1280 };
}

function ensureJobDir(jobId) {
  const safeId = String(jobId || `job_${Date.now().toString(36)}`).replace(/[^a-zA-Z0-9_-]/g, '');
  const jobDir = path.join(AI_TEMP_ROOT, safeId);
  if (!fs.existsSync(jobDir)) fs.mkdirSync(jobDir, { recursive: true });
  return { jobId: safeId, jobDir };
}

export function getAiVideoCapabilities() {
  const hasFalKey = Boolean(videoProConfig.getFalKey());
  const hasReplicateKey = Boolean((process.env.REPLICATE_API_TOKEN || '').trim());
  const hasGeminiKey = Boolean(getSharedGeminiKey());
  const hasOpenAiKey = Boolean(getSharedOpenAIKey());
  const voiceCloneReady = videoProConfig.getElevenLabsConfig().enabled;
  return {
    ffmpegReady: Boolean(FFMPEG_BIN),
    ffprobeReady: Boolean(FFPROBE_BIN),
    hasFalKey,
    hasReplicateKey,
    hasGeminiKey,
    hasOpenAiKey,
    voiceCloneReady,
    geminiModel: hasGeminiKey ? 'gemini-3.1-flash-lite / gemini-3-flash' : null,
    lipSyncTierLabel: hasFalKey
      ? 'Tầng 1: Lip-Sync AI Thật (Fal SadTalker)'
      : 'Tầng 2: Talking MC FFmpeg + Sóng âm (Miễn phí 100%)',
    tier1Ready: hasFalKey || hasReplicateKey,
    activeTierLabel:
      hasFalKey
        ? 'Tầng 1: Fal.ai Lip-Sync Thật + 30 FPS'
        : hasReplicateKey
        ? 'Tầng 1: Replicate Video AI Chuyển động Thật'
        : hasGeminiKey
        ? `Gemini 3 Director + Talking MC${voiceCloneReady ? ' + Voice Clone' : ''}`
        : 'Tầng 2: Talking MC + Ảnh HD 30 FPS (Miễn phí)',
  };
}

function getSceneCountForDuration(durationTarget = 45) {
  const d = Number(durationTarget) || 45;
  if (d >= 85) return 8;
  if (d >= 42) return 6;
  return 5;
}

function getStylePromptSuffix(style = 'Điện ảnh 3D (UE5)') {
  const s = String(style || '').toLowerCase();
  if (s.includes('tương lai') || s.includes('saas') || s.includes('công nghệ')) {
    return 'futuristic sci-fi high-tech studio, neon cyan and indigo volumetric holograms, sleek glass architecture, crisp depth of field, ultra detailed 8k render, no text';
  }
  if (s.includes('doanh nghiệp') || s.includes('sang trọng') || s.includes('quảng cáo')) {
    return 'luxury executive corporate commercial photography, golden hour penthouse skyline, refined minimalist glass and marble interior, cinematic lighting, 8k photorealistic, no text';
  }
  if (s.includes('pixar') || s.includes('hoạt hình')) {
    return 'charming 3D Pixar and Disney animation movie style, expressive friendly characters, vibrant warm lighting, soft global illumination, stylized modern tech world, 8k render, no text';
  }
  return 'cinematic Unreal Engine 5 3D architectural and product render, dramatic volumetric sunlight, ultra detailed modern tech headquarters, vibrant warm amber and cyan palette, 8k masterpiece, no text';
}

// ============================================================================
// RECENT VIDEOS INDEX (FOR RIGHT-COLUMN STUDIO GALLERY)
// ============================================================================
function readRecentVideos() {
  try {
    if (fs.existsSync(RECENT_INDEX_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(RECENT_INDEX_PATH, 'utf-8'));
      if (Array.isArray(parsed)) {
        return parsed.filter((item) => item?.fileName && fs.existsSync(path.join(AI_OUTPUTS_DIR, item.fileName)));
      }
    }
  } catch {
    // ignore
  }
  return [];
}

function saveRecentVideoEntry(entry) {
  try {
    const existing = readRecentVideos().filter((x) => x.fileName !== entry.fileName);
    const next = [entry, ...existing].slice(0, 12);
    fs.writeFileSync(RECENT_INDEX_PATH, JSON.stringify(next, null, 2), 'utf-8');
  } catch {
    // ignore
  }
}

export function toFfmpegFilterPath(filePath) {
  return path.resolve(filePath).replace(/\\/g, '/').replace(/:/g, '\\:');
}

export function listRecentAiVideos(baseUrl) {
  const indexed = readRecentVideos();
  const seen = new Set(indexed.map((x) => x.fileName));

  // Also include any pre-existing mp4 files in AI_OUTPUTS_DIR so gallery is never empty if outputs exist
  try {
    const diskFiles = fs
      .readdirSync(AI_OUTPUTS_DIR)
      .filter((f) => f.endsWith('.mp4'))
      .map((f) => {
        const st = fs.statSync(path.join(AI_OUTPUTS_DIR, f));
        return { name: f, size: st.size, mtime: st.mtimeMs };
      })
      .sort((a, b) => b.mtime - a.mtime);

    for (const df of diskFiles) {
      if (!seen.has(df.name)) {
        indexed.push({
          fileName: df.name,
          title: df.name.replace(/^claw3d_ai_|^video_|\.mp4$/g, 'Video AI '),
          aspectRatio: '9:16',
          resolution: '720×1280',
          durationSec: 0,
          sizeBytes: df.size,
          createdAt: new Date(df.mtime).toISOString(),
        });
      }
    }
  } catch {
    // ignore
  }

  const normalizeSceneUrl = (rawUrl) => {
    if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
    return rawUrl.replace(/^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?/i, baseUrl);
  };

  return indexed.slice(0, 8).map((item) => {
    const thumbFile = `${item.fileName}.jpg`;
    const hasThumb = fs.existsSync(path.join(AI_OUTPUTS_DIR, thumbFile));
    return {
      ...item,
      videoUrl: `${baseUrl}/outputs/${encodeURIComponent(item.fileName)}`,
      downloadUrl: `${baseUrl}/api/ai-video/download/${encodeURIComponent(item.fileName)}`,
      thumbnailUrl: hasThumb ? `${baseUrl}/outputs/${encodeURIComponent(thumbFile)}` : null,
      filePath: path.join(AI_OUTPUTS_DIR, item.fileName),
      timedScenes: Array.isArray(item.timedScenes)
        ? item.timedScenes.map((sc) => ({
            ...sc,
            imageUrl: normalizeSceneUrl(sc.imageUrl),
          }))
        : item.timedScenes,
    };
  });
}

function describeProductFor3DVisual(productInfo, topic = '') {
  const raw = `${productInfo?.name || ''} ${productInfo?.sku || ''} ${topic || ''}`.toLowerCase();
  if (raw.includes('tai nghe') || raw.includes('headset') || raw.includes('hs-pro') || raw.includes('chống ồn')) {
    return {
      objectEn: 'sleek matte-black over-ear active noise-cancelling wireless headphones with plush earcups and boom microphone',
      wearingEn: 'wearing a sleek matte-black noise-cancelling headset with boom microphone over their ears while holding a second matte-black over-ear noise-cancelling headphone in their right hand',
      isHeadset: true,
    };
  }
  if (raw.includes('bàn phím') || raw.includes('keyboard')) {
    return {
      objectEn: 'sleek compact mechanical RGB backlit developer keyboard',
      wearingEn: 'holding up a sleek compact mechanical RGB backlit keyboard proudly toward the camera',
      isHeadset: false,
    };
  }
  if (raw.includes('đèn') || raw.includes('ring') || raw.includes('studio')) {
    return {
      objectEn: 'sleek glowing LED studio ring light kit on compact tripod',
      wearingEn: 'presenting a glowing LED studio ring light kit in a modern creator studio',
      isHeadset: false,
    };
  }
  if (raw.includes('camera') || raw.includes('điểm danh') || raw.includes('face')) {
    return {
      objectEn: 'sleek modern white and black AI facial recognition smart security camera',
      wearingEn: 'holding up a sleek modern AI facial recognition smart camera in their right hand',
      isHeadset: false,
    };
  }
  if (raw.includes('pos') || raw.includes('máy quét') || raw.includes('scan')) {
    return {
      objectEn: 'sleek modern touchscreen POS payment terminal and wireless AI barcode scanner',
      wearingEn: 'holding a sleek modern wireless POS smart device toward the camera',
      isHeadset: false,
    };
  }
  if (raw.includes('server') || raw.includes('rack') || raw.includes('node')) {
    return {
      objectEn: 'compact high-tech matte-black mini AI server cube with glowing cyan LED strips',
      wearingEn: 'holding a compact high-tech mini AI server cube with glowing cyan LEDs',
      isHeadset: false,
    };
  }
  if (raw.includes('màn hình') || raw.includes('led')) {
    return {
      objectEn: 'ultra-thin glowing 4K business dashboard tablet and smart monitor display',
      wearingEn: 'holding a sleek glowing glass tablet displaying colorful 3D business KPI charts',
      isHeadset: false,
    };
  }
  return {
    objectEn: `sleek modern high-tech flagship product (${String(productInfo?.name || topic || 'smart device').slice(0, 60)})`,
    wearingEn: `holding up a sleek modern flagship tech product (${String(productInfo?.name || topic || 'smart device').slice(0, 60)}) proudly in their right hand`,
    isHeadset: false,
  };
}

// ============================================================================
// STEP 1: SMART SCRIPT & SCENE GENERATOR (GEMINI / OPENAI + ZERO-KEY FALLBACK)
// ============================================================================
function buildFallbackScenes({
  topic,
  productInfo,
  durationTarget = 45,
  style = 'Điện ảnh 3D (UE5)',
  template = 'tiktok_ad',
  mcName = '',
  companyName = 'CLAW3D',
}) {
  const subject = String(productInfo?.name || topic || 'Tai nghe Chống ồn CSKH').trim();
  const priceText = productInfo?.price
    ? `${Math.round(Number(productInfo.price)).toLocaleString('vi-VN')} đồng`
    : 'mức ưu đãi cực kỳ hấp dẫn hôm nay';
  const styleSuffix = getStylePromptSuffix(style);
  const count = getSceneCountForDuration(durationTarget);

  // SPECIAL MODE: 3D PIXAR CHARACTER HOLDING & PRESENTING THE PRODUCT (matches user reference 100%!)
  if (template === 'character_3d_product') {
    const prodVis = describeProductFor3DVisual(productInfo, topic);
    const presenterLabel = mcName || 'Ngọc Vương';
    const coLabel = companyName || 'CLAW3D';
    const charBase =
      'Pixar Disney 3D stylized friendly young Vietnamese male presenter with neat black hair, big expressive eyes, warm confident smile, wearing a crisp navy blue collared button-up shirt with a CLAW3D lanyard ID badge';
    const officeBg =
      'inside a bright modern corporate glass office hallway with warm wooden wall cabinets and glass partition walls, clean cinematic studio lighting, 8k 3D animation render, sharp focus, no text, no watermark';

    const charScenes = [
      {
        title: 'Chào & Giơ Sản Phẩm 3D',
        caption: `${subject.toUpperCase()}`,
        narration: `Xin chào, tôi là ${presenterLabel} từ ${coLabel}. Trên tay tôi là ${subject} giúp làm việc tập trung và chuyên nghiệp suốt cả ngày!`,
        visualPrompt: `medium portrait shot of ${charBase}, ${prodVis.wearingEn}, gesturing warmly with their other hand toward the camera, ${officeBg}`,
        shotType: 'PRODUCT_FULL',
      },
      {
        title: 'Trải Nghiệm Chống Ồn Thực Tế',
        caption: prodVis.isHeadset ? 'CHỐNG ỒN CHỦ ĐỘNG ANC 🎧' : 'TÍNH NĂNG VƯỢT TRỘI ✨',
        narration: prodVis.isHeadset
          ? `Công nghệ chống ồn chủ động lọc sạch tạp âm văn phòng, micro thu âm trong trẻo giúp chăm sóc khách hàng rõ từng câu chữ.`
          : `Thiết kế tinh gọn hiện đại tích hợp công nghệ thông minh, giúp đội ngũ thao tác nhanh chóng và nâng cao hiệu suất mỗi ngày.`,
        visualPrompt: `close-up medium shot of ${charBase}, actively demonstrating ${prodVis.objectEn} with a happy amazed expression, pointing gently at the product details, subtle glowing cyan acoustic energy ring in the air, ${officeBg}`,
        shotType: 'PRODUCT_FULL',
      },
      {
        title: 'Cận Cảnh Thiết Kế Cao Cấp',
        caption: 'THIẾT KẾ ÊM ÁI & BỀN BỈ 💎',
        narration: prodVis.isHeadset
          ? `Đệm tai mềm êm đeo tám tiếng không đau tai, khung nhẹ bền bỉ cùng kết nối không dây ổn định chỉ một chạm.`
          : `Chất liệu hoàn thiện cao cấp, độ bền vượt trội và sẵn sàng đồng bộ mượt mà với toàn bộ hệ thống vận hành doanh nghiệp.`,
        visualPrompt: `${charBase} holding ${prodVis.objectEn} closer to the camera with both hands to showcase its sleek matte finish and premium build quality, shallow depth of field, ${officeBg}`,
        shotType: 'PRODUCT_FULL',
      },
      {
        title: 'Ứng Dụng Thực Chiến Hiệu Quả',
        caption: 'CHUẨN PHÒNG THU 5 SAO ⭐',
        narration: `Hàng trăm đội ngũ bán hàng và chăm sóc khách hàng đã tin dùng ${subject} để chốt đơn nhanh hơn và nâng tầm trải nghiệm khách VIP.`,
        visualPrompt: `${charBase} ${prodVis.isHeadset ? 'wearing the sleek matte-black noise-cancelling headset with boom mic' : `using ${prodVis.objectEn}`} while smiling confidently beside a sleek glass office desk with soft glowing 5-star icons, ${officeBg}`,
        shotType: 'PRODUCT_FULL',
      },
      {
        title: 'Ưu Đãi & Chốt Đơn Ngay',
        caption: 'ƯU ĐÃI HÔM NAY 🚀',
        narration: `Giá ưu đãi hôm nay chỉ ${priceText}, bảo hành chính hãng. Nhắn tin ngay cho kênh để đặt hàng và nhận giao siêu tốc nhé!`,
        visualPrompt: `${charBase} holding up ${prodVis.objectEn} proudly in right hand while giving an enthusiastic thumbs-up gesture with left hand, warm celebratory studio rim lighting, ${officeBg}`,
        shotType: 'PRODUCT_FULL',
      },
    ];

    const pickedChar = charScenes.slice(0, Math.min(count, charScenes.length));
    const camCycle = ['push-in', 'orbit', 'pan-right', 'reveal'];
    const sfxCycle = ['pop', 'whoosh', 'pop', 'whoosh', 'ding'];
    return pickedChar.map((sc, i) => ({
      id: `SC-${i + 1}`,
      ...sc,
      cameraMotion: camCycle[i % camCycle.length],
      sfx: i === pickedChar.length - 1 ? 'ding' : sfxCycle[i % sfxCycle.length],
    }));
  }

  const hookByTemplate = {
    tiktok_ad: {
      title: 'Mở Đầu Hút Mắt',
      caption: 'ĐỪNG LƯỚT QUA! 🔥',
      narration: `Bạn có tin ${subject} đang giúp hàng loạt doanh nghiệp bứt tốc doanh thu suốt hai mươi bốn giờ mỗi ngày?`,
    },
    corp_intro: {
      title: 'Tầm Nhìn Doanh Nghiệp',
      caption: 'TƯƠNG LAI VẬN HÀNH 3D 🏢',
      narration: `Chào mừng bạn đến với ${subject}, nền tảng vận hành thông minh kết nối con người và trí tuệ nhân tạo.`,
    },
    product_review: {
      title: 'Đánh Giá Thực Tế',
      caption: 'REVIEW CHI TIẾT ⭐',
      narration: `Hôm nay hãy cùng trải nghiệm thực tế ${subject} để xem vì sao sản phẩm này đang được đánh giá năm sao.`,
    },
    flash_sale: {
      title: 'Bùng Nổ Ưu Đãi',
      caption: 'FLASH SALE GIỚI HẠN ⚡',
      narration: `Cơ hội vàng trong hôm nay để sở hữu ${subject} với mức giá ưu đãi đặc biệt chỉ từ ${priceText}!`,
    },
  };

  const firstHook = hookByTemplate[template] || hookByTemplate.tiktok_ad;

  const masterTemplates = [
    {
      title: firstHook.title,
      caption: firstHook.caption,
      narration: firstHook.narration,
      visualPrompt: `dramatic wide establishing shot of futuristic 3D corporate headquarters glowing at twilight representing ${subject}, ${styleSuffix}`,
    },
    {
      title: 'Nỗi Đau Thực Tế',
      caption: 'MẤT KHÁCH VÌ CHẬM TRỄ?',
      narration: `Nhiều đội ngũ đang mất hàng chục đơn hàng mỗi ngày vì phản hồi chậm, quản lý rời rạc và báo cáo thủ công.`,
      visualPrompt: `busy modern office workspace with glowing alert dashboards and urgent notification icons in dramatic lighting, ${styleSuffix}`,
    },
    {
      title: 'Giải Pháp Toàn Diện',
      caption: 'VẬN HÀNH TỰ ĐỘNG 24/7 ✨',
      narration: `${subject} gom trọn bán hàng, kho vận, chăm sóc khách hàng và tài chính vào một không gian 3D trực quan duy nhất.`,
      visualPrompt: `hero showcase of sleek glowing 3D command headquarters with luminous holographic analytics and AI team collaborating, ${styleSuffix}`,
    },
    {
      title: 'Chốt Đơn Thông Minh',
      caption: 'TĂNG TỐC CHỐT ĐƠN ⚡',
      narration: `Nhân sự AI tự động tư vấn đa kênh, lên đơn tức thì, tự trừ tồn kho và cập nhật doanh thu theo từng giây.`,
      visualPrompt: `close up of futuristic glass desk with emerald green rising sales charts, smart retail orders and automated logistics, ${styleSuffix}`,
    },
    {
      title: 'Kho Vận & Giao Hàng',
      caption: 'KIỂM KHO CHUẨN XÁC 📦',
      narration: `Mọi mặt hàng sắp hết đều được cảnh báo sớm và tự động bổ sung kịp thời để không bao giờ gián đoạn đơn khách.`,
      visualPrompt: `automated high-tech smart warehouse with glowing inventory shelves and sleek robotic delivery rovers, ${styleSuffix}`,
    },
    {
      title: 'Marketing Tự Động',
      caption: 'SẢN XUẤT NỘI DUNG TỨC THÌ 🎬',
      narration: `Phòng sáng tạo AI tự lên kịch bản, thiết kế hình ảnh sắc nét và xuất video quảng cáo chuyên nghiệp chỉ trong vài chục giây.`,
      visualPrompt: `modern futuristic creative video studio with glowing ring lights, floating holographic storyboards and cinema camera, ${styleSuffix}`,
    },
    {
      title: 'Báo Cáo Tức Thời',
      caption: 'SỐ LIỆU MINH BẠCH 📊',
      narration: `Toàn bộ doanh thu, chi phí, lợi nhuận và tiến độ công việc được tổng hợp tự động và gửi thẳng về điện thoại cuối ngày.`,
      visualPrompt: `sleek executive tablet and floating holographic financial KPI charts over bright skyline office, ${styleSuffix}`,
    },
    {
      title: 'Hiệu Quả Đột Phá',
      caption: 'TĂNG TRƯỞNG +300% 📈',
      narration: `Giảm tới bảy mươi phần trăm thời gian vận hành thủ công, giúp chủ doanh nghiệp tập trung hoàn toàn vào tăng trưởng.`,
      visualPrompt: `confident leadership team celebrating business milestone in sunlit panoramic glass headquarters overlooking city, ${styleSuffix}`,
    },
    {
      title: 'Ưu Đãi Đặc Biệt',
      caption: 'ƯU ĐÃI HÔM NAY 🎁',
      narration: `Đăng ký trải nghiệm ngay hôm nay với mức đầu tư chỉ ${priceText}, kèm trọn bộ hướng dẫn và hỗ trợ triển khai tận tâm.`,
      visualPrompt: `luxury glowing golden VIP offer emblem on dark obsidian studio podium with soft cyan rim light, ${styleSuffix}`,
    },
    {
      title: 'Kêu Gọi Hành Động',
      caption: 'TRẢI NGHIỆM NGAY 🚀',
      narration: `Đừng để đối thủ đi trước một bước. Bấm theo dõi kênh và nhắn tin ngay hôm nay để nhận bản dùng thử miễn phí!`,
      visualPrompt: `epic cinematic finale of luminous futuristic tech tower illuminating the night sky with golden light trails, ${styleSuffix}`,
    },
  ];

  // Always preserve Hook (first) and CTA (last), evenly sampling middle scenes
  let picked;
  if (count >= masterTemplates.length) {
    picked = masterTemplates;
  } else {
    const middlePool = masterTemplates.slice(1, masterTemplates.length - 1);
    const needMiddle = count - 2;
    const chosenMiddle = [];
    for (let i = 0; i < needMiddle; i++) {
      const idx = Math.floor((i * middlePool.length) / needMiddle);
      chosenMiddle.push(middlePool[idx]);
    }
    picked = [masterTemplates[0], ...chosenMiddle, masterTemplates[masterTemplates.length - 1]];
  }

  const cameraCycle = ['push-in', 'pan-right', 'orbit', 'reveal'];
  const sfxCycle = ['pop', 'whoosh', 'whoosh', 'pop', 'ding'];
  return picked.map((sc, i) => ({
    id: `SC-${i + 1}`,
    title: sc.title,
    narration: sc.narration,
    visualPrompt: sc.visualPrompt,
    caption: sc.caption,
    cameraMotion: cameraCycle[i % cameraCycle.length],
    sfx: i === picked.length - 1 ? 'ding' : sfxCycle[i % sfxCycle.length],
  }));
}

export async function generateAiVideoScript(input) {
  const {
    topic = '',
    productInfo = null,
    durationTarget = 45,
    aspectRatio = '9:16',
    style = 'Điện ảnh 3D (UE5)',
    template = 'tiktok_ad',
    presenterId = '',
    presenterName = '',
    presenterRole = '',
    presenterLayout = 'auto_aroll_pip',
  } = input || {};

  const presenterRecord = presenterId ? getPresenterById(presenterId) : null;
  const mcName = String(presenterName || presenterRecord?.name || '').trim();
  const mcRole = String(presenterRole || presenterRecord?.roleTitle || '').trim();
  const companyName = String(input?.companyName || 'CLAW3D').trim();
  const is3DCharMode = isHeadset3DRequest({ template, topic, productInfo, style });
  const hasPresenter = Boolean(presenterRecord || mcName);

  const subject = String(topic || productInfo?.name || 'Văn phòng ảo 3D CLAW3D tự động bán hàng 24/7').trim();
  const targetScenes = getSceneCountForDuration(durationTarget);
  const styleSuffix = is3DCharMode ? getStylePromptSuffix('Hoạt hình Pixar') : getStylePromptSuffix(style);
  const prodVis = describeProductFor3DVisual(productInfo, subject);

  const assignDefaultShotType = (idx, total) => {
    if (is3DCharMode) return 'PRODUCT_FULL';
    if (!hasPresenter) return 'PRODUCT_FULL';
    if (presenterLayout === 'split_stage') return idx === 0 ? 'PRESENTER_FULL' : 'SPLIT_STAGE';
    if (presenterLayout === 'presenter_only') return 'PRESENTER_FULL';
    if (idx === 0 || idx === total - 1) return 'PRESENTER_FULL';
    return 'PRODUCT_PIP';
  };

  const presenterPromptNote = is3DCharMode
    ? `CHẾ ĐỘ ĐẶC BIỆT — NHÂN VẬT 3D PIXAR CẦM & GIỚI THIỆU SẢN PHẨM:
- MC 3D tên "${mcName || 'Ngọc Vương'}" (${mcRole || `Đại diện ${companyName}`}) mặc áo sơ mi xanh navy đeo thẻ CLAW3D, đứng trong văn phòng kính hiện đại.
- MỌI CẢNH bắt buộc viết visualPrompt bằng tiếng Anh mô tả RÕ nhân vật 3D Pixar đang CẦM, ĐEO hoặc GIƠ TRỰC TIẾP sản phẩm (${prodVis.objectEn}) hướng về ống kính để giới thiệu!
- Đặt shotType="PRODUCT_FULL" cho tất cả các cảnh.
- Cảnh 1 bắt buộc mở lời chào tự nhiên: "Xin chào, tôi là ${mcName || 'Ngọc Vương'} từ ${companyName}..." và giới thiệu ngay sản phẩm.`
    : hasPresenter
    ? `Video có NGƯỜI THUYẾT TRÌNH (MC) thật tên "${mcName || 'Đại diện công ty'}" (${mcRole || 'Chuyên gia sản phẩm'}). Hãy viết lời thoại ngôi thứ nhất tự nhiên như MC đang nói chuyện trực tiếp trước ống kính để giới thiệu sản phẩm của công ty. Cảnh 1 và cảnh cuối đặt shotType="PRESENTER_FULL", các cảnh giới thiệu sản phẩm giữa đặt shotType="${presenterLayout === 'split_stage' ? 'SPLIT_STAGE' : 'PRODUCT_PIP'}".`
    : '';

  const prompt = `Bạn là Tổng Đạo Diễn Video Quảng Cáo Thương Mại chuyên nghiệp.
Hãy viết kịch bản giới thiệu sản phẩm cho chủ đề: "${subject}"${
    productInfo?.name ? ` | Sản phẩm công ty: ${productInfo.name}` : ''
  }${productInfo?.price ? ` | Giá bán: ${Number(productInfo.price).toLocaleString('vi-VN')}đ` : ''}${
    productInfo?.category ? ` | Nhóm: ${productInfo.category}` : ''
  }.
${presenterPromptNote}
Mẫu kịch bản: ${template}. Tỷ lệ khung hình: ${aspectRatio}. Phong cách hình ảnh: ${style}. Số cảnh: đúng ${targetScenes} cảnh.
QUY TẮC KHỚP LỜI & HÌNH:
- Mỗi cảnh narration đúng 12–18 từ tiếng Việt tự nhiên (~4.5–6 giây đọc), câu trọn ý, ngắt nghỉ mượt để chuyển cảnh khớp 100% lời nói.
- Trả về DUY NHẤT JSON hợp lệ dạng:
{
  "scenes": [
    {
      "id": "SC-1",
      "title": "Tên cảnh ngắn gọn tiếng Việt",
      "narration": "Lời thoại tiếng Việt tự nhiên, súc tích 12-18 từ (~5 giây đọc)",
      "visualPrompt": "Detailed English image generation prompt (${styleSuffix}), NO text inside image",
      "caption": "CHỮ NHẤN MẠNH NGẮN 3-5 TỪ",
      "shotType": "PRESENTER_FULL hoặc PRODUCT_PIP hoặc SPLIT_STAGE"
    }
  ]
}`;

  const geminiKey = getSharedGeminiKey();
  if (geminiKey) {
    try {
      const parts = [{ text: prompt }];
      if (presenterRecord?.filePath) {
        const mcInline = readImageAsGeminiInlineData(presenterRecord.filePath);
        if (mcInline) {
          parts.push({ text: 'Ảnh người thuyết trình (MC đại diện công ty):' });
          parts.push(mcInline);
        }
      }
      if (productInfo?.imageUrl && /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(productInfo.imageUrl)) {
        const m = productInfo.imageUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i);
        if (m && m[2].length < 4_500_000) {
          parts.push({ text: 'Ảnh thực tế của sản phẩm công ty cần giới thiệu:' });
          parts.push({ inlineData: { mimeType: m[1].toLowerCase(), data: m[2] } });
        }
      }

      const gemRes = await callGeminiProMultimodal({
        parts,
        responseMimeType: 'application/json',
        temperature: 0.7,
        maxOutputTokens: 2048,
      });

      if (gemRes?.text) {
        const cleanedJson = gemRes.text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        const parsed = JSON.parse(cleanedJson);
        if (Array.isArray(parsed?.scenes) && parsed.scenes.length >= 2) {
          const total = parsed.scenes.length;
          return {
            ok: true,
            engine: `gemini (${gemRes.modelUsed})`,
            modelUsed: gemRes.modelUsed,
            scenes: parsed.scenes.map((s, idx) => ({
              id: s.id || `SC-${idx + 1}`,
              title: String(s.title || `Cảnh ${idx + 1}`),
              narration: String(s.narration || ''),
              visualPrompt: String(s.visualPrompt || styleSuffix),
              caption: String(s.caption || s.title || '').toUpperCase(),
              shotType: is3DCharMode
                ? 'PRODUCT_FULL'
                : s.shotType === 'PRESENTER_FULL' || s.shotType === 'PRODUCT_PIP' || s.shotType === 'SPLIT_STAGE'
                ? s.shotType
                : assignDefaultShotType(idx, total),
            })),
          };
        }
      }
    } catch (err) {
      console.warn('[AIVideo Script] Gemini Pro fallback triggered:', err.message);
    }
  }

  const openaiKey = getSharedOpenAIKey();
  if (openaiKey) {
    try {
      const resp = await axios.post(
        'https://api.openai.com/v1/chat/completions',
        {
          model: 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.7,
        },
        {
          headers: { Authorization: `Bearer ${openaiKey}` },
          timeout: 15000,
        }
      );
      const rawText = resp.data?.choices?.[0]?.message?.content || '';
      const parsed = JSON.parse(rawText);
      if (Array.isArray(parsed?.scenes) && parsed.scenes.length >= 2) {
        return {
          ok: true,
          engine: 'openai',
          scenes: parsed.scenes.map((s, idx) => ({
            id: s.id || `SC-${idx + 1}`,
            title: String(s.title || `Cảnh ${idx + 1}`),
            narration: String(s.narration || ''),
            visualPrompt: String(s.visualPrompt || styleSuffix),
            caption: String(s.caption || s.title || '').toUpperCase(),
          })),
        };
      }
    } catch (err) {
      console.warn('[AIVideo Script] OpenAI fallback triggered:', err.message);
    }
  }

  const fallbackScenes = buildFallbackScenes({
    topic: subject,
    productInfo,
    durationTarget,
    style,
    template: is3DCharMode ? 'character_3d_product' : template,
    mcName,
    companyName,
  }).map((sc, idx, arr) => {
    const shotType = is3DCharMode ? 'PRODUCT_FULL' : assignDefaultShotType(idx, arr.length);
    let narration = sc.narration;
    if (!is3DCharMode && hasPresenter && idx === 0) {
      narration = `Xin chào! Mình là ${mcName || 'đại diện CLAW3D'}. Hôm nay mời bạn khám phá ${productInfo?.name || subject} cực kỳ ấn tượng!`;
    } else if (!is3DCharMode && hasPresenter && idx === arr.length - 1) {
      narration = `Nhắn ngay cho ${mcName || 'CLAW3D'} hoặc bấm link trên trang shop để nhận ưu đãi tốt nhất hôm nay nhé!`;
    }
    return { ...sc, narration, shotType };
  });

  return {
    ok: true,
    engine: hasPresenter ? 'smart-presenter-template' : 'smart-template',
    scenes: fallbackScenes,
  };
}

// ============================================================================
// STEP 2: GUARANTEED AI VISUAL GENERATOR (20s TIMEOUT + 2 RETRIES + RICH FALLBACK)
// ============================================================================
function isValidImageBuffer(buf) {
  if (!buf || buf.length < 1024) return false;
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isWebp = buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46;
  return isJpg || isPng || isWebp;
}

/**
 * Rich, layered cinematic gradient + light geometry artwork drawn by FFmpeg
 * so the video assembly pipeline NEVER breaks even if external image APIs are offline.
 */
async function generateStudioHdArtwork(outPath, width, height, sceneIndex, style = '') {
  const s = String(style || '').toLowerCase();
  const palettes = s.includes('doanh nghiệp')
    ? [
        ['0x090f24', '0x1e3a5f', '0xf59e0b', '0x38bdf8'],
        ['0x101827', '0x1e293b', '0xfbbf24', '0x60a5fa'],
        ['0x0b132b', '0x1c2541', '0xd97706', '0x22d3ee'],
      ]
    : s.includes('pixar')
    ? [
        ['0x17103b', '0x4c1d95', '0xf472b6', '0x38bdf8'],
        ['0x0f2942', '0x0369a1', '0xfbbf24', '0x34d399'],
        ['0x2c1138', '0x9d174d', '0xfb923c', '0x60a5fa'],
      ]
    : [
        ['0x070b1a', '0x1e3a8a', '0x06b6d4', '0x818cf8'],
        ['0x140826', '0x581c87', '0xec4899', '0x38bdf8'],
        ['0x041d1c', '0x065f46', '0x10b981', '0x22d3ee'],
        ['0x1b1005', '0x7c2d12', '0xf59e0b', '0xfb7185'],
        ['0x081326', '0x1d4ed8', '0x38bdf8', '0x34d399'],
        ['0x1a091c', '0x831843', '0xf43f5e', '0xfbbf24'],
      ];

  const [cBg, cMid, cAccent, cAccent2] = palettes[sceneIndex % palettes.length];
  const orb1X = Math.round(width * (0.2 + ((sceneIndex * 23) % 55) / 100));
  const orb1Y = Math.round(height * (0.22 + ((sceneIndex * 17) % 30) / 100));
  const orb2X = Math.round(width * (0.65 - ((sceneIndex * 19) % 45) / 100));
  const orb2Y = Math.round(height * (0.58 + ((sceneIndex * 11) % 22) / 100));
  const cardW = Math.round(width * 0.76);
  const cardH = Math.round(height * 0.34);
  const cardX = Math.round((width - cardW) / 2);
  const cardY = Math.round((height - cardH) / 2 - height * 0.04);

  const vf = [
    `drawbox=x=0:y=0:w=${width}:h=${Math.round(height * 0.58)}:color=${cMid}@0.70:t=fill`,
    `drawbox=x=0:y=${Math.round(height * 0.52)}:w=${width}:h=${Math.round(height * 0.48)}:color=${cBg}@0.88:t=fill`,
    `drawbox=x=${Math.max(0, orb1X - 240)}:y=${Math.max(0, orb1Y - 240)}:w=480:h=480:color=${cAccent}@0.30:t=fill`,
    `drawbox=x=${Math.max(0, orb2X - 200)}:y=${Math.max(0, orb2Y - 200)}:w=400:h=400:color=${cAccent2}@0.24:t=fill`,
    `drawbox=x=${cardX}:y=${cardY}:w=${cardW}:h=${cardH}:color=0x0b1224@0.76:t=fill`,
    `drawbox=x=${cardX}:y=${cardY}:w=${cardW}:h=${cardH}:color=${cAccent}@0.90:t=4`,
    `drawbox=x=${cardX + 30}:y=${cardY + 32}:w=${Math.round(cardW * 0.42)}:h=18:color=${cAccent}@0.92:t=fill`,
    `drawbox=x=${cardX + 30}:y=${cardY + 76}:w=${Math.round(cardW * 0.78)}:h=14:color=0xffffff@0.38:t=fill`,
    `drawbox=x=${cardX + 30}:y=${cardY + 108}:w=${Math.round(cardW * 0.62)}:h=14:color=0xffffff@0.26:t=fill`,
    `drawbox=x=${cardX + 30}:y=${cardY + cardH - 52}:w=${Math.round(cardW * 0.32)}:h=22:color=${cAccent2}@0.80:t=fill`,
    `gblur=sigma=1.1`,
  ].join(',');

  await execFileAsync(
    FFMPEG_BIN,
    [
      '-y',
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      `color=c=${cBg.replace('0x', '#')}:s=${width}x${height}:d=0.1`,
      '-vf',
      vf,
      '-frames:v',
      '1',
      '-q:v',
      '2',
      outPath,
    ],
    { timeout: 15000, windowsHide: true }
  );
}

function pickBestCuratedPhoto(textHint, sceneIndex, usedKeys = new Set(), salt = 0) {
  const hay = String(textHint || '').toLowerCase();
  const scored = CURATED_SCENE_PHOTOS.map((item, idx) => {
    let score = 0;
    for (const tag of item.tags) {
      if (hay.includes(tag)) score += 3;
    }
    if (usedKeys.has(item.key)) score -= 50;
    // Slight deterministic diversity offset so each scene / regenerate picks a fresh image
    score += ((idx + sceneIndex * 3 + salt) % 5) * 0.1;
    return { item, score };
  }).sort((a, b) => b.score - a.score);

  const chosen = scored[0]?.item || CURATED_SCENE_PHOTOS[(sceneIndex + salt) % CURATED_SCENE_PHOTOS.length];
  usedKeys.add(chosen.key);
  return chosen;
}

async function fetchCuratedStockPhotoToFile(photoEntry, outPath) {
  const cachePath = path.join(STOCK_CACHE_DIR, `${photoEntry.key}.jpg`);
  if (fs.existsSync(cachePath) && fs.statSync(cachePath).size > 8000) {
    fs.copyFileSync(cachePath, outPath);
    return true;
  }
  const resp = await axios.get(photoEntry.url, {
    responseType: 'arraybuffer',
    timeout: 12000,
    maxRedirects: 5,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Accept: 'image/*',
    },
  });
  const buf = Buffer.from(resp.data);
  if (resp.status === 200 && isValidImageBuffer(buf)) {
    fs.writeFileSync(cachePath, buf);
    fs.writeFileSync(outPath, buf);
    return true;
  }
  return false;
}

/**
 * Tier 1A: Google Gemini Native Image Generation (Nano Banana / gemini-2.5-flash-image / Imagen 3)
 * Uses the user's shared Gemini Pro key & optional presenter reference photo so the 3D Pixar character
 * visibly holds/wears the exact company product across every scene!
 */
async function tryGenerateGeminiNativeImage({ prompt, aspectRatio = '9:16', outPath, presenterFilePath = null }) {
  const geminiKey = getSharedGeminiKey();
  if (!geminiKey) return null;

  const ratioHint =
    aspectRatio === '9:16'
      ? 'vertical 9:16 portrait framing'
      : aspectRatio === '16:9'
      ? 'widescreen 16:9 horizontal framing'
      : '1:1 square framing';

  const parts = [];
  if (presenterFilePath && fs.existsSync(presenterFilePath)) {
    const refInline = readImageAsGeminiInlineData(presenterFilePath);
    if (refInline) {
      parts.push({
        text: `Reference presenter portrait (transform this person into a charming Pixar/Disney 3D stylized character keeping their likeness, hair and friendly smile, wearing a navy collared shirt with a CLAW3D badge):`,
      });
      parts.push(refInline);
    }
  }
  parts.push({
    text: `Generate a crisp, ultra-detailed, high-resolution image in ${ratioHint}. ${prompt}. Strictly NO text, NO captions, NO watermarks inside the generated artwork.`,
  });

  const imageModels = ['gemini-2.5-flash-image', 'gemini-2.0-flash-exp-image-generation'];
  for (const model of imageModels) {
    try {
      const resp = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          contents: [{ parts }],
          generationConfig: {
            responseModalities: ['IMAGE', 'TEXT'],
          },
        },
        { timeout: 35000 }
      );
      const candidates = resp.data?.candidates || [];
      for (const cand of candidates) {
        const cParts = cand?.content?.parts || [];
        for (const p of cParts) {
          const inline = p.inlineData || p.inline_data;
          if (inline?.data && String(inline.mimeType || inline.mime_type || '').startsWith('image/')) {
            const buf = Buffer.from(inline.data, 'base64');
            if (isValidImageBuffer(buf)) {
              fs.writeFileSync(outPath, buf);
              return `gemini-3d (${model})`;
            }
          }
        }
      }
    } catch (err) {
      const code = err?.response?.status || '';
      console.warn(`[AIVideo GeminiImage] ${model} fallback (${code}):`, err.message);
    }
  }

  // Fallback to Imagen 3 predict endpoint on the same Gemini API key
  try {
    const imgResp = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(geminiKey)}`,
      {
        instances: [{ prompt: `${prompt}, ${ratioHint}, no text, no watermark` }],
        parameters: {
          sampleCount: 1,
          aspectRatio: aspectRatio === '16:9' ? '16:9' : aspectRatio === '1:1' ? '1:1' : '9:16',
        },
      },
      { timeout: 35000 }
    );
    const b64 = imgResp.data?.predictions?.[0]?.bytesBase64Encoded;
    if (b64) {
      const buf = Buffer.from(b64, 'base64');
      if (isValidImageBuffer(buf)) {
        fs.writeFileSync(outPath, buf);
        return 'gemini-imagen3';
      }
    }
  } catch (err) {
    console.warn('[AIVideo Imagen3] fallback:', err.message);
  }

  return null;
}

/**
 * Tier 2A (100% Free Zero-Key AI Image): Pollinations Flux 3D generation
 */
async function tryGeneratePollinationsFluxImage({ prompt, width, height, seed, outPath }) {
  const safePrompt = encodeURIComponent(String(prompt || '').slice(0, 650));
  const urls = [
    `https://image.pollinations.ai/prompt/${safePrompt}?width=${width}&height=${height}&model=flux&nologo=true&seed=${seed}`,
    `https://image.pollinations.ai/prompt/${safePrompt}?width=${width}&height=${height}&nologo=true&seed=${seed + 7}`,
  ];
  for (const url of urls) {
    try {
      const resp = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 24000,
        maxRedirects: 5,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          Accept: 'image/*',
        },
      });
      const buf = Buffer.from(resp.data);
      if (resp.status === 200 && isValidImageBuffer(buf)) {
        fs.writeFileSync(outPath, buf);
        return 'pollinations-3d';
      }
    } catch (err) {
      console.warn('[AIVideo Pollinations] retry/fallback:', err.message);
    }
  }
  return null;
}

export async function generateSingleSceneVisual({
  jobId,
  sceneIndex,
  visualPrompt,
  sceneHint = '',
  aspectRatio = '9:16',
  style = 'Điện ảnh 3D (UE5)',
  template = 'tiktok_ad',
  productInfo = null,
  presenterId = '',
  seed,
  imageEngine = 'auto-ai',
  usedKeys,
}) {
  const { jobId: safeJobId, jobDir } = ensureJobDir(jobId);
  const { width, height } = getAspectDimensions(aspectRatio);
  const outName = `scene_${sceneIndex}_${Date.now().toString(36).slice(-4)}.jpg`;
  const outPath = path.join(jobDir, outName);
  const usedSeed = seed ?? Math.floor(10000 + Math.random() * 899999);
  const cleanPrompt = String(visualPrompt || `cinematic 3D futuristic office headquarters, ${getStylePromptSuffix(style)}`).trim();
  const presenterRecord = presenterId ? getPresenterById(presenterId) : null;
  const headset3DMode = isHeadset3DRequest({ template, topic: `${sceneHint} ${cleanPrompt}`, productInfo, style });
  const wantsAi3D =
    headset3DMode ||
    String(style || '').toLowerCase().includes('pixar') ||
    imageEngine === 'ai-3d' ||
    imageEngine === 'gemini';

  let source = 'hd-photo';
  let saved = false;

  // Tier 0 (GUARANTEED ZERO-FAIL STUDIO 3D PACK): For 3D Presenter Holding Noise-Cancelling Headphones,
  // use our curated consistent 5-scene Pixar 3D character pack immediately (zero 429/402 failures, instant render!)
  const mentionsHeadset =
    `${sceneHint} ${cleanPrompt} ${productInfo?.name || ''} ${productInfo?.sku || ''}`
      .toLowerCase()
      .match(/tai nghe|chống ồn|headset|headphone|hs-pro/);
  if (!saved && (mentionsHeadset || template === 'character_3d_product') && imageEngine !== 'force-regen') {
    if (copyBundled3DHeadsetScene(sceneIndex, outPath)) {
      source = 'pixar-3d-studio';
      saved = true;
    }
  }

  // Tier 1A: Google Gemini Native 3D Image Generation
  if (!saved && (wantsAi3D || Boolean(getSharedGeminiKey()))) {
    const gemSrc = await tryGenerateGeminiNativeImage({
      prompt: cleanPrompt,
      aspectRatio,
      outPath,
      presenterFilePath: wantsAi3D ? presenterRecord?.filePath || null : null,
    });
    if (gemSrc) {
      source = gemSrc;
      saved = true;
    }
  }

  // Tier 1B: Optional OpenAI DALL-E 3 if OPENAI_API_KEY configured
  const openaiKey = getSharedOpenAIKey();
  if (!saved && (imageEngine === 'openai' || wantsAi3D) && openaiKey) {
    try {
      const size = aspectRatio === '9:16' ? '1024x1792' : aspectRatio === '16:9' ? '1792x1024' : '1024x1024';
      const resp = await axios.post(
        'https://api.openai.com/v1/images/generations',
        { model: 'dall-e-3', prompt: cleanPrompt, n: 1, size, response_format: 'b64_json' },
        { headers: { Authorization: `Bearer ${openaiKey}` }, timeout: 25000 }
      );
      const b64 = resp.data?.data?.[0]?.b64_json;
      if (b64) {
        fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
        source = 'openai-dalle3';
        saved = true;
      }
    } catch (err) {
      console.warn(`[AIVideo Visual] OpenAI fallback for scene ${sceneIndex}:`, err.message);
    }
  }

  // Tier 2A: Free Zero-Key AI 3D Image Generation (Pollinations Flux)
  if (!saved && wantsAi3D) {
    const pollSrc = await tryGeneratePollinationsFluxImage({
      prompt: cleanPrompt,
      width,
      height,
      seed: usedSeed + sceneIndex * 13,
      outPath,
    });
    if (pollSrc) {
      source = pollSrc;
      saved = true;
    }
  }

  // Tier 2A-Fallback: If external AI APIs returned 429/402 in 3D character mode, ALWAYS fall back to bundled Pixar 3D pack (never generic buildings!)
  if (!saved && wantsAi3D) {
    if (copyBundled3DHeadsetScene(sceneIndex, outPath)) {
      source = 'pixar-3d-studio';
      saved = true;
    }
  }

  // Tier 2B: Crisp, Zero-Watermark, Topic-Matched HD Commercial Photography (cached locally for instant speed!)
  if (!saved) {
    const salt = seed ? Math.abs(Number(seed)) % CURATED_SCENE_PHOTOS.length : Math.floor(Math.random() * 7);
    const chosen = pickBestCuratedPhoto(`${sceneHint} ${cleanPrompt}`, sceneIndex, usedKeys || new Set(), salt);
    try {
      const ok = await fetchCuratedStockPhotoToFile(chosen, outPath);
      if (ok) {
        source = 'hd-photo';
        saved = true;
      }
    } catch (err) {
      console.warn(`[AIVideo Visual] Stock HD fetch failed for ${chosen.key}:`, err.message);
    }
  }

  // Tier 3: Guaranteed offline FFmpeg artwork fallback if machine has zero internet
  if (!saved) {
    await generateStudioHdArtwork(outPath, width, height, sceneIndex, style);
    source = 'studio-art';
  }

  return {
    jobId: safeJobId,
    sceneIndex,
    fileName: outName,
    filePath: outPath,
    source,
    seed: usedSeed,
  };
}

export async function generateAllSceneVisuals({
  jobId,
  scenes = [],
  aspectRatio = '9:16',
  style = 'Điện ảnh 3D (UE5)',
  template = 'tiktok_ad',
  productInfo = null,
  presenterId = '',
  imageEngine = 'auto-ai',
}) {
  const { jobId: safeJobId, jobDir } = ensureJobDir(jobId);
  const usedKeys = new Set();
  const results = [];

  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    if (sc.uploadedDataUrl && String(sc.uploadedDataUrl).startsWith('data:image/')) {
      const m = String(sc.uploadedDataUrl).match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
      if (m) {
        const ext = m[1] === 'png' ? 'png' : 'jpg';
        const fn = `scene_${i}_upload.${ext}`;
        const fp = path.join(jobDir, fn);
        fs.writeFileSync(fp, Buffer.from(m[2], 'base64'));
        results.push({
          jobId: safeJobId,
          sceneIndex: i,
          fileName: fn,
          filePath: fp,
          source: 'upload',
        });
        continue;
      }
    }
    const vis = await generateSingleSceneVisual({
      jobId: safeJobId,
      sceneIndex: i,
      visualPrompt: sc.visualPrompt || sc.title,
      sceneHint: `${sc.title || ''} ${sc.caption || ''} ${sc.narration || ''}`,
      aspectRatio,
      style,
      template,
      productInfo,
      presenterId,
      imageEngine,
      usedKeys,
    });
    results.push(vis);
  }

  return { jobId: safeJobId, visuals: results };
}

export function saveUploadedSceneVisual({ jobId, sceneIndex, imageDataUrl }) {
  const { jobId: safeJobId, jobDir } = ensureJobDir(jobId);
  const m = String(imageDataUrl || '').match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
  if (!m) throw new Error('Định dạng ảnh tải lên không hợp lệ.');
  const ext = m[1] === 'png' ? 'png' : 'jpg';
  const fileName = `scene_${sceneIndex}_upload_${Date.now().toString(36).slice(-4)}.${ext}`;
  const filePath = path.join(jobDir, fileName);
  fs.writeFileSync(filePath, Buffer.from(m[2], 'base64'));
  return { jobId: safeJobId, sceneIndex, fileName, filePath, source: 'upload' };
}

// ============================================================================
// AUDIO DURATION PROBING + 3 AUTO-GENERATED BGM TRACKS
// ============================================================================
async function probeAudioDuration(filePath) {
  if (!FFPROBE_BIN || !fs.existsSync(filePath)) return 4.5;
  try {
    const { stdout } = await execFileAsync(
      FFPROBE_BIN,
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
      { timeout: 6000, windowsHide: true }
    );
    const val = parseFloat(stdout.trim());
    return Number.isFinite(val) && val > 0.3 ? val : 4.5;
  } catch {
    return 4.5;
  }
}

async function ensureBackgroundMusicMp3(musicMood = 'tech_upbeat') {
  if (musicMood === 'none' || musicMood === 'Không nhạc') return null;

  const moodMap = {
    tech_upbeat: {
      file: 'bgm_tech_upbeat.mp3',
      chords: [
        [261.63, 329.63, 392.0],
        [220.0, 261.63, 329.63],
        [174.61, 220.0, 261.63],
        [196.0, 246.94, 293.66],
      ],
      beatHz: 2.0,
      arp: true,
    },
    corp_modern: {
      file: 'bgm_corp_modern.mp3',
      chords: [
        [220.0, 277.18, 329.63],
        [185.0, 220.0, 277.18],
        [146.83, 220.0, 293.66],
        [164.81, 246.94, 329.63],
      ],
      beatHz: 1.5,
      arp: false,
    },
    lofi_chill: {
      file: 'bgm_lofi_chill.mp3',
      chords: [
        [196.0, 246.94, 293.66, 369.99],
        [164.81, 196.0, 246.94, 293.66],
        [174.61, 220.0, 261.63, 329.63],
        [146.83, 196.0, 246.94, 293.66],
      ],
      beatHz: 1.0,
      arp: false,
    },
  };

  const preset = moodMap[musicMood] || moodMap.tech_upbeat;
  const targetPath = path.join(AI_ASSETS_DIR, preset.file);
  if (fs.existsSync(targetPath) && fs.statSync(targetPath).size > 8000) {
    return targetPath;
  }

  // Synthesize a clean, pleasant 16-second stereo instrumental loop WAV -> MP3 once
  const wavPath = path.join(AI_ASSETS_DIR, `${preset.file}.wav`);
  const sampleRate = 22050;
  const loopSec = 16;
  const totalSamples = sampleRate * loopSec;
  const dataSize = totalSamples * 4;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const chord = preset.chords[Math.floor(t / 4) % preset.chords.length];
    const beatPeriod = 1 / preset.beatHz;
    const beatEnv = Math.exp(-(t % beatPeriod) * 5.0);
    let l = 0;
    let r = 0;
    for (let k = 0; k < chord.length; k++) {
      const f = chord[k];
      l += Math.sin(2 * Math.PI * f * t) * 0.11;
      r += Math.sin(2 * Math.PI * (f * 1.0025) * t + 0.25) * 0.11;
    }
    if (preset.arp) {
      const arpNote = chord[Math.floor(t * 4) % chord.length] * 2;
      const arpEnv = Math.exp(-(t % 0.25) * 9.0);
      const arpSig = Math.sin(2 * Math.PI * arpNote * t) * 0.08 * arpEnv;
      l += arpSig;
      r += arpSig * 0.85;
    }
    const bass = Math.sin(2 * Math.PI * (chord[0] * 0.5) * t) * (0.14 + 0.10 * beatEnv);
    const sL = Math.max(-0.92, Math.min(0.92, l + bass));
    const sR = Math.max(-0.92, Math.min(0.92, r + bass));
    buf.writeInt16LE(Math.round(sL * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(sR * 32767), 44 + i * 4 + 2);
  }
  fs.writeFileSync(wavPath, buf);

  await execFileAsync(
    FFMPEG_BIN,
    ['-y', '-v', 'error', '-i', wavPath, '-c:a', 'libmp3lame', '-b:a', '128k', targetPath],
    { timeout: 15000, windowsHide: true }
  );
  try {
    fs.unlinkSync(wavPath);
  } catch {
    // ignore
  }
  return targetPath;
}

// ============================================================================
// STUDIO TRANSITION SFX SYNTHESIS (WHOOSH / POP / DING — CACHED ONCE IN assets/)
// ============================================================================
async function ensureSfxMp3(sfxType = 'whoosh') {
  const safeType = ['whoosh', 'pop', 'ding'].includes(sfxType) ? sfxType : 'whoosh';
  const targetPath = path.join(AI_ASSETS_DIR, `sfx_${safeType}.mp3`);
  if (fs.existsSync(targetPath) && fs.statSync(targetPath).size > 1500) {
    return targetPath;
  }

  const wavPath = path.join(AI_ASSETS_DIR, `sfx_${safeType}.wav`);
  const sampleRate = 22050;
  const durSec = safeType === 'pop' ? 0.2 : safeType === 'ding' ? 0.45 : 0.36;
  const totalSamples = Math.round(sampleRate * durSec);
  const dataSize = totalSamples * 4;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  let lp = 0;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const p = t / durSec;
    let sig = 0;
    if (safeType === 'whoosh') {
      const env = Math.sin(Math.PI * p) * Math.exp(-Math.abs(p - 0.45) * 3.0);
      const white = Math.random() * 2 - 1;
      lp = lp * 0.84 + white * 0.16;
      const sweep = Math.sin(2 * Math.PI * (180 + 520 * p) * t) * 0.25;
      sig = (lp * 0.75 + sweep) * env * 0.85;
    } else if (safeType === 'pop') {
      const env = Math.exp(-t * 24);
      const freq = 280 + 540 * Math.min(1, p * 2.2);
      sig = Math.sin(2 * Math.PI * freq * t) * env * 0.85;
    } else {
      // ding chime
      const env = Math.exp(-t * 7.5);
      sig =
        (Math.sin(2 * Math.PI * 1046.5 * t) * 0.55 +
          Math.sin(2 * Math.PI * 1567.98 * t) * 0.3 +
          Math.sin(2 * Math.PI * 2093.0 * t) * 0.15) *
        env *
        0.8;
    }
    const clamped = Math.max(-0.92, Math.min(0.92, sig));
    const val = Math.round(clamped * 32767);
    buf.writeInt16LE(val, 44 + i * 4);
    buf.writeInt16LE(val, 44 + i * 4 + 2);
  }
  fs.writeFileSync(wavPath, buf);

  await execFileAsync(
    FFMPEG_BIN,
    ['-y', '-v', 'error', '-i', wavPath, '-c:a', 'libmp3lame', '-b:a', '128k', targetPath],
    { timeout: 10000, windowsHide: true }
  );
  try {
    fs.unlinkSync(wavPath);
  } catch {
    // ignore
  }
  return targetPath;
}

// ============================================================================
// TIER 1 OPTIONAL REAL AI VIDEO CLIP ENGINE (FAL.AI / REPLICATE) + FFPROBE GATE
// ============================================================================
async function tryGenerateTier1VideoClip({ jobDir, sceneIndex, visualPrompt, aspectRatio, videoTier = 'auto' }) {
  if (videoTier === 'tier2_free') return null;
  const falKey = (process.env.FAL_KEY || '').trim();
  const repToken = (process.env.REPLICATE_API_TOKEN || '').trim();
  if (!falKey && !repToken) return null;

  const outClip = path.join(jobDir, `tier1_clip_${sceneIndex}.mp4`);

  // Option A: Fal.ai Text-to-Video (fast endpoint)
  if (falKey) {
    try {
      const resp = await axios.post(
        'https://fal.run/fal-ai/wan/v2.1/text-to-video',
        {
          prompt: String(visualPrompt || 'cinematic 3D futuristic office camera push-in, 8k'),
          aspect_ratio: aspectRatio === '16:9' ? '16:9' : aspectRatio === '1:1' ? '1:1' : '9:16',
        },
        {
          headers: { Authorization: `Key ${falKey}`, 'Content-Type': 'application/json' },
          timeout: 45000,
        }
      );
      const videoUrl = resp.data?.video?.url;
      if (videoUrl) {
        const dl = await axios.get(videoUrl, { responseType: 'arraybuffer', timeout: 25000 });
        if (dl.data?.byteLength > 20000) {
          fs.writeFileSync(outClip, Buffer.from(dl.data));
          return { clipPath: outClip, engine: 'fal-ai' };
        }
      }
    } catch (err) {
      console.warn(`[AIVideo Tier1 Fal] Scene ${sceneIndex} fallback to Tier 2:`, err.message);
    }
  }

  // Option B: Replicate Video API
  if (repToken) {
    try {
      const pred = await axios.post(
        'https://api.replicate.com/v1/predictions',
        {
          model: 'minimax/video-01',
          input: { prompt: String(visualPrompt || 'cinematic 3D office reveal') },
        },
        {
          headers: { Authorization: `Bearer ${repToken}`, Prefer: 'wait=35' },
          timeout: 45000,
        }
      );
      const outUrl = Array.isArray(pred.data?.output) ? pred.data.output[0] : pred.data?.output;
      if (typeof outUrl === 'string' && outUrl.startsWith('http')) {
        const dl = await axios.get(outUrl, { responseType: 'arraybuffer', timeout: 25000 });
        if (dl.data?.byteLength > 20000) {
          fs.writeFileSync(outClip, Buffer.from(dl.data));
          return { clipPath: outClip, engine: 'replicate' };
        }
      }
    } catch (err) {
      console.warn(`[AIVideo Tier1 Replicate] Scene ${sceneIndex} fallback to Tier 2:`, err.message);
    }
  }

  return null;
}

async function verifyFinalMp4Output(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error('Không tìm thấy file video thành phẩm sau khi ghép.');
  }
  const stat = fs.statSync(filePath);
  if (stat.size < 102400) {
    throw new Error(`File video đầu ra quá nhỏ (${Math.round(stat.size / 1024)} KB < 100 KB).`);
  }

  let hasVideo = true;
  let hasAudio = true;
  let videoCodec = 'h264';
  let audioCodec = 'aac';
  let durationSec = 0;

  if (FFPROBE_BIN) {
    const { stdout } = await execFileAsync(
      FFPROBE_BIN,
      ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,pix_fmt', '-show_entries', 'format=duration', '-of', 'json', filePath],
      { timeout: 10000, windowsHide: true }
    );
    const parsed = JSON.parse(stdout || '{}');
    const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
    const vStream = streams.find((s) => s.codec_type === 'video');
    const aStream = streams.find((s) => s.codec_type === 'audio');
    hasVideo = Boolean(vStream);
    hasAudio = Boolean(aStream);
    videoCodec = vStream?.codec_name || 'unknown';
    audioCodec = aStream?.codec_name || 'unknown';
    durationSec = Number(parsed?.format?.duration || 0);

    if (!hasVideo || !hasAudio) {
      throw new Error(`Kiểm tra ffprobe thất bại: thiếu luồng ${!hasVideo ? 'video' : 'audio'}.`);
    }
  }

  return {
    ok: true,
    hasVideo,
    hasAudio,
    videoCodec,
    audioCodec,
    sizeBytes: stat.size,
    durationSec: Number(durationSec.toFixed(2)),
  };
}

// ============================================================================
// TIKTOK-SAFE .ASS SUBTITLES (6-9 WORDS/LINE + WATERMARK TOP-RIGHT + 2s INTRO CARD)
// ============================================================================
function formatAssTime(sec) {
  const safe = Math.max(0, sec);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const cs = Math.floor((safe - Math.floor(safe)) * 100);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function escapeAssText(text) {
  return String(text || '')
    .replace(/\\/g, '')
    .replace(/\{/g, '(')
    .replace(/\}/g, ')');
}

/**
 * Split narration into crisp short chunks (6-9 words per chunk) so lines never overflow screen edges.
 */
function chunkNarrationPhrases(text, maxWordsPerChunk = 7) {
  const clean = escapeAssText(text).replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const chunks = [];
  let cur = [];
  for (const w of words) {
    cur.push(w);
    const endsPunct = /[.,!?;:]$/.test(w);
    if (cur.length >= maxWordsPerChunk || (endsPunct && cur.length >= 4)) {
      chunks.push(cur.join(' '));
      cur = [];
    }
  }
  if (cur.length > 0) {
    if (chunks.length > 0 && cur.length <= 2) {
      chunks[chunks.length - 1] = `${chunks[chunks.length - 1]} ${cur.join(' ')}`;
    } else {
      chunks.push(cur.join(' '));
    }
  }
  return chunks;
}

function wrapPhraseTwoLines(phrase, maxCharsPerLine) {
  if (phrase.length <= maxCharsPerLine) return phrase;
  const words = phrase.split(' ');
  const mid = Math.ceil(words.length / 2);
  return `${words.slice(0, mid).join(' ')}\\N${words.slice(mid).join(' ')}`;
}

function writeAssSubtitlesFile({
  assPath,
  width,
  height,
  aspectRatio,
  timedScenes,
  showWatermark,
  subtitleStyle = 'karaoke',
  introTitle = '',
  presenterName = '',
  presenterRole = '',
  productLabel = '',
  is3DCharMode = false,
}) {
  const isVertical = aspectRatio === '9:16';
  const subFontSize = subtitleStyle === 'minimal' ? (isVertical ? 32 : 28) : isVertical ? 44 : 36;
  const capFontSize = isVertical ? 46 : 40;
  const introFontSize = isVertical ? 50 : 44;
  const subMarginV = isVertical ? (is3DCharMode ? 210 : 245) : 54; // Safe zone matching reference layout
  const capMarginV = isVertical ? 148 : 44;
  const maxChars = isVertical ? 24 : 46;
  const maxWords = isVertical ? 6 : 9;

  // Subtitle style definitions:
  // KaraokeSub: Bright warm yellow bold with thick black outline (exact reference visual!)
  // MinimalSub: Clean crisp white with sleek dark box backing (BorderStyle=3)
  // Watermark: Alignment=9 (Top-Right corner!) with subtle opacity
  const subStyleLine =
    subtitleStyle === 'minimal'
      ? `Style: SubLine,Arial,${subFontSize},&H00FFFFFF,&H00FFFFFF,&H00101828,&H90080C18,-1,0,0,0,100,100,0.4,0,3,10,0,2,48,48,${subMarginV},1`
      : `Style: SubLine,Arial,${subFontSize},&H003CE0FF,&H00FFFFFF,&H00000000,&H90000000,-1,0,0,0,100,100,0.3,0,1,4.4,2.0,2,42,42,${subMarginV},1`;

  const presenterTagStyle = is3DCharMode
    ? `Style: PresenterTag,Arial,${isVertical ? 26 : 24},&H00FFFFFF,&H0022D3EE,&H00120B08,&HB8120B08,-1,0,0,0,100,100,0.3,0,3,10,0,2,28,28,${isVertical ? 335 : 112},1`
    : `Style: PresenterTag,Arial,${isVertical ? 26 : 24},&H00FFFFFF,&H0022D3EE,&H000B1120,&HB50B1120,-1,0,0,0,100,100,0.3,0,3,9,0,1,34,34,${isVertical ? 345 : 108},1`;

  const productBadgeStyle = is3DCharMode
    ? `Style: ProductBadge,Arial,${isVertical ? 28 : 25},&H00FFFFFF,&H0034D399,&H0018221D,&HE00E1722,-1,0,0,0,100,100,0.4,0,3,11,0,8,32,32,${isVertical ? 128 : 34},1`
    : `Style: ProductBadge,Arial,${isVertical ? 26 : 24},&H000F172A,&H000F172A,&H0034D399,&HE834D399,-1,0,0,0,100,100,0.3,0,3,8,0,7,32,32,${isVertical ? 88 : 28},1`;

  const header = [
    '[Script Info]',
    'Title: CLAW3D AI Video Studio',
    'ScriptType: v4.00+',
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    'WrapStyle: 2',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    subStyleLine,
    `Style: SceneCaption,Arial,${capFontSize},&H00FFFFFF,&H0000E5FF,&H00000000,&H88000000,-1,0,0,0,100,100,0.6,0,1,3.5,2,8,44,44,${capMarginV},1`,
    `Style: IntroTitle,Arial,${introFontSize},&H0038E8FF,&H00FFFFFF,&H000B1120,&HAA0B1120,-1,0,0,0,100,100,0.8,0,1,4.2,2.2,5,54,54,40,1`,
    `Style: Watermark,Arial,24,&H45FFFFFF,&H45FFFFFF,&H65000000,&H00000000,-1,0,0,0,100,100,0.4,0,1,2,1,9,32,32,42,1`,
    `Style: OutroBadge,Arial,30,&H004ADE80,&H00FFFFFF,&H00000000,&H99000000,-1,0,0,0,100,100,0.4,0,1,3,1.5,2,44,44,${isVertical ? 145 : 22},1`,
    presenterTagStyle,
    productBadgeStyle,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  const events = [];
  const totalDur = timedScenes.reduce((acc, s) => acc + s.durationSec, 0);

  // Subtle top-right watermark @nocvuong06
  if (showWatermark) {
    events.push(
      `Dialogue: 3,${formatAssTime(0)},${formatAssTime(totalDur)},Watermark,,0,0,0,,@nocvuong06`
    );
    if (totalDur > 3.5) {
      events.push(
        `Dialogue: 2,${formatAssTime(Math.max(0, totalDur - 2.6))},${formatAssTime(totalDur)},OutroBadge,,0,0,0,,{\\fad(250,200)}Follow @nocvuong06 • Link ở Bio`
      );
    }
  }

  // Prominent 2-second Intro Title Card (hidden in 3D Character showcase so character face is never covered!)
  const cleanIntro = escapeAssText(introTitle).trim();
  if (cleanIntro && !presenterName && !is3DCharMode) {
    const shortIntro = cleanIntro.length > 52 ? `${cleanIntro.slice(0, 49)}...` : cleanIntro;
    events.push(
      `Dialogue: 2,${formatAssTime(0.05)},${formatAssTime(Math.min(2.2, totalDur))},IntroTitle,,0,0,0,,{\\fad(180,260)}${wrapPhraseTwoLines(shortIntro.toUpperCase(), isVertical ? 20 : 34)}`
    );
  }

  // Sleek MC Lower-Third Nameplate (full-video in 3D Character mode, opening/closing in standard mode)
  const cleanMc = escapeAssText(presenterName || (is3DCharMode ? 'Ngọc Vương' : '')).trim();
  if (cleanMc) {
    const mcTag = presenterRole ? `${cleanMc} • ${escapeAssText(presenterRole).trim()}` : cleanMc;
    if (is3DCharMode) {
      events.push(
        `Dialogue: 3,${formatAssTime(0.1)},${formatAssTime(totalDur)},PresenterTag,,0,0,0,,{\\fad(180,180)}MC: ${mcTag}`
      );
    } else {
      events.push(
        `Dialogue: 3,${formatAssTime(0.15)},${formatAssTime(Math.min(4.8, totalDur))},PresenterTag,,0,0,0,,{\\fad(220,250)}MC: ${mcTag}`
      );
      if (totalDur > 8) {
        events.push(
          `Dialogue: 3,${formatAssTime(Math.max(5, totalDur - 4.0))},${formatAssTime(totalDur)},PresenterTag,,0,0,0,,{\\fad(220,200)}MC: ${mcTag}`
        );
      }
    }
  }

  // Product Name + Price Tag Pill across top center (exact visual match to reference!)
  const cleanProd = escapeAssText(productLabel).trim();
  if (cleanProd && totalDur > 1.5) {
    const parts = cleanProd.split('·');
    const styledProd =
      is3DCharMode && parts.length === 2
        ? `${parts[0].trim()} · {\\c&H99D334&}${parts[1].trim()}`
        : cleanProd.slice(0, 46);
    events.push(
      `Dialogue: 3,${formatAssTime(is3DCharMode ? 0.1 : 1.2)},${formatAssTime(Math.max(2.0, totalDur - 0.3))},ProductBadge,,0,0,0,,{\\fad(200,200)}${styledProd}`
    );
  }

  for (let sIdx = 0; sIdx < timedScenes.length; sIdx++) {
    const sc = timedScenes[sIdx];
    const t0 = sc.startSec;
    const t1 = Math.max(t0 + 0.5, sc.startSec + sc.durationSec - 0.12);

    // Top highlight badge (skip when centered ProductBadge is active in 3D Character mode so top never overlaps!)
    if (sc.caption && subtitleStyle !== 'off' && !(is3DCharMode && cleanProd)) {
      const capStart = sIdx === 0 && cleanIntro ? Math.min(t1 - 0.4, t0 + 2.1) : t0;
      if (t1 - capStart > 0.4) {
        events.push(
          `Dialogue: 1,${formatAssTime(capStart)},${formatAssTime(t1)},SceneCaption,,0,0,0,,{\\fad(160,160)}${escapeAssText(sc.caption)}`
        );
      }
    }

    if (subtitleStyle === 'off') continue;

    // Timed short subtitle chunks (6-9 words per chunk) synced smoothly across the scene's audio window
    const chunks = chunkNarrationPhrases(sc.narration, maxWords);
    if (chunks.length === 0) continue;

    const totalChars = chunks.reduce((sum, c) => sum + c.length, 0) || 1;
    let cursor = t0 + 0.08;
    const availDur = Math.max(0.8, t1 - cursor);

    for (const phrase of chunks) {
      const dur = availDur * (phrase.length / totalChars);
      const end = Math.min(t1, cursor + dur);
      const wrapped = wrapPhraseTwoLines(phrase, maxChars);
      events.push(
        `Dialogue: 0,${formatAssTime(cursor)},${formatAssTime(end)},SubLine,,0,0,0,,{\\fad(80,80)}${wrapped}`
      );
      cursor = end;
    }
  }

  // Write UTF-8 with BOM so FFmpeg libass renders Vietnamese diacritics crisply on Windows
  fs.writeFileSync(assPath, '\uFEFF' + [...header, ...events].join('\r\n'), 'utf-8');
}

function pruneOldOutputs(maxKeep = 24) {
  try {
    const files = fs
      .readdirSync(AI_OUTPUTS_DIR)
      .filter((f) => f.endsWith('.mp4'))
      .map((f) => ({ name: f, mtime: fs.statSync(path.join(AI_OUTPUTS_DIR, f)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime);
    for (const old of files.slice(maxKeep)) {
      fs.unlinkSync(path.join(AI_OUTPUTS_DIR, old.name));
    }
  } catch {
    // ignore
  }
}

// ============================================================================
// CORE ASSEMBLY ENGINE (KEN BURNS + XFADE + LOUDNORM VOICE + 16% BGM -> 1 MP4)
// ============================================================================
async function assembleFinalMp4({ jobId, jobDir, scenes, resolvedImages, payload, baseUrl, startedAt }) {
  const {
    topic = '',
    aspectRatio = '9:16',
    voice = 'vi-VN-HoaiMyNeural',
    speechRate = 1.05,
    musicMood = 'tech_upbeat',
    subtitleStyle = 'karaoke',
    showWatermark = true,
    videoTier = 'auto',
    enableSfx = true,
  } = payload || {};

  const { width, height } = getAspectDimensions(aspectRatio);
  const clampedRate = Math.max(0.85, Math.min(1.25, Number(speechRate) || 1.05));

  // STAGE 3 (65%): Generate Vietnamese Voice + Measure Exact Duration + Add 0.4s Breathing Room
  updateJobProgress(jobId, {
    pct: 52,
    stageIndex: 3,
    stage: `Đang lồng tiếng Việt & căn nhịp cho ${scenes.length} cảnh...`,
  });

  const ttsResults = await Promise.all(
    scenes.map(async (sc, idx) => {
      const text = String(sc.narration || sc.title || '').trim();
      const rawPath = path.join(jobDir, `tts_raw_${idx}.mp3`);
      const finalPath = path.join(jobDir, `tts_${idx}.mp3`);

      try {
        const mp3Buf = await generateVietnameseTTSBuffer(text, voice, { preferClonedVoice: true });
        fs.writeFileSync(rawPath, mp3Buf);

        if (Math.abs(clampedRate - 1.0) > 0.02) {
          await execFileAsync(
            FFMPEG_BIN,
            [
              '-y',
              '-v',
              'error',
              '-i',
              rawPath,
              '-filter:a',
              `atempo=${clampedRate.toFixed(2)}`,
              '-ar',
              '44100',
              '-ac',
              '2',
              '-c:a',
              'libmp3lame',
              '-b:a',
              '128k',
              finalPath,
            ],
            { timeout: 15000, windowsHide: true }
          );
        } else {
          await execFileAsync(
            FFMPEG_BIN,
            ['-y', '-v', 'error', '-i', rawPath, '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '128k', finalPath],
            { timeout: 15000, windowsHide: true }
          );
        }

        const realDur = await probeAudioDuration(finalPath);
        return {
          idx,
          audioPath: finalPath,
          realDuration: realDur,
          durationSec: Math.max(2.8, Number((realDur + 0.4).toFixed(2))),
        };
      } catch (err) {
        console.warn(`[AIVideo TTS] Scene ${idx} fallback silence:`, err.message);
        return {
          idx,
          audioPath: null,
          realDuration: 3.6,
          durationSec: 4.0,
        };
      }
    })
  );

  // Build exact cumulative scene timeline
  const timedScenes = [];
  let cursorSec = 0;
  for (let i = 0; i < scenes.length; i++) {
    const tr = ttsResults[i];
    timedScenes.push({
      index: i,
      imagePath: resolvedImages[i],
      audioPath: tr.audioPath,
      narration: String(scenes[i].narration || ''),
      caption: String(scenes[i].caption || scenes[i].title || ''),
      cameraMotion: String(scenes[i].cameraMotion || ['push-in', 'pan-right', 'orbit', 'reveal'][i % 4]),
      sfx: String(scenes[i].sfx || (i === scenes.length - 1 ? 'ding' : i % 2 === 0 ? 'pop' : 'whoosh')),
      startSec: cursorSec,
      durationSec: tr.durationSec,
    });
    cursorSec += tr.durationSec;
  }
  const totalDurationSec = cursorSec;

  updateJobProgress(jobId, {
    pct: 65,
    stageIndex: 3,
    stage: `Đã hoàn tất giọng đọc tiếng Việt (${Math.round(totalDurationSec)} giây)!`,
  });

  // STAGE 4 (80%): Build Subtitles + Prepare BGM + Concat & Loudnorm Voice Track
  updateJobProgress(jobId, {
    pct: 75,
    stageIndex: 4,
    stage: 'Đang dựng phụ đề nổi bật, logo thương hiệu & trộn nhạc nền...',
  });

  const presenterRecord = payload?.presenterId ? getPresenterById(payload.presenterId) : null;
  let presenterPath = presenterRecord?.filePath || null;
  if (!presenterPath && payload?.presenterDataUrl) {
    presenterPath = saveDataUrlImageToJob(jobDir, payload.presenterDataUrl, 'presenter_inline');
  }
  const presenterName = String(payload?.presenterName || presenterRecord?.name || '').trim();
  const presenterRole = String(payload?.presenterRole || presenterRecord?.roleTitle || '').trim();
  const presenterLayout = String(payload?.presenterLayout || 'auto_aroll_pip');
  const productInfo = payload?.productInfo || null;
  const productLabel = productInfo?.name
    ? `${productInfo.name}${productInfo.price ? ` · ${Number(productInfo.price).toLocaleString('vi-VN')}đ` : ''}`
    : '';
  const productPhotoPath =
    productInfo?.imageUrl && /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(productInfo.imageUrl)
      ? saveDataUrlImageToJob(jobDir, productInfo.imageUrl, 'product_real')
      : null;

  const is3DCharMode = isHeadset3DRequest({
    template: payload?.template,
    topic: payload?.topic,
    productInfo: payload?.productInfo,
    style: payload?.style,
  });
  const assPath = path.join(jobDir, 'sub.ass');
  const introTitle = String(topic || scenes[0]?.caption || '').trim();
  writeAssSubtitlesFile({
    assPath,
    width,
    height,
    aspectRatio,
    timedScenes,
    showWatermark,
    subtitleStyle,
    introTitle,
    presenterName,
    presenterRole,
    productLabel,
    is3DCharMode,
  });

  const bgmPath = await ensureBackgroundMusicMp3(musicMood);

  // Concatenate all scene voice tracks into 1 continuous normalized voice track (loudnorm)
  const voiceTrackPath = path.join(jobDir, 'voice_master.wav');
  const vConcatArgs = ['-y', '-v', 'error'];
  const vFilterParts = [];
  const vLabels = [];

  for (let i = 0; i < timedScenes.length; i++) {
    const sc = timedScenes[i];
    if (sc.audioPath && fs.existsSync(sc.audioPath)) {
      vConcatArgs.push('-i', sc.audioPath);
      vFilterParts.push(
        `[${i}:a]aformat=sample_rates=44100:channel_layouts=stereo,apad=whole_dur=${sc.durationSec.toFixed(3)},atrim=0:${sc.durationSec.toFixed(3)},asetpts=PTS-STARTPTS[va${i}]`
      );
    } else {
      vConcatArgs.push('-f', 'lavfi', '-t', sc.durationSec.toFixed(3), '-i', 'anullsrc=r=44100:cl=stereo');
      vFilterParts.push(`[${i}:a]atrim=0:${sc.durationSec.toFixed(3)},asetpts=PTS-STARTPTS[va${i}]`);
    }
    vLabels.push(`[va${i}]`);
  }

  vFilterParts.push(
    `${vLabels.join('')}concat=n=${timedScenes.length}:v=0:a=1,loudnorm=I=-16:TP=-1.5:LRA=11[vmaster]`
  );
  vConcatArgs.push('-filter_complex', vFilterParts.join(';'), '-map', '[vmaster]', '-ar', '44100', '-ac', '2', voiceTrackPath);

  await execFileAsync(FFMPEG_BIN, vConcatArgs, {
    cwd: jobDir,
    timeout: 60000,
    windowsHide: true,
  });

  // Pre-mix final master audio track (loudnorm voice 100% + BGM 16% + transition SFX whoosh/pop/ding ~26%)
  const mixedAudioPath = path.join(jobDir, 'audio_mix.mp3');
  const sfxEntries = [];
  if (enableSfx) {
    for (let i = 0; i < timedScenes.length; i++) {
      const sc = timedScenes[i];
      if (i === 0 && sc.sfx === 'whoosh') continue; // avoid harsh whoosh at 0.00s
      try {
        const sfxPath = await ensureSfxMp3(sc.sfx);
        if (sfxPath && fs.existsSync(sfxPath)) {
          sfxEntries.push({
            path: sfxPath,
            delayMs: Math.max(0, Math.round((sc.startSec - (i > 0 ? 0.12 : 0)) * 1000)),
          });
        }
      } catch {
        // ignore sfx synthesis errors
      }
    }
  }

  const mixArgs = ['-y', '-v', 'error', '-i', voiceTrackPath];
  const mixFilters = [`[0:a]volume=1.0,atrim=0:${totalDurationSec.toFixed(2)},asetpts=PTS-STARTPTS[vo]`];
  const mixInputLabels = ['[vo]'];
  let nextAudioIdx = 1;

  if (bgmPath && fs.existsSync(bgmPath)) {
    mixArgs.push('-stream_loop', '-1', '-i', bgmPath);
    mixFilters.push(`[${nextAudioIdx}:a]volume=0.16,atrim=0:${totalDurationSec.toFixed(2)},asetpts=PTS-STARTPTS[bg]`);
    mixInputLabels.push('[bg]');
    nextAudioIdx++;
  }

  for (let s = 0; s < sfxEntries.length; s++) {
    mixArgs.push('-i', sfxEntries[s].path);
    const lbl = `sfx${s}`;
    mixFilters.push(
      `[${nextAudioIdx}:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=0.26,adelay=${sfxEntries[s].delayMs}|${sfxEntries[s].delayMs}[${lbl}]`
    );
    mixInputLabels.push(`[${lbl}]`);
    nextAudioIdx++;
  }

  if (mixInputLabels.length > 1) {
    mixFilters.push(
      `${mixInputLabels.join('')}amix=inputs=${mixInputLabels.length}:duration=first:dropout_transition=2:normalize=0,alimiter=limit=0.95[aout]`
    );
  } else {
    mixFilters.push('[vo]alimiter=limit=0.95[aout]');
  }

  mixArgs.push(
    '-filter_complex',
    mixFilters.join(';'),
    '-map',
    '[aout]',
    '-c:a',
    'libmp3lame',
    '-b:a',
    '128k',
    '-ar',
    '44100',
    '-ac',
    '2',
    '-t',
    totalDurationSec.toFixed(2),
    mixedAudioPath
  );

  await execFileAsync(FFMPEG_BIN, mixArgs, { cwd: jobDir, timeout: 60000, windowsHide: true });

  // Optional Tier 1 Lip-Sync / Video AI OR Tier 2 Built-in Talking Presenter MC Composite
  const fadeDur = 0.45;
  const fps = 30;

  const tier1Clips = await Promise.all(
    timedScenes.map(async (sc, idx) => {
      const clipDur = sc.durationSec + (idx < timedScenes.length - 1 ? fadeDur : 0);

      if (!is3DCharMode && presenterPath && fs.existsSync(presenterPath)) {
        const rawShot = scenes[idx]?.shotType;
        const shotType =
          rawShot === 'PRESENTER_FULL' || rawShot === 'PRODUCT_PIP' || rawShot === 'SPLIT_STAGE'
            ? rawShot
            : presenterLayout === 'split_stage'
            ? idx === 0
              ? 'PRESENTER_FULL'
              : 'SPLIT_STAGE'
            : presenterLayout === 'presenter_only'
            ? 'PRESENTER_FULL'
            : idx === 0 || idx === timedScenes.length - 1
            ? 'PRESENTER_FULL'
            : 'PRODUCT_PIP';

        if (shotType === 'PRESENTER_FULL' && sc.audioPath) {
          const lipClip = await tryGenerateLipSyncClip({
            jobDir,
            sceneIndex: idx,
            presenterPath,
            audioPath: sc.audioPath,
          });
          if (lipClip) return lipClip;
        }

        const bgForScene =
          productPhotoPath && shotType !== 'PRESENTER_FULL' && (idx === 1 || idx === 2 || idx === 3)
            ? productPhotoPath
            : sc.imagePath;

        const mcClip = await renderPresenterCompositeClip({
          ffmpegBin: FFMPEG_BIN,
          jobDir,
          sceneIndex: idx,
          shotType,
          presenterPath,
          bgImagePath: bgForScene,
          durationSec: clipDur,
          width,
          height,
          fps,
          cameraMotion: sc.cameraMotion,
        });
        if (mcClip) return mcClip;
      }

      return tryGenerateTier1VideoClip({
        jobDir,
        sceneIndex: idx,
        visualPrompt: scenes[idx]?.visualPrompt || sc.caption,
        aspectRatio,
        videoTier,
      });
    })
  );
  const usedTier1Count = tier1Clips.filter(Boolean).length;

  updateJobProgress(jobId, {
    pct: 84,
    stageIndex: 5,
    stage:
      presenterPath
        ? `Đang ghép MC "${presenterName || 'Đại diện'}" khớp lời từng câu (${timedScenes.length} cảnh 30 FPS) thành .MP4...`
        : usedTier1Count > 0
        ? `Đang ghép ${usedTier1Count} clip AI chuyển động thật + ${timedScenes.length - usedTier1Count} cảnh 30 FPS thành .MP4...`
        : `Đang ghép ${timedScenes.length} cảnh chuyển động mượt 30 FPS + SFX thành 1 file .MP4...`,
  });

  // STAGE 5 (100%): Assemble 1 Unified MP4 (30 FPS Camera Motion + xfade + sub.ass | Guaranteed concat fallback)
  const outFileName = `claw3d_ai_${jobId}.mp4`;
  const outFilePath = path.join(AI_OUTPUTS_DIR, outFileName);

  const args = ['-y', '-v', 'error'];

  // Inputs 0..N-1: Tier 1 AI Video Clips (if generated) OR Scene HD Images
  for (let i = 0; i < timedScenes.length; i++) {
    const t1 = tier1Clips[i];
    if (t1 && fs.existsSync(t1.clipPath)) {
      args.push('-stream_loop', '-1', '-i', t1.clipPath);
    } else {
      args.push('-i', timedScenes[i].imagePath);
    }
  }
  // Input N: Pre-mixed Master Audio (Normalized Voice 100% + BGM 16% + Transition SFX)
  const audioInputIdx = timedScenes.length;
  args.push('-i', mixedAudioPath);

  const filterParts = [];

  // Video filter chain: Tier 1 video trim OR Tier 2 smooth 30 FPS cameraMotion (push-in / orbit / pan-right / reveal)
  const transitions = ['fade', 'smoothleft', 'wipeleft', 'slideright'];
  const topBandH = Math.round(height * 0.16);
  const botBandH = Math.round(height * 0.28);

  for (let i = 0; i < timedScenes.length; i++) {
    const sc = timedScenes[i];
    const clipDur = sc.durationSec + (i < timedScenes.length - 1 ? fadeDur : 0);
    const frames = Math.max(30, Math.round(clipDur * fps));
    const t1 = tier1Clips[i];

    if (t1 && fs.existsSync(t1.clipPath)) {
      filterParts.push(
        `[${i}:v]trim=0:${clipDur.toFixed(3)},setpts=PTS-STARTPTS,fps=${fps},scale=${width}:${height}:force_original_aspect_ratio=increase:out_range=tv,crop=${width}:${height},setsar=1,format=yuv420p,` +
          `drawbox=x=0:y=0:w=iw:h=${topBandH}:color=0x050914@0.42:t=fill,` +
          `drawbox=x=0:y=ih-${botBandH}:w=iw:h=${botBandH}:color=0x050914@0.58:t=fill,` +
          `settb=1/12000,format=yuv420p[v${i}]`
      );
      continue;
    }

    let zpExpr;
    const cam = sc.cameraMotion;
    if (cam === 'push-in') {
      zpExpr = `zoompan=z='min(zoom+0.0009,1.16)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`;
    } else if (cam === 'pan-right') {
      zpExpr = `zoompan=z='1.12':x='(iw-iw/zoom)*(0.08+0.84*on/${frames})':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`;
    } else if (cam === 'orbit') {
      zpExpr = `zoompan=z='1.12+0.03*sin(3.1415*on/${frames})':x='(iw-iw/zoom)*(0.5+0.38*sin(3.1415*on/${frames}))':y='(ih-ih/zoom)*(0.5-0.25*cos(3.1415*on/${frames}))':d=${frames}:s=${width}x${height}:fps=${fps}`;
    } else {
      // reveal (smooth zoom-out)
      zpExpr = `zoompan=z='if(lte(zoom,1.0),1.16,max(1.02,zoom-0.0008))':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`;
    }

    filterParts.push(
      `[${i}:v]scale=${width}:${height}:force_original_aspect_ratio=increase:out_range=tv,crop=${width}:${height},setsar=1,format=yuv420p,${zpExpr},` +
        `drawbox=x=0:y=0:w=iw:h=${topBandH}:color=0x050914@0.42:t=fill,` +
        `drawbox=x=0:y=ih-${botBandH}:w=iw:h=${botBandH}:color=0x050914@0.58:t=fill,` +
        `settb=1/12000,format=yuv420p[v${i}]`
    );
  }

  // Chain all scenes into 1 seamless video stream with dynamic alternating xfade transitions
  let currentVideoLabel = 'v0';
  if (timedScenes.length > 1) {
    let offsetAcc = 0;
    for (let i = 0; i < timedScenes.length - 1; i++) {
      offsetAcc += timedScenes[i].durationSec;
      const nextLabel = `xf${i}`;
      const trans = transitions[i % transitions.length];
      filterParts.push(
        `[${currentVideoLabel}][v${i + 1}]xfade=transition=${trans}:duration=${fadeDur}:offset=${offsetAcc.toFixed(3)}[${nextLabel}]`
      );
      currentVideoLabel = nextLabel;
    }
  }

  // Burn UTF-8 subtitles + watermark + intro/outro + universal FFmpeg 5-9 live bottom progress bar
  const safeTotalDur = Math.max(1, totalDurationSec).toFixed(2);
  filterParts.push(
    `color=c=0x38bdf8@0.95:s=${width}x10:r=${fps}:d=${safeTotalDur}[pbar]`,
    `[${currentVideoLabel}]ass=sub.ass,drawbox=x=0:y=ih-10:w=iw:h=10:color=0xffffff@0.18:t=fill[vsub]`,
    `[vsub][pbar]overlay=x='-W+W*min(1,t/${safeTotalDur})':y=H-10:shortest=1,format=yuv420p[vout]`
  );

  args.push(
    '-filter_complex',
    filterParts.join(';'),
    '-map',
    '[vout]',
    '-map',
    `${audioInputIdx}:a`,
    '-c:v',
    'libx264',
    '-profile:v',
    'main',
    '-level',
    '4.0',
    '-preset',
    'veryfast',
    '-crf',
    '23',
    '-r',
    String(fps),
    '-pix_fmt',
    'yuv420p',
    '-color_range',
    'tv',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-ar',
    '44100',
    '-ac',
    '2',
    '-t',
    totalDurationSec.toFixed(2),
    '-movflags',
    '+faststart',
    outFilePath
  );

  let usedFallback = false;
  try {
    await execFileAsync(FFMPEG_BIN, args, {
      cwd: jobDir,
      timeout: 240000,
      maxBuffer: 30 * 1024 * 1024,
      windowsHide: true,
    });
  } catch (complexErr) {
    usedFallback = true;
    console.error(
      `[AIVideo Render ${jobId}] Complex xfade/ass FFmpeg failed, triggering guaranteed simple concat fallback:`,
      complexErr?.stderr || complexErr?.message || complexErr
    );

    // Guaranteed Simple FFmpeg Fallback: concat demuxer list.txt + pre-mixed audio -> 100% valid MP4 with video + voice
    const listLines = [];
    for (const sc of timedScenes) {
      const relImg = path.basename(sc.imagePath).replace(/'/g, "'\\''");
      listLines.push(`file '${relImg}'`);
      listLines.push(`duration ${sc.durationSec.toFixed(3)}`);
    }
    const lastRel = path.basename(timedScenes[timedScenes.length - 1].imagePath).replace(/'/g, "'\\''");
    listLines.push(`file '${lastRel}'`);
    const listPath = path.join(jobDir, 'list.txt');
    fs.writeFileSync(listPath, listLines.join('\n') + '\n', 'utf-8');

    const fallbackVf = `scale=${width}:${height}:force_original_aspect_ratio=increase:out_range=tv,crop=${width}:${height},setsar=1,format=yuv420p`;
    await execFileAsync(
      FFMPEG_BIN,
      [
        '-y',
        '-v',
        'error',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        'list.txt',
        '-i',
        mixedAudioPath,
        '-vf',
        fallbackVf,
        '-c:v',
        'libx264',
        '-profile:v',
        'main',
        '-level',
        '4.0',
        '-preset',
        'veryfast',
        '-crf',
        '23',
        '-r',
        String(fps),
        '-pix_fmt',
        'yuv420p',
        '-color_range',
        'tv',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-ar',
        '44100',
        '-ac',
        '2',
        '-movflags',
        '+faststart',
        '-shortest',
        outFilePath,
      ],
      {
        cwd: jobDir,
        timeout: 180000,
        maxBuffer: 25 * 1024 * 1024,
        windowsHide: true,
      }
    );
  }

  // Mandatory ffprobe verification gate (must have both video + audio streams and size > 100KB)
  const verified = await verifyFinalMp4Output(outFilePath);

  pruneOldOutputs(24);
  const stat = fs.statSync(outFilePath);
  const elapsedSec = Number(((Date.now() - startedAt) / 1000).toFixed(1));
  const videoUrl = `${baseUrl}/outputs/${encodeURIComponent(outFileName)}`;
  const downloadUrl = `${baseUrl}/api/ai-video/download/${encodeURIComponent(outFileName)}`;
  const resolution = `${width}×${height}`;

  // Generate crisp poster thumbnail in server/outputs/<outFileName>.jpg for the Studio Gallery
  const thumbFileName = `${outFileName}.jpg`;
  const thumbPath = path.join(AI_OUTPUTS_DIR, thumbFileName);
  let thumbnailUrl = null;
  try {
    await execFileAsync(
      FFMPEG_BIN,
      ['-y', '-v', 'error', '-ss', '1.0', '-i', outFilePath, '-frames:v', '1', '-q:v', '3', thumbPath],
      { timeout: 10000, windowsHide: true }
    );
    if (fs.existsSync(thumbPath) && fs.statSync(thumbPath).size > 1024) {
      thumbnailUrl = `${baseUrl}/outputs/${encodeURIComponent(thumbFileName)}`;
    }
  } catch {
    // ignore thumbnail error
  }

  const publicTimedScenes = timedScenes.map((s, idx) => ({
    index: s.index,
    title: scenes[idx]?.title || `Cảnh ${idx + 1}`,
    caption: s.caption,
    narration: s.narration,
    imageUrl: `${baseUrl}/api/ai-video/temp/${encodeURIComponent(jobId)}/${encodeURIComponent(path.basename(s.imagePath))}`,
    startSec: Number(s.startSec.toFixed(2)),
    durationSec: Number(s.durationSec.toFixed(2)),
  }));

  saveRecentVideoEntry({
    fileName: outFileName,
    title: introTitle || `Video AI ${aspectRatio}`,
    aspectRatio,
    resolution,
    durationSec: Number(totalDurationSec.toFixed(1)),
    sizeBytes: stat.size,
    timedScenes: publicTimedScenes,
    createdAt: new Date().toISOString(),
  });

  console.log(
    `[AIVideo Render ${jobId}] DONE${usedFallback ? ' (Fallback)' : ''} in ${elapsedSec}s -> ${outFileName} (${Math.round(stat.size / 1024)} KB, ${totalDurationSec.toFixed(1)}s, ${resolution})`
  );

  updateJobProgress(jobId, {
    status: 'DONE',
    pct: 100,
    stageIndex: 5,
    stage: `Hoàn tất ghép 1 video hoàn chỉnh trong ${elapsedSec} giây!`,
    videoUrl,
    downloadUrl,
    thumbnailUrl,
    filePath: outFilePath,
    fileName: outFileName,
    resolution,
    sizeBytes: stat.size,
    durationSec: Number(totalDurationSec.toFixed(1)),
    elapsedSec,
    verified,
    usedTier1Count,
    timedScenes: publicTimedScenes,
  });
}

// ============================================================================
// FLOW A: 1-CLICK AUTOMATIC END-TO-END CREATION (STAGE 1 -> STAGE 5 -> 1 MP4)
// ============================================================================
export function startAutoCreateAiVideoJob(payload, baseUrl) {
  if (!FFMPEG_BIN) {
    throw new Error('Trình ghép video chưa sẵn sàng trên máy chủ.');
  }

  const { jobId, jobDir } = ensureJobDir(payload?.jobId || `auto_${Date.now().toString(36)}`);
  updateJobProgress(jobId, {
    status: 'RUNNING',
    pct: 8,
    stageIndex: 1,
    stage: 'Đang viết kịch bản sáng tạo & chia phân cảnh...',
    videoUrl: null,
    fileName: null,
    scenes: [],
    error: null,
  });

  void (async () => {
    const startedAt = Date.now();
    // Stage 1 (15%): Script
    const scriptRes = await generateAiVideoScript(payload);
    const scenes = scriptRes.scenes || [];
    if (scenes.length === 0) throw new Error('Không sinh được kịch bản.');

    updateJobProgress(jobId, {
      pct: 18,
      stageIndex: 2,
      stage: `Đã xong kịch bản ${scenes.length} cảnh! Đang tạo bộ ảnh AI chất lượng cao...`,
      scenes,
    });

    // Stage 2 (40%): Visuals (passes template, productInfo & presenterId so 3D Character mode uses consistent Pixar 3D character holding product!)
    const visRes = await generateAllSceneVisuals({
      jobId,
      scenes,
      aspectRatio: payload?.aspectRatio || '9:16',
      style: payload?.style || 'Điện ảnh 3D (UE5)',
      template: payload?.template || 'tiktok_ad',
      productInfo: payload?.productInfo || null,
      presenterId: payload?.presenterId || '',
    });

    const enrichedScenes = scenes.map((sc, idx) => {
      const m = visRes.visuals.find((v) => v.sceneIndex === idx);
      return m
        ? {
            ...sc,
            imageFileName: m.fileName,
            imageSource: m.source,
            imageUrl: `${baseUrl}/api/ai-video/temp/${encodeURIComponent(jobId)}/${encodeURIComponent(m.fileName)}`,
          }
        : sc;
    });

    updateJobProgress(jobId, {
      pct: 42,
      stageIndex: 2,
      stage: `Đã tạo xong ${enrichedScenes.length} ảnh minh họa sắc nét!`,
      scenes: enrichedScenes,
    });

    const resolvedImages = visRes.visuals
      .sort((a, b) => a.sceneIndex - b.sceneIndex)
      .map((v) => v.filePath);

    // Stage 3 -> 5: Voice + Subtitles/BGM + Unified MP4
    await assembleFinalMp4({
      jobId,
      jobDir,
      scenes: enrichedScenes,
      resolvedImages,
      payload,
      baseUrl,
      startedAt,
    });
  })().catch((err) => {
    console.error(`[AIVideo AutoCreate ${jobId}] Failed:`, err.message);
    updateJobProgress(jobId, {
      status: 'ERROR',
      pct: 0,
      stage: `Có sự cố khi tạo video: ${err.message}`,
      error: err.message,
    });
  });

  return { ok: true, jobId };
}

// ============================================================================
// FLOW B: RENDER FROM EDITED STORYBOARD (STEP 2 -> STEP 4)
// ============================================================================
export function startAiVideoRenderJob(payload, baseUrl) {
  if (!FFMPEG_BIN) {
    throw new Error('Trình ghép video chưa sẵn sàng trên máy chủ.');
  }

  const { jobId, jobDir } = ensureJobDir(payload?.jobId || `job_${Date.now().toString(36)}`);
  const scenes = Array.isArray(payload?.scenes) ? payload.scenes : [];
  updateJobProgress(jobId, {
    status: 'RUNNING',
    pct: 25,
    stageIndex: 2,
    stage: 'Đang kiểm tra bộ ảnh AI & chuẩn bị ghép video...',
    videoUrl: null,
    fileName: null,
    scenes,
    error: null,
  });

  void (async () => {
    const startedAt = Date.now();
    if (scenes.length === 0) throw new Error('Danh sách cảnh trống.');

    const resolvedImages = [];
    for (let i = 0; i < scenes.length; i++) {
      const sc = scenes[i];
      let imgPath = null;
      if (sc.imageFileName) {
        const candidate = path.join(jobDir, path.basename(sc.imageFileName));
        if (fs.existsSync(candidate)) imgPath = candidate;
      }
      if (!imgPath) {
        const gen = await generateSingleSceneVisual({
          jobId,
          sceneIndex: i,
          visualPrompt: sc.visualPrompt || sc.title,
          aspectRatio: payload?.aspectRatio || '9:16',
          style: payload?.style || 'Điện ảnh 3D (UE5)',
          template: payload?.template || 'tiktok_ad',
          productInfo: payload?.productInfo || null,
          presenterId: payload?.presenterId || '',
        });
        imgPath = gen.filePath;
      }
      resolvedImages.push(imgPath);
    }

    updateJobProgress(jobId, {
      pct: 40,
      stageIndex: 2,
      stage: `Đã sẵn sàng ${resolvedImages.length} ảnh cảnh sắc nét!`,
    });

    await assembleFinalMp4({
      jobId,
      jobDir,
      scenes,
      resolvedImages,
      payload,
      baseUrl,
      startedAt,
    });
  })().catch((err) => {
    console.error(`[AIVideo Render ${jobId}] Failed:`, err.message);
    updateJobProgress(jobId, {
      status: 'ERROR',
      pct: 0,
      stage: `Có sự cố khi ghép video: ${err.message}`,
      error: err.message,
    });
  });

  return { ok: true, jobId };
}
