import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  Clock,
  Download,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageCircle,
  Mic,
  Music,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Subtitles,
  Tv,
  Upload,
  Volume2,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';
import { audioManager } from '../engine/AudioManager';
import { liveStudioAudio, TtsVoiceId } from '../engine/VideoGenerator';
import {
  PresenterItem,
  PresenterLayoutMode,
  PresenterStudioCard,
} from './PresenterStudioCard';
import { STUDIO_SPOT } from '../shared/officeData';
import {
  AI_VIDEO_API_BASE as API_BASE,
  BACKEND_ORIGIN,
  toAbsoluteBackendUrl,
  toForcedDownloadUrl,
  ZALO_API_BASE,
} from '../config/api';

type AspectRatioOption = '9:16' | '16:9' | '1:1';
type VisualStyleOption =
  | 'Điện ảnh 3D (UE5)'
  | 'Công nghệ Tương lai'
  | 'Doanh nghiệp Sang trọng'
  | 'Hoạt hình Pixar';
type SpeechRateOption = 0.95 | 1.05 | 1.15;
type MusicMoodOption = 'tech_upbeat' | 'corp_modern' | 'lofi_chill' | 'none';
type SubtitleStyleOption = 'karaoke' | 'minimal' | 'off';
type QuickTemplateId = 'character_3d_product' | 'tiktok_ad' | 'corp_intro' | 'product_review' | 'flash_sale';

interface AiSceneItem {
  id: string;
  title: string;
  narration: string;
  visualPrompt: string;
  caption: string;
  cameraMotion?: 'push-in' | 'orbit' | 'pan-right' | 'reveal';
  sfx?: 'whoosh' | 'pop' | 'ding';
  shotType?: 'PRESENTER_FULL' | 'PRODUCT_PIP' | 'SPLIT_STAGE' | 'PRODUCT_FULL';
  imageUrl?: string;
  imageFileName?: string;
  imageSource?: string;
  regenerating?: boolean;
}

interface TimedSceneItem {
  index: number;
  title: string;
  caption: string;
  narration?: string;
  imageUrl?: string;
  startSec: number;
  durationSec: number;
}

interface RecentVideoItem {
  fileName: string;
  title: string;
  aspectRatio: AspectRatioOption;
  resolution: string;
  durationSec: number;
  sizeBytes: number;
  videoUrl: string;
  downloadUrl?: string;
  thumbnailUrl?: string | null;
  filePath?: string;
  timedScenes?: TimedSceneItem[];
  createdAt: string;
}

interface RenderProgressState {
  status: 'IDLE' | 'RUNNING' | 'DONE' | 'ERROR';
  pct: number;
  stageIndex: number;
  stage: string;
  videoUrl: string | null;
  downloadUrl?: string | null;
  thumbnailUrl?: string | null;
  filePath?: string | null;
  fileName: string | null;
  resolution?: string | null;
  sizeBytes?: number;
  durationSec?: number;
  elapsedSec?: number;
  scenes?: AiSceneItem[];
  timedScenes?: TimedSceneItem[];
  error?: string | null;
}

const ZALO_API = `${ZALO_API_BASE}/send-by-phone`;

const QUICK_TEMPLATES: {
  id: QuickTemplateId;
  badge: string;
  label: string;
  sub: string;
  aspect: AspectRatioOption;
  style: VisualStyleOption;
  music: MusicMoodOption;
  duration: number;
  buildTopic: (companyName: string, productName?: string) => string;
}[] = [
  {
    id: 'character_3d_product',
    badge: '🎧',
    label: 'Nhân vật 3D Cầm SP',
    sub: 'Pixar 3D cầm Tai nghe / SP giới thiệu',
    aspect: '9:16',
    style: 'Hoạt hình Pixar',
    music: 'tech_upbeat',
    duration: 30,
    buildTopic: (co, prod) =>
      `Nhân vật 3D ${co} cầm & giới thiệu ${prod || 'Tai nghe Chống ồn CSKH'} chống ồn chuẩn phòng thu`,
  },
  {
    id: 'tiktok_ad',
    badge: '🔥',
    label: 'Quảng cáo TikTok',
    sub: 'Nhịp nhanh · Hút mắt 3s đầu',
    aspect: '9:16',
    style: 'Điện ảnh 3D (UE5)',
    music: 'tech_upbeat',
    duration: 30,
    buildTopic: (co) => `Giới thiệu văn phòng ảo 3D ${co} tự động bán hàng 24/7`,
  },
  {
    id: 'corp_intro',
    badge: '🏢',
    label: 'Giới thiệu Doanh nghiệp',
    sub: 'Tầm nhìn · Thương hiệu uy tín',
    aspect: '16:9',
    style: 'Doanh nghiệp Sang trọng',
    music: 'corp_modern',
    duration: 45,
    buildTopic: (co) => `Hồ sơ năng lực & trụ sở thông minh 3D của ${co} — vận hành tự động toàn diện`,
  },
  {
    id: 'product_review',
    badge: '⭐',
    label: 'Review Sản phẩm',
    sub: 'Chi tiết tính năng · Trải nghiệm thực',
    aspect: '9:16',
    style: 'Công nghệ Tương lai',
    music: 'lofi_chill',
    duration: 45,
    buildTopic: (_co, prod) =>
      `Review chi tiết ${prod || 'giải pháp quản trị doanh nghiệp 3D'} — 5 lý do khách hàng đánh giá 5 sao`,
  },
  {
    id: 'flash_sale',
    badge: '📢',
    label: 'Flash Sale Chốt Đơn',
    sub: 'Ưu đãi gấp · Kêu gọi chốt đơn ngay',
    aspect: '9:16',
    style: 'Hoạt hình Pixar',
    music: 'tech_upbeat',
    duration: 30,
    buildTopic: (_co, prod) =>
      `Flash Sale hôm nay: Sở hữu ${prod || 'bộ giải pháp thông minh'} với ưu đãi đặc biệt số lượng có hạn`,
  },
];

const PIPELINE_STAGES = [
  { idx: 1, pct: 15, label: 'Viết kịch bản & chia cảnh', desc: 'Phân tích chủ đề và chia nhịp lời thoại tự nhiên' },
  { idx: 2, pct: 40, label: 'Tạo bộ ảnh AI chất lượng cao', desc: 'Dựng hình ảnh sắc nét đúng phong cách cho từng cảnh' },
  { idx: 3, pct: 65, label: 'Lồng tiếng Việt & khớp nhịp từng cảnh', desc: 'Thu giọng đọc AI truyền cảm và cân chỉnh thời lượng' },
  { idx: 4, pct: 80, label: 'Dựng phụ đề & trộn nhạc nền', desc: 'Gắn phụ đề nổi bật, logo thương hiệu và nhạc nền êm dịu' },
  { idx: 5, pct: 100, label: 'Ghép nối hoàn chỉnh thành file .MP4', desc: 'Chuyển cảnh mượt mà và xuất 1 video chuẩn mọi thiết bị' },
];

const STYLE_PREVIEW_GRADIENT: Record<VisualStyleOption, string> = {
  'Điện ảnh 3D (UE5)': 'from-indigo-950 via-sky-950 to-amber-950/90',
  'Công nghệ Tương lai': 'from-slate-950 via-cyan-950 to-indigo-950',
  'Doanh nghiệp Sang trọng': 'from-slate-950 via-slate-900 to-amber-950/80',
  'Hoạt hình Pixar': 'from-fuchsia-950 via-violet-950 to-sky-950',
};

const MUSIC_LABELS: Record<MusicMoodOption, string> = {
  tech_upbeat: 'Công nghệ Sôi động',
  corp_modern: 'Doanh nghiệp Hiện đại',
  lofi_chill: 'Lofi Nhẹ nhàng',
  none: 'Không nhạc',
};

const SUBTITLE_LABELS: Record<SubtitleStyleOption, string> = {
  karaoke: 'Karaoke Nổi bật (TikTok)',
  minimal: 'Tối giản Chuyên nghiệp',
  off: 'Tắt phụ đề',
};

function estimateSceneSec(narration: string, rate: number): number {
  const words = narration.trim().split(/\s+/).filter(Boolean).length;
  const base = Math.max(3.0, (words / 3.1) / rate + 0.4);
  return Number(base.toFixed(1));
}

