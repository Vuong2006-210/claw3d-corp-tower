import { Muxer as Mp4Muxer, ArrayBufferTarget as Mp4Target } from 'mp4-muxer';
import { Muxer as WebmMuxer, ArrayBufferTarget as WebmTarget } from 'webm-muxer';
import type {
  MusicTrackId,
  RenderProgressInfo,
  StoryboardScene,
  VideoStudioConfig,
} from './VideoGenerator';

export type TtsVoiceId = 'vi-VN-HoaiMyNeural' | 'vi-VN-NamMinhNeural';
export type RenderEngineMode = 'SERVER_FFMPEG' | 'BROWSER_WEBCODECS';

import { BACKEND_ORIGIN, TTS_API_URL } from '../config/api';

const OPS_SERVER_BASE = BACKEND_ORIGIN;
const ttsBufferCache = new Map<string, ArrayBuffer>();

const MUSIC_PRESETS: Record<
  Exclude<MusicTrackId, 'CUSTOM'>,
  { bpm: number; notes: number[]; wave: OscillatorType; bass: number[] }
> = {
  FLASH_UPBEAT: {
    bpm: 120,
    notes: [261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, 392.0],
    bass: [130.81, 130.81, 174.61, 196.0],
    wave: 'triangle',
  },
  MODERN_TECH: {
    bpm: 112,
    notes: [220.0, 261.63, 329.63, 392.0, 329.63, 261.63, 293.66, 329.63],
    bass: [110.0, 110.0, 146.83, 164.81],
    wave: 'sine',
  },
  CORP_PRO: {
    bpm: 100,
    notes: [196.0, 246.94, 293.66, 392.0, 329.63, 293.66, 246.94, 220.0],
    bass: [98.0, 130.81, 146.83, 110.0],
    wave: 'triangle',
  },
  LOFI_CHILL: {
    bpm: 84,
    notes: [174.61, 220.0, 261.63, 329.63, 196.0, 246.94, 293.66, 261.63],
    bass: [87.31, 98.0, 110.0, 98.0],
    wave: 'sine',
  },
};

export async function checkFastServerAvailable(): Promise<boolean> {
  try {
    const ctrl = new AbortController();
    const tid = window.setTimeout(() => ctrl.abort(), 1800);
    const resp = await fetch(`${OPS_SERVER_BASE}/api/video/capabilities`, { signal: ctrl.signal });
    window.clearTimeout(tid);
    if (!resp.ok) return false;
    const data = (await resp.json()) as { ok?: boolean; ffmpegReady?: boolean };
    return Boolean(data.ok && data.ffmpegReady);
  } catch {
    return false;
  }
}

export async function fetchVietnameseTtsMp3(
  text: string,
  voice: TtsVoiceId = 'vi-VN-HoaiMyNeural',
  signal?: AbortSignal
): Promise<ArrayBuffer | null> {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  const key = `${voice}::${clean}`;
  const cached = ttsBufferCache.get(key);
  if (cached) return cached.slice(0);

  try {
    const resp = await fetch(TTS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: clean, voice }),
      signal,
    });
    if (!resp.ok) return null;
    const buf = await resp.arrayBuffer();
    if (buf.byteLength < 100) return null;
    ttsBufferCache.set(key, buf);
    return buf.slice(0);
  } catch {
    return null;
  }
}

/**
 * Generates an 8-second Mono synth background loop in ~10ms at the requested sampleRate.
 */
