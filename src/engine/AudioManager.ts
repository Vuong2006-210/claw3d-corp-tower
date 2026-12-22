import { TTS_API_URL } from '../config/api';
import { getCharacterIdentity, getCharacterVoiceProfile } from './CharacterVoiceProfiles';

export type VoiceMode = 'OFF' | 'FOCUS' | 'ALL';
export type SpeechPriority = 'URGENT' | 'MEETING' | 'AMBIENT';
export type SpeechSpeed = 0.9 | 1 | 1.15;

export interface ActiveSpeakerInfo {
  role: string;
  displayName: string;
  title: string;
  text: string;
  gender: 'male' | 'female';
  styleLabel: string;
  priority: SpeechPriority;
  queueLength: number;
  nextSpeaker?: { role: string; displayName: string } | null;
  paused: boolean;
  progress: number; // 0..1
  speed: SpeechSpeed;
}

export interface SpeechQueueItem {
  id: string;
  role: string;
  displayName?: string;
  title?: string;
  text: string;
  priority: SpeechPriority;
  pauseAfterMs?: number;
  onStart?: () => void;
  onEnd?: () => void;
}

const VOICE_MODE_STORAGE_KEY = 'claw3d_voice_mode_v1';
const VOICE_SPEED_STORAGE_KEY = 'claw3d_voice_speed_v1';

function readInitialVoiceMode(): VoiceMode {
  if (typeof window === 'undefined') return 'OFF';
  try {
    const saved = window.localStorage.getItem(VOICE_MODE_STORAGE_KEY);
    if (saved === 'OFF' || saved === 'FOCUS' || saved === 'ALL') return saved;
  } catch {
    // ignore
  }
  return 'OFF';
}

function readInitialSpeechSpeed(): SpeechSpeed {
  if (typeof window === 'undefined') return 1;
  try {
    const saved = Number(window.localStorage.getItem(VOICE_SPEED_STORAGE_KEY));
    if (saved === 0.9 || saved === 1 || saved === 1.15) return saved;
  } catch {
    // ignore
  }
  return 1;
}

/**
 * Spatial Web Audio API + Strict Single-Speaker Multi-Character Neural Voice Engine
 * - Mathematically guarantees ONLY ONE character speaks at any instant (monotonic sessionSeq + single-loop mutex)
 * - Waits until current character finishes completely + calm natural breathing pause before the next speaker begins
 * - 60-Agent Distinct Voice Profiles (NamMinh & HoaiMy + SSML rate/pitch), Prefetch, Pause/Resume & Auto-Ducking
 */
class AudioManager {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private voiceMode: VoiceMode = readInitialVoiceMode();
  private speechSpeed: SpeechSpeed = readInitialSpeechSpeed();
  private lofiEnabled = false;
  private lofiInterval: number | null = null;
  private lofiStep = 0;

  // 3D Ambient Soundscape nodes
  private noiseSource: AudioBufferSourceNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;
  private natureTimer: number | null = null;
  private currentLighting: 'DAY' | 'SUNSET' | 'NIGHT' = 'DAY';
  private currentWeather: 'SUNNY' | 'CLEAR' | 'RAIN' | 'NEON_NIGHT' = 'SUNNY';
  private duckedForSpeech = false;

  // Strict Single-Speaker Dialogue Queue State
  private currentAudioEl: HTMLAudioElement | null = null;
  private ttsCache = new Map<string, string>();
  private inFlightFetch = new Map<string, Promise<string | null>>();
  private queue: SpeechQueueItem[] = [];
  private sessionSeq = 0;
  private activeLoopSession = 0;
  private abortCurrentWait: (() => void) | null = null;
  private pauseTimer: number | null = null;
  private isPaused = false;
  private resumeResolver: (() => void) | null = null;
  private speakerListener: ((speaker: ActiveSpeakerInfo | null) => void) | null = null;
  private activeSpeaker: ActiveSpeakerInfo | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public setSpeakerListener(cb: ((speaker: ActiveSpeakerInfo | null) => void) | null) {
    this.speakerListener = cb;
  }

