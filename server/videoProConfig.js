import fs from 'fs';
import { dataFilePath } from './dataDir.js';

const VIDEO_PRO_FILE = dataFilePath('claw3d_video_pro.json');

const DEFAULT_VIDEO_PRO = {
  lipSyncEnabled: false,
  falApiKey: '',
  voiceCloneEnabled: false,
  elevenLabsApiKey: '',
  elevenLabsVoiceId: '',
  autoDailyEnabled: false,
  scheduleTime: '09:00',
  targetPlatform: 'TikTok & YouTube Shorts',
  autoSendZaloApproval: true,
  lastRunAt: null,
  pendingApproval: null, // { jobId, fileName, videoUrl, title, caption, status: 'PENDING'|'APPROVED', createdAt }
  updatedAt: null,
};

function maskSecret(val) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 8) return '••••••••';
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
}

function loadVideoPro() {
  try {
    if (fs.existsSync(VIDEO_PRO_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(VIDEO_PRO_FILE, 'utf-8'));
      return { ...DEFAULT_VIDEO_PRO, ...(parsed || {}) };
    }
  } catch {
    // fallback
  }
  return { ...DEFAULT_VIDEO_PRO };
}

class VideoProConfigManager {
  constructor() {
    this.config = loadVideoPro();
  }

  _save() {
    try {
      this.config.updatedAt = new Date().toISOString();
      fs.writeFileSync(VIDEO_PRO_FILE, JSON.stringify(this.config, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[VideoProConfig] Save failed:', err.message);
    }
  }

  getFalKey() {
    if (!this.config.lipSyncEnabled && !process.env.FAL_KEY && !process.env.FAL_API_KEY) return '';
    return String(this.config.falApiKey || process.env.FAL_KEY || process.env.FAL_API_KEY || '').trim();
  }

  getElevenLabsConfig() {
    const apiKey = String(this.config.elevenLabsApiKey || process.env.ELEVENLABS_API_KEY || '').trim();
    const voiceId = String(this.config.elevenLabsVoiceId || process.env.ELEVENLABS_VOICE_ID || '').trim();
    const enabled = Boolean(this.config.voiceCloneEnabled && apiKey && voiceId);
    return { enabled, apiKey, voiceId };
  }

  getPublicStatus() {
    const effectiveFal = this.getFalKey();
    const el = this.getElevenLabsConfig();
    return {
      ok: true,
      lipSyncEnabled: Boolean(this.config.lipSyncEnabled),
      lipSyncReady: Boolean(effectiveFal),
      falKeyPreview: maskSecret(this.config.falApiKey || process.env.FAL_KEY || ''),
      voiceCloneEnabled: Boolean(this.config.voiceCloneEnabled),
      voiceCloneReady: el.enabled,
      elevenLabsKeyPreview: maskSecret(this.config.elevenLabsApiKey || process.env.ELEVENLABS_API_KEY || ''),
      elevenLabsVoiceId: this.config.elevenLabsVoiceId || '',
      autoDailyEnabled: Boolean(this.config.autoDailyEnabled),
      scheduleTime: this.config.scheduleTime || '09:00',
      targetPlatform: this.config.targetPlatform || 'TikTok & YouTube Shorts',
      autoSendZaloApproval: Boolean(this.config.autoSendZaloApproval),
      lastRunAt: this.config.lastRunAt,
      pendingApproval: this.config.pendingApproval || null,
      updatedAt: this.config.updatedAt,
    };
  }

  updateConfig(patch = {}) {
    if (typeof patch.lipSyncEnabled === 'boolean') this.config.lipSyncEnabled = patch.lipSyncEnabled;
    if (typeof patch.falApiKey === 'string' && patch.falApiKey.trim() && !patch.falApiKey.includes('••••')) {
      this.config.falApiKey = patch.falApiKey.trim();
      if (patch.lipSyncEnabled === undefined) this.config.lipSyncEnabled = true;
    }
    if (patch.clearFalKey) {
      this.config.falApiKey = '';
      this.config.lipSyncEnabled = false;
    }

    if (typeof patch.voiceCloneEnabled === 'boolean') this.config.voiceCloneEnabled = patch.voiceCloneEnabled;
    if (
      typeof patch.elevenLabsApiKey === 'string' &&
      patch.elevenLabsApiKey.trim() &&
      !patch.elevenLabsApiKey.includes('••••')
    ) {
      this.config.elevenLabsApiKey = patch.elevenLabsApiKey.trim();
    }
    if (typeof patch.elevenLabsVoiceId === 'string') {
      this.config.elevenLabsVoiceId = patch.elevenLabsVoiceId.trim().slice(0, 64);
    }
    if (patch.clearElevenLabs) {
      this.config.elevenLabsApiKey = '';
      this.config.elevenLabsVoiceId = '';
      this.config.voiceCloneEnabled = false;
    }

    if (typeof patch.autoDailyEnabled === 'boolean') this.config.autoDailyEnabled = patch.autoDailyEnabled;
    if (typeof patch.scheduleTime === 'string' && /^\d{2}:\d{2}$/.test(patch.scheduleTime.trim())) {
      this.config.scheduleTime = patch.scheduleTime.trim();
    }
    if (typeof patch.targetPlatform === 'string' && patch.targetPlatform.trim()) {
      this.config.targetPlatform = patch.targetPlatform.trim().slice(0, 60);
    }
    if (typeof patch.autoSendZaloApproval === 'boolean') {
      this.config.autoSendZaloApproval = patch.autoSendZaloApproval;
    }

    this._save();
    return this.getPublicStatus();
  }

  setPendingApproval(entry) {
    this.config.lastRunAt = new Date().toISOString();
    this.config.pendingApproval = entry;
    this._save();
    return this.getPublicStatus();
  }

  approvePending(note = '') {
    if (!this.config.pendingApproval) {
      return { ok: false, error: 'Chưa có video tự động nào đang chờ duyệt.' };
    }
    this.config.pendingApproval = {
      ...this.config.pendingApproval,
      status: 'APPROVED',
      approvedAt: new Date().toISOString(),
      note: String(note || '').trim(),
    };
    this._save();
    return this.getPublicStatus();
  }
}

export const videoProConfig = new VideoProConfigManager();
