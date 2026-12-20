import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { videoProConfig } from './videoProConfig.js';

const ALLOWED_VOICES = new Set([
  'vi-VN-HoaiMyNeural',
  'vi-VN-NamMinhNeural',
  'en-US-JennyNeural',
]);

// LRU cache (160 clips) so repeated meeting phrases, greetings & delegations play with 0ms latency
const ttsCache = new Map();
const MAX_CACHE = 160;

function sanitizeRate(rate) {
  const raw = String(rate || '').trim();
  if (/^[+-]?\d{1,2}%$/.test(raw)) return raw.startsWith('+') || raw.startsWith('-') ? raw : `+${raw}`;
  return '+0%';
}

function sanitizePitch(pitch) {
  const raw = String(pitch || '').trim();
  if (/^[+-]?\d{1,2}Hz$/i.test(raw)) {
    const clean = raw.replace(/hz$/i, 'Hz');
    return clean.startsWith('+') || clean.startsWith('-') ? clean : `+${clean}`;
  }
  return '+0Hz';
}

function splitIntoChunks(text, maxLen = 175) {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks = [];
  let current = '';

  for (const w of words) {
    if ((current + ' ' + w).trim().length <= maxLen) {
      current = (current + ' ' + w).trim();
    } else {
      if (current) chunks.push(current);
      current = w.slice(0, maxLen);
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function tryMsEdgeTts(cleanText, chosenVoice, rate, pitch) {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(chosenVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const prosody = {};
  if (rate && rate !== '+0%') prosody.rate = rate;
  if (pitch && pitch !== '+0Hz') prosody.pitch = pitch;

  const { audioStream } =
    Object.keys(prosody).length > 0 ? tts.toStream(cleanText, prosody) : tts.toStream(cleanText);
  const chunks = [];

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      try {
        tts.close();
      } catch {
        // ignore
      }
      reject(new Error('Edge TTS timeout'));
    }, 5000);

    audioStream.on('data', (chunk) => {
      if (chunk && chunk.length > 0) chunks.push(Buffer.from(chunk));
    });
    audioStream.on('end', () => {
      clearTimeout(timer);
      resolve();
    });
    audioStream.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });

  try {
    tts.close();
  } catch {
    // ignore
  }

  const buf = Buffer.concat(chunks);
  if (buf.length < 256) throw new Error('Empty Edge TTS output');
  return buf;
}

async function fetchVietnameseMp3Fallback(cleanText, lang = 'vi') {
  const pieces = splitIntoChunks(cleanText, 175);
  const buffers = [];

  for (const piece of pieces) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(
      lang
    )}&client=tw-ob&q=${encodeURIComponent(piece)}`;
    const resp = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Referer: 'https://translate.google.com/',
      },
    });
    if (!resp.ok) {
      throw new Error(`TTS HTTP ${resp.status}`);
    }
    const ab = await resp.arrayBuffer();
    if (ab.byteLength > 0) {
      buffers.push(Buffer.from(ab));
    }
  }

  const merged = Buffer.concat(buffers);
  if (merged.length < 256) {
    throw new Error('Không tạo được dữ liệu âm thanh MP3.');
  }
  return merged;
}

async function tryElevenLabsVoiceClone(cleanText) {
  const el = videoProConfig.getElevenLabsConfig();
  if (!el.enabled) return null;
  try {
    const resp = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(el.voiceId)}`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': el.apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          text: cleanText,
          model_id: 'eleven_multilingual_v2',
          voice_settings: { stability: 0.45, similarity_boost: 0.82 },
        }),
      }
    );
    if (!resp.ok) return null;
    const ab = await resp.arrayBuffer();
    const buf = Buffer.from(ab);
    return buf.length > 512 ? buf : null;
  } catch {
    return null;
  }
}

export async function generateVietnameseTTSBuffer(
  rawText,
  voice = 'vi-VN-HoaiMyNeural',
  options = {}
) {
  const cleanText = String(rawText || '')
    .replace(/[<>&]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 900);

  if (!cleanText) {
    throw new Error('Nội dung đọc TTS trống.');
  }

  const chosenVoice = ALLOWED_VOICES.has(voice) ? voice : 'vi-VN-HoaiMyNeural';
  const rate = sanitizeRate(options?.rate);
  const pitch = sanitizePitch(options?.pitch);
  const useClone = Boolean(options?.preferClonedVoice && videoProConfig.getElevenLabsConfig().enabled);
  const cacheKey = `${useClone ? 'CLONE' : chosenVoice}|${rate}|${pitch}::${cleanText}`;

  if (ttsCache.has(cacheKey)) {
    const hit = ttsCache.get(cacheKey);
    ttsCache.delete(cacheKey);
    ttsCache.set(cacheKey, hit);
    return hit;
  }

  let buffer = null;
  if (useClone) {
    buffer = await tryElevenLabsVoiceClone(cleanText);
  }
  if (!buffer) {
    try {
      buffer = await tryMsEdgeTts(cleanText, chosenVoice, rate, pitch);
    } catch {
      const lang = chosenVoice.startsWith('en-') ? 'en' : 'vi';
      buffer = await fetchVietnameseMp3Fallback(cleanText, lang);
    }
  }

  ttsCache.set(cacheKey, buffer);
  if (ttsCache.size > MAX_CACHE) {
    const oldestKey = ttsCache.keys().next().value;
    ttsCache.delete(oldestKey);
  }

  return buffer;
}