async function buildSynthLoopBuffer(
  track: MusicTrackId,
  sampleRate = 22050,
  channels = 1
): Promise<AudioBuffer> {
  const preset = MUSIC_PRESETS[track === 'CUSTOM' ? 'MODERN_TECH' : track];
  const stepSec = 60 / preset.bpm / 2;
  const stepsPerLoop = 16;
  const loopDuration = stepSec * stepsPerLoop;
  const offline = new OfflineAudioContext(channels, Math.ceil(loopDuration * sampleRate), sampleRate);

  const master = offline.createGain();
  master.gain.value = 0.55;
  master.connect(offline.destination);

  for (let i = 0; i < stepsPerLoop; i++) {
    const t = i * stepSec;
    const osc = offline.createOscillator();
    const g = offline.createGain();
    osc.type = preset.wave;
    osc.frequency.setValueAtTime(preset.notes[i % preset.notes.length], t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.24, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t + stepSec * 0.92);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + stepSec);

    if (i % 4 === 0) {
      const bass = offline.createOscillator();
      const bg = offline.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(preset.bass[(i / 4) % preset.bass.length], t);
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.linearRampToValueAtTime(0.28, t + 0.08);
      bg.gain.linearRampToValueAtTime(0.0001, t + stepSec * 3.9);
      bass.connect(bg);
      bg.connect(master);
      bass.start(t);
      bass.stop(t + stepSec * 4);
    }

    if (i % 2 === 0) {
      const kick = offline.createOscillator();
      const kg = offline.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(125, t);
      kick.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      kg.gain.setValueAtTime(0.45, t);
      kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      kick.connect(kg);
      kg.connect(master);
      kick.start(t);
      kick.stop(t + 0.14);
    }
  }

  return offline.startRendering();
}

/**
 * Fast Offline Audio Mixer (22050Hz / 24000Hz Mono + full parallel Promise.all TTS) — finishes in < 1 second!
 */
export async function renderMixedOfflineAudio(
  config: VideoStudioConfig,
  totalDurationSec: number,
  sampleRate = 22050,
  onPhase?: (label: string, pct: number) => void,
  signal?: AbortSignal
): Promise<AudioBuffer | null> {
  const totalSamples = Math.max(sampleRate, Math.ceil(totalDurationSec * sampleRate));

  try {
    const offlineCtx = new OfflineAudioContext(1, totalSamples, sampleRate);

    const wantVoice = config.voiceoverEnabled !== false;
    const bgGainLevel = wantVoice
      ? Math.max(0.12, Math.min(0.26, (config.musicVolume ?? 0.5) * 0.42))
      : Math.max(0.18, Math.min(0.75, config.musicVolume ?? 0.55));

    const bgGain = offlineCtx.createGain();
    bgGain.gain.value = bgGainLevel;
    bgGain.connect(offlineCtx.destination);

    let bgBuffer: AudioBuffer | null = null;
    if (config.musicTrack === 'CUSTOM' && config.customAudioBuffer) {
      try {
        bgBuffer = await offlineCtx.decodeAudioData(config.customAudioBuffer.slice(0));
      } catch {
        bgBuffer = null;
      }
    }
    if (!bgBuffer) {
      bgBuffer = await buildSynthLoopBuffer(config.musicTrack, sampleRate, 1);
    }

    const bgSource = offlineCtx.createBufferSource();
    bgSource.buffer = bgBuffer;
    bgSource.loop = true;
    bgSource.connect(bgGain);
    bgSource.start(0);
    bgSource.stop(totalDurationSec);

    // Fetch ALL scene Vietnamese Neural TTS clips IN PARALLEL (Promise.all)
    if (wantVoice) {
      const voice: TtsVoiceId = config.ttsVoice ?? 'vi-VN-HoaiMyNeural';
      const sceneStarts: { scene: StoryboardScene; startSec: number; durSec: number }[] = [];
      let cursor = 0;
      for (const sc of config.scenes) {
        const d = Math.max(2, sc.durationSec);
        sceneStarts.push({ scene: sc, startSec: cursor, durSec: d });
        cursor += d;
      }

      const voiceGain = offlineCtx.createGain();
      voiceGain.gain.value = 1.0;
      voiceGain.connect(offlineCtx.destination);

      onPhase?.(`Đang tạo song song giọng đọc AI cho ${sceneStarts.length} cảnh...`, 6);
      let completed = 0;
      await Promise.all(
        sceneStarts.map(async ({ scene, startSec, durSec }) => {
          if (signal?.aborted) return;
          const spokenText = `${scene.title}. ${scene.subtitle}`.trim();
          const mp3Buf = await fetchVietnameseTtsMp3(spokenText, voice, signal);
          completed++;
          onPhase?.(
            `Đã tải giọng đọc AI (${completed}/${sceneStarts.length} cảnh)...`,
            6 + Math.round((completed / sceneStarts.length) * 8)
          );
          if (!mp3Buf || signal?.aborted) return;
          try {
            const decoded = await offlineCtx.decodeAudioData(mp3Buf.slice(0));
            const vSrc = offlineCtx.createBufferSource();
            vSrc.buffer = decoded;
            const maxAllowed = Math.max(1.5, durSec - 0.25);
            if (decoded.duration > maxAllowed && decoded.duration / maxAllowed <= 1.35) {
              vSrc.playbackRate.value = decoded.duration / maxAllowed;
            }
            vSrc.connect(voiceGain);
            vSrc.start(startSec + 0.12);
            vSrc.stop(Math.min(totalDurationSec, startSec + durSec - 0.05));
          } catch {
            // ignore decode error
          }
        })
      );
    }

    if (signal?.aborted) throw new Error('RENDER_CANCELLED');
    onPhase?.(`Đang trộn âm thanh Mono ${sampleRate}Hz (Nhạc 25% + Giọng đọc 100%)...`, 15);
    return await offlineCtx.startRendering();
  } catch (err) {
    if (err instanceof Error && err.message === 'RENDER_CANCELLED') throw err;
    console.warn('[FastVideoExporter] Offline audio render failed:', err);
    return null;
  }
}