export const AIVideoStudio: React.FC = () => {
  const products = useBusinessStore((s) => s.products);
  const companyProfile = useBusinessStore((s) => s.companyProfile);
  const addMarketingVideo = useBusinessStore((s) => s.addMarketingVideo);
  const addCampaign = useBusinessStore((s) => s.addCampaign);

  const addNotification = useOfficeStore((s) => s.addNotification);
  const setStudioState = useOfficeStore((s) => s.setStudioState);
  const dispatchAutonomousAction = useOfficeStore((s) => s.dispatchAutonomousAction);
  const recordAgentAction = useOfficeStore((s) => s.recordAgentAction);

  // Step Navigation (1..4)
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1: Creative Studio Controls
  const [activeTemplate, setActiveTemplate] = useState<QuickTemplateId>('tiktok_ad');
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id ?? '');
  const [topic, setTopic] = useState('Giới thiệu văn phòng ảo 3D CLAW3D tự động bán hàng 24/7');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('9:16');
  const [style, setStyle] = useState<VisualStyleOption>('Điện ảnh 3D (UE5)');
  const [voice, setVoice] = useState<TtsVoiceId>('vi-VN-HoaiMyNeural');
  const [speechRate, setSpeechRate] = useState<SpeechRateOption>(1.05);
  const [musicMood, setMusicMood] = useState<MusicMoodOption>('tech_upbeat');
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStyleOption>('karaoke');
  const [durationTarget, setDurationTarget] = useState<number>(30);
  const [showWatermark, setShowWatermark] = useState<boolean>(true);
  const [testingMainVoice, setTestingMainVoice] = useState(false);
  const [selectedPresenter, setSelectedPresenter] = useState<PresenterItem | null>(null);
  const [presenterLayout, setPresenterLayout] = useState<PresenterLayoutMode>('auto_aroll_pip');

  // Recent Videos Gallery (Right Column) & Producer Capabilities
  const [recentVideos, setRecentVideos] = useState<RecentVideoItem[]>([]);
  const [outputDir, setOutputDir] = useState<string>('server\\outputs');
  const [playbackTime, setPlaybackTime] = useState<number>(0);
  const [enableSfx, setEnableSfx] = useState<boolean>(true);
  const [tierLabel, setTierLabel] = useState<string>('Tầng 2: Ảnh HD + Chuyển động 30 FPS (Miễn phí)');
  const videoElRef = useRef<HTMLVideoElement | null>(null);

  // Step 2: Storyboard & AI Images
  const [jobId, setJobId] = useState<string>('');
  const [scenes, setScenes] = useState<AiSceneItem[]>([]);
  const [generatingStoryboard, setGeneratingStoryboard] = useState(false);
  const [genStatusText, setGenStatusText] = useState('');
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);

  // Step 3 & 4: Render & Output
  const [renderState, setRenderState] = useState<RenderProgressState>({
    status: 'IDLE',
    pct: 0,
    stageIndex: 0,
    stage: '',
    videoUrl: null,
    fileName: null,
  });
  const [savedToLibrary, setSavedToLibrary] = useState(false);
  const [studioError, setStudioError] = useState<string | null>(null);
  const [showZaloBox, setShowZaloBox] = useState(false);
  const [zaloPhone, setZaloPhone] = useState('');
  const [zaloSending, setZaloSending] = useState(false);
  const pollTimerRef = useRef<number | null>(null);
  const ideaCursorRef = useRef(0);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? products[0],
    [products, selectedProductId]
  );

  const fetchRecentVideos = useCallback(async () => {
    try {
      const resp = await fetch(`${API_BASE}/recent`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as { ok?: boolean; outputDir?: string; videos?: RecentVideoItem[] };
      if (data.outputDir) setOutputDir(data.outputDir);
      if (data.ok && Array.isArray(data.videos)) {
        setRecentVideos(
          data.videos.slice(0, 4).map((v) => ({
            ...v,
            videoUrl: toAbsoluteBackendUrl(v.videoUrl, v.fileName),
            downloadUrl: toForcedDownloadUrl(v.fileName, v.videoUrl),
            thumbnailUrl: v.thumbnailUrl ? toAbsoluteBackendUrl(v.thumbnailUrl) : null,
            timedScenes: Array.isArray(v.timedScenes)
              ? v.timedScenes.map((ts) => ({
                  ...ts,
                  imageUrl: ts.imageUrl ? toAbsoluteBackendUrl(ts.imageUrl) : undefined,
                }))
              : undefined,
          }))
        );
      }
    } catch {
      // ignore initial offline poll
    }
  }, []);

  const handleOpenVideoFolder = async (fileName?: string | null) => {
    try {
      const resp = await fetch(`${API_BASE}/open-folder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: fileName || undefined }),
      });
      const data = (await resp.json()) as { ok?: boolean; openedPath?: string; error?: string };
      if (data.ok) {
        addNotification('success', `📂 Đã mở thư mục lưu video: ${data.openedPath || outputDir}`);
      } else if (data.error) {
        setStudioError(data.error);
      }
    } catch {
      setStudioError(`Không thể gọi mở thư mục trên máy chủ ${BACKEND_ORIGIN}.`);
    }
  };

  useEffect(() => {
    void fetchRecentVideos();
    fetch(`${API_BASE}/capabilities`)
      .then((r) => r.json())
      .then((d: { ok?: boolean; activeTierLabel?: string }) => {
        if (d.ok && d.activeTierLabel) setTierLabel(d.activeTierLabel);
      })
      .catch(() => {});
    return () => {
      if (pollTimerRef.current !== null) window.clearInterval(pollTimerRef.current);
      liveStudioAudio.stopVoice();
    };
  }, [fetchRecentVideos]);

  // Apply 1-click Quick Template
  const handleSelectTemplate = (tpl: (typeof QUICK_TEMPLATES)[number]) => {
    setActiveTemplate(tpl.id);
    setAspectRatio(tpl.aspect);
    setStyle(tpl.style);
    setMusicMood(tpl.music);
    setDurationTarget(tpl.duration);
    if (tpl.id === 'character_3d_product') {
      const headset = products.find((p) => p.sku === 'HS-PRO' || p.name.toLowerCase().includes('tai nghe'));
      const chosen = headset || selectedProduct;
      if (headset) setSelectedProductId(headset.id);
      setVoice('vi-VN-NamMinhNeural');
      setSubtitleStyle('karaoke');
      setTopic(tpl.buildTopic(companyProfile.name || 'CLAW3D', chosen?.name || 'Tai nghe Chống ồn CSKH'));
      addNotification('success', `🎧 Đã kích hoạt chế độ Nhân vật 3D Pixar cầm & giới thiệu "${chosen?.name || 'Tai nghe Chống ồn CSKH'}"!`);
      return;
    }
    setTopic(tpl.buildTopic(companyProfile.name || 'CLAW3D', selectedProduct?.name));
  };

  // AI Idea Suggestion Button
  const handleSuggestIdea = () => {
    const prodName = selectedProduct?.name || 'Hệ thống tự động hóa CLAW3D';
    const ideas = [
      `Giới thiệu văn phòng ảo 3D ${companyProfile.name || 'CLAW3D'} tự động bán hàng 24/7`,
      `3 lý do ${prodName} giúp doanh nghiệp tăng gấp 3 lần tốc độ chốt đơn mỗi ngày`,
      `Khám phá quy trình 60 AI Agents · 4 Tầng tự vận hành từ tư vấn, chốt đơn đến giao hàng`,
      `Ưu đãi đặc biệt tuần này cho ${prodName} — trải nghiệm thực tế chuẩn 3D sống động`,
      `Một ngày tại trụ sở thông minh ${companyProfile.name || 'CLAW3D'}: Không sót khách, không trễ hẹn`,
    ];
    ideaCursorRef.current = (ideaCursorRef.current + 1) % ideas.length;
    setTopic(ideas[ideaCursorRef.current]);
    audioManager.playNotification();
  };

  // Preview main voice right next to voice dropdown
  const handlePreviewMainVoice = async () => {
    await liveStudioAudio.unlock();
    if (testingMainVoice) {
      liveStudioAudio.stopVoice();
      setTestingMainVoice(false);
      return;
    }
    setTestingMainVoice(true);
    const sample =
      voice === 'vi-VN-NamMinhNeural'
        ? `Xin chào, tôi là Nam Minh. Sẵn sàng đồng hành lồng tiếng cho video ${topic.slice(0, 60)}.`
        : `Xin chào, tôi là Hoài My. Sẵn sàng đồng hành lồng tiếng cho video ${topic.slice(0, 60)}.`;
    await liveStudioAudio.playSceneVoice(sample, voice, speechRate === 1.15 ? 2 : 1);
    window.setTimeout(() => setTestingMainVoice(false), 5200);
  };

  // Poll render progress until DONE or ERROR
  const startPollingJob = (activeJobId: string) => {
    if (pollTimerRef.current !== null) window.clearInterval(pollTimerRef.current);
    pollTimerRef.current = window.setInterval(async () => {
      try {
        const pResp = await fetch(`${API_BASE}/progress/${encodeURIComponent(activeJobId)}`);
        const pData = (await pResp.json()) as RenderProgressState & { ok?: boolean };
        const absVideoUrl = pData.videoUrl ? toAbsoluteBackendUrl(pData.videoUrl, pData.fileName) : null;
        const absDownloadUrl = pData.fileName
          ? toForcedDownloadUrl(pData.fileName, absVideoUrl)
          : pData.downloadUrl || null;
        setRenderState({ ...pData, videoUrl: absVideoUrl, downloadUrl: absDownloadUrl });
        if (Array.isArray(pData.scenes) && pData.scenes.length > 0) {
          setScenes(
            pData.scenes.map((sc) => ({
              ...sc,
              imageUrl: sc.imageUrl ? toAbsoluteBackendUrl(sc.imageUrl) : sc.imageUrl,
            }))
          );
        }
        setStudioState({ studioRenderProgress: pData.pct || 0 });

        if (pData.status === 'DONE' && absVideoUrl) {
          if (pollTimerRef.current !== null) {
            window.clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
          }
          setStudioError(null);
          setPlaybackTime(0);
          setStep(4);
          setStudioState({
            studioRecording: false,
            studioStatusText: `Hoàn tất ${pData.fileName}`,
            activeStudioVideoUrl: absVideoUrl,
            studioRenderProgress: 100,
          });
          // Auto-save finished video into Marketing Library so it NEVER gets lost when switching tabs
          const prod = selectedProduct ?? products[0];
          if (prod && pData.fileName) {
            addMarketingVideo({
              productId: prod.id,
              productName: topic.slice(0, 48),
              sku: prod.sku,
              style: 'Review',
              aspect: aspectRatio,
              durationSec: Math.round(pData.durationSec || durationTarget),
              script: {
                hook: pData.scenes?.[0]?.caption || topic,
                intro: pData.scenes?.[0]?.narration || '',
                features: [
                  pData.scenes?.[1]?.title || 'Hình ảnh HD chạy khớp từng cảnh',
                  pData.scenes?.[2]?.title || 'Giọng đọc tiếng Việt tự nhiên',
                  pData.scenes?.[3]?.title || 'Phụ đề nổi bật & nhạc nền êm dịu',
                ],
                offer: prod.name,
                cta: pData.scenes?.[pData.scenes.length - 1]?.caption || 'Trải nghiệm ngay hôm nay',
              },
              blobUrl: absVideoUrl,
              fileName: pData.fileName,
              createdBy: '@VideoEditor',
            });
            setSavedToLibrary(true);
          }
          audioManager.playCashRegister();
          recordAgentAction('@VideoEditor', `Hoàn thành 1 video AI ${pData.fileName} (${pData.durationSec}s)`);
          addNotification(
            'success',
            `🎉 Đã ghép xong 1 Video AI trong ${pData.elapsedSec}s & tự lưu vào Thư viện + thư mục server/outputs!`
          );
          void fetchRecentVideos();
        } else if (pData.status === 'ERROR') {
          if (pollTimerRef.current !== null) {
            window.clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
          }
          const errMsg = pData.error || pData.stage || 'Không thể hoàn tất quá trình ghép video.';
          setStudioError(errMsg);
          setStudioState({ studioRecording: false, studioStatusText: 'Dừng tạo video', studioRenderProgress: 0 });
          addNotification('crisis', `Không thể hoàn tất video: ${errMsg}`);
        }
      } catch {
        // retry on next tick
      }
    }, 850);
  };

  const trigger3DStudioAction = (label: string) => {
    setStudioState({
      studioRecording: true,
      studioStatusText: label,
      studioRenderProgress: 10,
    });
    dispatchAutonomousAction({
      kind: 'WALK_TO_ZONE',
      agent: '@VideoEditor',
      targetPos: STUDIO_SPOT,
      location: 'AI_VIDEO_STUDIO',
      zone: 'ZONE_MARKETING',
      animation: 'presenting',
      status: 'WORKING',
      speech: `Đang sản xuất video AI ${aspectRatio} cho ${companyProfile.name || 'CLAW3D'}!`,
      screen: `🔴 ĐANG DỰNG VIDEO ${aspectRatio}`,
      stayMs: 15000,
    });
  };

  // PRIMARY ACTION: 1-Click Auto Create & Assemble 1 Complete AI Video (.MP4)
  const handleAutoCreateOneClick = async () => {
    if (!topic.trim()) {
      setStudioError('Vui lòng nhập ý tưởng hoặc chọn mẫu kịch bản nhanh trước khi tạo video.');
      addNotification('info', 'Vui lòng nhập ý tưởng hoặc chọn mẫu kịch bản nhanh trước.');
      return;
    }
    setStudioError(null);
    await liveStudioAudio.unlock();
    liveStudioAudio.stopAll();
    setTestingMainVoice(false);
    setSavedToLibrary(false);
    setStep(3);
    setRenderState({
      status: 'RUNNING',
      pct: 8,
      stageIndex: 1,
      stage: 'Đang viết kịch bản sáng tạo & chia phân cảnh...',
      videoUrl: null,
      fileName: null,
    });
    trigger3DStudioAction(`Tự động dựng Video AI (${aspectRatio})...`);

    try {
      const resp = await fetch(`${API_BASE}/auto-create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim(),
          companyName: companyProfile.name || 'CLAW3D',
          template: activeTemplate,
          productInfo: selectedProduct
            ? {
                name: selectedProduct.name,
                price: selectedProduct.price,
                sku: selectedProduct.sku,
                category: selectedProduct.category,
                imageUrl: selectedProduct.imageUrl,
              }
            : null,
          presenterId: selectedPresenter?.id || undefined,
          presenterName: selectedPresenter?.name || undefined,
          presenterRole: selectedPresenter?.roleTitle || undefined,
          presenterLayout,
          durationTarget,
          aspectRatio,
          style,
          voice,
          speechRate,
          musicMood,
          subtitleStyle,
          showWatermark,
          enableSfx,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; jobId?: string; error?: string };
      if (!resp.ok || !data.ok || !data.jobId) {
        throw new Error(data.error || `Máy chủ dựng video trả lỗi (HTTP ${resp.status}).`);
      }
      setJobId(data.jobId);
      startPollingJob(data.jobId);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : `Không kết nối được tới máy chủ dựng video (${BACKEND_ORIGIN}). Hãy kiểm tra server đang chạy.`;
      setStudioError(msg);
      setRenderState({
        status: 'ERROR',
        pct: 0,
        stageIndex: 1,
        stage: msg,
        videoUrl: null,
        fileName: null,
        error: msg,
      });
    }
  };

  // SECONDARY ACTION: Generate Script & AI Visuals to Edit in Step 2 First
  const handleGenerateScriptForEditing = async () => {
    if (!topic.trim()) {
      addNotification('info', 'Vui lòng nhập ý tưởng hoặc chọn sản phẩm để tạo kịch bản.');
      return;
    }

    setGeneratingStoryboard(true);
    setGenStatusText('Đang viết kịch bản & phân cảnh...');
    setSavedToLibrary(false);

    try {
      const scriptResp = await fetch(`${API_BASE}/script`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim(),
          companyName: companyProfile.name || 'CLAW3D',
          template: activeTemplate,
          productInfo: selectedProduct
            ? {
                name: selectedProduct.name,
                price: selectedProduct.price,
                sku: selectedProduct.sku,
                category: selectedProduct.category,
                imageUrl: selectedProduct.imageUrl,
              }
            : null,
          presenterId: selectedPresenter?.id || undefined,
          presenterName: selectedPresenter?.name || undefined,
          presenterRole: selectedPresenter?.roleTitle || undefined,
          presenterLayout,
          durationTarget,
          aspectRatio,
          style,
          voice,
          speechRate,
        }),
      });
      const scriptData = (await scriptResp.json()) as {
        ok?: boolean;
        scenes?: AiSceneItem[];
        error?: string;
      };
      if (!scriptData.ok || !Array.isArray(scriptData.scenes)) {
        throw new Error(scriptData.error || 'Không tạo được kịch bản.');
      }

      setScenes(scriptData.scenes);
      setGenStatusText(`Đang vẽ bộ ảnh AI cho ${scriptData.scenes.length} cảnh...`);

      const visResp = await fetch(`${API_BASE}/generate-visuals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenes: scriptData.scenes,
          aspectRatio,
          style,
          template: activeTemplate,
          productInfo: selectedProduct
            ? { name: selectedProduct.name, price: selectedProduct.price, sku: selectedProduct.sku }
            : null,
          presenterId: selectedPresenter?.id || undefined,
        }),
      });
      const visData = (await visResp.json()) as {
        ok?: boolean;
        jobId?: string;
        visuals?: { sceneIndex: number; imageUrl: string; fileName: string; source: string }[];
        error?: string;
      };
      if (!visData.ok || !visData.jobId) {
        throw new Error(visData.error || 'Không tạo được hình ảnh cho kịch bản.');
      }

      setJobId(visData.jobId);
      setScenes((prev) =>
        prev.map((sc, idx) => {
          const match = visData.visuals?.find((v) => v.sceneIndex === idx);
          return match
            ? {
                ...sc,
                imageUrl: match.imageUrl,
                imageFileName: match.fileName,
                imageSource: match.source,
              }
            : sc;
        })
      );

      setStep(2);
      audioManager.playNotification();
      addNotification('success', `✨ Đã tạo xong kịch bản ${scriptData.scenes.length} cảnh để bạn tùy chỉnh!`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : `Không kết nối được tới máy chủ dựng video (${BACKEND_ORIGIN}).`;
      setStudioError(msg);
      addNotification('crisis', `Lỗi tạo kịch bản: ${msg}`);
    } finally {
      setGeneratingStoryboard(false);
      setGenStatusText('');
    }
  };

  // Step 2: Regenerate single scene AI image
  const handleRegenerateVisual = async (idx: number) => {
    const sc = scenes[idx];
    if (!sc) return;
    setScenes((prev) => prev.map((item, i) => (i === idx ? { ...item, regenerating: true } : item)));
    try {
      const resp = await fetch(`${API_BASE}/regenerate-visual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: jobId || undefined,
          sceneIndex: idx,
          visualPrompt: sc.visualPrompt,
          aspectRatio,
          style,
          template: activeTemplate,
          presenterId: selectedPresenter?.id || undefined,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        jobId?: string;
        imageUrl?: string;
        fileName?: string;
        source?: string;
      };
      if (data.ok && data.imageUrl) {
        if (data.jobId && !jobId) setJobId(data.jobId);
        setScenes((prev) =>
          prev.map((item, i) =>
            i === idx
              ? {
                  ...item,
                  imageUrl: data.imageUrl,
                  imageFileName: data.fileName,
                  imageSource: data.source,
                  regenerating: false,
                }
              : item
          )
        );
      } else {
        setScenes((prev) => prev.map((item, i) => (i === idx ? { ...item, regenerating: false } : item)));
      }
    } catch {
      setScenes((prev) => prev.map((item, i) => (i === idx ? { ...item, regenerating: false } : item)));
    }
  };

  // Step 2: Upload real photo from computer
  const handleUploadRealPhoto = (idx: number, file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl.startsWith('data:image/')) return;
      try {
        const resp = await fetch(`${API_BASE}/upload-visual`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jobId: jobId || undefined,
            sceneIndex: idx,
            imageDataUrl: dataUrl,
          }),
        });
        const data = (await resp.json()) as {
          ok?: boolean;
          jobId?: string;
          imageUrl?: string;
          fileName?: string;
        };
        if (data.ok && data.imageUrl) {
          if (data.jobId && !jobId) setJobId(data.jobId);
          setScenes((prev) =>
            prev.map((item, i) =>
              i === idx
                ? { ...item, imageUrl: data.imageUrl, imageFileName: data.fileName, imageSource: 'upload' }
                : item
            )
          );
          addNotification('success', `📤 Đã thay ảnh từ máy cho Cảnh #${idx + 1}`);
        }
      } catch {
        addNotification('crisis', 'Không thể tải ảnh lên máy chủ.');
      }
    };
    reader.readAsDataURL(file);
  };

  // Step 2: Preview single scene voice
  const handlePreviewSceneVoice = async (sc: AiSceneItem) => {
    await liveStudioAudio.unlock();
    if (playingVoiceId === sc.id) {
      liveStudioAudio.stopVoice();
      setPlayingVoiceId(null);
      return;
    }
    setPlayingVoiceId(sc.id);
    await liveStudioAudio.playSceneVoice(sc.narration, voice, speechRate === 1.15 ? 2 : 1);
    window.setTimeout(() => {
      setPlayingVoiceId((cur) => (cur === sc.id ? null : cur));
    }, 5500);
  };

  // Step 2 -> Step 3 -> Step 4: Assemble all edited scenes into 1 Unified MP4
  const handleAssembleFromStoryboard = async () => {
    if (scenes.length === 0) return;
    await liveStudioAudio.unlock();
    liveStudioAudio.stopAll();
    setStep(3);
    setSavedToLibrary(false);
    setRenderState({
      status: 'RUNNING',
      pct: 25,
      stageIndex: 2,
      stage: 'Đang chuẩn bị ảnh các cảnh và ghép video hoàn chỉnh...',
      videoUrl: null,
      fileName: null,
    });
    trigger3DStudioAction(`Đang ghép ${scenes.length} cảnh thành 1 video (.MP4)...`);

    try {
      const resp = await fetch(`${API_BASE}/render`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: jobId || undefined,
          topic: topic.trim(),
          companyName: companyProfile.name || 'CLAW3D',
          template: activeTemplate,
          scenes,
          productInfo: selectedProduct
            ? {
                name: selectedProduct.name,
                price: selectedProduct.price,
                sku: selectedProduct.sku,
                category: selectedProduct.category,
                imageUrl: selectedProduct.imageUrl,
              }
            : null,
          presenterId: selectedPresenter?.id || undefined,
          presenterName: selectedPresenter?.name || undefined,
          presenterRole: selectedPresenter?.roleTitle || undefined,
          presenterLayout,
          aspectRatio,
          style,
          voice,
          speechRate,
          musicMood,
          subtitleStyle,
          showWatermark,
          enableSfx,
        }),
      });
      const startData = (await resp.json()) as { ok?: boolean; jobId?: string; error?: string };
      if (!startData.ok || !startData.jobId) {
        throw new Error(startData.error || 'Không thể khởi chạy ghép video.');
      }
      setJobId(startData.jobId);
      startPollingJob(startData.jobId);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : `Lỗi kết nối máy chủ dựng video (${BACKEND_ORIGIN}).`;
      setStudioError(msg);
      setRenderState({
        status: 'ERROR',
        pct: 0,
        stageIndex: 2,
        stage: msg,
        videoUrl: null,
        fileName: null,
        error: msg,
      });
    }
  };

  // Open a recent video directly in Step 4 player (always using absolute http://localhost:4000 URL)
  const handleOpenRecentVideo = (vid: RecentVideoItem) => {
    setStudioError(null);
    setPlaybackTime(0);
    const absVideoUrl = toAbsoluteBackendUrl(vid.videoUrl, vid.fileName);
    const absDownloadUrl = toForcedDownloadUrl(vid.fileName, absVideoUrl);
    setRenderState({
      status: 'DONE',
      pct: 100,
      stageIndex: 5,
      stage: 'Sẵn sàng xem và chia sẻ',
      videoUrl: absVideoUrl,
      downloadUrl: absDownloadUrl,
      thumbnailUrl: vid.thumbnailUrl,
      filePath: vid.filePath || null,
      fileName: vid.fileName,
      resolution: vid.resolution,
      sizeBytes: vid.sizeBytes,
      durationSec: vid.durationSec,
      timedScenes: vid.timedScenes,
    });
    setTopic(vid.title);
    setAspectRatio(vid.aspectRatio || '9:16');
    setSavedToLibrary(false);
    setStep(4);
  };

  // Step 4 & Recent Gallery Forced Direct Download via Backend /api/ai-video/download/:filename
  const handleDownloadMp4 = (urlOverride?: string, nameOverride?: string) => {
    setStudioError(null);
    const targetName =
      nameOverride ||
      renderState.fileName ||
      (urlOverride ? decodeURIComponent(urlOverride.split('/').pop()?.split('?')[0] || '') : '') ||
      'claw3d_ai_video.mp4';
    const downloadUrl = toForcedDownloadUrl(targetName, urlOverride || renderState.videoUrl);

    if (!downloadUrl) {
      const msg = 'Không xác định được tệp video để tải xuống.';
      setStudioError(msg);
      addNotification('crisis', msg);
      return;
    }

    // Native browser download link pointing directly to Backend Content-Disposition: attachment endpoint
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = targetName;
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      try {
        document.body.removeChild(a);
      } catch {
        // ignore
      }
    }, 300);

    addNotification('success', `⬇️ Đang tải trực tiếp tệp ${targetName} về máy!`);
  };

  const handlePublishTikTok = async () => {
    const caption = [
      `🔥 ${topic}`,
      scenes[0]?.narration || '',
      `👉 Trải nghiệm ngay tại ${companyProfile.name}!`,
      '#nocvuong06 #claw3d #aivideo #congnghe #xuhuong #kinhdoanh',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(caption);
    } catch {
      // ignore
    }
    handleDownloadMp4();
    window.open('https://www.tiktok.com/creator-center/upload', '_blank', 'noopener,noreferrer');
    addNotification('success', '🎵 Đã tải MP4 + sao chép nội dung đăng TikTok @nocvuong06!');
  };

  const handleSaveToLibrary = () => {
    if (!renderState.videoUrl || !renderState.fileName || savedToLibrary) return;
    const prod = selectedProduct ?? products[0];
    if (!prod) return;
    addMarketingVideo({
      productId: prod.id,
      productName: topic.slice(0, 48),
      sku: prod.sku,
      style: 'Review',
      aspect: aspectRatio,
      durationSec: Math.round(renderState.durationSec || durationTarget),
      script: {
        hook: scenes[0]?.caption || topic,
        intro: scenes[0]?.narration || '',
        features: [
          scenes[1]?.title || 'Hình ảnh 3D sống động',
          scenes[2]?.title || 'Giọng đọc tiếng Việt tự nhiên',
          scenes[3]?.title || 'Phụ đề nổi bật & nhạc nền êm dịu',
        ],
        offer: prod.name,
        cta: scenes[scenes.length - 1]?.caption || 'Trải nghiệm ngay hôm nay',
      },
      blobUrl: renderState.videoUrl,
      fileName: renderState.fileName,
      createdBy: '@VideoEditor',
    });
    addCampaign({
      title: `🎬 Video AI (${aspectRatio}): ${topic.slice(0, 42)}`,
      format: 'Video ngắn',
      channel: aspectRatio === '16:9' ? 'Facebook' : 'TikTok',
      scheduleTime: 'Vừa xuất bản',
      content: `${scenes.length || 4} cảnh · ${renderState.durationSec || durationTarget}s · ${renderState.fileName}`,
      imagePrompt: scenes[0]?.visualPrompt || style,
      status: 'Đã đăng',
    });
    setStudioState({ activeStudioVideoUrl: renderState.videoUrl });
    setSavedToLibrary(true);
    addNotification('success', '📚 Đã lưu vào Thư viện Marketing & phát trực tiếp lên TV 3D!');
  };

  const handleSendZalo = async () => {
    const clean = zaloPhone.replace(/[^\d]/g, '');
    if (clean.length < 10) {
      addNotification('info', 'Nhập đúng số điện thoại Zalo 10 số để gửi video.');
      return;
    }
    setZaloSending(true);
    const msg = `🎬 VIDEO AI MỚI HOÀN THÀNH — ${companyProfile.name}\n• Chủ đề: ${topic}\n• Tỷ lệ: ${aspectRatio} | Thời lượng: ${renderState.durationSec || durationTarget}s\n• Xem & tải video: ${renderState.videoUrl}`;
    try {
      const resp = await fetch(ZALO_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: clean, message: msg }),
      });
      const data = (await resp.json()) as { success?: boolean; mode?: string; zaloUrl?: string; detail?: string };
      if (data.success && (data.mode === 'zca' || data.mode === 'api')) {
        addNotification('success', data.detail || `✅ Đã gửi video thành công tới Zalo ${clean}!`);
      } else {
        try {
          await navigator.clipboard.writeText(msg);
        } catch {
          // ignore
        }
        window.open(data.zaloUrl || `https://zalo.me/${clean}`, '_blank', 'noopener,noreferrer');
        addNotification('success', `📋 Đã sao chép đường dẫn & mở Zalo ${clean}! Bấm Ctrl+V để gửi.`);
      }
      setShowZaloBox(false);
    } catch {
      addNotification('crisis', 'Chưa kết nối được tới dịch vụ gửi Zalo.');
    } finally {
      setZaloSending(false);
    }
  };

  const previewResolution =
    aspectRatio === '16:9' ? '1280×720' : aspectRatio === '1:1' ? '720×720' : '720×1280';

  const totalEstDuration = useMemo(
    () => scenes.reduce((sum, sc) => sum + estimateSceneSec(sc.narration, speechRate), 0),
    [scenes, speechRate]
  );

  return (
    <div className="space-y-4">
      {/* Visible Red Error Alert Banner (Zero Silent Errors) */}
      {studioError && (
        <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/50 text-rose-100 flex items-start justify-between gap-3 shadow-lg">
          <div className="flex items-start gap-2.5 text-xs">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-black text-rose-300">Phát hiện lỗi khi xử lý / tải video</div>
              <div className="mt-0.5 leading-relaxed text-rose-100/95">{studioError}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStudioError(null)}
            className="p-1 rounded-lg hover:bg-rose-500/25 text-rose-200 shrink-0"
            title="Đóng thông báo lỗi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Studio Header & 4-Step Commercial Navigation */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-r from-slate-950/90 via-slate-900/90 to-slate-950/90 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-white flex items-center gap-2 tracking-tight">
              <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-rose-500 via-amber-400 to-cyan-400 flex items-center justify-center text-slate-950 shadow-lg">
                <Sparkles className="w-4 h-4" />
              </span>
              CLAW3D AI Video Studio
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Nhập ý tưởng → AI tự viết kịch bản, tạo hình ảnh 3D, lồng tiếng Việt, gắn phụ đề và ghép thành 1 video hoàn chỉnh.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setEnableSfx((v) => !v)}
              className={`px-2.5 py-1 rounded-full border transition ${
                enableSfx
                  ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200'
                  : 'bg-white/[0.04] border-white/10 text-slate-400'
              }`}
              title="Bật/tắt hiệu ứng âm thanh chuyển cảnh (Whoosh / Pop / Ding)"
            >
              🔊 SFX Chuyển cảnh: {enableSfx ? 'BẬT' : 'TẮT'}
            </button>
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300">
              ● {tierLabel}
            </span>
          </div>
        </div>

        {/* Clean 4-Step Stepper */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {(
            [
              [1, '1. Ý tưởng & Thiết lập'],
              [2, `2. Chỉnh Kịch bản & Ảnh${scenes.length > 0 ? ` (${scenes.length})` : ''}`],
              [3, '3. Tự động Dựng & Ghép'],
              [4, '4. Xem & Chia sẻ Video'],
            ] as [1 | 2 | 3 | 4, string][]
          ).map(([idx, label]) => {
            const active = step === idx;
            const reachable =
              idx === 1 ||
              (idx === 2 && scenes.length > 0) ||
              (idx === 3 && (renderState.status === 'RUNNING' || scenes.length > 0)) ||
              (idx === 4 && Boolean(renderState.videoUrl));
            return (
              <button
                key={idx}
                disabled={!reachable}
                onClick={() => reachable && setStep(idx)}
                className={`py-2 px-3 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 border ${
                  active
                    ? 'bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white border-rose-300/70 shadow-lg shadow-rose-500/20'
                    : reachable
                    ? 'bg-white/[0.06] text-slate-200 border-white/10 hover:bg-white/12'
                    : 'bg-slate-900/50 text-slate-500 border-slate-800/80 cursor-not-allowed'
                }`}
              >
                {idx < step && reachable && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />}
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* STEP 1: BALANCED 65% / 35% CREATIVE WORKSPACE */}
      {/* ===================================================================== */}
      {step === 1 && (
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,65fr)_minmax(0,35fr)] gap-4 items-stretch">
          {/* LEFT COLUMN (65%): CREATIVE CONTROL PANEL */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/85 border border-white/12 space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              {/* 1. Quick Templates Row (4 One-Tap Cards) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-200 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-amber-400" />
                    Mẫu kịch bản nhanh (Chọn 1 chạm)
                  </span>
                  <span className="text-[11px] text-slate-400">Tự cân chỉnh khung hình & nhạc nền</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {QUICK_TEMPLATES.map((tpl) => {
                    const selected = activeTemplate === tpl.id;
                    const isHero3D = tpl.id === 'character_3d_product';
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleSelectTemplate(tpl)}
                        className={`p-2.5 rounded-xl border text-left transition ${
                          selected
                            ? 'bg-gradient-to-br from-rose-500/25 via-amber-500/20 to-cyan-500/20 border-amber-400/80 shadow-md shadow-amber-500/15'
                            : isHero3D
                            ? 'bg-gradient-to-br from-cyan-500/12 to-emerald-500/10 border-cyan-400/45 hover:border-cyan-300'
                            : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07] hover:border-white/20'
                        }`}
                      >
                        <div className="text-xs font-extrabold text-white flex items-center gap-1">
                          <span>{tpl.badge}</span>
                          <span className="leading-snug">{tpl.label}</span>
                        </div>
                        <div className="text-[10px] text-slate-300/80 mt-1 leading-tight">{tpl.sub}</div>
                      </button>
                    );
                  })}
                </div>
                {activeTemplate === 'character_3d_product' && (
                  <div className="px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-500/15 via-emerald-500/12 to-amber-500/10 border border-cyan-400/35 text-[11px] text-cyan-100 flex items-center justify-between gap-2 flex-wrap">
                    <span>
                      ✨ <b>Chế độ Nhân vật 3D Cầm Sản Phẩm đang BẬT:</b> AI (Gemini Image 3D / Flux 3D) sẽ tự vẽ nhân vật 3D Pixar cầm & đeo <b>{selectedProduct?.name || 'Tai nghe Chống ồn CSKH'}</b> + gắn Pill tên giá phía trên, nhãn MC & phụ đề Karaoke chữ vàng!
                    </span>
                  </div>
                )}
              </div>

              {/* 2. Product Picker (Full Name Visible) + Presenter MC Studio + Gemini Pro Auto-Connect */}
              <PresenterStudioCard
                selectedPresenterId={selectedPresenter?.id || ''}
                onSelectPresenter={(p) => setSelectedPresenter(p)}
                presenterLayout={presenterLayout}
                onChangeLayout={setPresenterLayout}
                onSyncVoice={(v) => setVoice(v)}
                onGeminiConnected={() => {
                  fetch(`${API_BASE}/capabilities`)
                    .then((r) => r.json())
                    .then((d: { ok?: boolean; activeTierLabel?: string }) => {
                      if (d.ok && d.activeTierLabel) setTierLabel(d.activeTierLabel);
                    })
                    .catch(() => {});
                }}
              />

              <div className="space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <label className="text-xs font-bold text-slate-300 shrink-0">
                    Sản phẩm trong kho:
                  </label>
                  <select
                    value={selectedProductId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setSelectedProductId(id);
                      const prod = products.find((p) => p.id === id);
                      if (prod) {
                        setTopic(
                          `Giới thiệu ${prod.name} — giải pháp nổi bật từ ${companyProfile.name || 'CLAW3D'}`
                        );
                      }
                    }}
                    className="flex-1 w-full bg-slate-900 border border-white/15 focus:border-cyan-400 focus:outline-none rounded-xl px-3 py-2 text-white text-xs font-semibold"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        [{p.sku}] {p.name} — {p.price.toLocaleString('vi-VN')}đ
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-amber-300">
                      💡 Ý tưởng / Nội dung video của bạn
                    </label>
                    <button
                      type="button"
                      onClick={handleSuggestIdea}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-[11px] font-bold flex items-center gap-1 transition"
                    >
                      <Wand2 className="w-3 h-3" />
                      ✨ AI Gợi ý ý tưởng hay
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="VD: Giới thiệu văn phòng ảo 3D CLAW3D tự động bán hàng 24/7..."
                    className="w-full p-3 rounded-xl bg-slate-900/95 border border-white/15 focus:border-rose-400 focus:outline-none text-sm text-white placeholder-slate-500 leading-relaxed resize-none"
                  />
                </div>
              </div>

              {/* 3. Breathable 2x3 Settings Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {/* Card 1: Aspect Ratio */}
                <div className="p-3 rounded-xl bg-white/[0.035] border border-white/10 space-y-2">
                  <div className="font-bold text-slate-200 flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-rose-400" />
                    Tỷ lệ khung hình
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['9:16', '9:16 Dọc', 'TikTok/Reels'],
                        ['16:9', '16:9 Ngang', 'YouTube'],
                        ['1:1', '1:1 Vuông', 'Facebook'],
                      ] as [AspectRatioOption, string, string][]
                    ).map(([ar, title, sub]) => (
                      <button
                        key={ar}
                        type="button"
                        onClick={() => setAspectRatio(ar)}
                        className={`py-1.5 px-1.5 rounded-lg text-center transition border ${
                          aspectRatio === ar
                            ? 'bg-rose-500/25 border-rose-400 text-white shadow'
                            : 'bg-slate-900/80 border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        <div className="text-[11px] font-extrabold leading-tight">{title}</div>
                        <div className="text-[9px] opacity-75">{sub}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Card 2: AI Visual Style */}
                <div className="p-3 rounded-xl bg-white/[0.035] border border-white/10 space-y-2">
                  <div className="font-bold text-slate-200 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-cyan-400" />
                    Phong cách hình ảnh AI
                  </div>
                  <select
                    value={style}
                    onChange={(e) => setStyle(e.target.value as VisualStyleOption)}
                    className="w-full bg-slate-900 border border-white/15 rounded-lg px-2.5 py-2 text-white font-semibold text-xs focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="Điện ảnh 3D (UE5)">🎬 Điện ảnh 3D (UE5)</option>
                    <option value="Công nghệ Tương lai">🚀 Công nghệ Tương lai</option>
                    <option value="Doanh nghiệp Sang trọng">🏢 Doanh nghiệp Sang trọng</option>
                    <option value="Hoạt hình Pixar">🎨 Hoạt hình Pixar</option>
                  </select>
                </div>

                {/* Card 3: Vietnamese AI Voice + Preview + Speed */}
                <div className="p-3 rounded-xl bg-white/[0.035] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-200 flex items-center gap-1.5">
                      <Mic className="w-3.5 h-3.5 text-amber-400" />
                      Giọng đọc AI tiếng Việt
                    </span>
                    <button
                      type="button"
                      onClick={() => void handlePreviewMainVoice()}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold flex items-center gap-1 border transition ${
                        testingMainVoice
                          ? 'bg-rose-500 text-white border-rose-300 animate-pulse'
                          : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border-cyan-400/40'
                      }`}
                    >
                      <Volume2 className="w-3 h-3" />
                      {testingMainVoice ? 'Đang đọc...' : 'Nghe thử'}
                    </button>
                  </div>
                  <div className="flex gap-1.5">
                    <select
                      value={voice}
                      onChange={(e) => setVoice(e.target.value as TtsVoiceId)}
                      className="flex-1 bg-slate-900 border border-white/15 rounded-lg px-2.5 py-2 text-white text-xs font-semibold"
                    >
                      <option value="vi-VN-HoaiMyNeural">👩 Hoài My (Nữ)</option>
                      <option value="vi-VN-NamMinhNeural">👨 Nam Minh (Nam)</option>
                    </select>
                    <select
                      value={speechRate}
                      onChange={(e) => setSpeechRate(Number(e.target.value) as SpeechRateOption)}
                      className="w-20 bg-slate-900 border border-white/15 rounded-lg px-2 py-2 text-amber-300 font-bold text-xs"
                    >
                      <option value={0.95}>0.95x</option>
                      <option value={1.05}>1.05x</option>
                      <option value={1.15}>1.15x</option>
                    </select>
                  </div>
                </div>

                {/* Card 4: Automatic Background Music */}
                <div className="p-3 rounded-xl bg-white/[0.035] border border-white/10 space-y-2">
                  <div className="font-bold text-slate-200 flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5 text-emerald-400" />
                    Nhạc nền tự động
                  </div>
                  <select
                    value={musicMood}
                    onChange={(e) => setMusicMood(e.target.value as MusicMoodOption)}
                    className="w-full bg-slate-900 border border-white/15 rounded-lg px-2.5 py-2 text-white font-semibold text-xs focus:border-emerald-400 focus:outline-none"
                  >
                    <option value="tech_upbeat">⚡ Công nghệ Sôi động</option>
                    <option value="corp_modern">💼 Doanh nghiệp Hiện đại</option>
                    <option value="lofi_chill">☕ Lofi Nhẹ nhàng</option>
                    <option value="none">🔇 Không nhạc</option>
                  </select>
                </div>

                {/* Card 5: Subtitle Style */}
                <div className="p-3 rounded-xl bg-white/[0.035] border border-white/10 space-y-2">
                  <div className="font-bold text-slate-200 flex items-center gap-1.5">
                    <Subtitles className="w-3.5 h-3.5 text-fuchsia-400" />
                    Kiểu phụ đề tự động
                  </div>
                  <select
                    value={subtitleStyle}
                    onChange={(e) => setSubtitleStyle(e.target.value as SubtitleStyleOption)}
                    className="w-full bg-slate-900 border border-white/15 rounded-lg px-2.5 py-2 text-white font-semibold text-xs focus:border-fuchsia-400 focus:outline-none"
                  >
                    <option value="karaoke">✨ Karaoke Nổi bật (TikTok)</option>
                    <option value="minimal">🎞️ Tối giản Chuyên nghiệp</option>
                    <option value="off">🚫 Tắt phụ đề</option>
                  </select>
                </div>

                {/* Card 6: Duration & Brand Logo Switch */}
                <div className="p-3 rounded-xl bg-white/[0.035] border border-white/10 space-y-2">
                  <div className="font-bold text-slate-200 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-sky-400" />
                    Thời lượng & Thương hiệu
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={durationTarget}
                      onChange={(e) => setDurationTarget(Number(e.target.value))}
                      className="flex-1 bg-slate-900 border border-white/15 rounded-lg px-2.5 py-2 text-white text-xs font-semibold"
                    >
                      <option value={30}>~30s (4 cảnh)</option>
                      <option value={45}>~45s (6 cảnh)</option>
                      <option value={90}>~90s (10 cảnh)</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowWatermark((v) => !v)}
                      className={`px-2.5 py-2 rounded-lg text-[11px] font-bold border transition flex items-center gap-1.5 shrink-0 ${
                        showWatermark
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                          : 'bg-slate-900 text-slate-400 border-white/10'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${showWatermark ? 'bg-emerald-400' : 'bg-slate-600'}`}
                      />
                      Logo @nocvuong06
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Two Clear Primary & Secondary Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] gap-2.5 pt-2 border-t border-white/10">
              <button
                type="button"
                disabled={generatingStoryboard}
                onClick={() => void handleAutoCreateOneClick()}
                className="py-3.5 px-4 rounded-xl bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 hover:brightness-110 active:scale-[0.99] disabled:opacity-60 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl shadow-rose-500/20 transition"
              >
                <Zap className="w-4 h-4 shrink-0" />
                <span>
                  {selectedPresenter
                    ? `⚡ Tạo Video AI + MC ${selectedPresenter.name} Khớp Lời (1-Click)`
                    : '⚡ Tạo & Ghép 1 Video AI Hoàn Chỉnh (Tự động 1-Click)'}
                </span>
              </button>

              <button
                type="button"
                disabled={generatingStoryboard}
                onClick={() => void handleGenerateScriptForEditing()}
                className="py-3.5 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-60 text-white border border-white/15 font-extrabold text-xs flex items-center justify-center gap-2 transition"
              >
                {generatingStoryboard ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-amber-300 shrink-0" />
                    <span className="truncate">{genStatusText || 'Đang soạn kịch bản...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-cyan-300 shrink-0" />
                    <span>✏️ Tạo Kịch Bản Để Tự Chỉnh Trước</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN (35%): LIVE PREVIEW FRAME & RECENT VIDEOS GALLERY */}
          <div className="p-4 rounded-2xl bg-slate-950/85 border border-white/12 flex flex-col justify-between gap-4">
            {/* Live Preview Frame */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-slate-200 flex items-center gap-1.5">
                  <Film className="w-3.5 h-3.5 text-rose-400" />
                  Xem trước khung hình
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white/[0.07] text-[10px] font-bold text-cyan-300">
                  {aspectRatio} · {previewResolution}
                </span>
              </div>

              <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-4 flex items-center justify-center min-h-[260px]">
                {/* Dynamic Device Frame */}
                <div
                  className={`relative rounded-2xl overflow-hidden border-2 border-white/20 shadow-2xl bg-gradient-to-br ${STYLE_PREVIEW_GRADIENT[style]} transition-all duration-300 flex flex-col justify-between p-3 ${
                    aspectRatio === '9:16'
                      ? 'w-[162px] h-[272px]'
                      : aspectRatio === '16:9'
                      ? 'w-full max-w-[300px] h-[176px]'
                      : 'w-[215px] h-[215px]'
                  }`}
                >
                  {/* Decorative Ambient Light Orb */}
                  <div className="pointer-events-none absolute -top-8 -left-8 w-28 h-28 rounded-full bg-cyan-400/20 blur-2xl" />
                  <div className="pointer-events-none absolute -bottom-8 -right-8 w-28 h-28 rounded-full bg-rose-500/20 blur-2xl" />

                  {/* Top Row: Style Badge + Top-Right Watermark */}
                  <div className="relative z-10 flex items-start justify-between gap-1">
                    <span className="px-1.5 py-0.5 rounded bg-black/45 backdrop-blur text-[9px] font-bold text-slate-200 border border-white/10">
                      {style}
                    </span>
                    {showWatermark && (
                      <span className="px-1.5 py-0.5 rounded bg-black/45 text-[9px] font-extrabold text-white/85">
                        @nocvuong06
                      </span>
                    )}
                  </div>

                  {/* Center: Live MC Portrait + Intro Card Preview */}
                  <div className="relative z-10 text-center px-1.5 my-auto space-y-1.5">
                    {selectedPresenter && (
                      <div className="mx-auto w-14 h-16 rounded-xl overflow-hidden border-2 border-cyan-400 shadow-lg shadow-cyan-500/30 relative">
                        <img
                          src={toAbsoluteBackendUrl(selectedPresenter.imageUrl)}
                          alt={selectedPresenter.name}
                          className="w-full h-full object-cover object-top"
                        />
                        <div className="absolute bottom-0 inset-x-0 bg-slate-950/85 text-[8px] font-black text-emerald-300 py-0.5 truncate px-0.5">
                          MC {selectedPresenter.name}
                        </div>
                      </div>
                    )}
                    <div className="inline-block px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-[9px] font-black text-amber-300">
                      {selectedPresenter
                        ? presenterLayout === 'split_stage'
                          ? 'CHIA ĐÔI SP / MC'
                          : presenterLayout === 'presenter_only'
                          ? 'MC TOÀN KHUNG'
                          : 'MC A-ROLL + SP PIP'
                        : 'CẢNH MỞ ĐẦU 2 GIÂY'}
                    </div>
                    <div className="text-[11px] font-black text-white leading-snug drop-shadow line-clamp-3">
                      {topic || 'Nhập ý tưởng để xem trước bố cục video'}
                    </div>
                  </div>

                  {/* Bottom: Subtitle Style Preview */}
                  <div className="relative z-10 space-y-1.5">
                    {subtitleStyle === 'karaoke' && (
                      <div className="text-center px-1">
                        <span className="inline-block px-2 py-0.5 rounded-md bg-black/65 text-[10px] font-black text-amber-300 border border-amber-400/30 shadow">
                          Tự động bán hàng 24/7 siêu mượt
                        </span>
                      </div>
                    )}
                    {subtitleStyle === 'minimal' && (
                      <div className="text-center px-1">
                        <span className="inline-block px-2 py-0.5 rounded bg-slate-950/85 text-[9px] font-semibold text-white">
                          Tự động bán hàng 24/7 chuyên nghiệp
                        </span>
                      </div>
                    )}
                    {subtitleStyle === 'off' && (
                      <div className="text-center text-[9px] text-slate-400 italic">Đã tắt phụ đề</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Active Audio/Subtitle Summary Chips */}
              <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                {selectedPresenter && (
                  <span className="px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-400/35">
                    👤 MC {selectedPresenter.name} · Đang bật
                  </span>
                )}
                <span className="px-2 py-1 rounded-lg bg-white/[0.05] text-slate-300 border border-white/10">
                  🎙️ {voice === 'vi-VN-NamMinhNeural' ? 'Nam Minh' : 'Hoài My'} ({speechRate}x)
                </span>
                <span className="px-2 py-1 rounded-lg bg-white/[0.05] text-slate-300 border border-white/10">
                  🎵 {MUSIC_LABELS[musicMood]}
                </span>
                <span className="px-2 py-1 rounded-lg bg-white/[0.05] text-slate-300 border border-white/10">
                  💬 {SUBTITLE_LABELS[subtitleStyle]}
                </span>
              </div>
            </div>

            {/* Recent Generated Videos Gallery + Open Windows Folder */}
            <div className="space-y-2 pt-3 border-t border-white/10">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-extrabold text-slate-200">
                  🎬 Video đã lưu ({recentVideos.length})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleOpenVideoFolder()}
                    className="px-2 py-0.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-[10px] font-bold text-amber-200 flex items-center gap-1 transition"
                    title={`Mở thư mục ${outputDir} trên máy tính`}
                  >
                    <FolderOpen className="w-3 h-3" /> Mở thư mục
                  </button>
                  <button
                    type="button"
                    onClick={() => void fetchRecentVideos()}
                    className="text-[10px] font-bold text-cyan-300 hover:text-cyan-200 flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div className="text-[10px] text-slate-400 truncate bg-slate-900/80 px-2 py-1 rounded-lg border border-white/5">
                📁 Lưu tại: <span className="text-cyan-300 font-mono">{outputDir}</span>
              </div>

              {recentVideos.length === 0 ? (
                <div className="p-3 rounded-xl bg-white/[0.03] border border-dashed border-white/15 text-center text-[11px] text-slate-400">
                  Chưa có video nào. Bấm nút <strong className="text-amber-300">Tạo & Ghép 1 Video AI</strong> để xuất bản đầu tiên!
                </div>
              ) : (
                <div className="space-y-1.5">
                  {recentVideos.map((vid) => (
                    <div
                      key={vid.fileName}
                      className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 flex items-center justify-between gap-2 transition"
                    >
                      {/* Thumbnail preview */}
                      <button
                        type="button"
                        onClick={() => handleOpenRecentVideo(vid)}
                        className="w-10 h-12 rounded-lg overflow-hidden bg-slate-900 border border-white/15 shrink-0 flex items-center justify-center relative group"
                        title="Bấm xem ngay"
                      >
                        {vid.thumbnailUrl ? (
                          <img src={vid.thumbnailUrl} alt={vid.title} className="w-full h-full object-cover" />
                        ) : (
                          <Film className="w-4 h-4 text-cyan-400" />
                        )}
                        <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                          <Play className="w-3.5 h-3.5 text-white fill-white" />
                        </span>
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold text-white truncate">{vid.title}</div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                          <span>{vid.aspectRatio}</span>
                          {vid.durationSec > 0 && <span>· {vid.durationSec}s</span>}
                          <span>· {(vid.sizeBytes / 1024 / 1024).toFixed(1)} MB</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenRecentVideo(vid)}
                          className="px-2 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-200 text-[10px] font-extrabold flex items-center gap-1"
                        >
                          <Play className="w-3 h-3" /> Xem
                        </button>
                        <a
                          href={toForcedDownloadUrl(vid.fileName, vid.videoUrl)}
                          download={vid.fileName}
                          onClick={() =>
                            addNotification('success', `⬇️ Đang tải tệp ${vid.fileName} về máy!`)
                          }
                          className="p-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 inline-flex items-center justify-center"
                          title="Tải video MP4 về máy"
                        >
                          <Download className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleOpenVideoFolder(vid.fileName)}
                          className="p-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-200"
                          title="Mở vị trí file trong máy"
                        >
                          <FolderOpen className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STEP 2: STORYBOARD EDITOR (EDIT NARRATION, REGENERATE OR UPLOAD PHOTOS) */}
      {/* ===================================================================== */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-950/85 border border-white/12">
            <div>
              <h3 className="text-sm font-black text-white">
                🖼️ Kịch Bản & Phân Cảnh ({scenes.length} cảnh · Dự kiến ~{Math.round(totalEstDuration)}s · {aspectRatio})
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Chỉnh sửa trực tiếp lời thoại tiếng Việt, vẽ lại ảnh AI hoặc tải ảnh sản phẩm thật từ máy cho từng cảnh.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/15 text-slate-200 text-xs font-bold transition"
              >
                ← Quay lại thiết lập
              </button>
              <button
                type="button"
                onClick={() => void handleAssembleFromStoryboard()}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 via-cyan-400 to-sky-400 hover:brightness-110 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-lg shadow-emerald-500/25 transition"
              >
                <Film className="w-4 h-4" />
                🎬 Ghép Tất Cả Thành 1 Video AI (.MP4)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {scenes.map((sc, idx) => {
              const estSec = estimateSceneSec(sc.narration, speechRate);
              return (
                <div
                  key={sc.id}
                  className="rounded-2xl bg-slate-950/85 border border-white/12 overflow-hidden flex flex-col shadow-xl"
                >
                  {/* Visual Preview */}
                  <div className="relative bg-slate-900 h-48 flex items-center justify-center overflow-hidden">
                    {sc.imageUrl ? (
                      <img src={sc.imageUrl} alt={sc.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="text-xs text-slate-500 flex flex-col items-center gap-1">
                        <ImageIcon className="w-6 h-6" /> Đang chờ ảnh cảnh
                      </div>
                    )}

                    {sc.regenerating && (
                      <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center text-xs font-bold text-cyan-300 gap-1.5">
                        <Loader2 className="w-4 h-4 animate-spin" /> Đang vẽ lại hình ảnh...
                      </div>
                    )}

                    <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-950/85 border border-white/20 text-[10px] font-black text-white">
                        Cảnh #{idx + 1} · {sc.title}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-400/90 text-slate-950 text-[10px] font-black">
                        ~{estSec}s
                      </span>
                    </div>

                    {/* Image Action Buttons */}
                    <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={sc.regenerating}
                        onClick={() => void handleRegenerateVisual(idx)}
                        className="px-2.5 py-1 rounded-lg bg-slate-950/85 hover:bg-rose-500 text-white border border-white/20 text-[10px] font-bold flex items-center gap-1 backdrop-blur transition"
                      >
                        <RefreshCw className="w-3 h-3" /> 🔄 Vẽ lại ảnh
                      </button>
                      <label className="cursor-pointer px-2.5 py-1 rounded-lg bg-slate-950/85 hover:bg-cyan-500 hover:text-slate-950 text-white border border-white/20 text-[10px] font-bold flex items-center gap-1 backdrop-blur transition">
                        <Upload className="w-3 h-3" /> 📤 Tải ảnh thật từ máy
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleUploadRealPhoto(idx, e.target.files?.[0])}
                        />
                      </label>
                    </div>
                  </div>

                  {/* Editable Headline, Narration & Voice Test */}
                  <div className="p-3 space-y-2 flex-1 flex flex-col">
                    <input
                      value={sc.caption}
                      onChange={(e) =>
                        setScenes((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, caption: e.target.value } : item))
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-xs font-extrabold text-amber-300 focus:border-cyan-400 focus:outline-none"
                      placeholder="Tiêu đề nhấn mạnh trên cảnh..."
                    />
                    <textarea
                      rows={3}
                      value={sc.narration}
                      onChange={(e) =>
                        setScenes((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, narration: e.target.value } : item))
                        )
                      }
                      className="w-full p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100 leading-relaxed focus:border-rose-400 focus:outline-none flex-1"
                      placeholder="Lời thoại tiếng Việt cho cảnh này..."
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        value={sc.cameraMotion || 'push-in'}
                        onChange={(e) =>
                          setScenes((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, cameraMotion: e.target.value as AiSceneItem['cameraMotion'] }
                                : item
                            )
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-slate-900 border border-white/10 text-[10px] font-bold text-cyan-300"
                        title="Kiểu chuyển động máy quay"
                      >
                        <option value="push-in">🎥 Phóng vào</option>
                        <option value="pan-right">🎥 Lia ngang</option>
                        <option value="orbit">🎥 Xoay điện ảnh</option>
                        <option value="reveal">🎥 Mở rộng</option>
                      </select>
                      <select
                        value={sc.sfx || 'whoosh'}
                        onChange={(e) =>
                          setScenes((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, sfx: e.target.value as AiSceneItem['sfx'] } : item
                            )
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-slate-900 border border-white/10 text-[10px] font-bold text-amber-300"
                        title="Hiệu ứng âm thanh chuyển cảnh"
                      >
                        <option value="whoosh">🔊 SFX: Whoosh</option>
                        <option value="pop">🔊 SFX: Pop</option>
                        <option value="ding">🔊 SFX: Ding</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handlePreviewSceneVoice(sc)}
                      className={`w-full py-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 border transition ${
                        playingVoiceId === sc.id
                          ? 'bg-rose-500 text-white border-rose-400 animate-pulse'
                          : 'bg-white/[0.06] hover:bg-white/15 text-cyan-300 border-white/10'
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      {playingVoiceId === sc.id ? '🔊 Đang phát lời thoại...' : '🔊 Nghe thử giọng cảnh này'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STEP 3: 5-STAGE LIVE PRODUCTION TRACKER */}
      {/* ===================================================================== */}
      {step === 3 && (
        <div className="p-6 rounded-2xl bg-slate-950/90 border border-cyan-500/35 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-500 via-amber-400 to-emerald-400 flex items-center justify-center text-slate-950 shadow-xl shrink-0">
                {renderState.status === 'ERROR' ? (
                  <Film className="w-7 h-7" />
                ) : (
                  <Loader2 className="w-7 h-7 animate-spin" />
                )}
              </div>
              <div>
                <h3 className="text-lg font-black text-white">
                  {renderState.status === 'ERROR'
                    ? 'Quá trình tạo video bị gián đoạn'
                    : `Đang tự động dựng 1 Video AI hoàn chỉnh — ${renderState.pct}%`}
                </h3>
                <p className="text-xs text-cyan-300 font-semibold mt-0.5">{renderState.stage}</p>
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-300 to-emerald-400">
                {renderState.pct}%
              </div>
              <div className="text-[11px] text-slate-400">
                {aspectRatio} · {style}
              </div>
            </div>
          </div>

          {/* Smooth Master Progress Bar */}
          <div className="h-3 w-full rounded-full bg-slate-900 border border-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-all duration-500 rounded-full"
              style={{ width: `${Math.max(5, renderState.pct)}%` }}
            />
          </div>

          {/* 5 Visual Production Stages */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
            {PIPELINE_STAGES.map((st) => {
              const isDone =
                renderState.status === 'DONE' ||
                renderState.pct >= st.pct ||
                renderState.stageIndex > st.idx;
              const isRunning =
                !isDone &&
                renderState.status === 'RUNNING' &&
                (renderState.stageIndex === st.idx || (renderState.stageIndex === 0 && st.idx === 1));

              return (
                <div
                  key={st.idx}
                  className={`p-3 rounded-xl border transition flex flex-col justify-between gap-2 ${
                    isDone
                      ? 'bg-emerald-500/12 border-emerald-400/45 text-emerald-200'
                      : isRunning
                      ? 'bg-cyan-500/15 border-cyan-400/60 text-white shadow-lg shadow-cyan-500/10'
                      : 'bg-white/[0.025] border-white/10 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-black">
                    <span>Bước {st.idx}</span>
                    <span>
                      {isDone ? '✅ Xong' : isRunning ? '⏳ Đang chạy' : `${st.pct}%`}
                    </span>
                  </div>
                  <div className="text-xs font-extrabold leading-snug">{st.label}</div>
                  <div className="text-[10px] opacity-80 leading-tight">{st.desc}</div>
                </div>
              );
            })}
          </div>

          {renderState.status === 'ERROR' && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(scenes.length > 0 ? 2 : 1)}
                className="px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold"
              >
                ← Quay lại kiểm tra & thử lại
              </button>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* STEP 4: COMPLETED MP4 PLAYER, LIVE SYNCED SCENE IMAGES & DISTRIBUTION */}
      {/* ===================================================================== */}
      {step === 4 && renderState.videoUrl && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: Video Player + Clean Specs */}
            <div className="lg:col-span-7 p-4 rounded-2xl bg-black/90 border border-emerald-500/40 flex flex-col items-center justify-center gap-3">
              <video
                ref={videoElRef}
                key={toAbsoluteBackendUrl(renderState.videoUrl, renderState.fileName)}
                src={toAbsoluteBackendUrl(renderState.videoUrl, renderState.fileName)}
                controls
                autoPlay
                playsInline
                muted={false}
                preload="auto"
                onTimeUpdate={(e) => setPlaybackTime(e.currentTarget.currentTime)}
                onError={() =>
                  setStudioError(
                    `Trình duyệt không phát được tệp ${renderState.fileName || ''}. Hãy đảm bảo máy chủ ${BACKEND_ORIGIN} đang chạy và thử bấm nút Tải Video (.MP4).`
                  )
                }
                className="max-h-[430px] max-w-full rounded-xl shadow-2xl border border-white/15"
              />
              <div className="grid grid-cols-3 gap-2 w-full max-w-md text-center">
                <div className="p-2 rounded-xl bg-white/[0.06] border border-white/10">
                  <div className="text-[10px] text-slate-400">Thời lượng</div>
                  <div className="text-xs font-black text-emerald-300">
                    {renderState.durationSec ? `${renderState.durationSec} giây` : `${durationTarget} giây`}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-white/[0.06] border border-white/10">
                  <div className="text-[10px] text-slate-400">Độ phân giải</div>
                  <div className="text-xs font-black text-cyan-300">
                    {renderState.resolution || previewResolution}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-white/[0.06] border border-white/10">
                  <div className="text-[10px] text-slate-400">Dung lượng</div>
                  <div className="text-xs font-black text-amber-300">
                    {renderState.sizeBytes ? `${(renderState.sizeBytes / 1024 / 1024).toFixed(2)} MB` : 'Chuẩn HD'}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Saved Path + 4 Main Distribution Actions + Open Folder */}
            <div className="lg:col-span-5 p-4 rounded-2xl bg-slate-950/90 border border-white/12 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-emerald-300 font-black text-sm">
                  <CheckCircle2 className="w-5 h-5" />
                  Video AI Hoàn Chỉnh Đã Sẵn Sàng!
                </div>

                {/* Clear Saved File Location Box */}
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 space-y-1.5 text-[11px]">
                  <div className="font-bold text-emerald-200 flex items-center justify-between gap-2">
                    <span>📁 Vị trí lưu file trên máy:</span>
                    <button
                      type="button"
                      onClick={() => void handleOpenVideoFolder(renderState.fileName)}
                      className="px-2 py-0.5 rounded-md bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-100 font-extrabold flex items-center gap-1 transition"
                    >
                      <FolderOpen className="w-3 h-3" /> Mở thư mục
                    </button>
                  </div>
                  <div className="font-mono text-[10px] text-cyan-200 break-all bg-slate-950/70 px-2 py-1 rounded-lg">
                    {renderState.filePath || `${outputDir}\\${renderState.fileName || ''}`}
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  Video đã ghép đầy đủ hình ảnh sắc nét chuyển động theo từng cảnh, chuyển cảnh mượt, giọng đọc tiếng Việt rõ nét, phụ đề nổi bật và nhạc nền êm dịu — đồng thời tự lưu vào <strong className="text-white">Thư viện & TV 3D</strong>.
                </p>

                {/* Main Action Buttons */}
                <div className="grid grid-cols-1 gap-2 pt-1">
                  <a
                    href={toForcedDownloadUrl(renderState.fileName, renderState.videoUrl)}
                    download={renderState.fileName || 'claw3d_ai_video.mp4'}
                    onClick={() =>
                      addNotification(
                        'success',
                        `⬇️ Đang tải tệp ${renderState.fileName || 'claw3d_ai_video.mp4'} về máy!`
                      )
                    }
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 text-slate-950 text-xs font-black flex items-center justify-center gap-2 shadow-lg transition"
                  >
                    <Download className="w-4 h-4" />
                    ⬇️ Tải Video (.MP4) Về Máy
                  </a>

                  <button
                    type="button"
                    onClick={() => void handleOpenVideoFolder(renderState.fileName)}
                    className="w-full py-2 px-4 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs font-extrabold flex items-center justify-center gap-2 transition"
                  >
                    <FolderOpen className="w-4 h-4" />
                    📂 Mở Thư Mục Chứa File Trên Windows
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void handlePublishTikTok()}
                      className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-500 hover:brightness-110 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-lg transition"
                    >
                      <Music className="w-3.5 h-3.5" />
                      🎵 Đăng TikTok
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowZaloBox((v) => !v)}
                      className="py-2.5 px-3 rounded-xl bg-[#0068FF] hover:bg-[#1a7aff] text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-lg transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      💬 Gửi Zalo
                    </button>
                  </div>

                  {showZaloBox && (
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-[#0068FF]/50 flex items-center gap-2">
                      <input
                        value={zaloPhone}
                        onChange={(e) => setZaloPhone(e.target.value)}
                        placeholder="Nhập SĐT Zalo (VD: 0912345678)..."
                        className="flex-1 bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        disabled={zaloSending}
                        onClick={() => void handleSendZalo()}
                        className="px-3 py-1.5 rounded-lg bg-[#0068FF] text-white text-xs font-extrabold shrink-0"
                      >
                        {zaloSending ? '...' : 'Gửi'}
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleSaveToLibrary}
                    disabled={savedToLibrary}
                    className="w-full py-2 px-4 rounded-xl bg-white/[0.06] hover:bg-white/12 disabled:opacity-70 text-cyan-200 border border-white/15 text-xs font-bold flex items-center justify-center gap-2 transition"
                  >
                    {savedToLibrary ? (
                      <>
                        <Tv className="w-4 h-4 text-emerald-400" /> ✅ Đã lưu Thư viện & Phát lên TV 3D
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="w-4 h-4" /> 📚 Lưu Thư viện & Chiếu TV 3D
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-white/10">
                {scenes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="flex-1 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/12 text-slate-200 text-xs font-bold transition"
                  >
                    ← Chỉnh lại cảnh
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setScenes([]);
                    setJobId('');
                    setPlaybackTime(0);
                    setRenderState({
                      status: 'IDLE',
                      pct: 0,
                      stageIndex: 0,
                      stage: '',
                      videoUrl: null,
                      fileName: null,
                    });
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-black transition"
                >
                  🔄 Tạo Video Mới
                </button>
              </div>
            </div>
          </div>

          {/* Live Synchronized Scene Visuals Strip — Highlights & Follows Current Video Timestamp */}
          {Array.isArray(renderState.timedScenes) && renderState.timedScenes.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-950/90 border border-white/12 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-black text-white flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-cyan-400" />
                  🎞️ Hình ảnh phân cảnh đang chạy theo video (bấm vào ảnh để tua nhanh tới cảnh đó)
                </span>
                <span className="text-[11px] font-mono text-amber-300 font-bold">
                  ⏱️ {playbackTime.toFixed(1)}s / {renderState.durationSec || durationTarget}s
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
                {renderState.timedScenes.map((ts, idx) => {
                  const endSec = ts.startSec + ts.durationSec;
                  const isPlayingNow = playbackTime >= ts.startSec && playbackTime < endSec;
                  const scenePct = isPlayingNow
                    ? Math.min(100, Math.max(0, ((playbackTime - ts.startSec) / Math.max(0.5, ts.durationSec)) * 100))
                    : playbackTime >= endSec
                    ? 100
                    : 0;
                  const fallbackImg = scenes[idx]?.imageUrl;
                  const imgSrc = toAbsoluteBackendUrl(ts.imageUrl || fallbackImg);

                  return (
                    <button
                      key={`sync-sc-${idx}`}
                      type="button"
                      onClick={() => {
                        if (videoElRef.current) {
                          videoElRef.current.currentTime = ts.startSec + 0.05;
                          void videoElRef.current.play().catch(() => {});
                        }
                      }}
                      className={`group rounded-xl overflow-hidden border text-left transition ${
                        isPlayingNow
                          ? 'border-cyan-400 ring-2 ring-cyan-400/40 bg-cyan-500/15 scale-[1.02] shadow-lg shadow-cyan-500/20'
                          : 'border-white/10 bg-white/[0.03] hover:border-white/30'
                      }`}
                    >
                      <div className="relative h-24 bg-slate-900 overflow-hidden">
                        {imgSrc ? (
                          <img
                            src={imgSrc}
                            alt={ts.title}
                            className={`w-full h-full object-cover transition-transform duration-700 ${
                              isPlayingNow ? 'scale-110' : 'group-hover:scale-105'
                            }`}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-500">
                            <ImageIcon className="w-5 h-5" />
                          </div>
                        )}
                        <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-950/85 text-[9px] font-black text-white">
                          Cảnh #{idx + 1}
                        </div>
                        {isPlayingNow && (
                          <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-rose-500 text-[9px] font-black text-white animate-pulse">
                            ▶ ĐANG PHÁT
                          </div>
                        )}
                        <div className="absolute bottom-0 inset-x-0 h-1 bg-black/50">
                          <div
                            className="h-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all duration-150"
                            style={{ width: `${scenePct}%` }}
                          />
                        </div>
                      </div>
                      <div className="p-2">
                        <div className="text-[11px] font-extrabold text-white truncate">{ts.title}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {ts.startSec.toFixed(1)}s – {endSec.toFixed(1)}s
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
