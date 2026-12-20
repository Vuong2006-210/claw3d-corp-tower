import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFile, execFileSync } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import ffmpegStaticPath from 'ffmpeg-static';
import fluentFfmpeg from 'fluent-ffmpeg';
import { generateVietnameseTTSBuffer } from './ttsService.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const RENDERED_VIDEOS_DIR = path.join(__dirname, 'rendered_videos');

function resolveFfmpegBinary() {
  if (ffmpegStaticPath && fs.existsSync(ffmpegStaticPath)) {
    try {
      execFileSync(ffmpegStaticPath, ['-version'], { stdio: 'ignore', timeout: 3000, windowsHide: true });
      return ffmpegStaticPath;
    } catch {
      // fallback to system ffmpeg
    }
  }
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore', timeout: 3000, windowsHide: true });
    return 'ffmpeg';
  } catch {
    return null;
  }
}

const ffmpegPath = resolveFfmpegBinary();

if (ffmpegPath) {
  fluentFfmpeg.setFfmpegPath(ffmpegPath);
  console.log(`[VideoRenderer FFmpeg] Using binary: ${ffmpegPath}`);
}

if (!fs.existsSync(RENDERED_VIDEOS_DIR)) {
  fs.mkdirSync(RENDERED_VIDEOS_DIR, { recursive: true });
}

const CHORD_SETS = {
  FLASH_UPBEAT: [
    [261.63, 329.63, 392.0],
    [293.66, 369.99, 440.0],
    [246.94, 329.63, 392.0],
    [220.0, 261.63, 329.63],
  ],
  MODERN_TECH: [
    [220.0, 261.63, 329.63],
    [174.61, 220.0, 261.63],
    [196.0, 246.94, 293.66],
    [164.81, 220.0, 261.63],
  ],
  CORP_PRO: [
    [196.0, 246.94, 293.66],
    [220.0, 261.63, 329.63],
    [174.61, 220.0, 261.63],
    [196.0, 246.94, 293.66],
  ],
  LOFI_CHILL: [
    [174.61, 220.0, 261.63],
    [196.0, 246.94, 293.66],
    [164.81, 196.0, 246.94],
    [146.83, 174.61, 220.0],
  ],
};

/**
 * Generates a warm, pleasant stereo WAV background music loop in pure JS (~25ms for 16s loop).
 */
function writeSynthLoopWav(filePath, trackId = 'MODERN_TECH', loopSec = 16, sampleRate = 22050) {
  const numChannels = 2;
  const totalSamples = Math.floor(loopSec * sampleRate);
  const dataSize = totalSamples * numChannels * 2;
  const buf = Buffer.alloc(44 + dataSize);

  // WAV Header
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * numChannels * 2, 28);
  buf.writeUInt16LE(numChannels * 2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  const chords = CHORD_SETS[trackId] || CHORD_SETS.MODERN_TECH;
  const chordDur = loopSec / chords.length;
  const beatDur = 0.5;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.floor(t / chordDur) % chords.length;
    const chord = chords[chordIdx];
    const beatPos = t % beatDur;
    const env = Math.exp(-beatPos * 3.8);

    // Smooth harmonic pad + soft rhythmic pulse
    let sigL = 0;
    let sigR = 0;
    for (let c = 0; c < chord.length; c++) {
      const f = chord[c];
      sigL += Math.sin(2 * Math.PI * f * t) * 0.14;
      sigR += Math.sin(2 * Math.PI * (f * 1.002) * t + 0.3) * 0.14;
    }
    // Gentle low bass pulse
    const bassFreq = chord[0] * 0.5;
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * (0.18 + 0.14 * env);

    // Soft pluck on half-beat
    const pluck = Math.sin(2 * Math.PI * chord[2] * 2 * t) * 0.08 * Math.exp(-beatPos * 9);

    const sampleL = Math.max(-0.95, Math.min(0.95, sigL + bass + pluck));
    const sampleR = Math.max(-0.95, Math.min(0.95, sigR + bass + pluck * 0.8));

    const offset = 44 + i * 4;
    buf.writeInt16LE(Math.round(sampleL * 32767), offset);
    buf.writeInt16LE(Math.round(sampleR * 32767), offset + 2);
  }

  fs.writeFileSync(filePath, buf);
}