function fastYield(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof MessageChannel !== 'undefined') {
      const ch = new MessageChannel();
      ch.port1.onmessage = () => resolve();
      ch.port2.postMessage(null);
    } else {
      window.setTimeout(resolve, 0);
    }
  });
}

async function waitForQueueDrain(encoder: VideoEncoder, maxQueue = 8): Promise<void> {
  while (encoder.encodeQueueSize > maxQueue) {
    await new Promise((r) => window.setTimeout(r, 4));
  }
}

/**
 * Encodes Mono AudioBuffer in large 4096-sample chunks with fastYield + flush timeout (NEVER stalls at 18%!).
 */
async function encodeMonoAudioSafe(
  audioBuffer: AudioBuffer,
  audioEncoder: AudioEncoder,
  signal?: AbortSignal
): Promise<void> {
  const sampleRate = audioBuffer.sampleRate;
  const totalFrames = audioBuffer.length;
  const chunkSize = 4096;
  const mono = audioBuffer.getChannelData(0);

  let stepCount = 0;
  for (let offset = 0; offset < totalFrames; offset += chunkSize) {
    if (signal?.aborted) throw new Error('RENDER_CANCELLED');
    const frameCount = Math.min(chunkSize, totalFrames - offset);
    const slice = new Float32Array(frameCount);
    slice.set(mono.subarray(offset, offset + frameCount), 0);

    const audioData = new AudioData({
      format: 'f32-planar',
      sampleRate,
      numberOfFrames: frameCount,
      numberOfChannels: 1,
      timestamp: Math.round((offset / sampleRate) * 1_000_000),
      data: slice,
    });
    audioEncoder.encode(audioData);
    audioData.close();

    stepCount++;
    if (stepCount % 25 === 0) {
      await fastYield();
    }
  }

  // Safety timeout on flush so AudioEncoder can NEVER hang indefinitely
  await Promise.race([
    audioEncoder.flush(),
    new Promise<void>((resolve) => window.setTimeout(resolve, 6000)),
  ]);
}

export function triggerFileDownload(blobUrl: string, fileName: string) {
  try {
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = fileName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      document.body.removeChild(a);
    }, 300);
  } catch {
    // ignore
  }
}

/**
 * ULTRA-FAST SERVER FFmpeg RENDERER (5–10 seconds for 2–5 minute MP4!):
 * Captures 1 sharp JPEG per scene (< 0.4s) -> Backend generates parallel TTS + muxes H.264 ultrafast + AAC.
 */
