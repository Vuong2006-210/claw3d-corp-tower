import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Building2,
  Camera,
  Clapperboard,
  Download,
  Film,
  Image as ImageIcon,
  Maximize2,
  Mic,
  Music,
  Palette,
  Pause,
  Play,
  Plus,
  Sparkles,
  Square,
  Subtitles,
  Trash2,
  Tv,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  checkFastServerAvailable,
  drawStoryboardFrame,
  exportVideoThumbnailPNG,
  formatTimeMMSS,
  generateMultiSceneStoryboard,
  getSceneAtTime,
  getTotalStoryboardDuration,
  liveStudioAudio,
  MUSIC_TRACK_LABELS,
  MusicTrackId,
  RenderEngineMode,
  RenderProgressInfo,
  renderStoryboardVideo,
  SCENE_TYPE_META,
  SceneImageLayout,
  SceneStickerId,
  SceneTransitionId,
  SceneType,
  STICKER_OPTIONS,
  StoryboardScene,
  SubtitleStyle,
  TRANSITION_LABELS,
  triggerFileDownload,
  TtsVoiceId,
  VIDEO_THEMES,
  VideoAspect,
  VideoDurationSec,
  VideoQuality,
  VideoStudioConfig,
  VideoStyle,
  VideoThemeId,
} from '../engine/VideoGenerator';
import { useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';
import { audioManager } from '../engine/AudioManager';
import { STUDIO_SPOT } from '../shared/officeData';

const DURATION_OPTIONS: { sec: VideoDurationSec; label: string }[] = [
  { sec: 15, label: '15 giây (Short / Reels nhanh)' },
  { sec: 60, label: '1 phút (60s — Review chi tiết)' },
  { sec: 120, label: '2 phút (120s — Bán hàng chuyên sâu)' },
  { sec: 180, label: '3 phút (180s — Giới thiệu / YouTube)' },
  { sec: 300, label: '5 phút (300s — Thuyết trình / Training)' },
];

const fmtVND = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} đ`;

function capture3DOfficeSnapshot(): string | null {
  try {
    const canvases = Array.from(document.querySelectorAll('canvas'));
    // Pick the largest WebGL canvas in the background (OfficeScene)
    const threeCanvas = canvases
      .filter((c) => !c.dataset.studioPreview)
      .sort((a, b) => b.width * b.height - a.width * a.height)[0];
    if (!threeCanvas) return null;
    return threeCanvas.toDataURL('image/jpeg', 0.85);
  } catch {
    return null;
  }
}

export const ProVideoStudio: React.FC = () => {
  const companyProfile = useBusinessStore((s) => s.companyProfile);
  const products = useBusinessStore((s) => s.products);
  const marketingVideos = useBusinessStore((s) => s.marketingVideos);
  const addMarketingVideo = useBusinessStore((s) => s.addMarketingVideo);
  const addCampaign = useBusinessStore((s) => s.addCampaign);

  const setStudioState = useOfficeStore((s) => s.setStudioState);
  const addNotification = useOfficeStore((s) => s.addNotification);
  const dispatchAutonomousAction = useOfficeStore((s) => s.dispatchAutonomousAction);
  const recordAgentAction = useOfficeStore((s) => s.recordAgentAction);

  // Core Project State
  const [productId, setProductId] = useState<string>(products[0]?.id ?? 'P1');
  const [style, setStyle] = useState<VideoStyle>('Review');
  const [durationSec, setDurationSec] = useState<VideoDurationSec>(120);
  const [aspect, setAspect] = useState<VideoAspect>('16:9');
  const [quality, setQuality] = useState<VideoQuality>('720p');
  const [theme, setTheme] = useState<VideoThemeId>('LUXURY_CORP');
  const [renderEngine, setRenderEngine] = useState<RenderEngineMode>('SERVER_FFMPEG');
  const [serverFfmpegReady, setServerFfmpegReady] = useState<boolean>(true);

  const activeProduct = useMemo(
    () => products.find((p) => p.id === productId) ?? products[0],
    [products, productId]
  );

  // Storyboard Scenes State
  const [scenes, setScenes] = useState<StoryboardScene[]>(() =>
    generateMultiSceneStoryboard(products[0], companyProfile.name, 'Review', 120)
  );
  const [selectedSceneId, setSelectedSceneId] = useState<string>('SC-1');
  const [leftTab, setLeftTab] = useState<'SCENES' | 'MEDIA' | 'LIBRARY'>('SCENES');

  // Media, Audio, Subtitles, Voiceover & B-Roll State
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStyle>('OUTLINE_BOLD');
  const [transition, setTransition] = useState<SceneTransitionId>('SLIDE_LEFT');
  const [musicTrack, setMusicTrack] = useState<MusicTrackId>('MODERN_TECH');
  const [musicVolume, setMusicVolume] = useState(0.55);
  const [voiceoverEnabled, setVoiceoverEnabled] = useState(true);
  const [ttsVoice, setTtsVoice] = useState<TtsVoiceId>('vi-VN-HoaiMyNeural');
  const [useOfficeBRoll, setUseOfficeBRoll] = useState(true);

  const [productImgUrl, setProductImgUrl] = useState<string | null>(null);
  const [logoImgUrl, setLogoImgUrl] = useState<string | null>(null);
  const [bRollUrl, setBRollUrl] = useState<string | null>(null);
  const [sceneImgTick, setSceneImgTick] = useState(0);
  const [customAudioName, setCustomAudioName] = useState<string | null>(null);
  const [customAudioBuffer, setCustomAudioBuffer] = useState<ArrayBuffer | null>(null);

  const productImgRef = useRef<HTMLImageElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const bRollImgRef = useRef<HTMLImageElement | null>(null);
  const sceneImagesRef = useRef<Record<string, HTMLImageElement>>({});

  // Playback & Scrubbing State (starts paused until user clicks Play so AudioContext unlocks cleanly with sound!)
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState<1 | 2>(1);
  const [currentTime, setCurrentTime] = useState(0);
  const currentTimeRef = useRef(0);
  const lastSpokenSceneRef = useRef<string | null>(null);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  // Render State
  const [isRendering, setIsRendering] = useState(false);
  const [renderInfo, setRenderInfo] = useState<RenderProgressInfo | null>(null);
  const [renderedVideo, setRenderedVideo] = useState<{ blobUrl: string; fileName: string } | null>(null);
  const [previewMode, setPreviewMode] = useState<'EDITOR' | 'RENDERED'>('EDITOR');
  const abortRef = useRef<AbortController | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const fullscreenCanvasRef = useRef<HTMLCanvasElement>(null);

  const totalDuration = useMemo(() => getTotalStoryboardDuration(scenes), [scenes]);
  const activeAtPlayhead = useMemo(() => getSceneAtTime(scenes, currentTime), [scenes, currentTime]);

  // Probe fast FFmpeg server availability on mount
  useEffect(() => {
    void checkFastServerAvailable().then((ok) => {
      setServerFfmpegReady(ok);
      if (!ok) setRenderEngine('BROWSER_WEBCODECS');
    });
  }, []);

  // Capture initial 3D office snapshot for B-Roll on mount
  useEffect(() => {
    const snap = capture3DOfficeSnapshot();
    if (snap) {
      setBRollUrl(snap);
      const img = new Image();
      img.src = snap;
      bRollImgRef.current = img;
    }
  }, []);

  // Keep product image synced: user uploaded override > automatic Tab 1 Warehouse Product Artwork!
  useEffect(() => {
    const src = productImgUrl || activeProduct?.imageUrl || null;
    if (!src) {
      productImgRef.current = null;
      return;
    }
    const img = new Image();
    img.src = src;
    productImgRef.current = img;
  }, [productImgUrl, activeProduct?.imageUrl]);

  useEffect(() => {
    if (!logoImgUrl) {
      logoImgRef.current = null;
      return;
    }
    const img = new Image();
    img.src = logoImgUrl;
    logoImgRef.current = img;
  }, [logoImgUrl]);

  useEffect(() => {
    if (!bRollUrl) {
      bRollImgRef.current = null;
      return;
    }
    const img = new Image();
    img.src = bRollUrl;
    bRollImgRef.current = img;
  }, [bRollUrl]);

  const buildStudioConfig = (): VideoStudioConfig => ({
    product: activeProduct,
    companyName: companyProfile.name,
    style,
    aspect,
    quality,
    theme,
    scenes,
    showSubtitles,
    subtitleStyle,
    transition,
    musicTrack,
    musicVolume,
    useOfficeBRoll,
    productImage: productImgRef.current,
    logoImage: logoImgRef.current,
    bRollImage: bRollImgRef.current,
    sceneImages: sceneImagesRef.current,
    customAudioBuffer,
    voiceoverEnabled,
    ttsVoice,
    renderEngine,
    autoDownload: true,
  });

  // Regenerate storyboard when user picks a new duration/product/style
  const handleRegenerateStoryboard = (
    nextProd = activeProduct,
    nextStyle = style,
    nextDur = durationSec
  ) => {
    if (!nextProd) return;
    const nextScenes = generateMultiSceneStoryboard(nextProd, companyProfile.name, nextStyle, nextDur);
    setScenes(nextScenes);
    setSelectedSceneId(nextScenes[0]?.id ?? 'SC-1');
    currentTimeRef.current = 0;
    setCurrentTime(0);
    setPreviewMode('EDITOR');
    addNotification(
      'info',
      `🎬 @CMO đã sinh kịch bản ${nextScenes.length} cảnh (${formatTimeMMSS(getTotalStoryboardDuration(nextScenes))}) cho ${nextProd.sku}!`
    );
  };

  // Real-time Canvas Preview & Timeline Playback Loop
  useEffect(() => {
    let rafId = 0;
    let lastFrameTs = performance.now();
    let lastUiSyncTs = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastFrameTs) / 1000);
      lastFrameTs = now;

      if (isPlaying && previewMode === 'EDITOR') {
        const nextT = currentTimeRef.current + dt * playSpeed;
        currentTimeRef.current = nextT >= totalDuration ? 0 : nextT;
        if (now - lastUiSyncTs > 80) {
          lastUiSyncTs = now;
          setCurrentTime(currentTimeRef.current);
        }
      }

      const cfg: VideoStudioConfig = {
        product: activeProduct,
        companyName: companyProfile.name,
        style,
        aspect,
        quality,
        theme,
        scenes,
        showSubtitles,
        subtitleStyle,
        transition,
        musicTrack,
        musicVolume,
        useOfficeBRoll,
        productImage: productImgRef.current,
        logoImage: logoImgRef.current,
        bRollImage: bRollImgRef.current,
        sceneImages: sceneImagesRef.current,
      };

      const paintToCanvas = (canvas: HTMLCanvasElement | null, scaleCap: number) => {
        if (!canvas) return;
        const w = aspect === '9:16' ? Math.round(scaleCap * (9 / 16)) : aspect === '1:1' ? scaleCap : Math.round(scaleCap * (16 / 9));
        const h = aspect === '9:16' ? scaleCap : scaleCap;
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          drawStoryboardFrame(ctx, w, h, currentTimeRef.current, cfg);
        }
      };

      paintToCanvas(previewCanvasRef.current, 460);
      if (fullscreenOpen) {
        paintToCanvas(fullscreenCanvasRef.current, 720);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    isPlaying,
    playSpeed,
    previewMode,
    totalDuration,
    activeProduct,
    companyProfile.name,
    style,
    aspect,
    quality,
    theme,
    scenes,
    showSubtitles,
    subtitleStyle,
    transition,
    musicTrack,
    musicVolume,
    useOfficeBRoll,
    fullscreenOpen,
    productImgUrl,
    logoImgUrl,
    bRollUrl,
    sceneImgTick,
  ]);

  // Synchronized Live Background Music during Canvas Editor playback
  useEffect(() => {
    if (isPlaying && previewMode === 'EDITOR' && !isRendering) {
      void liveStudioAudio.startMusic(musicTrack, musicVolume, voiceoverEnabled, customAudioBuffer);
    } else {
      liveStudioAudio.stopMusic();
    }
  }, [isPlaying, previewMode, isRendering, musicTrack, musicVolume, voiceoverEnabled, customAudioBuffer]);

  // Synchronized Real Vietnamese Neural TTS Voiceover on scene change during preview
  useEffect(() => {
    if (!voiceoverEnabled || !isPlaying || previewMode !== 'EDITOR' || isRendering) {
      liveStudioAudio.stopVoice();
      lastSpokenSceneRef.current = null;
      return;
    }
    const sc = activeAtPlayhead.scene;
    if (sc && lastSpokenSceneRef.current !== sc.id) {
      lastSpokenSceneRef.current = sc.id;
      void liveStudioAudio.playSceneVoice(`${sc.title}. ${sc.subtitle}`, ttsVoice, playSpeed);
    }
  }, [voiceoverEnabled, ttsVoice, isPlaying, previewMode, isRendering, activeAtPlayhead.scene, playSpeed]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      liveStudioAudio.stopAll();
    };
  }, []);

  // Timeline Scrubbing Handler
  const handleScrub = (nextSec: number) => {
    const clamped = Math.max(0, Math.min(totalDuration - 0.05, nextSec));
    currentTimeRef.current = clamped;
    setCurrentTime(clamped);
    setPreviewMode('EDITOR');
    const info = getSceneAtTime(scenes, clamped);
    if (info.scene) setSelectedSceneId(info.scene.id);
  };

  const jumpToScene = (sceneId: string) => {
    setSelectedSceneId(sceneId);
    let acc = 0;
    for (const sc of scenes) {
      if (sc.id === sceneId) {
        handleScrub(acc + 0.05);
        return;
      }
      acc += Math.max(2, sc.durationSec);
    }
  };

  // Scene CRUD helpers
  const updateScene = (id: string, patch: Partial<StoryboardScene>) => {
    setScenes((prev) => prev.map((sc) => (sc.id === id ? { ...sc, ...patch } : sc)));
  };

  const moveScene = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= scenes.length) return;
    setScenes((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const deleteScene = (id: string) => {
    if (scenes.length <= 1) return;
    setScenes((prev) => prev.filter((sc) => sc.id !== id));
    if (selectedSceneId === id) {
      const firstOther = scenes.find((s) => s.id !== id);
      if (firstOther) setSelectedSceneId(firstOther.id);
    }
  };

  const addScene = () => {
    const newId = `SC-${Date.now().toString().slice(-4)}`;
    const newScene: StoryboardScene = {
      id: newId,
      type: 'FEATURE',
      title: `Điểm nổi bật mới cho ${activeProduct.sku}`,
      subtitle: `Giải pháp ${activeProduct.name} tối ưu chi phí và vận hành tự động 24/7.`,
      bullets: ['Thiết lập nhanh chóng', 'Báo cáo trực quan theo thời gian thực', 'Hỗ trợ kỹ thuật VIP 24/7'],
      durationSec: 10,
      useOfficeBRoll: false,
    };
    setScenes((prev) => [...prev, newScene]);
    setSelectedSceneId(newId);
  };

  // File Upload Handlers
  const handleImageUpload = (file: File | undefined, target: 'PRODUCT' | 'LOGO') => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (target === 'PRODUCT') setProductImgUrl(url);
    else setLogoImgUrl(url);
    addNotification('success', `✅ Đã tải lên ${target === 'PRODUCT' ? 'Ảnh sản phẩm' : 'Logo công ty'}: ${file.name}`);
  };

  const handleSceneImageUpload = (sceneId: string, file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setSceneImgTick((n) => n + 1);
    img.src = url;
    sceneImagesRef.current[sceneId] = img;
    updateScene(sceneId, { imageUrl: url, imageLayout: selectedScene?.imageLayout ?? 'FULLSCREEN' });
    addNotification('success', `🖼️ Đã chèn ảnh riêng (Ken Burns) cho cảnh ${sceneId}: ${file.name}`);
  };

  const handleAudioUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      setCustomAudioBuffer(buf);
      setCustomAudioName(file.name);
      setMusicTrack('CUSTOM');
      addNotification('success', `🎵 Đã nạp file âm thanh riêng: ${file.name}`);
    } catch {
      addNotification('crisis', 'Không thể đọc file âm thanh này.');
    }
  };

  const handleRefreshBRoll = () => {
    const snap = capture3DOfficeSnapshot();
    if (snap) {
      setBRollUrl(snap);
      setUseOfficeBRoll(true);
      addNotification('success', '📸 Đã chụp khung hình Văn phòng 3D trực tiếp làm cảnh B-Roll!');
    } else {
      addNotification('info', 'Không thể chụp WebGL canvas lúc này.');
    }
  };

  // High-Speed 10x Offline WebCodecs Render + Mixed Audio + Auto-Download
  const handleStartRender = async () => {
    if (isRendering || !activeProduct) return;
    // MUST unlock AudioContext inside user click gesture!
    await liveStudioAudio.unlock();
    liveStudioAudio.stopAll();

    const controller = new AbortController();
    abortRef.current = controller;
    setIsRendering(true);
    setIsPlaying(false);
    setRenderInfo({
      pct: 2,
      currentTimeSec: 0,
      totalDurationSec: totalDuration,
      sceneIndex: 0,
      totalScenes: scenes.length,
      sceneTitle: scenes[0]?.title ?? '',
      phaseLabel: 'Đang khởi tạo giọng đọc AI tiếng Việt & trộn âm thanh...',
    });

    // Animate @CMO walking to 3D Studio
    setStudioState({
      studioRecording: true,
      studioStatusText: `Đang render ${formatTimeMMSS(totalDuration)} (${quality})`,
      studioRenderProgress: 2,
    });
    dispatchAutonomousAction({
      kind: 'WALK_TO_ZONE',
      agent: '@CMO',
      targetPos: STUDIO_SPOT,
      location: 'AI_VIDEO_STUDIO',
      zone: 'ZONE_MARKETING',
      animation: 'presenting',
      status: 'WORKING',
      speech: `Đang render video Pro ${formatTimeMMSS(totalDuration)} (${quality}) cho ${activeProduct.sku}!`,
      screen: `🔴 REC PRO ${quality}: ${activeProduct.sku}`,
      stayMs: Math.min(20000, totalDuration * 1000),
    });

    try {
      const result = await renderStoryboardVideo(buildStudioConfig(), {
        signal: controller.signal,
        onProgress: (info) => {
          setRenderInfo(info);
          setStudioState({ studioRenderProgress: info.pct });
        },
      });

      const saved = addMarketingVideo({
        productId: activeProduct.id,
        productName: activeProduct.name,
        sku: activeProduct.sku,
        style,
        aspect,
        durationSec: result.durationSec,
        script: result.script,
        blobUrl: result.blobUrl,
        fileName: result.fileName,
        createdBy: '@CMO',
      });

      addCampaign({
        title: `🎬 Video Pro (${formatTimeMMSS(result.durationSec)} · ${quality}): ${activeProduct.name}`,
        format: 'Video ngắn',
        channel: aspect === '16:9' ? 'Facebook' : 'TikTok',
        scheduleTime: `Vừa xuất bản (${useOfficeStore.getState().officeTime})`,
        content: `${scenes.length} cảnh · Theme ${VIDEO_THEMES[theme].label} · ${result.fileName}`,
        imagePrompt: `Pro Video Studio (${result.width}x${result.height})`,
        status: 'Đã đăng',
      });

      setRenderedVideo({ blobUrl: result.blobUrl, fileName: result.fileName });
      setPreviewMode('RENDERED');
      setStudioState({
        studioRecording: false,
        studioStatusText: `Đã xuất ${saved.id} (${formatTimeMMSS(result.durationSec)})`,
        activeStudioVideoUrl: result.blobUrl,
        studioRenderProgress: 100,
      });
      audioManager.playNotification();
      recordAgentAction('@CMO', `Xuất video Pro ${saved.id} (${formatTimeMMSS(result.durationSec)} · ${quality})`);
      addNotification(
        'success',
        `🎉 Xuất video Pro thành công: ${result.fileName} (${formatTimeMMSS(result.durationSec)} · ${quality})!`
      );
    } catch (err) {
      setStudioState({ studioRecording: false, studioStatusText: 'Sẵn sàng quay video AI', studioRenderProgress: 0 });
      if (err instanceof Error && err.message === 'RENDER_CANCELLED') {
        addNotification('info', '⏹️ Đã dừng & hủy tiến trình Render video an toàn.');
      } else {
        addNotification('crisis', 'Lỗi khi xuất video trên trình duyệt này. Vui lòng thử lại ở 720p.');
      }
    } finally {
      setIsRendering(false);
      abortRef.current = null;
    }
  };

  const handleCancelRender = () => {
    abortRef.current?.abort();
  };

  const selectedScene = scenes.find((s) => s.id === selectedSceneId) ?? scenes[0];

  return (
    <div className="space-y-4">
      {/* Top Pro Studio Generator Bar */}
      <div className="bg-slate-950/80 border border-rose-500/40 rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clapperboard className="w-4 h-4 text-rose-400" />
            <h3 className="text-sm font-black text-white">
              PRO AI VIDEO STUDIO v8.0 — Dựng Video 15s – 5 Phút
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[10px] font-bold">
              {scenes.length} cảnh · {formatTimeMMSS(totalDuration)}
            </span>
          </div>

          {/* 1-Click Multi-Platform Aspect Switcher + Quality */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center bg-slate-900 border border-slate-700 rounded-xl p-0.5">
              {(['9:16', '16:9', '1:1'] as VideoAspect[]).map((asp) => (
                <button
                  key={asp}
                  onClick={() => {
                    setAspect(asp);
                    setPreviewMode('EDITOR');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                    aspect === asp ? 'bg-rose-500 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                  title={
                    asp === '9:16'
                      ? 'Dọc (TikTok / Reels / Shorts)'
                      : asp === '16:9'
                      ? 'Ngang (YouTube / Trình chiếu 3–5 phút)'
                      : 'Vuông (Facebook / LinkedIn Feed)'
                  }
                >
                  {asp}
                </button>
              ))}
            </div>
            <div className="flex items-center bg-slate-900 border border-slate-700 rounded-xl p-0.5">
              {(
                [
                  ['480p', '480p Siêu nhanh (15 FPS)'],
                  ['720p', '720p Nhanh (20 FPS)'],
                  ['1080p', '1080p Full HD (24 FPS)'],
                ] as [VideoQuality, string][]
              ).map(([q, lbl]) => (
                <button
                  key={q}
                  onClick={() => setQuality(q)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold transition ${
                    quality === q ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Render Mode Switcher: Ultra-Fast Server FFmpeg (5-10s) vs Browser WebCodecs */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-900/90 border border-slate-800 text-[11px]">
          <span className="font-bold text-slate-300">⚙️ Chế độ xuất Video:</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setRenderEngine('SERVER_FFMPEG')}
              className={`px-3 py-1 rounded-lg font-extrabold border transition ${
                renderEngine === 'SERVER_FFMPEG'
                  ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 border-emerald-300 shadow'
                  : 'bg-slate-950 text-slate-300 border-slate-700 hover:text-white'
              }`}
            >
              ⚡ Siêu tốc Server (FFmpeg .MP4 — 5-10s) {serverFfmpegReady ? '🟢' : '🟡'}
            </button>
            <button
              onClick={() => setRenderEngine('BROWSER_WEBCODECS')}
              className={`px-3 py-1 rounded-lg font-bold border transition ${
                renderEngine === 'BROWSER_WEBCODECS'
                  ? 'bg-indigo-500 text-white border-indigo-400 shadow'
                  : 'bg-slate-950 text-slate-300 border-slate-700 hover:text-white'
              }`}
            >
              🌐 Xuất trên Trình duyệt (Offline WebCodecs)
            </button>
          </div>
        </div>

        {/* Product, Style, Duration & Brand Kit Row */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs items-end">
          <div className="md:col-span-3">
            <label className="text-[10px] text-slate-400 block mb-1">Sản phẩm trong Kho</label>
            <select
              value={productId}
              onChange={(e) => {
                const nextId = e.target.value;
                setProductId(nextId);
                const p = products.find((x) => x.id === nextId);
                if (p) handleRegenerateStoryboard(p, style, durationSec);
              }}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.sku}] {p.name} ({fmtVND(p.price)})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="text-[10px] text-amber-300 font-bold block mb-1">⏱️ Thời lượng Video (15s – 5 phút)</label>
            <select
              value={durationSec}
              onChange={(e) => {
                const nextDur = Number(e.target.value) as VideoDurationSec;
                setDurationSec(nextDur);
                handleRegenerateStoryboard(activeProduct, style, nextDur);
              }}
              className="w-full bg-slate-900 border border-amber-500/50 rounded-xl px-2.5 py-2 text-white font-semibold"
            >
              {DURATION_OPTIONS.map((opt) => (
                <option key={opt.sec} value={opt.sec}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="text-[10px] text-slate-400 block mb-1">Phong cách Kịch bản</label>
            <select
              value={style}
              onChange={(e) => {
                const nextSt = e.target.value as VideoStyle;
                setStyle(nextSt);
                handleRegenerateStoryboard(activeProduct, nextSt, durationSec);
              }}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
            >
              <option value="Review">⭐ Review chuyên sâu</option>
              <option value="Flash Sale">⚡ Flash Sale</option>
              <option value="Bắt trend">🔥 Bắt trend POV</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="text-[10px] text-cyan-300 font-bold block mb-1">🎨 Brand Kit Theme</label>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as VideoThemeId)}
              className="w-full bg-slate-900 border border-cyan-500/40 rounded-xl px-2.5 py-2 text-white"
            >
              {(Object.keys(VIDEO_THEMES) as VideoThemeId[]).map((tid) => (
                <option key={tid} value={tid}>
                  {VIDEO_THEMES[tid].label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              onClick={() => handleRegenerateStoryboard(activeProduct, style, durationSec)}
              className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 hover:brightness-110 text-slate-950 font-black text-xs flex items-center justify-center gap-1 transition"
            >
              <Sparkles className="w-3.5 h-3.5" /> Sinh lại Kịch bản
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Workspace: Left Storyboard/Media/Library — Right Mini Video Editor & Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* LEFT COLUMN (5 cols) */}
        <div className="lg:col-span-5 bg-slate-950/75 border border-slate-800 rounded-2xl p-3.5 flex flex-col gap-3">
          {/* Sub-tabs */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setLeftTab('SCENES')}
              className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-extrabold transition ${
                leftTab === 'SCENES' ? 'bg-rose-500 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              📑 Cảnh ({scenes.length})
            </button>
            <button
              onClick={() => setLeftTab('MEDIA')}
              className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-extrabold transition ${
                leftTab === 'MEDIA' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              🎨 Media & Voice
            </button>
            <button
              onClick={() => setLeftTab('LIBRARY')}
              className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-extrabold transition ${
                leftTab === 'LIBRARY' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              🎞️ Thư viện ({marketingVideos.length})
            </button>
          </div>

          {leftTab === 'SCENES' && (
            <div className="space-y-3">
              {/* Scene List */}
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-300">
                  Storyboard ({scenes.length} cảnh · {formatTimeMMSS(totalDuration)})
                </span>
                <button
                  onClick={addScene}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/40 text-[11px] font-bold flex items-center gap-1 transition"
                >
                  <Plus className="w-3 h-3" /> Thêm cảnh
                </button>
              </div>

              <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                {scenes.map((sc, idx) => {
                  const meta = SCENE_TYPE_META[sc.type];
                  const isSel = sc.id === selectedScene?.id;
                  const isLive = sc.id === activeAtPlayhead.scene?.id;
                  return (
                    <div
                      key={sc.id}
                      onClick={() => jumpToScene(sc.id)}
                      className={`cursor-pointer p-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition ${
                        isSel
                          ? 'bg-rose-500/20 border-rose-500/70 text-white'
                          : isLive
                          ? 'bg-slate-900 border-cyan-500/60 text-slate-100'
                          : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="px-1.5 py-0.5 rounded text-[9px] font-black text-white shrink-0"
                            style={{ backgroundColor: meta.color }}
                          >
                            #{idx + 1} {meta.label}
                          </span>
                          <span className="font-bold truncate">{sc.title}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate mt-0.5">{sc.subtitle}</div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <span className="font-mono text-[10px] text-amber-300 font-bold mr-1">{sc.durationSec}s</span>
                        <button
                          onClick={() => moveScene(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30"
                          title="Đưa cảnh lên"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => moveScene(idx, 1)}
                          disabled={idx === scenes.length - 1}
                          className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30"
                          title="Đưa cảnh xuống"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => deleteScene(sc.id)}
                          disabled={scenes.length <= 1}
                          className="p-1 rounded bg-slate-800 hover:bg-rose-600 text-slate-400 hover:text-white disabled:opacity-30"
                          title="Xóa cảnh"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Active Scene Inline Editor */}
              {selectedScene && (
                <div className="p-3 rounded-xl bg-slate-900/95 border border-rose-500/40 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-rose-300">✏️ Sửa Cảnh đang chọn ({selectedScene.id})</span>
                    <label className="flex items-center gap-1.5 text-[10px] text-cyan-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedScene.useOfficeBRoll)}
                        onChange={(e) => updateScene(selectedScene.id, { useOfficeBRoll: e.target.checked })}
                      />
                      Nền B-Roll 3D
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="text-[10px] text-slate-400 block mb-0.5">Loại cảnh</label>
                      <select
                        value={selectedScene.type}
                        onChange={(e) => updateScene(selectedScene.id, { type: e.target.value as SceneType })}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-white text-[11px]"
                      >
                        {(Object.keys(SCENE_TYPE_META) as SceneType[]).map((st) => (
                          <option key={st} value={st}>
                            {SCENE_TYPE_META[st].label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">Thời lượng (s)</label>
                      <input
                        type="number"
                        min={2}
                        max={60}
                        value={selectedScene.durationSec}
                        onChange={(e) =>
                          updateScene(selectedScene.id, {
                            durationSec: Math.max(2, Math.min(60, Number(e.target.value) || 5)),
                          })
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-amber-300 font-mono font-bold text-[11px]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Tiêu đề hiển thị trên video</label>
                    <input
                      value={selectedScene.title}
                      onChange={(e) => updateScene(selectedScene.id, { title: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">
                      Phụ đề Karaoke & Nội dung Thuyết minh AI
                    </label>
                    <textarea
                      rows={2}
                      value={selectedScene.subtitle}
                      onChange={(e) => updateScene(selectedScene.id, { subtitle: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100 text-xs"
                    />
                  </div>

                  {/* Per-Scene Image Upload + Layout + Animated Sticker + Transition */}
                  <div className="pt-1.5 border-t border-slate-800 space-y-2">
                    <div className="flex items-center gap-2">
                      <label className="cursor-pointer flex-1 py-1.5 px-2.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500 text-cyan-300 hover:text-slate-950 border border-cyan-500/40 text-[11px] font-bold text-center transition">
                        {selectedScene.imageUrl ? '✅ Đổi ảnh riêng cảnh này' : '🖼️ Tải ảnh riêng cho cảnh này'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => handleSceneImageUpload(selectedScene.id, e.target.files?.[0])}
                        />
                      </label>
                      {selectedScene.imageUrl && (
                        <button
                          onClick={() => {
                            delete sceneImagesRef.current[selectedScene.id];
                            updateScene(selectedScene.id, { imageUrl: undefined });
                            setSceneImgTick((n) => n + 1);
                          }}
                          className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white text-[10px] font-bold"
                        >
                          Xóa ảnh
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-0.5">Bố cục ảnh (Ken Burns)</label>
                        <select
                          value={selectedScene.imageLayout ?? 'SPLIT'}
                          onChange={(e) =>
                            updateScene(selectedScene.id, { imageLayout: e.target.value as SceneImageLayout })
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-white text-[10px]"
                        >
                          <option value="FULLSCREEN">Ảnh nền toàn màn hình</option>
                          <option value="SPLIT">Chia đôi màn hình (Ảnh + Chữ)</option>
                          <option value="PIP">Thẻ ảnh nổi 3D (PiP)</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-amber-300 block mb-0.5">Sticker động nổi bật</label>
                        <select
                          value={selectedScene.sticker ?? 'NONE'}
                          onChange={(e) =>
                            updateScene(selectedScene.id, { sticker: e.target.value as SceneStickerId })
                          }
                          className="w-full bg-slate-950 border border-amber-500/40 rounded-lg px-2 py-1 text-white text-[10px]"
                        >
                          {(Object.keys(STICKER_OPTIONS) as SceneStickerId[]).map((sid) => (
                            <option key={sid} value={sid}>
                              {STICKER_OPTIONS[sid].label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] text-cyan-300 block mb-0.5">✨ Hiệu ứng Chuyển cảnh toàn video</label>
                      <select
                        value={transition}
                        onChange={(e) => setTransition(e.target.value as SceneTransitionId)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-white text-[10px]"
                      >
                        {(Object.keys(TRANSITION_LABELS) as SceneTransitionId[]).map((tid) => (
                          <option key={tid} value={tid}>
                            {TRANSITION_LABELS[tid]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {leftTab === 'MEDIA' && (
            <div className="space-y-3 text-xs max-h-[430px] overflow-y-auto pr-1">
              {/* Custom Media Upload: Product Image, Logo, Custom Music */}
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
                <div className="font-bold text-cyan-300 flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" /> Tải Media Riêng (Ảnh SP, Logo, Nhạc nền)
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="cursor-pointer p-2 rounded-xl bg-slate-950 border border-dashed border-slate-700 hover:border-cyan-400 text-center space-y-1">
                    <ImageIcon className="w-4 h-4 mx-auto text-cyan-400" />
                    <div className="text-[10px] font-bold text-slate-200">
                      {productImgUrl ? '✅ Đã có Ảnh SP' : '+ Ảnh sản phẩm'}
                    </div>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e.target.files?.[0], 'PRODUCT')}
                    />
                  </label>

                  <label className="cursor-pointer p-2 rounded-xl bg-slate-950 border border-dashed border-slate-700 hover:border-amber-400 text-center space-y-1">
                    <Palette className="w-4 h-4 mx-auto text-amber-400" />
                    <div className="text-[10px] font-bold text-slate-200">
                      {logoImgUrl ? '✅ Đã có Logo' : '+ Logo công ty'}
                    </div>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e.target.files?.[0], 'LOGO')}
                    />
                  </label>
                </div>

                <label className="cursor-pointer flex items-center justify-between p-2 rounded-xl bg-slate-950 border border-dashed border-slate-700 hover:border-emerald-400">
                  <span className="flex items-center gap-1.5 text-[11px] text-slate-200 truncate">
                    <Music className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    {customAudioName ? `✅ ${customAudioName}` : 'Upload Nhạc nền / Giọng thu (.mp3 / .wav)'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-emerald-300 font-bold shrink-0">
                    Chọn file
                  </span>
                  <input
                    type="file"
                    accept="audio/mpeg,audio/wav,audio/mp3,audio/*"
                    className="hidden"
                    onChange={(e) => void handleAudioUpload(e.target.files?.[0])}
                  />
                </label>
              </div>

              {/* 4 Web Audio Music Tracks + Volume Slider */}
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5" /> Nhạc Nền Web Audio API & Âm Lượng
                </div>
                <select
                  value={musicTrack}
                  onChange={(e) => setMusicTrack(e.target.value as MusicTrackId)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-[11px]"
                >
                  {(Object.keys(MUSIC_TRACK_LABELS) as MusicTrackId[]).map((tid) => (
                    <option key={tid} value={tid} disabled={tid === 'CUSTOM' && !customAudioBuffer}>
                      {MUSIC_TRACK_LABELS[tid]}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-400 w-16">Âm lượng:</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(musicVolume * 100)}
                    onChange={(e) => setMusicVolume(Number(e.target.value) / 100)}
                    className="flex-1 accent-emerald-400"
                  />
                  <span className="font-mono text-[10px] text-emerald-300 w-8 text-right">
                    {Math.round(musicVolume * 100)}%
                  </span>
                </div>
              </div>

              {/* Auto Subtitles Karaoke */}
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-300 flex items-center gap-1.5">
                    <Subtitles className="w-3.5 h-3.5" /> Phụ Đề Tự Động (Karaoke)
                  </span>
                  <button
                    onClick={() => setShowSubtitles((v) => !v)}
                    className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold ${
                      showSubtitles ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {showSubtitles ? 'BẬT' : 'TẮT'}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['OUTLINE_BOLD', 'Viền đen nổi bật'],
                      ['GLASS_BOX', 'Nền hộp mờ'],
                      ['TREND_YELLOW', 'Vàng bắt trend'],
                    ] as [SubtitleStyle, string][]
                  ).map(([stKey, stLabel]) => (
                    <button
                      key={stKey}
                      onClick={() => setSubtitleStyle(stKey)}
                      className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold border transition ${
                        subtitleStyle === stKey
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-950 text-slate-300 border-slate-700'
                      }`}
                    >
                      {stLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* AI Voiceover Sync (Real Vietnamese Neural TTS via msedge-tts) */}
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-rose-300 flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5" /> 🎙️ Giọng Đọc AI Tiếng Việt Thật (Neural TTS)
                  </span>
                  <button
                    onClick={async () => {
                      await liveStudioAudio.unlock();
                      setVoiceoverEnabled((v) => !v);
                    }}
                    className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold ${
                      voiceoverEnabled ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {voiceoverEnabled ? 'BẬT (100%)' : 'TẮT'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['vi-VN-HoaiMyNeural', '👩 Hoài Mỹ (Nữ tự nhiên)'],
                      ['vi-VN-NamMinhNeural', '👨 Nam Minh (Nam trầm ấm)'],
                    ] as [TtsVoiceId, string][]
                  ).map(([vId, label]) => (
                    <button
                      key={vId}
                      onClick={() => setTtsVoice(vId)}
                      className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition ${
                        ttsVoice === vId
                          ? 'bg-rose-500 text-white border-rose-400'
                          : 'bg-slate-950 text-slate-300 border-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="text-[10px] text-emerald-300/90">
                  ✓ Miễn phí 100% qua Backend <code>/api/tts/generate</code> · Tự trộn Nhạc nền 25% + Giọng đọc 100% vào file MP4/WebM!
                </div>
              </div>

              {/* Live 3D Office B-Roll Capture */}
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sky-300 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" /> 🏢 Chèn Cảnh B-Roll Văn Phòng 3D
                  </span>
                  <button
                    onClick={() => setUseOfficeBRoll((v) => !v)}
                    className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold ${
                      useOfficeBRoll ? 'bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {useOfficeBRoll ? 'BẬT' : 'TẮT'}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  {bRollUrl && (
                    <img
                      src={bRollUrl}
                      alt="3D Office B-Roll"
                      className="w-20 h-12 object-cover rounded-lg border border-sky-500/40"
                    />
                  )}
                  <button
                    onClick={handleRefreshBRoll}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-sky-500/20 hover:bg-sky-500 text-sky-300 hover:text-slate-950 border border-sky-500/40 text-[11px] font-bold flex items-center justify-center gap-1.5 transition"
                  >
                    <Camera className="w-3.5 h-3.5" /> Chụp khung hình 3D hiện tại
                  </button>
                </div>
              </div>
            </div>
          )}

          {leftTab === 'LIBRARY' && (
            <div className="space-y-2 max-h-[430px] overflow-y-auto pr-1">
              {marketingVideos.length === 0 ? (
                <div className="text-xs text-slate-500 text-center py-10">
                  Chưa có file video xuất bản nào. Bấm “Render Xuất Video” ở bên phải!
                </div>
              ) : (
                marketingVideos.map((v) => (
                  <div
                    key={v.id}
                    className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between font-bold text-white">
                      <span className="truncate">
                        {v.id} · {v.sku} ({v.aspect})
                      </span>
                      <span className="text-[10px] text-emerald-400 shrink-0">
                        {v.durationSec ? formatTimeMMSS(v.durationSec) : '00:09'} · {v.views.toLocaleString()} views
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">{v.fileName}</div>
                    <div className="flex items-center gap-1.5">
                      {v.blobUrl && (
                        <>
                          <button
                            onClick={() => {
                              setRenderedVideo({ blobUrl: v.blobUrl, fileName: v.fileName });
                              setPreviewMode('RENDERED');
                            }}
                            className="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500 hover:text-white text-[10px] font-bold"
                          >
                            ▶ Xem file
                          </button>
                          <button
                            onClick={() => setStudioState({ activeStudioVideoUrl: v.blobUrl })}
                            className="px-2 py-1 rounded-lg bg-slate-800 text-cyan-300 hover:bg-slate-700 text-[10px] font-bold"
                          >
                            📺 Chiếu TV 3D
                          </button>
                          <a
                            href={v.blobUrl}
                            download={v.fileName}
                            className="px-2 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[10px] font-extrabold"
                          >
                            ⬇ Tải
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (7 cols): MINI VIDEO EDITOR + TIMELINE SCRUBBER + RENDER BAR */}
        <div className="lg:col-span-7 bg-slate-950/80 border border-rose-500/30 rounded-2xl p-4 flex flex-col gap-3">
          {/* Preview Mode Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPreviewMode('EDITOR')}
                className={`px-2.5 py-1 rounded-lg font-bold transition ${
                  previewMode === 'EDITOR' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                Live Canvas Editor
              </button>
              {renderedVideo && (
                <button
                  onClick={() => setPreviewMode('RENDERED')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition ${
                    previewMode === 'RENDERED' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  🎬 File Đã Xuất
                </button>
              )}
              <span className="text-[11px] text-slate-400 hidden sm:inline ml-1">
                Cảnh {activeAtPlayhead.index + 1}/{scenes.length}:{' '}
                <b className="text-white">{SCENE_TYPE_META[activeAtPlayhead.scene.type].label}</b>
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                onClick={() => {
                  const fname = exportVideoThumbnailPNG(buildStudioConfig());
                  audioManager.playNotification();
                  addNotification('success', `📸 Đã xuất Ảnh Bìa Thumbnail sắc nét: ${fname}`);
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold flex items-center gap-1 transition"
                title="Chụp khung hình sắc nét làm ảnh bìa TikTok / YouTube (.PNG)"
              >
                <Camera className="w-3.5 h-3.5" /> Xuất Ảnh Bìa (.PNG)
              </button>
              <button
                onClick={() => setFullscreenOpen(true)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold flex items-center gap-1"
              >
                <Maximize2 className="w-3.5 h-3.5" /> Phóng to
              </button>
              {renderedVideo && (
                <>
                  <button
                    onClick={() => setStudioState({ activeStudioVideoUrl: renderedVideo.blobUrl })}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold flex items-center gap-1"
                  >
                    <Tv className="w-3.5 h-3.5" /> TV 3D
                  </button>
                  <button
                    onClick={() => triggerFileDownload(renderedVideo.blobUrl, renderedVideo.fileName)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> Tải về
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Video Viewport */}
          <div className="flex items-center justify-center bg-black/90 rounded-2xl p-3 border border-slate-800 min-h-[290px]">
            {previewMode === 'RENDERED' && renderedVideo ? (
              <video
                key={renderedVideo.blobUrl}
                src={renderedVideo.blobUrl}
                controls
                autoPlay
                playsInline
                muted={false}
                className="max-h-[300px] rounded-xl shadow-2xl"
              />
            ) : (
              <canvas
                ref={previewCanvasRef}
                data-studio-preview="true"
                className="max-h-[300px] max-w-full rounded-xl shadow-2xl border border-slate-700/80"
              />
            )}
          </div>

          {/* Interactive Timeline Scrubber + Colored Scene Blocks */}
          <div className="p-3 rounded-2xl bg-slate-900/95 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={async () => {
                    await liveStudioAudio.unlock();
                    setPreviewMode('EDITOR');
                    setIsPlaying((p) => !p);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold flex items-center gap-1"
                >
                  {isPlaying && previewMode === 'EDITOR' ? (
                    <>
                      <Pause className="w-3.5 h-3.5" /> Tạm dừng
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" /> Phát Preview
                    </>
                  )}
                </button>
                <button
                  onClick={() => setPlaySpeed((sp) => (sp === 1 ? 2 : 1))}
                  className={`px-2.5 py-1.5 rounded-xl font-mono font-bold ${
                    playSpeed === 2 ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                  title="Tua nhanh tốc độ phát preview"
                >
                  {playSpeed}x
                </button>
              </div>

              <div className="font-mono text-xs font-extrabold text-cyan-300">
                {formatTimeMMSS(currentTime)} <span className="text-slate-500">/</span> {formatTimeMMSS(totalDuration)}
              </div>
            </div>

            {/* Instant Scrub Range Slider */}
            <input
              type="range"
              min={0}
              max={totalDuration}
              step={0.1}
              value={Math.min(totalDuration, currentTime)}
              onChange={(e) => handleScrub(Number(e.target.value))}
              className="w-full accent-rose-500 cursor-pointer"
            />

            {/* Proportional Colored Scene Blocks Timeline */}
            <div className="flex w-full h-7 rounded-lg overflow-hidden bg-slate-950 border border-slate-800 gap-0.5 p-0.5">
              {scenes.map((sc, idx) => {
                const widthPct = (Math.max(2, sc.durationSec) / totalDuration) * 100;
                const meta = SCENE_TYPE_META[sc.type];
                const isActiveBlock = sc.id === activeAtPlayhead.scene?.id;
                return (
                  <button
                    key={sc.id}
                    onClick={() => jumpToScene(sc.id)}
                    style={{ width: `${widthPct}%`, backgroundColor: meta.color }}
                    className={`h-full rounded-sm text-[9px] font-black text-white truncate px-1 transition ${
                      isActiveBlock ? 'ring-2 ring-white brightness-110' : 'opacity-75 hover:opacity-100'
                    }`}
                    title={`Cảnh ${idx + 1}: ${sc.title} (${sc.durationSec}s)`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Render Action & Live Detailed Progress Bar */}
          <div className="space-y-2">
            {isRendering && renderInfo && (
              <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/50 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2 font-bold text-rose-200">
                  <span className="truncate">
                    ⚡{' '}
                    {renderInfo.phaseLabel ||
                      `Đang render siêu tốc: ${renderInfo.pct}% (Cảnh ${renderInfo.sceneIndex + 1}/${renderInfo.totalScenes})`}
                  </span>
                  <span className="font-mono text-amber-300 shrink-0">{quality} · 10x</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-all duration-150"
                    style={{ width: `${renderInfo.pct}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                disabled={isRendering}
                onClick={() => void handleStartRender()}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-xl transition"
              >
                <Film className="w-4 h-4" />
                {isRendering
                  ? `Đang Render ${quality} (${renderInfo?.pct ?? 0}%)...`
                  : `🎬 Render Xuất Video (${formatTimeMMSS(totalDuration)} · ${aspect} · ${quality})`}
              </button>

              {isRendering && (
                <button
                  onClick={handleCancelRender}
                  className="py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs flex items-center gap-1.5 transition"
                >
                  <Square className="w-3.5 h-3.5 fill-current" /> ⏹️ Dừng / Hủy Render
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Modal Preview */}
      {fullscreenOpen && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-[75] flex items-center justify-center p-4">
          <div className="w-full max-w-4xl bg-slate-900 border border-rose-500/50 rounded-3xl overflow-hidden shadow-2xl">
            <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between text-xs">
              <span className="font-extrabold text-white">
                🎬 Preview Toàn Màn Hình — {activeProduct.name} ({aspect} · {formatTimeMMSS(currentTime)} /{' '}
                {formatTimeMMSS(totalDuration)})
              </span>
              <button
                onClick={() => setFullscreenOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex justify-center bg-black">
              {previewMode === 'RENDERED' && renderedVideo ? (
                <video src={renderedVideo.blobUrl} controls autoPlay className="max-h-[75vh] rounded-xl" />
              ) : (
                <canvas
                  ref={fullscreenCanvasRef}
                  data-studio-preview="true"
                  className="max-h-[75vh] max-w-full rounded-xl"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
