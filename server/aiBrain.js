import fs from 'fs';
import { dataFilePath } from './dataDir.js';
import { knowledgeBase } from './knowledgeBase.js';

const AI_CONFIG_FILE = dataFilePath('claw3d_ai_config.json');

const VALID_PROVIDERS = new Set([
  'AUTO',
  'GEMINI',
  'OPENAI',
  'GROQ',
  'OPENROUTER',
  'OLLAMA',
  'OFFLINE',
]);

const DEFAULT_MODELS = {
  GEMINI: 'gemini-3.1-flash-lite',
  OPENAI: 'gpt-4o-mini',
  GROQ: 'llama-3.3-70b-versatile',
  OPENROUTER: 'google/gemini-2.0-flash-001',
  OLLAMA: 'llama3.2',
};

export const GEMINI_MODEL_CASCADE = [
  'gemini-3.1-flash-lite',
  'gemini-3-flash-preview',
  'gemini-flash-lite-latest',
  'gemini-3.1-pro-preview',
];

function extractGeminiText(data) {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .filter((p) => typeof p?.text === 'string' && !p.thought)
    .map((p) => p.text)
    .join('')
    .trim();
}

function isGeminiKeyFormat(key) {
  return key.startsWith('AIza') || key.startsWith('AQ.');
}

const DEFAULT_CONFIG = {
  provider: 'AUTO',
  model: '',
  baseUrl: 'http://127.0.0.1:11434/v1',
  apiKey: '',
  autoVoiceReply: true,
  updatedAt: null,
};

function loadConfig() {
  try {
    if (fs.existsSync(AI_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(AI_CONFIG_FILE, 'utf-8'));
      return {
        ...DEFAULT_CONFIG,
        ...parsed,
        provider: VALID_PROVIDERS.has(parsed?.provider) ? parsed.provider : 'AUTO',
      };
    }
  } catch {
    // fallback to defaults
  }
  return { ...DEFAULT_CONFIG };
}

function maskKey(key) {
  const k = String(key || '').trim();
  if (!k) return '';
  if (k.length <= 8) return '••••••••';
  return `${k.slice(0, 4)}••••${k.slice(-4)}`;
}

async function callGemini({ apiKey, model, systemInstruction, userPrompt }) {
  const cleanModel = model && !/gemini-2\.(0|5)/i.test(model) ? model : '';
  const candidates = cleanModel
    ? [cleanModel, ...GEMINI_MODEL_CASCADE.filter((m) => m !== cleanModel)]
    : GEMINI_MODEL_CASCADE;

  let lastErr = '';
  for (const m of candidates) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        m
      )}:generateContent`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        signal: AbortSignal.timeout(16000),
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemInstruction}\n\nChỉ đạo / Câu hỏi từ Chủ tịch: ${userPrompt}` }],
            },
          ],
          generationConfig: { temperature: 0.65, maxOutputTokens: 1024 },
        }),
      });
      if (!res.ok) {
        const errTxt = await res.text().catch(() => '');
        lastErr = `Gemini ${m} HTTP ${res.status}${errTxt ? `: ${errTxt.slice(0, 80)}` : ''}`;
        continue;
      }
      const data = await res.json();
      const text = extractGeminiText(data);
      if (text) {
        return { reply: text, providerUsed: 'GEMINI', modelUsed: m, tier: 'CLOUD_KEY' };
      }
      lastErr = `Gemini ${m} trả về rỗng`;
    } catch (err) {
      lastErr = err?.message || `Gemini ${m} error`;
    }
  }
  throw new Error(lastErr || 'Gemini không phản hồi');
}