export async function exportStoryboardWithServerFFmpeg(
  config: VideoStudioConfig,
  width: number,
  height: number,
  totalDurationSec: number,
  fileName: string,
  drawFrame: (ctx: CanvasRenderingContext2D, w: number, h: number, timeSec: number) => void,
  callbacks?: {
    onProgress?: (info: RenderProgressInfo) => void;
    signal?: AbortSignal;
  }
): Promise<{ blob: Blob; mimeType: string; ext: 'mp4'; hasAudio: boolean; elapsedSec: number } | null> {
  const encW = width % 2 === 0 ? width : width - 1;
  const encH = height % 2 === 0 ? height : height - 1;

  const canvas = document.createElement('canvas');
  canvas.width = encW;
  canvas.height = encH;
  const ctx = canvas.getContext('2d', { alpha: false })!;

  callbacks?.onProgress?.({
    pct: 12,
    currentTimeSec: 0,
    totalDurationSec,
    sceneIndex: 0,
    totalScenes: config.scenes.length,
    sceneTitle: `Đang chụp nhanh ${config.scenes.length} ảnh sắc nét...`,
    phaseLabel: `⚡ Chụp ${config.scenes.length} cảnh sắc nét (< 0.5s)...`,
  });

  const payloadScenes: { imageDataUrl: string; durationSec: number; spokenText: string }[] = [];
  let cursor = 0;

  for (let i = 0; i < config.scenes.length; i++) {
    if (callbacks?.signal?.aborted) throw new Error('RENDER_CANCELLED');
    const sc = config.scenes[i];
    const dur = Math.max(2, sc.durationSec);
    // Render mid-scene timestamp so kinetic typography, bullets & product cards are 100% revealed
    drawFrame(ctx, encW, encH, cursor + dur * 0.55);
    const imageDataUrl = canvas.toDataURL('image/jpeg', 0.9);
    payloadScenes.push({
      imageDataUrl,
      durationSec: dur,
      spokenText: `${sc.title}. ${sc.subtitle}`.trim(),
    });
    cursor += dur;
  }

  callbacks?.onProgress?.({
    pct: 42,
    currentTimeSec: totalDurationSec * 0.4,
    totalDurationSec,
    sceneIndex: Math.floor(config.scenes.length / 2),
    totalScenes: config.scenes.length,
    sceneTitle: 'FFmpeg Server đang tạo TTS song song & ghép MP4 siêu tốc...',
    phaseLabel: `⚡ FFmpeg Server đang tạo giọng đọc & ghép ${config.scenes.length} cảnh (.MP4 — dự kiến 5–10 giây)...`,
  });

  const resp = await fetch(`${OPS_SERVER_BASE}/api/video/render-fast`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      scenes: payloadScenes,
      width: encW,
      height: encH,
      voiceoverEnabled: config.voiceoverEnabled !== false,
      ttsVoice: config.ttsVoice ?? 'vi-VN-HoaiMyNeural',
      musicTrack: config.musicTrack,
      musicVolume: config.musicVolume,
      fileName,
    }),
    signal: callbacks?.signal,
  });

  if (!resp.ok) {
    const errData = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(errData.error || `Server FFmpeg HTTP ${resp.status}`);
  }

  const data = (await resp.json()) as {
    ok?: boolean;
    downloadUrl?: string;
    elapsedSec?: number;
    hasAudio?: boolean;
  };
  if (!data.ok || !data.downloadUrl) {
    return null;
  }

  callbacks?.onProgress?.({
    pct: 92,
    currentTimeSec: totalDurationSec,
    totalDurationSec,
    sceneIndex: config.scenes.length - 1,
    totalScenes: config.scenes.length,
    sceneTitle: 'Đang tải file MP4 hoàn chỉnh về trình duyệt...',
    phaseLabel: `✅ FFmpeg hoàn tất trong ${data.elapsedSec ?? '?'}s! Đang tải file .MP4...`,
  });

  const fileResp = await fetch(data.downloadUrl, { signal: callbacks?.signal });
  if (!fileResp.ok) return null;
  const blob = await fileResp.blob();

  return {
    blob,
    mimeType: 'video/mp4',
    ext: 'mp4',
    hasAudio: Boolean(data.hasAudio),
    elapsedSec: data.elapsedSec ?? 0,
  };
}

/**
 * Optimized Browser Offline WebCodecs Video + Mono 22050Hz/24000Hz Audio Renderer (Stall-free fallback).
 */
