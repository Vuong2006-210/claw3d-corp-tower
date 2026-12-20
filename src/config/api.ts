const envBackend =
  typeof import.meta !== 'undefined'
    ? (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_BACKEND_URL
    : undefined;

const autoCloudOrigin =
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
    ? window.location.origin
    : 'http://localhost:4000';

const rawOrigin = envBackend || autoCloudOrigin;

export const BACKEND_ORIGIN = rawOrigin.replace(/\/+$/, '');
export const BACKEND_WS_URL = BACKEND_ORIGIN.replace(/^http/i, 'ws');
export const AI_VIDEO_API_BASE = `${BACKEND_ORIGIN}/api/ai-video`;
export const ZALO_API_BASE = `${BACKEND_ORIGIN}/api/zalo`;
export const ZALO_BOT_API_BASE = `${BACKEND_ORIGIN}/api/zalo-bot`;
export const TTS_API_URL = `${BACKEND_ORIGIN}/api/tts/generate`;

export function toAbsoluteBackendUrl(urlOrPath?: string | null, fileName?: string | null): string {
  if (urlOrPath && /^https?:\/\//i.test(urlOrPath)) {
    try {
      const parsed = new URL(urlOrPath);
      const isLocalTarget = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
      const isCloudPage =
        typeof window !== 'undefined' &&
        window.location.hostname !== 'localhost' &&
        window.location.hostname !== '127.0.0.1';
      if (isLocalTarget && isCloudPage) {
        return `${BACKEND_ORIGIN}${parsed.pathname}${parsed.search}`;
      }
      if (
        typeof window !== 'undefined' &&
        window.location.protocol === 'https:' &&
        parsed.protocol === 'http:' &&
        parsed.host === window.location.host
      ) {
        return `https://${parsed.host}${parsed.pathname}${parsed.search}`;
      }
    } catch {
      // fall through
    }
    return urlOrPath;
  }
  if (urlOrPath && urlOrPath.startsWith('/')) return `${BACKEND_ORIGIN}${urlOrPath}`;
  if (fileName) return `${BACKEND_ORIGIN}/outputs/${encodeURIComponent(fileName)}`;
  return '';
}

export function toForcedDownloadUrl(fileName?: string | null, fallbackUrl?: string | null): string {
  if (fileName) {
    return `${AI_VIDEO_API_BASE}/download/${encodeURIComponent(fileName)}`;
  }
  if (fallbackUrl) {
    const cleanName = fallbackUrl.split('/').pop()?.split('?')[0];
    if (cleanName) {
      return `${AI_VIDEO_API_BASE}/download/${encodeURIComponent(decodeURIComponent(cleanName))}`;
    }
  }
  return '';
}