  private notifySpeaker(info: ActiveSpeakerInfo | null) {
    this.activeSpeaker = info;
    this.duckedForSpeech = Boolean(info && !info.paused);
    this.applyEnvironmentFilter();
    this.speakerListener?.(info);
  }

  private patchActiveSpeaker(patch: Partial<ActiveSpeakerInfo>) {
    if (!this.activeSpeaker) return;
    this.notifySpeaker({ ...this.activeSpeaker, ...patch });
  }

  public getActiveSpeaker(): ActiveSpeakerInfo | null {
    return this.activeSpeaker;
  }

  public isBusySpeaking(): boolean {
    return Boolean(this.activeSpeaker || this.queue.length > 0 || this.activeLoopSession !== 0);
  }

  public isMeetingSpeaking(): boolean {
    return (
      this.activeSpeaker?.priority === 'MEETING' ||
      this.queue.some((q) => q.priority === 'MEETING')
    );
  }

  public setSfxEnabled(on: boolean) {
    this.sfxEnabled = on;
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public getVoiceMode(): VoiceMode {
    return this.voiceMode;
  }

  public getSpeechSpeed(): SpeechSpeed {
    return this.speechSpeed;
  }

  public setSpeechSpeed(speed: SpeechSpeed) {
    this.speechSpeed = speed;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(VOICE_SPEED_STORAGE_KEY, String(speed));
      } catch {
        // ignore
      }
    }
    if (this.currentAudioEl) {
      try {
        this.currentAudioEl.playbackRate = speed;
      } catch {
        // ignore
      }
    }
    this.patchActiveSpeaker({ speed });
  }

  public setSpeechRate(rate: number) {
    const clamped = Math.max(0.75, Math.min(1.5, Number(rate) || 1));
    const snapped: SpeechSpeed = clamped <= 0.94 ? 0.9 : clamped >= 1.08 ? 1.15 : 1;
    this.speechSpeed = snapped;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(VOICE_SPEED_STORAGE_KEY, String(snapped));
      } catch {
        // ignore
      }
    }
    if (this.currentAudioEl) {
      try {
        this.currentAudioEl.playbackRate = clamped;
      } catch {
        // ignore
      }
    }
    this.patchActiveSpeaker({ speed: snapped });
  }

  public setVoiceMode(mode: VoiceMode) {
    this.voiceMode = mode;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(VOICE_MODE_STORAGE_KEY, mode);
      } catch {
        // ignore
      }
    }
    if (mode === 'OFF') {
      this.clearSpeechQueue();
    } else if (mode === 'FOCUS') {
      this.queue = this.queue.filter((item) => item.priority !== 'AMBIENT');
    }
  }

  public setVoiceEnabled(on: boolean) {
    this.setVoiceMode(on ? (this.voiceMode === 'OFF' ? 'FOCUS' : this.voiceMode) : 'OFF');
  }

  public isVoiceEnabled(): boolean {
    return this.voiceMode !== 'OFF';
  }

  public isLofiEnabled(): boolean {
    return this.lofiEnabled;
  }

  private stopCurrentAudioOnly() {
    if (this.pauseTimer !== null) {
      window.clearTimeout(this.pauseTimer);
      this.pauseTimer = null;
    }
    if (this.currentAudioEl) {
      const el = this.currentAudioEl;
      this.currentAudioEl = null;
      try {
        el.onended = null;
        el.onerror = null;
        el.ontimeupdate = null;
        el.pause();
        el.currentTime = 0;
        el.src = '';
      } catch {
        // ignore
      }
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  /**
   * Immediately halts all playback & invalidates any in-flight loop so zero old audio can leak.
   */
  public clearSpeechQueue() {
    this.sessionSeq += 1;
    this.activeLoopSession = 0;
    this.queue = [];
    this.isPaused = false;
    const resume = this.resumeResolver;
    this.resumeResolver = null;
    resume?.();
    this.stopCurrentAudioOnly();
    const abort = this.abortCurrentWait;
    this.abortCurrentWait = null;
    abort?.();
    this.notifySpeaker(null);
  }

  /**
   * Cleanly skips ONLY the current speaker — the single active pump loop advances to the next person!
   */
  public skipCurrentSpeech() {
    if (this.isPaused) {
      this.isPaused = false;
      const resume = this.resumeResolver;
      this.resumeResolver = null;
      resume?.();
    }
    this.stopCurrentAudioOnly();
    const abort = this.abortCurrentWait;
    this.abortCurrentWait = null;
    abort?.();
  }

  /**
   * Pauses or resumes the currently speaking character without losing the rest of the meeting/queue.
   */
  public togglePauseSpeech(): boolean {
    if (!this.activeSpeaker) return false;
    if (!this.isPaused) {
      this.isPaused = true;
      if (this.currentAudioEl) {
        try {
          this.currentAudioEl.pause();
        } catch {
          // ignore
        }
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.pause();
        } catch {
          // ignore
        }
      }
      this.patchActiveSpeaker({ paused: true });
      return true;
    } else {
      this.isPaused = false;
      if (this.currentAudioEl) {
        try {
          void this.currentAudioEl.play();
        } catch {
          // ignore
        }
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.resume();
        } catch {
          // ignore
        }
      }
      const resume = this.resumeResolver;
      this.resumeResolver = null;
      resume?.();
      this.patchActiveSpeaker({ paused: false });
      return false;
    }
  }

  // ==================== SFX ====================

  public playCashRegister() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const notes = [1046.5, 1318.5, 1567.98, 2093.0];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === notes.length - 1 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.065);

        gain.gain.setValueAtTime(0.0001, now + idx * 0.065);
        gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.065 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + 0.34);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.065);
        osc.stop(now + idx * 0.065 + 0.36);
      });
    } catch {
      // Ignore autoplay errors before user gesture
    }
  }

  public playAlert() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const start = now + i * 0.24;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(660, start);
        osc.frequency.linearRampToValueAtTime(440, start + 0.18);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.075, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.21);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.22);
      }
    } catch {
      // Ignore
    }
  }

  public playNotification() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } catch {
      // Ignore
    }
  }

  public playCelebration() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.07);
        gain.gain.setValueAtTime(0.0001, now + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.09, now + i * 0.07 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.75);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.78);
      });
    } catch {
      // Ignore
    }
  }

  // ==================== 3D AMBIENT SOUNDSCAPE ====================

  private startNoiseLayer() {
    const ctx = this.ensureContext();
    if (!ctx || this.noiseSource) return;

    try {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.14) * 0.45;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 0.7;

      const gain = ctx.createGain();
      gain.gain.value = 0.0001;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      this.noiseSource = src;
      this.noiseFilter = filter;
      this.noiseGain = gain;
      this.applyEnvironmentFilter();
    } catch {
      // ignore autoplay block
    }
  }

  private stopNoiseLayer() {
    if (this.noiseSource) {
      try {
        this.noiseSource.stop();
        this.noiseSource.disconnect();
      } catch {
        // ignore
      }
      this.noiseSource = null;
      this.noiseFilter = null;
      this.noiseGain = null;
    }
    if (this.natureTimer !== null) {
      window.clearInterval(this.natureTimer);
      this.natureTimer = null;
    }
  }

  private applyEnvironmentFilter() {
    if (!this.ctx || !this.noiseFilter || !this.noiseGain) return;
    const now = this.ctx.currentTime;
    const isRain = this.currentWeather === 'RAIN';
    const isNight = this.currentLighting === 'NIGHT' || this.currentWeather === 'NEON_NIGHT';
    const duckMul = this.duckedForSpeech ? 0.28 : 1.0;

    if (isRain) {
      this.noiseFilter.type = 'lowpass';
      this.noiseFilter.frequency.setTargetAtTime(1450, now, 0.4);
      this.noiseGain.gain.setTargetAtTime(0.055 * duckMul, now, 0.35);
    } else if (isNight) {
      this.noiseFilter.type = 'lowpass';
      this.noiseFilter.frequency.setTargetAtTime(420, now, 0.4);
      this.noiseGain.gain.setTargetAtTime(0.015 * duckMul, now, 0.35);
    } else {
      this.noiseFilter.type = 'bandpass';
      this.noiseFilter.frequency.setTargetAtTime(760, now, 0.4);
      this.noiseGain.gain.setTargetAtTime(0.02 * duckMul, now, 0.35);
    }
  }

  private playNatureAccent() {
    if (!this.lofiEnabled || this.duckedForSpeech) return;
    const ctx = this.ensureContext();
    if (!ctx || this.currentWeather === 'RAIN') return;

    try {
      const now = ctx.currentTime;
      const isNight = this.currentLighting === 'NIGHT' || this.currentWeather === 'NEON_NIGHT';

      if (isNight) {
        for (let i = 0; i < 3; i++) {
          const t0 = now + i * 0.14;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(3950, t0);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(0.007, t0 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(t0);
          osc.stop(t0 + 0.1);
        }
      } else {
        const base = 2400 + Math.random() * 700;
        for (let i = 0; i < 2; i++) {
          const t0 = now + i * 0.18;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(base, t0);
          osc.frequency.exponentialRampToValueAtTime(base * 1.28, t0 + 0.07);
          osc.frequency.exponentialRampToValueAtTime(base * 0.96, t0 + 0.13);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(0.011, t0 + 0.025);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(t0);
          osc.stop(t0 + 0.15);
        }
      }
    } catch {
      // ignore
    }
  }

  public syncEnvironmentSoundscape(
    lighting: 'DAY' | 'SUNSET' | 'NIGHT',
    weather: 'SUNNY' | 'CLEAR' | 'RAIN' | 'NEON_NIGHT'
  ) {
    this.currentLighting = lighting;
    this.currentWeather = weather;
    if (this.lofiEnabled) {
      if (!this.noiseSource) this.startNoiseLayer();
      this.applyEnvironmentFilter();
    }
  }

  public toggleAmbientLofi(force?: boolean): boolean {
    const next = force !== undefined ? force : !this.lofiEnabled;
    this.lofiEnabled = next;

    if (this.lofiInterval !== null) {
      window.clearInterval(this.lofiInterval);
      this.lofiInterval = null;
    }
    this.stopNoiseLayer();

    if (!next) return false;

    this.startNoiseLayer();
    this.natureTimer = window.setInterval(() => {
      if (Math.random() < 0.65) this.playNatureAccent();
    }, 6500);

    const playSoftChord = () => {
      if (!this.lofiEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const chords = [
        [174.61, 220.0, 261.63, 329.63],
        [164.81, 196.0, 246.94, 293.66],
        [146.83, 174.61, 220.0, 261.63],
        [130.81, 164.81, 196.0, 246.94],
      ];
      const freqs = chords[this.lofiStep % chords.length];
      this.lofiStep++;
      const peakGain = this.duckedForSpeech ? 0.004 : 0.015;

      try {
        const now = ctx.currentTime;
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now + idx * 0.04);

          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(750, now);

          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(peakGain, now + 0.5);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.7);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.04);
          osc.stop(now + 2.8);
        });
      } catch {
        // Ignore
      }
    };

    playSoftChord();
    this.lofiInterval = window.setInterval(playSoftChord, 3000);
    return true;
  }

  // ==================== STRICT SINGLE-SPEAKER DIALOGUE QUEUE ====================

  private cleanTextForSpeech(raw: string): string {
    return String(raw || '')
      .replace(/[#*_`~]/g, '')
      .replace(/@([A-Za-z0-9_]+)/g, '$1')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 280);
  }

  private prefetchTtsUrl(role: string, cleanText: string): Promise<string | null> {
    const profile = getCharacterVoiceProfile(role);
    const cacheKey = `${profile.voice}|${profile.rate}|${profile.pitch}::${cleanText}`;

    const cached = this.ttsCache.get(cacheKey);
    if (cached) return Promise.resolve(cached);

    const existing = this.inFlightFetch.get(cacheKey);
    if (existing) return existing;

    const req = fetch(TTS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: cleanText,
        voice: profile.voice,
        rate: profile.rate,
        pitch: profile.pitch,
      }),
    })
      .then(async (resp) => {
        if (!resp.ok) return null;
        const blob = await resp.blob();
        if (blob.size < 200) return null;
        const url = URL.createObjectURL(blob);
        this.ttsCache.set(cacheKey, url);
        if (this.ttsCache.size > 60) {
          const oldestKey = this.ttsCache.keys().next().value;
          if (oldestKey) {
            const oldUrl = this.ttsCache.get(oldestKey);
            if (oldUrl) URL.revokeObjectURL(oldUrl);
            this.ttsCache.delete(oldestKey);
          }
        }
        return url;
      })
      .catch(() => null)
      .finally(() => {
        this.inFlightFetch.delete(cacheKey);
      });

    this.inFlightFetch.set(cacheKey, req);
    return req;
  }

  private playWebSpeechFallback(role: string, cleanText: string, mySession: number): Promise<void> {
    return new Promise((resolve) => {
      if (this.sessionSeq !== mySession || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve();
        return;
      }
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        if (this.abortCurrentWait === done) this.abortCurrentWait = null;
        resolve();
      };
      this.abortCurrentWait = done;

      try {
        const profile = getCharacterVoiceProfile(role);
        const synth = window.speechSynthesis;
        synth.cancel();
        const utter = new SpeechSynthesisUtterance(cleanText);
        utter.lang = 'vi-VN';
        utter.rate = Math.min(1.4, Math.max(0.75, profile.webRate * this.speechSpeed));
        utter.pitch = profile.webPitch;
        const voices = synth.getVoices();
        const viVoice =
          voices.find((v) => v.lang.toLowerCase().startsWith('vi')) ??
          voices.find((v) => v.name.toLowerCase().includes('viet'));
        if (viVoice) utter.voice = viVoice;
        const guard = window.setTimeout(done, Math.max(3500, cleanText.length * 100));
        utter.onend = () => {
          window.clearTimeout(guard);
          done();
        };
        utter.onerror = () => {
          window.clearTimeout(guard);
          done();
        };
        synth.speak(utter);
      } catch {
        done();
      }
    });
  }

  private async playSingleItem(item: SpeechQueueItem, mySession: number): Promise<void> {
    if (this.sessionSeq !== mySession || this.getVoiceMode() === 'OFF') return;
    const clean = this.cleanTextForSpeech(item.text);
    if (!clean) return;

    const profile = getCharacterVoiceProfile(item.role);
    const identity = getCharacterIdentity(item.role);

    // Prefetch ONLY the very next speaker's audio while we prepare/play this turn
    const nextItem = this.queue[0];
    if (nextItem) {
      const nextClean = this.cleanTextForSpeech(nextItem.text);
      if (nextClean) void this.prefetchTtsUrl(nextItem.role, nextClean);
    }

    const url = await this.prefetchTtsUrl(item.role, clean);
    // Critical guard: if queue was cleared/replaced while fetching, abort silently!
    if (this.sessionSeq !== mySession || this.getVoiceMode() === 'OFF') return;

    // Wait if user paused between turns
    if (this.isPaused) {
      await new Promise<void>((res) => {
        this.resumeResolver = res;
      });
      if (this.sessionSeq !== mySession || this.getVoiceMode() === 'OFF') return;
    }

    // Hard mutex: kill any lingering audio before starting the new turn
    this.stopCurrentAudioOnly();

    const nextPeek = this.queue[0];
    const nextSpeaker = nextPeek
      ? {
          role: nextPeek.role,
          displayName: nextPeek.displayName || getCharacterIdentity(nextPeek.role).displayName,
        }
      : null;

    item.onStart?.();
    this.notifySpeaker({
      role: item.role,
      displayName: item.displayName || identity.displayName,
      title: item.title || identity.title,
      text: item.text,
      gender: profile.gender,
      styleLabel: profile.styleLabel,
      priority: item.priority,
      queueLength: this.queue.length,
      nextSpeaker,
      paused: false,
      progress: 0,
      speed: this.speechSpeed,
    });

    if (url) {
      await new Promise<void>((resolve) => {
        if (this.sessionSeq !== mySession) {
          resolve();
          return;
        }
        const audio = new Audio(url);
        audio.playbackRate = this.speechSpeed;
        this.currentAudioEl = audio;

        let settled = false;
        let lastProgressEmit = 0;

        const done = () => {
          if (settled) return;
          settled = true;
          if (this.abortCurrentWait === done) this.abortCurrentWait = null;
          if (this.currentAudioEl === audio) {
            audio.onended = null;
            audio.onerror = null;
            audio.ontimeupdate = null;
            this.currentAudioEl = null;
          }
          resolve();
        };

        this.abortCurrentWait = done;

        audio.ontimeupdate = () => {
          if (settled || this.sessionSeq !== mySession) return;
          const now = performance.now();
          if (now - lastProgressEmit < 140) return;
          lastProgressEmit = now;
          if (audio.duration && Number.isFinite(audio.duration) && audio.duration > 0) {
            this.patchActiveSpeaker({
              progress: Math.min(1, audio.currentTime / audio.duration),
              queueLength: this.queue.length,
            });
          }
        };

        audio.onended = () => {
          this.patchActiveSpeaker({ progress: 1 });
          done();
        };

        audio.onerror = () => {
          if (this.sessionSeq !== mySession) {
            done();
            return;
          }
          void this.playWebSpeechFallback(item.role, clean, mySession).finally(done);
        };

        audio.play().catch(() => {
          if (this.sessionSeq !== mySession) {
            done();
            return;
          }
          void this.playWebSpeechFallback(item.role, clean, mySession).finally(done);
        });
      });
    } else {
      await this.playWebSpeechFallback(item.role, clean, mySession);
    }

    if (this.sessionSeq === mySession) {
      item.onEnd?.();
    }
  }

  private async pumpQueue(mySession: number): Promise<void> {
    if (this.activeLoopSession === mySession) return;
    this.activeLoopSession = mySession;

    try {
      while (this.sessionSeq === mySession && this.queue.length > 0 && this.getVoiceMode() !== 'OFF') {
        const item = this.queue.shift()!;
        await this.playSingleItem(item, mySession);

        // Wait calmly after speaker finishes completely before the next person starts!
        if (this.sessionSeq === mySession && this.queue.length > 0 && this.getVoiceMode() !== 'OFF') {
          const gap = item.pauseAfterMs ?? 650;
          await new Promise<void>((resolve) => {
            let settled = false;
            const done = () => {
              if (settled) return;
              settled = true;
              if (this.pauseTimer !== null) {
                window.clearTimeout(this.pauseTimer);
                this.pauseTimer = null;
              }
              if (this.abortCurrentWait === done) this.abortCurrentWait = null;
              resolve();
            };
            this.abortCurrentWait = done;
            this.pauseTimer = window.setTimeout(done, gap);
          });
        }
      }
    } finally {
      if (this.activeLoopSession === mySession) {
        this.activeLoopSession = 0;
      }
      if (this.sessionSeq === mySession) {
        this.notifySpeaker(null);
      }
    }
  }

  private ensurePumpRunning() {
    if (this.activeLoopSession === this.sessionSeq && this.activeLoopSession !== 0) {
      // Refresh nextSpeaker preview on the active speaker banner if queue just grew
      const nextPeek = this.queue[0];
      this.patchActiveSpeaker({
        queueLength: this.queue.length,
        nextSpeaker: nextPeek
          ? {
              role: nextPeek.role,
              displayName: nextPeek.displayName || getCharacterIdentity(nextPeek.role).displayName,
            }
          : null,
      });
      return;
    }
    if (this.sessionSeq === 0) this.sessionSeq = 1;
    void this.pumpQueue(this.sessionSeq);
  }

  /**
   * Queues a single character line strictly one-at-a-time (NEVER talks over another speaker).
   */
  public enqueueSpeech(opts: {
    role: string;
    text: string;
    priority?: SpeechPriority;
    displayName?: string;
    title?: string;
    pauseAfterMs?: number;
    forceEnableFocus?: boolean;
    onStart?: () => void;
    onEnd?: () => void;
  }): boolean {
    if (typeof window === 'undefined') return false;
    const priority: SpeechPriority = opts.priority ?? 'AMBIENT';

    if (opts.forceEnableFocus && this.voiceMode === 'OFF') {
      this.setVoiceMode('FOCUS');
    }

    if (this.voiceMode === 'OFF') return false;
    if (this.voiceMode === 'FOCUS' && priority === 'AMBIENT') return false;

    // Never let background ambient chatter pile onto an active meeting or busy queue!
    if (priority === 'AMBIENT' && (this.isMeetingSpeaking() || this.queue.length >= 1)) {
      return false;
    }

    const clean = this.cleanTextForSpeech(opts.text);
    if (!clean) return false;

    const item: SpeechQueueItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: opts.role,
      displayName: opts.displayName,
      title: opts.title,
      text: opts.text,
      priority,
      pauseAfterMs: opts.pauseAfterMs ?? 650,
      onStart: opts.onStart,
      onEnd: opts.onEnd,
    };

    if (priority === 'URGENT' || priority === 'MEETING') {
      this.queue = this.queue.filter((q) => q.priority !== 'AMBIENT');
      // Prevent runaway queue if user clicks rapidly
      if (this.queue.length >= 12) return false;
      this.queue.push(item);
    } else {
      this.queue.push(item);
    }

    void this.prefetchTtsUrl(item.role, clean);
    this.ensurePumpRunning();
    return true;
  }

  /**
   * Queues a multi-speaker sequence strictly sequentially (Speaker 1 finishes -> pause -> Speaker 2).
   */
  public enqueueDialogueSequence(
    turns: Array<{
      role: string;
      text: string;
      pauseAfterMs?: number;
      onStart?: () => void;
      onEnd?: () => void;
    }>,
    priority: SpeechPriority = 'MEETING',
    clearPrevious = false
  ) {
    if (this.voiceMode === 'OFF') return;
    if (this.voiceMode === 'FOCUS' && priority === 'AMBIENT') return;
    if (priority === 'AMBIENT' && this.isBusySpeaking()) return;

    if (clearPrevious) {
      this.clearSpeechQueue();
    }
    turns.forEach((t, idx) => {
      this.enqueueSpeech({
        role: t.role,
        text: t.text,
        priority,
        pauseAfterMs: t.pauseAfterMs ?? (idx === turns.length - 1 ? 300 : 680),
        onStart: t.onStart,
        onEnd: t.onEnd,
      });
    });
  }

  /**
   * Backward-compatible helper (strictly queued — never cuts across an active speaker).
   */
  public speakVietnamese(text: string, role: string = '@Secretary', priority: SpeechPriority = 'URGENT') {
    this.enqueueSpeech({ role, text, priority });
  }
}

export const audioManager = new AudioManager();