function pruneOldVideos(maxKeep = 15) {
  try {
    const files = fs
      .readdirSync(RENDERED_VIDEOS_DIR)
      .filter((f) => f.endsWith('.mp4'))
      .map((f) => ({
        name: f,
        mtime: fs.statSync(path.join(RENDERED_VIDEOS_DIR, f)).mtimeMs,
      }))
      .sort((a, b) => b.mtime - a.mtime);

    for (const old of files.slice(maxKeep)) {
      fs.unlinkSync(path.join(RENDERED_VIDEOS_DIR, old.name));
    }
  } catch {
    // ignore cleanup errors
  }
}

export function isFfmpegAvailable() {
  return Boolean(ffmpegPath);
}

/**
 * Ultra-fast Server-side MP4 Renderer (5–10s for 2–5 minute videos!):
 * - Frontend sends 1 crisp JPEG/PNG per scene (e.g. 11 images for 2 min)
 * - Backend generates all Vietnamese TTS clips in parallel (Promise.all)
 * - FFmpeg muxes stillimage H.264 (ultrafast) + mixed AAC audio (BG 25% + TTS 100%)
 */
export async function renderFastVideoWithFFmpeg(payload) {
  if (!isFfmpegAvailable()) {
    throw new Error('FFmpeg binary chưa sẵn sàng trên server.');
  }

  const startedAt = Date.now();
  const {
    scenes = [],
    width = 1280,
    height = 720,
    voiceoverEnabled = true,
    ttsVoice = 'vi-VN-HoaiMyNeural',
    musicTrack = 'MODERN_TECH',
    musicVolume = 0.55,
    fileName = `claw3d-fast-${Date.now()}.mp4`,
  } = payload || {};

  if (!Array.isArray(scenes) || scenes.length === 0) {
    throw new Error('Thiếu danh sách cảnh (scenes) để render video.');
  }

  const encW = width % 2 === 0 ? width : width - 1;
  const encH = height % 2 === 0 ? height : height - 1;

  const jobDir = fs.mkdtempSync(path.join(os.tmpdir(), 'claw3d-vid-'));

  try {
    // 1. Write scene images + build concat manifest
    const concatLines = [];
    const sceneMeta = [];
    let cursorSec = 0;

    for (let i = 0; i < scenes.length; i++) {
      const sc = scenes[i];
      const dur = Math.max(1.5, Number(sc.durationSec) || 8);
      const dataUrl = String(sc.imageDataUrl || '');
      const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
      if (!match) {
        throw new Error(`Ảnh cảnh #${i + 1} không hợp lệ.`);
      }
      const ext = match[1] === 'png' ? 'png' : 'jpg';
      const imgFile = path.join(jobDir, `scene_${i}.${ext}`);
      fs.writeFileSync(imgFile, Buffer.from(match[2], 'base64'));

      const safePath = imgFile.replace(/\\/g, '/').replace(/'/g, "'\\''");
      concatLines.push(`file '${safePath}'`);
      concatLines.push(`duration ${dur.toFixed(3)}`);

      sceneMeta.push({
        index: i,
        imgFile,
        startSec: cursorSec,
        durSec: dur,
        spokenText: String(sc.spokenText || '').trim(),
      });
      cursorSec += dur;
    }

    // FFmpeg concat demuxer requires repeating the final file line
    const lastSafe = sceneMeta[sceneMeta.length - 1].imgFile.replace(/\\/g, '/').replace(/'/g, "'\\''");
    concatLines.push(`file '${lastSafe}'`);

    const concatFile = path.join(jobDir, 'concat.txt');
    fs.writeFileSync(concatFile, concatLines.join('\n'), 'utf-8');

    const totalDurationSec = cursorSec;

    // 2. Write stereo WAV background music loop (~20ms)
    const bgWavPath = path.join(jobDir, 'bg_loop.wav');
    writeSynthLoopWav(bgWavPath, musicTrack, 16, 22050);

    // 3. Generate ALL Vietnamese Neural TTS MP3 clips IN PARALLEL (Promise.all)
    const ttsClips = [];
    if (voiceoverEnabled) {
      const results = await Promise.all(
        sceneMeta.map(async (m) => {
          if (!m.spokenText) return null;
          try {
            const mp3Buf = await generateVietnameseTTSBuffer(m.spokenText, ttsVoice);
            if (!mp3Buf || mp3Buf.length < 256) return null;
            const ttsPath = path.join(jobDir, `tts_${m.index}.mp3`);
            fs.writeFileSync(ttsPath, mp3Buf);
            return {
              path: ttsPath,
              delayMs: Math.round((m.startSec + 0.15) * 1000),
              durSec: m.durSec,
            };
          } catch (err) {
            console.warn(`[VideoRenderer] TTS failed for scene #${m.index + 1}:`, err.message);
            return null;
          }
        })
      );
      for (const r of results) {
        if (r) ttsClips.push(r);
      }
    }

    // 4. Build ultra-fast FFmpeg arguments (single-pass H.264 ultrafast stillimage + mixed AAC audio)
    const safeOutName =
      fileName
        .replace(/[^a-zA-Z0-9._-]/g, '-')
        .replace(/\.(webm|mp4)$/i, '') +
      `-${Date.now().toString(36).slice(-4)}.mp4`;
    const outPath = path.join(RENDERED_VIDEOS_DIR, safeOutName);

    const args = [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatFile,
      '-stream_loop',
      '-1',
      '-i',
      bgWavPath,
    ];

    for (const clip of ttsClips) {
      args.push('-i', clip.path);
    }

    // Audio filter graph: BG music at 25% when TTS exists (or user volume when music-only) + TTS clips at 100%
    const bgVol =
      ttsClips.length > 0
        ? Math.max(0.16, Math.min(0.28, (Number(musicVolume) || 0.55) * 0.45))
        : Math.max(0.25, Math.min(0.8, Number(musicVolume) || 0.55));

    const filterParts = [`[1:a]volume=${bgVol.toFixed(2)},atrim=0:${totalDurationSec.toFixed(2)},asetpts=PTS-STARTPTS[bg]`];
    const mixLabels = ['[bg]'];

    ttsClips.forEach((clip, idx) => {
      const inputIndex = 2 + idx;
      const lbl = `t${idx}`;
      filterParts.push(
        `[${inputIndex}:a]volume=1.0,adelay=${clip.delayMs}|${clip.delayMs}[${lbl}]`
      );
      mixLabels.push(`[${lbl}]`);
    });

    if (mixLabels.length > 1) {
      filterParts.push(
        `${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:dropout_transition=2:normalize=0,alimiter=limit=0.95[aout]`
      );
    } else {
      filterParts.push(`[bg]anull[aout]`);
    }

    args.push(
      '-filter_complex',
      filterParts.join(';'),
      '-map',
      '0:v:0',
      '-map',
      '[aout]',
      '-vf',
      `scale=${encW}:${encH}:force_original_aspect_ratio=decrease,pad=${encW}:${encH}:(ow-iw)/2:(oh-ih)/2,format=yuv420p`,
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-tune',
      'stillimage',
      '-crf',
      '26',
      '-r',
      '24',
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
      outPath
    );

    await execFileAsync(ffmpegPath, args, {
      timeout: 120000,
      maxBuffer: 20 * 1024 * 1024,
      windowsHide: true,
    });

    const stat = fs.statSync(outPath);
    pruneOldVideos(15);

    const elapsedSec = Number(((Date.now() - startedAt) / 1000).toFixed(2));
    console.log(
      `[VideoRenderer FFmpeg] Rendered ${safeOutName} (${scenes.length} scenes, ${Math.round(totalDurationSec)}s, ${ttsClips.length} TTS clips) in ${elapsedSec}s (${Math.round(stat.size / 1024)} KB)`
    );

    return {
      ok: true,
      fileName: safeOutName,
      sizeBytes: stat.size,
      durationSec: totalDurationSec,
      elapsedSec,
      ttsCount: ttsClips.length,
      hasAudio: true,
      mimeType: 'video/mp4',
    };
  } finally {
    try {
      fs.rmSync(jobDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}
