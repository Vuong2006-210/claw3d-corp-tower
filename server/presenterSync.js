import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import axios from 'axios';
import { videoProConfig } from './videoProConfig.js';

const execFileAsync = promisify(execFile);

/**
 * Saves an inline dataUrl (uploaded product photo or ad-hoc presenter photo) into the job directory.
 */
export function saveDataUrlImageToJob(jobDir, dataUrl, baseName) {
  try {
    const raw = String(dataUrl || '');
    const match = raw.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
    if (!match) return null;
    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length < 256) return null;
    const outPath = path.join(jobDir, `${baseName}.${ext}`);
    fs.writeFileSync(outPath, buf);
    return outPath;
  } catch {
    return null;
  }
}

/**
 * Tier 1 (Optional Pro): Real AI Lip-Sync Talking-Head Video via Fal.ai SadTalker
 * Activated automatically when FAL_KEY is set; safely returns null otherwise (0ms overhead).
 */
export async function tryGenerateLipSyncClip({ jobDir, sceneIndex, presenterPath, audioPath }) {
  const falKey = videoProConfig.getFalKey();
  if (!falKey || !presenterPath || !audioPath) return null;
  if (!fs.existsSync(presenterPath) || !fs.existsSync(audioPath)) return null;

  try {
    const imgExt = path.extname(presenterPath).toLowerCase() === '.png' ? 'png' : 'jpeg';
    const imgDataUrl = `data:image/${imgExt};base64,${fs.readFileSync(presenterPath).toString('base64')}`;
    const audioDataUrl = `data:audio/mpeg;base64,${fs.readFileSync(audioPath).toString('base64')}`;

    const resp = await axios.post(
      'https://fal.run/fal-ai/sadtalker',
      {
        source_image_url: imgDataUrl,
        driven_audio_url: audioDataUrl,
        preprocess: 'crop',
        still_mode: false,
        expression_scale: 1.15,
      },
      {
        headers: {
          Authorization: `Key ${falKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 90000,
      }
    );

    const videoUrl = resp.data?.video?.url;
    if (!videoUrl) return null;
    const dl = await axios.get(videoUrl, { responseType: 'arraybuffer', timeout: 30000 });
    if (!dl.data || dl.data.byteLength < 20_000) return null;

    const clipPath = path.join(jobDir, `lipsync_${sceneIndex}.mp4`);
    fs.writeFileSync(clipPath, Buffer.from(dl.data));
    return { clipPath, provider: 'fal-sadtalker' };
  } catch (err) {
    console.warn(`[PresenterSync] Tier-1 Lip-Sync fallback for scene ${sceneIndex}:`, err.message);
    return null;
  }
}

/**
 * Builds a 5-bar animated Voice Equalizer filter snippet using timeline `enable` expressions.
 * 100% compatible across FFmpeg 4.x, 5.x (Debian Bookworm), 6.x, 7.x, 8.x, and 9.x!
 */
function buildVoiceEqualizerBoxes(baseX, baseY, barW = 7, gap = 5, maxH = 26) {
  const specs = [
    { hLow: Math.round(maxH * 0.35), hHigh: Math.round(maxH * 0.85), freq: 8.5, phase: 0.2, color: '0x22d3ee@0.95' },
    { hLow: Math.round(maxH * 0.45), hHigh: maxH, freq: 11.2, phase: 1.4, color: '0x34d399@0.95' },
    { hLow: Math.round(maxH * 0.30), hHigh: Math.round(maxH * 0.92), freq: 9.7, phase: 2.6, color: '0x38bdf8@0.95' },
    { hLow: Math.round(maxH * 0.40), hHigh: maxH, freq: 12.4, phase: 0.9, color: '0x34d399@0.95' },
    { hLow: Math.round(maxH * 0.28), hHigh: Math.round(maxH * 0.78), freq: 7.9, phase: 2.0, color: '0x22d3ee@0.95' },
  ];
  const parts = [];
  specs.forEach((b, idx) => {
    const x = baseX + idx * (barW + gap);
    // Base bar always visible (smooth voice floor)
    parts.push(`drawbox=x=${x}:y=${baseY - b.hLow}:w=${barW}:h=${b.hLow}:color=${b.color}:t=fill`);
    // Animated voice peak segment toggled smoothly with speech cadence
    parts.push(
      `drawbox=x=${x}:y=${baseY - b.hHigh}:w=${barW}:h=${b.hHigh}:color=${b.color}:t=fill:enable='gt(sin(t*${b.freq}+${b.phase}),-0.15)'`
    );
  });
  return parts.join(',');
}

/**
 * Tier 2 (100% Free Built-in FFmpeg): Renders an exact-duration Talking Presenter composite clip.
 * Supports 3 professional commercial layouts:
 * - PRESENTER_FULL (A-Roll: Presenter speaks full-screen with upper-face framing + breathing zoom + 5-bar voice equalizer)
 * - PRODUCT_PIP (B-Roll: Product/Scene full-screen with smooth camera pan + framed Presenter PiP + voice equalizer)
 * - SPLIT_STAGE (Split-Screen: Top Product Showcase + Bottom Talking Presenter with glowing cyan divider + voice equalizer)
 */
export async function renderPresenterCompositeClip({
  ffmpegBin,
  jobDir,
  sceneIndex,
  shotType = 'PRODUCT_PIP',
  presenterPath,
  bgImagePath,
  durationSec,
  width,
  height,
  fps = 30,
  cameraMotion = 'push-in',
}) {
  if (!ffmpegBin || !presenterPath || !fs.existsSync(presenterPath)) return null;
  const outPath = path.join(jobDir, `mc_scene_${sceneIndex}.mp4`);
  const frames = Math.max(30, Math.round(durationSec * fps));
  const safeBg = bgImagePath && fs.existsSync(bgImagePath) ? bgImagePath : presenterPath;

  const topBandH = Math.round(height * 0.14);
  const botBandH = Math.round(height * 0.25);

  const buildArgsForMode = (withEqualizer) => {
    if (shotType === 'PRESENTER_FULL') {
      const waveBaseY = height - botBandH - 14;
      const eq = withEqualizer ? `,${buildVoiceEqualizerBoxes(36, waveBaseY, 8, 6, 30)}` : '';
      const filter = [
        `[0:v]scale=${width}:${height}:force_original_aspect_ratio=increase:out_range=tv,crop=${width}:${height}:(iw-${width})/2:(ih-${height})*0.18,setsar=1,format=yuv420p,` +
          `zoompan=z='1.02+0.045*sin(1.6*3.1415*on/${frames})+0.03*on/${frames}':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*0.22':d=${frames}:s=${width}x${height}:fps=${fps},` +
          `drawbox=x=0:y=0:w=iw:h=${topBandH}:color=0x050914@0.38:t=fill,` +
          `drawbox=x=0:y=ih-${botBandH}:w=iw:h=${botBandH}:color=0x050914@0.56:t=fill${eq},` +
          `format=yuv420p[vout]`,
      ].join(';');

      return [
        '-y',
        '-v',
        'error',
        '-i',
        presenterPath,
        '-filter_complex',
        filter,
        '-map',
        '[vout]',
        '-t',
        durationSec.toFixed(3),
        '-r',
        String(fps),
        '-c:v',
        'libx264',
        '-profile:v',
        'main',
        '-level',
        '4.0',
        '-preset',
        'ultrafast',
        '-crf',
        '22',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        outPath,
      ];
    }

    if (shotType === 'SPLIT_STAGE') {
      const topH = Math.round((height * 0.52) / 2) * 2;
      const botH = height - topH;
      const eq = withEqualizer ? `,${buildVoiceEqualizerBoxes(32, topH + 44, 7, 5, 24)}` : '';

      const filter = [
        `[0:v]scale=${width}:${topH}:force_original_aspect_ratio=increase:out_range=tv,crop=${width}:${topH},setsar=1,format=yuv420p,` +
          `zoompan=z='min(zoom+0.0009,1.14)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${topH}:fps=${fps}[topv]`,
        `[1:v]scale=${width}:${botH}:force_original_aspect_ratio=increase:out_range=tv,crop=${width}:${botH}:(iw-${width})/2:(ih-${botH})*0.18,setsar=1,format=yuv420p,` +
          `zoompan=z='1.02+0.035*sin(1.5*3.1415*on/${frames})':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*0.22':d=${frames}:s=${width}x${botH}:fps=${fps}[botv]`,
        `[topv][botv]vstack=inputs=2,` +
          `drawbox=x=0:y=${topH - 3}:w=iw:h=6:color=0x22d3ee@0.95:t=fill,` +
          `drawbox=x=0:y=ih-${Math.round(height * 0.22)}:w=iw:h=${Math.round(height * 0.22)}:color=0x050914@0.54:t=fill${eq},` +
          `format=yuv420p[vout]`,
      ].join(';');

      return [
        '-y',
        '-v',
        'error',
        '-i',
        safeBg,
        '-i',
        presenterPath,
        '-filter_complex',
        filter,
        '-map',
        '[vout]',
        '-t',
        durationSec.toFixed(3),
        '-r',
        String(fps),
        '-c:v',
        'libx264',
        '-profile:v',
        'main',
        '-level',
        '4.0',
        '-preset',
        'ultrafast',
        '-crf',
        '22',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        outPath,
      ];
    }

    // PRODUCT_PIP: Full-screen Product/B-Roll motion + Framed Talking MC Picture-in-Picture + 5-bar voice equalizer
    const pipW = Math.round((width * (width >= height ? 0.22 : 0.31)) / 2) * 2;
    const pipH = Math.round((pipW * 1.22) / 2) * 2;
    const padBorder = 6;
    const pipX = 28;
    const pipY = height >= width ? Math.round(height * 0.145) : Math.round(height - pipH - 42);
    const eq = withEqualizer
      ? `,${buildVoiceEqualizerBoxes(pipX + 8, pipY + pipH + padBorder * 2 + 26, 7, 5, 20)}`
      : '';

    const bgZp =
      cameraMotion === 'pan-right'
        ? `zoompan=z='1.12':x='(iw-iw/zoom)*(0.08+0.84*on/${frames})':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`
        : `zoompan=z='min(zoom+0.0009,1.15)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`;

    const filter = [
      `[0:v]scale=${width}:${height}:force_original_aspect_ratio=increase:out_range=tv,crop=${width}:${height},setsar=1,format=yuv420p,${bgZp},` +
        `drawbox=x=0:y=0:w=iw:h=${topBandH}:color=0x050914@0.40:t=fill,` +
        `drawbox=x=0:y=ih-${botBandH}:w=iw:h=${botBandH}:color=0x050914@0.58:t=fill[bgv]`,
      `[1:v]scale=${pipW}:${pipH}:force_original_aspect_ratio=increase:out_range=tv,crop=${pipW}:${pipH}:(iw-${pipW})/2:(ih-${pipH})*0.18,setsar=1,format=yuv420p,` +
        `zoompan=z='1.03+0.03*sin(2*3.1415*on/${frames})':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*0.20':d=${frames}:s=${pipW}x${pipH}:fps=${fps},` +
        `pad=w=${pipW + padBorder * 2}:h=${pipH + padBorder * 2}:x=${padBorder}:y=${padBorder}:color=0x22d3ee[pipv]`,
      `[bgv][pipv]overlay=x=${pipX}:y=${pipY}:shortest=1${eq},format=yuv420p[vout]`,
    ].join(';');

    return [
      '-y',
      '-v',
      'error',
      '-i',
      safeBg,
      '-i',
      presenterPath,
      '-filter_complex',
      filter,
      '-map',
      '[vout]',
      '-t',
      durationSec.toFixed(3),
      '-r',
      String(fps),
      '-c:v',
      'libx264',
      '-profile:v',
      'main',
      '-level',
      '4.0',
      '-preset',
      'ultrafast',
      '-crf',
      '22',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      outPath,
    ];
  };

  for (const withEq of [true, false]) {
    try {
      await execFileAsync(ffmpegBin, buildArgsForMode(withEq), { cwd: jobDir, timeout: 65000, windowsHide: true });
      if (fs.existsSync(outPath) && fs.statSync(outPath).size > 10_000) {
        return { clipPath: outPath, provider: `ffmpeg-${shotType.toLowerCase()}` };
      }
    } catch (err) {
      console.warn(
        `[PresenterSync] Composite ${withEq ? 'with-EQ' : 'plain'} failed for scene ${sceneIndex} (${shotType}):`,
        err?.stderr || err.message
      );
    }
  }
  return null;
}