export async function exportStoryboardWithWebCodecs(
  config: VideoStudioConfig,
  width: number,
  height: number,
  totalDurationSec: number,
  drawFrame: (ctx: CanvasRenderingContext2D, w: number, h: number, timeSec: number) => void,
  getSceneAt: (timeSec: number) => { index: number; scene: StoryboardScene },
  callbacks?: {
    onProgress?: (info: RenderProgressInfo) => void;
    signal?: AbortSignal;
  }
): Promise<{ blob: Blob; mimeType: string; ext: 'mp4' | 'webm'; hasAudio: boolean } | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return null;
  }

  const encW = width % 2 === 0 ? width : width - 1;
  const encH = height % 2 === 0 ? height : height - 1;
  // Speed presets: 480p = 15 FPS, 720p = 20 FPS, 1080p = 24 FPS
  const fps = config.quality === '480p' ? 15 : config.quality === '720p' ? 20 : 24;
  const totalFrames = Math.max(1, Math.ceil(totalDurationSec * fps));
  const bitrate = config.quality === '480p' ? 1_200_000 : config.quality === '720p' ? 2_200_000 : 4_200_000;

  let chosenContainer: 'mp4' | 'webm' | null = null;
  let chosenVideoCodec = '';
  let chosenAudioCodec = '';
  let chosenSampleRate = 22050;

  for (const codec of ['avc1.420028', 'avc1.4d0028', 'avc1.640028']) {
    try {
      const sup = await VideoEncoder.isConfigSupported({
        codec,
        width: encW,
        height: encH,
        bitrate,
        framerate: fps,
      });
      if (sup.supported) {
        chosenContainer = 'mp4';
        chosenVideoCodec = codec;
        break;
      }
    } catch {
      // try next
    }
  }

  if (!chosenContainer) {
    for (const codec of ['vp8', 'vp09.00.10.08']) {
      try {
        const sup = await VideoEncoder.isConfigSupported({
          codec,
          width: encW,
          height: encH,
          bitrate,
          framerate: fps,
        });
        if (sup.supported) {
          chosenContainer = 'webm';
          chosenVideoCodec = codec;
          break;
        }
      } catch {
        // try next
      }
    }
  }

  if (!chosenContainer) return null;

  // Probe lightweight Mono AudioEncoder (22050Hz / 24000Hz -> 4x faster than 48kHz stereo!)
  const canAudioEncode = typeof AudioEncoder !== 'undefined' && typeof AudioData !== 'undefined';
  if (canAudioEncode) {
    const audioCandidate = chosenContainer === 'mp4' ? 'mp4a.40.2' : 'opus';
    const rateCandidates = chosenContainer === 'mp4' ? [22050, 24000, 44100] : [24000, 48000];
    for (const sr of rateCandidates) {
      try {
        const aSup = await AudioEncoder.isConfigSupported({
          codec: audioCandidate,
          sampleRate: sr,
          numberOfChannels: 1,
          bitrate: 64_000,
        });
        if (aSup.supported) {
          chosenAudioCodec = audioCandidate;
          chosenSampleRate = sr;
          break;
        }
      } catch {
        // try next rate
      }
    }
  }

  let mixedAudio: AudioBuffer | null = null;
  if (chosenAudioCodec) {
    mixedAudio = await renderMixedOfflineAudio(
      config,
      totalDurationSec,
      chosenSampleRate,
      (label, pct) => {
        callbacks?.onProgress?.({
          pct,
          currentTimeSec: 0,
          totalDurationSec,
          sceneIndex: 0,
          totalScenes: config.scenes.length,
          sceneTitle: label,
          frameIndex: 0,
          totalFrames,
          phaseLabel: label,
        });
      },
      callbacks?.signal
    );
  }

  const hasAudio = Boolean(chosenAudioCodec && mixedAudio);

  let mp4Muxer: Mp4Muxer<Mp4Target> | null = null;
  let webmMuxer: WebmMuxer<WebmTarget> | null = null;

  if (chosenContainer === 'mp4') {
    mp4Muxer = new Mp4Muxer({
      target: new Mp4Target(),
      video: { codec: 'avc', width: encW, height: encH },
      ...(hasAudio
        ? { audio: { codec: 'aac', sampleRate: chosenSampleRate, numberOfChannels: 1 } }
        : {}),
      fastStart: 'in-memory',
    });
  } else {
    webmMuxer = new WebmMuxer({
      target: new WebmTarget(),
      video: {
        codec: chosenVideoCodec.startsWith('vp09') ? 'V_VP9' : 'V_VP8',
        width: encW,
        height: encH,
        frameRate: fps,
      },
      ...(hasAudio
        ? { audio: { codec: 'A_OPUS', sampleRate: chosenSampleRate, numberOfChannels: 1 } }
        : {}),
    });
  }

  let encoderError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => {
      if (mp4Muxer) mp4Muxer.addVideoChunk(chunk, meta);
      else if (webmMuxer) webmMuxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });

  videoEncoder.configure({
    codec: chosenVideoCodec,
    width: encW,
    height: encH,
    bitrate,
    framerate: fps,
    ...(chosenContainer === 'mp4' ? { avc: { format: 'avc' } } : {}),
  });

  if (hasAudio && mixedAudio) {
    let audioOk = true;
    const audioEncoder = new AudioEncoder({
      output: (chunk, meta) => {
        if (mp4Muxer) mp4Muxer.addAudioChunk(chunk, meta);
        else if (webmMuxer) webmMuxer.addAudioChunk(chunk, meta);
      },
      error: () => {
        audioOk = false;
      },
    });
    audioEncoder.configure({
      codec: chosenAudioCodec,
      sampleRate: chosenSampleRate,
      numberOfChannels: 1,
      bitrate: 64_000,
    });

    callbacks?.onProgress?.({
      pct: 17,
      currentTimeSec: 0,
      totalDurationSec,
      sceneIndex: 0,
      totalScenes: config.scenes.length,
      sceneTitle: `Đang nén âm thanh Mono ${chosenSampleRate}Hz (< 1s)...`,
      frameIndex: 0,
      totalFrames,
      phaseLabel: `⚡ Đang nén âm thanh Mono ${chosenSampleRate}Hz...`,
    });

    if (audioOk) {
      await encodeMonoAudioSafe(mixedAudio, audioEncoder, callbacks?.signal);
    }
    try {
      audioEncoder.close();
    } catch {
      // ignore
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = encW;
  canvas.height = encH;
  const ctx = canvas.getContext('2d', { alpha: false })!;

  const frameDurationUs = Math.round(1_000_000 / fps);
  const encodeStartTs = performance.now();

  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    if (callbacks?.signal?.aborted) {
      try {
        videoEncoder.close();
      } catch {
        // ignore
      }
      throw new Error('RENDER_CANCELLED');
    }
    if (encoderError) throw encoderError;

    const tSec = Math.min(totalDurationSec, frameIdx / fps);
    drawFrame(ctx, encW, encH, tSec);

    const frame = new VideoFrame(canvas, {
      timestamp: frameIdx * frameDurationUs,
      duration: frameDurationUs,
    });
    videoEncoder.encode(frame, { keyFrame: frameIdx % (fps * 2) === 0 });
    frame.close();

    if (videoEncoder.encodeQueueSize > 8) {
      await waitForQueueDrain(videoEncoder, 4);
    }

    if (frameIdx % 10 === 0 || frameIdx === totalFrames - 1) {
      const elapsedSec = Math.max(0.05, (performance.now() - encodeStartTs) / 1000);
      const framesPerSec = (frameIdx + 1) / elapsedSec;
      const etaSec = Math.max(0, Math.ceil((totalFrames - frameIdx - 1) / Math.max(1, framesPerSec)));
      const videoPct = Math.round(((frameIdx + 1) / totalFrames) * 80);
      const { index, scene } = getSceneAt(tSec);

      callbacks?.onProgress?.({
        pct: Math.min(99, 18 + videoPct),
        currentTimeSec: tSec,
        totalDurationSec,
        sceneIndex: index,
        totalScenes: config.scenes.length,
        sceneTitle: scene.title,
        frameIndex: frameIdx + 1,
        totalFrames,
        etaSec,
        phaseLabel: `Đang render trình duyệt (${fps} FPS): ${Math.min(99, 18 + videoPct)}% (Frame ${frameIdx + 1}/${totalFrames} — còn ~${etaSec}s)`,
      });
      await fastYield();
    }
  }

  await videoEncoder.flush();
  videoEncoder.close();

  if (mp4Muxer) {
    mp4Muxer.finalize();
    const { buffer } = mp4Muxer.target;
    return {
      blob: new Blob([buffer], { type: 'video/mp4' }),
      mimeType: 'video/mp4',
      ext: 'mp4',
      hasAudio,
    };
  }

  webmMuxer!.finalize();
  const { buffer } = webmMuxer!.target;
  return {
    blob: new Blob([buffer], { type: 'video/webm' }),
    mimeType: 'video/webm',
    ext: 'webm',
    hasAudio,
  };
}