async function callOpenAICompatible({ endpoint, apiKey, model, providerName, systemInstruction, userPrompt, extraHeaders = {} }) {
  const headers = {
    'Content-Type': 'application/json',
    ...extraHeaders,
  };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify({
      model,
      temperature: 0.65,
      max_tokens: 360,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  if (!res.ok) {
    const errTxt = await res.text().catch(() => '');
    throw new Error(`${providerName} HTTP ${res.status}${errTxt ? `: ${errTxt.slice(0, 90)}` : ''}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text || !text.trim()) throw new Error(`${providerName} trả về rỗng`);
  return {
    reply: text.trim(),
    providerUsed: providerName,
    modelUsed: model,
    tier: providerName === 'OLLAMA' ? 'LOCAL_AI' : 'CLOUD_KEY',
  };
}

class AIBrainManager {
  constructor() {
    this.config = loadConfig();
    this.stats = {
      totalQueries: 0,
      lastProviderUsed: null,
      lastModelUsed: null,
      lastLatencyMs: null,
      lastConnectedAt: new Date().toISOString(),
      lastFreeCloudAt: 0,
    };
  }

  _save() {
    try {
      this.config.updatedAt = new Date().toISOString();
      fs.writeFileSync(AI_CONFIG_FILE, JSON.stringify(this.config, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[AIBrain] Failed saving claw3d_ai_config.json:', err.message);
    }
  }

  resolveKeys(overrideKey = '', overrideProvider = '') {
    const savedKey = String(this.config.apiKey || '').trim();
    const chosen = String(overrideProvider || this.config.provider || 'AUTO').toUpperCase();
    const directKey = String(overrideKey || '').trim() || savedKey;

    const geminiKey =
      (chosen === 'GEMINI' || chosen === 'AUTO' ? (isGeminiKeyFormat(directKey) ? directKey : '') : '') ||
      (chosen === 'GEMINI' ? directKey : '') ||
      String(process.env.GEMINI_API_KEY || '').trim();

    const groqKey =
      (chosen === 'GROQ' || chosen === 'AUTO' ? (directKey.startsWith('gsk_') ? directKey : '') : '') ||
      (chosen === 'GROQ' ? directKey : '') ||
      String(process.env.GROQ_API_KEY || '').trim();

    const openrouterKey =
      (chosen === 'OPENROUTER' || chosen === 'AUTO' ? (directKey.startsWith('sk-or-') ? directKey : '') : '') ||
      (chosen === 'OPENROUTER' ? directKey : '') ||
      String(process.env.OPENROUTER_API_KEY || '').trim();

    const openaiKey =
      (chosen === 'OPENAI' || chosen === 'AUTO'
        ? directKey.startsWith('sk-') && !directKey.startsWith('sk-or-')
          ? directKey
          : ''
        : '') ||
      (chosen === 'OPENAI' ? directKey : '') ||
      String(process.env.OPENAI_API_KEY || '').trim();

    return { geminiKey, openaiKey, groqKey, openrouterKey, directKey };
  }

  getStatus() {
    const keys = this.resolveKeys();
    const activeAutoEngine = keys.geminiKey
      ? { id: 'GEMINI', label: 'Google Gemini 3 Flash (Auto-Connected)', tier: 'CLOUD_KEY' }
      : keys.groqKey
      ? { id: 'GROQ', label: 'Groq Llama 3.3 70B', tier: 'CLOUD_KEY' }
      : keys.openaiKey
      ? { id: 'OPENAI', label: 'OpenAI GPT-4o-mini', tier: 'CLOUD_KEY' }
      : keys.openrouterKey
      ? { id: 'OPENROUTER', label: 'OpenRouter AI', tier: 'CLOUD_KEY' }
      : { id: 'AUTO_CLOUD', label: 'CLAW3D Auto-AI Engine (Zero-Key)', tier: 'SMART_ENGINE' };

    return {
      ok: true,
      autoConnected: this.config.provider !== 'OFFLINE',
      provider: this.config.provider,
      model: this.config.model || '',
      baseUrl: this.config.baseUrl || DEFAULT_CONFIG.baseUrl,
      autoVoiceReply: Boolean(this.config.autoVoiceReply),
      hasSavedKey: Boolean(this.config.apiKey),
      keyPreview: maskKey(this.config.apiKey),
      activeEngine: this.config.provider === 'OFFLINE'
        ? { id: 'OFFLINE', label: 'Offline Thông Minh', tier: 'SMART_ENGINE' }
        : this.config.provider === 'AUTO'
        ? activeAutoEngine
        : {
            id: this.config.provider,
            label: `${this.config.provider} (${this.config.model || DEFAULT_MODELS[this.config.provider] || 'auto'})`,
            tier: this.config.provider === 'OLLAMA' ? 'LOCAL_AI' : 'CLOUD_KEY',
          },
      detected: {
        gemini: Boolean(keys.geminiKey),
        openai: Boolean(keys.openaiKey),
        groq: Boolean(keys.groqKey),
        openrouter: Boolean(keys.openrouterKey),
        smartEngine: true,
      },
      stats: {
        totalQueries: this.stats.totalQueries,
        lastProviderUsed: this.stats.lastProviderUsed || activeAutoEngine.id,
        lastModelUsed: this.stats.lastModelUsed || activeAutoEngine.label,
        lastLatencyMs: this.stats.lastLatencyMs,
        lastConnectedAt: this.stats.lastConnectedAt,
      },
    };
  }

  updateConfig(patch = {}) {
    if (patch.provider && VALID_PROVIDERS.has(String(patch.provider).toUpperCase())) {
      this.config.provider = String(patch.provider).toUpperCase();
    }
    if (typeof patch.model === 'string') {
      this.config.model = patch.model.trim().slice(0, 80);
    }
    if (typeof patch.baseUrl === 'string' && patch.baseUrl.trim()) {
      this.config.baseUrl = patch.baseUrl.trim().replace(/\/+$/, '');
    }
    if (typeof patch.apiKey === 'string') {
      const k = patch.apiKey.trim();
      // Only overwrite saved key if user passed a new key or explicitly cleared it
      if (k || patch.clearKey) {
        this.config.apiKey = k;
      }
    }
    if (typeof patch.autoVoiceReply === 'boolean') {
      this.config.autoVoiceReply = patch.autoVoiceReply;
    }
    this.stats.lastConnectedAt = new Date().toISOString();
    this._save();
    return this.getStatus();
  }

  async _tryFreeCloud(systemInstruction, userPrompt) {
    // Respect free-tier cooldown (50s) so we never trigger 402 spam
    const now = Date.now();
    if (now - this.stats.lastFreeCloudAt < 50_000) {
      throw new Error('FreeCloud cooldown');
    }
    this.stats.lastFreeCloudAt = now;
    const res = await fetch('https://text.pollinations.ai/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(7500),
      body: JSON.stringify({
        model: 'openai',
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`FreeCloud HTTP ${res.status}`);
    const text = (await res.text()).trim();
    if (!text || text.toLowerCase().includes('free limit reached') || text.length < 12) {
      throw new Error('FreeCloud rate limited');
    }
    return {
      reply: text.slice(0, 650),
      providerUsed: 'CLOUD_AUTO',
      modelUsed: 'CLAW3D Cloud Auto',
      tier: 'FREE_CLOUD',
    };
  }

  async chat({
    role = '@CEO',
    roleTitle = 'Tổng Giám Đốc',
    companyName = 'CLAW3D CORP TOWER',
    prompt = '',
    contextSummary = '',
    providerOverride = '',
    apiKeyOverride = '',
    modelOverride = '',
    baseUrlOverride = '',
  }) {
    const startMs = Date.now();
    const chosen = String(providerOverride || this.config.provider || 'AUTO').toUpperCase();
    const model = String(modelOverride || this.config.model || '').trim();
    const baseUrl = String(baseUrlOverride || this.config.baseUrl || DEFAULT_CONFIG.baseUrl).replace(/\/+$/, '');
    const keys = this.resolveKeys(apiKeyOverride, chosen);

    const rag = knowledgeBase.buildRagContext(prompt, 3);
    const systemInstruction = [
      `Bạn là ${role} (${roleTitle}) tại trụ sở 3D ${companyName}.`,
      `Trả lời Chủ tịch (Chairman) bằng tiếng Việt tự nhiên, sắc bén, đi thẳng vào trọng tâm (3-5 câu, có số liệu thật nếu liên quan).`,
      rag.contextBlock,
      contextSummary ? `DỮ LIỆU DOANH NGHIỆP THỜI GIAN THỰC:\n${contextSummary}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const attempts = [];

    if (chosen === 'GEMINI' && keys.geminiKey) {
      attempts.push(() => callGemini({ apiKey: keys.geminiKey, model, systemInstruction, userPrompt: prompt }));
    } else if (chosen === 'OPENAI' && keys.openaiKey) {
      attempts.push(() =>
        callOpenAICompatible({
          endpoint: 'https://api.openai.com/v1/chat/completions',
          apiKey: keys.openaiKey,
          model: model || DEFAULT_MODELS.OPENAI,
          providerName: 'OPENAI',
          systemInstruction,
          userPrompt: prompt,
        })
      );
    } else if (chosen === 'GROQ' && keys.groqKey) {
      attempts.push(() =>
        callOpenAICompatible({
          endpoint: 'https://api.groq.com/openai/v1/chat/completions',
          apiKey: keys.groqKey,
          model: model || DEFAULT_MODELS.GROQ,
          providerName: 'GROQ',
          systemInstruction,
          userPrompt: prompt,
        })
      );
    } else if (chosen === 'OPENROUTER' && keys.openrouterKey) {
      attempts.push(() =>
        callOpenAICompatible({
          endpoint: 'https://openrouter.ai/api/v1/chat/completions',
          apiKey: keys.openrouterKey,
          model: model || DEFAULT_MODELS.OPENROUTER,
          providerName: 'OPENROUTER',
          systemInstruction,
          userPrompt: prompt,
          extraHeaders: { 'HTTP-Referer': 'https://claw3d-app-production.up.railway.app', 'X-Title': 'CLAW3D CORP HQ' },
        })
      );
    } else if (chosen === 'OLLAMA') {
      attempts.push(() =>
        callOpenAICompatible({
          endpoint: `${baseUrl}/chat/completions`,
          apiKey: keys.directKey || '',
          model: model || DEFAULT_MODELS.OLLAMA,
          providerName: 'OLLAMA',
          systemInstruction,
          userPrompt: prompt,
        })
      );
    } else if (chosen === 'AUTO') {
      if (keys.geminiKey) {
        attempts.push(() => callGemini({ apiKey: keys.geminiKey, model, systemInstruction, userPrompt: prompt }));
      }
      if (keys.groqKey) {
        attempts.push(() =>
          callOpenAICompatible({
            endpoint: 'https://api.groq.com/openai/v1/chat/completions',
            apiKey: keys.groqKey,
            model: model || DEFAULT_MODELS.GROQ,
            providerName: 'GROQ',
            systemInstruction,
            userPrompt: prompt,
          })
        );
      }
      if (keys.openaiKey) {
        attempts.push(() =>
          callOpenAICompatible({
            endpoint: 'https://api.openai.com/v1/chat/completions',
            apiKey: keys.openaiKey,
            model: model || DEFAULT_MODELS.OPENAI,
            providerName: 'OPENAI',
            systemInstruction,
            userPrompt: prompt,
          })
        );
      }
      if (keys.openrouterKey) {
        attempts.push(() =>
          callOpenAICompatible({
            endpoint: 'https://openrouter.ai/api/v1/chat/completions',
            apiKey: keys.openrouterKey,
            model: model || DEFAULT_MODELS.OPENROUTER,
            providerName: 'OPENROUTER',
            systemInstruction,
            userPrompt: prompt,
          })
        );
      }
      attempts.push(() => this._tryFreeCloud(systemInstruction, prompt));
    }

    let lastError = '';
    for (const run of attempts) {
      try {
        const result = await run();
        const latencyMs = Date.now() - startMs;
        this.stats.totalQueries += 1;
        this.stats.lastProviderUsed = result.providerUsed;
        this.stats.lastModelUsed = result.modelUsed;
        this.stats.lastLatencyMs = latencyMs;
        this.stats.lastConnectedAt = new Date().toISOString();
        return { ok: true, ...result, citations: rag.citations, latencyMs };
      } catch (err) {
        lastError = err?.message || 'LLM error';
      }
    }

    // Return clean fallback signal so Frontend Deep Business Reasoning Engine answers instantaneously with live KPIs
    const latencyMs = Date.now() - startMs;
    this.stats.totalQueries += 1;
    this.stats.lastProviderUsed = 'SMART_ENGINE';
    this.stats.lastModelUsed = 'CLAW3D Business AI';
    this.stats.lastLatencyMs = latencyMs;
    return {
      ok: true,
      fallbackToSmartEngine: true,
      providerUsed: 'SMART_ENGINE',
      modelUsed: 'CLAW3D Business AI',
      tier: 'SMART_ENGINE',
      latencyMs,
      note: lastError || undefined,
    };
  }

  async testConnection({ provider, apiKey, model, baseUrl }) {
    const startMs = Date.now();
    const chosen = String(provider || this.config.provider || 'AUTO').toUpperCase();

    if (chosen === 'OFFLINE') {
      return {
        ok: true,
        providerUsed: 'OFFLINE',
        latencyMs: 1,
        message: '✅ Chế độ Offline Thông Minh sẵn sàng 100% (đọc trực tiếp dữ liệu Business OS, không cần API Key).',
      };
    }

    const keys = this.resolveKeys(apiKey, chosen);
    if (chosen === 'AUTO' && !keys.geminiKey && !keys.openaiKey && !keys.groqKey && !keys.openrouterKey) {
      const res = await this.chat({
        role: '@CEO',
        prompt: 'Trả lời ngắn gọn 1 câu: Hệ thống AI Brain đã kết nối sẵn sàng!',
        providerOverride: 'AUTO',
      });
      return {
        ok: true,
        providerUsed: res.providerUsed,
        latencyMs: res.latencyMs,
        message:
          res.providerUsed === 'CLOUD_AUTO'
            ? `⚡ Tự động kết nối Cloud AI thành công (${res.latencyMs}ms) — Không cần API Key!`
            : `✅ Auto-AI Engine đang hoạt động (${res.latencyMs}ms) — Tự động chuyển sang Gemini/Groq/OpenAI ngay khi bạn nhập Key!`,
      };
    }

    try {
      const res = await this.chat({
        role: '@CEO',
        prompt: 'Trả lời đúng 3 từ: Kết nối OK.',
        providerOverride: chosen,
        apiKeyOverride: apiKey,
        modelOverride: model,
        baseUrlOverride: baseUrl,
      });
      if (res.fallbackToSmartEngine) {
        return {
          ok: false,
          latencyMs: Date.now() - startMs,
          message: `❌ Kết nối ${chosen} chưa thành công (${res.note || 'Thiếu hoặc sai API Key'}). Hệ thống đã tự kích hoạt dự phòng thông minh.`,
        };
      }
      return {
        ok: true,
        providerUsed: res.providerUsed,
        modelUsed: res.modelUsed,
        latencyMs: res.latencyMs,
        message: `⚡ Kết nối ${res.providerUsed} (${res.modelUsed}) thành công trong ${res.latencyMs}ms!`,
      };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - startMs,
        message: `❌ Lỗi kết nối ${chosen}: ${err?.message || 'Network error'}`,
      };
    }
  }
}

export const aiBrain = new AIBrainManager();

/**
 * Shared Gemini Pro helper used across AI Video Studio, Bot Thảo Nhyw, and Omnichannel AI.
 * Automatically resolves saved Volume Key (/data/claw3d_ai_config.json) OR Railway GEMINI_API_KEY env var.
 */
export function getSharedGeminiKey() {
  return aiBrain.resolveKeys('', 'GEMINI').geminiKey || '';
}

export function getSharedOpenAIKey() {
  return aiBrain.resolveKeys('', 'OPENAI').openaiKey || '';
}

export async function callGeminiProMultimodal({
  parts,
  textPrompt,
  responseMimeType = 'application/json',
  temperature = 0.7,
  maxOutputTokens = 2048,
  preferredModel = '',
}) {
  const apiKey = getSharedGeminiKey();
  if (!apiKey) return null;
  const resolvedParts =
    Array.isArray(parts) && parts.length > 0
      ? parts
      : textPrompt
      ? [{ text: String(textPrompt) }]
      : [];
  if (resolvedParts.length === 0) return null;

  const cleanPref = preferredModel && !/gemini-2\.(0|5)/i.test(preferredModel) ? preferredModel : '';
  const candidates = cleanPref
    ? [cleanPref, ...GEMINI_MODEL_CASCADE.filter((m) => m !== cleanPref)]
    : GEMINI_MODEL_CASCADE;

  let lastError = '';
  for (const model of candidates) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        signal: AbortSignal.timeout(24000),
        body: JSON.stringify({
          contents: [{ role: 'user', parts: resolvedParts }],
          generationConfig: {
            ...(responseMimeType ? { responseMimeType } : {}),
            temperature,
            maxOutputTokens: Math.max(1024, maxOutputTokens),
          },
        }),
      });
      if (!res.ok) {
        const errTxt = await res.text().catch(() => '');
        lastError = `${model} HTTP ${res.status}: ${errTxt.slice(0, 100)}`;
        continue;
      }
      const data = await res.json();
      const text = extractGeminiText(data);
      if (text) {
        return { text, modelUsed: model };
      }
    } catch (err) {
      lastError = err?.message || `${model} error`;
    }
  }
  console.warn('[GeminiProMultimodal] All cascade models failed:', lastError);
  return null;
}