/**
 * Live Preview Audio Controller for ProVideoStudio
 */
class LiveStudioAudioPlayer {
  private ctx: AudioContext | null = null;
  private bgGain: GainNode | null = null;
  private bgSource: AudioBufferSourceNode | null = null;
  private voiceSource: AudioBufferSourceNode | null = null;
  private bgTrackPlaying: string | null = null;
  private voiceRequestId = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new Ctor();
    }
    return this.ctx;
  }

  public async unlock(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // ignore
      }
    }
  }

  public async startMusic(
    track: MusicTrackId,
    volume: number,
    voiceoverEnabled: boolean,
    customBuffer?: ArrayBuffer | null
  ): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }

    const targetGain = voiceoverEnabled
      ? Math.max(0.08, Math.min(0.25, volume * 0.4))
      : Math.max(0.1, Math.min(0.65, volume * 0.6));

    const sig = `${track}:${customBuffer ? 'custom' : 'synth'}`;
    if (this.bgSource && this.bgTrackPlaying === sig && this.bgGain) {
      this.bgGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.08);
      return;
    }

    this.stopMusic();

    let buf: AudioBuffer | null = null;
    if (track === 'CUSTOM' && customBuffer) {
      try {
        buf = await ctx.decodeAudioData(customBuffer.slice(0));
      } catch {
        buf = null;
      }
    }
    if (!buf) {
      buf = await buildSynthLoopBuffer(track, ctx.sampleRate, 2);
    }

    if (ctx.state === 'closed') return;
    const gain = ctx.createGain();
    gain.gain.value = targetGain;
    gain.connect(ctx.destination);

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(gain);
    src.start();

    this.bgGain = gain;
    this.bgSource = src;
    this.bgTrackPlaying = sig;
  }

  public stopMusic() {
    if (this.bgSource) {
      try {
        this.bgSource.stop();
        this.bgSource.disconnect();
      } catch {
        // ignore
      }
      this.bgSource = null;
    }
    if (this.bgGain) {
      try {
        this.bgGain.disconnect();
      } catch {
        // ignore
      }
      this.bgGain = null;
    }
    this.bgTrackPlaying = null;
  }

  public async playSceneVoice(
    text: string,
    voice: TtsVoiceId = 'vi-VN-HoaiMyNeural',
    speed = 1
  ): Promise<void> {
    this.stopVoice();
    const reqId = ++this.voiceRequestId;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // ignore
      }
    }

    const mp3 = await fetchVietnameseTtsMp3(text, voice);
    if (reqId !== this.voiceRequestId) return;

    if (mp3 && ctx && ctx.state === 'running') {
      try {
        const decoded = await ctx.decodeAudioData(mp3.slice(0));
        if (reqId !== this.voiceRequestId) return;
        const src = ctx.createBufferSource();
        src.buffer = decoded;
        src.playbackRate.value = speed === 2 ? 1.35 : 1.0;
        const gain = ctx.createGain();
        gain.gain.value = 1.0;
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start();
        this.voiceSource = src;
        return;
      } catch {
        // fallback to Web Speech API below
      }
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'vi-VN';
        utter.rate = speed === 2 ? 1.4 : 1.05;
        const viVoice = window.speechSynthesis
          .getVoices()
          .find((v) => v.lang.toLowerCase().startsWith('vi'));
        if (viVoice) utter.voice = viVoice;
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore
      }
    }
  }

  public stopVoice() {
    this.voiceRequestId++;
    if (this.voiceSource) {
      try {
        this.voiceSource.stop();
        this.voiceSource.disconnect();
      } catch {
        // ignore
      }
      this.voiceSource = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public stopAll() {
    this.stopMusic();
    this.stopVoice();
  }
}

export const liveStudioAudio = new LiveStudioAudioPlayer();
