import React, { useState } from 'react';
import {
  Brain,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  RefreshCw,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useBusinessStore } from '../store/businessStore';
import {
  autoConnectAIBrain,
  LLMProvider,
  saveAiBrainConfig,
  testLLMConnection,
} from '../engine/LLMClient';

interface AIBrainConfigPanelProps {
  compact?: boolean;
}

const PROVIDER_OPTIONS: { value: LLMProvider; label: string; placeholder: string; hint: string }[] = [
  {
    value: 'AUTO',
    label: '🤖 Tự động kết nối AI (Khuyên dùng · Auto Failover)',
    placeholder: 'Không bắt buộc — dán Key Gemini / Groq / OpenAI để tăng tốc Pro',
    hint: 'Tự chọn động cơ mạnh nhất đang sẵn sàng (Gemini → Groq → OpenAI → Cloud Auto → Business AI).',
  },
  {
    value: 'GEMINI',
    label: '✨ Google Gemini 3 (gemini-3-flash / 3.1-flash-lite)',
    placeholder: 'AQ... hoặc AIzaSy... (Google AI Studio)',
    hint: 'Tự động chọn model Gemini 3 mới nhất (gemini-3-flash-preview → gemini-3.1-flash-lite).',
  },
  {
    value: 'GROQ',
    label: '🚀 Groq Cloud Siêu Tốc (Llama 3.3 70B · Free Tier)',
    placeholder: 'gsk_... (Lấy miễn phí tại console.groq.com)',
    hint: 'Miễn phí hàng nghìn lượt/ngày, độ trễ chỉ ~300ms.',
  },
  {
    value: 'OPENAI',
    label: '⚡ OpenAI API (gpt-4o-mini)',
    placeholder: 'sk-...',
    hint: 'Tương thích chuẩn OpenAI GPT-4o-mini / GPT-4.1-mini.',
  },
  {
    value: 'OPENROUTER',
    label: '🌐 OpenRouter / DeepSeek / Claude',
    placeholder: 'sk-or-v1-...',
    hint: 'Dùng 1 Key duy nhất cho hơn 100 mô hình AI quốc tế.',
  },
  {
    value: 'OLLAMA',
    label: '💻 Ollama Local AI (Chạy trên máy cá nhân)',
    placeholder: 'Không cần Key (dùng Base URL bên dưới)',
    hint: 'Kết nối Ollama tại http://127.0.0.1:11434/v1.',
  },
  {
    value: 'OFFLINE',
    label: '🧠 Chế độ Offline Thông Minh (Không dùng mạng)',
    placeholder: 'Chế độ Offline không cần nhập Key',
    hint: 'Phân tích trực tiếp số liệu Business OS ngay trên trình duyệt.',
  },
];

export const AIBrainConfigPanel: React.FC<AIBrainConfigPanelProps> = ({ compact = false }) => {
  const companyProfile = useBusinessStore((s) => s.companyProfile);
  const aiStatus = useBusinessStore((s) => s.aiBrainStatus);
  const updateCompanyProfile = useBusinessStore((s) => s.updateCompanyProfile);

  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const provider: LLMProvider = companyProfile.llmProvider ?? 'AUTO';
  const apiKey = companyProfile.llmApiKey ?? '';
  const model = companyProfile.llmModel ?? '';
  const baseUrl = companyProfile.llmBaseUrl ?? 'http://127.0.0.1:11434/v1';
  const currentMeta = PROVIDER_OPTIONS.find((p) => p.value === provider) || PROVIDER_OPTIONS[0];

  const handleAutoReconnect = async () => {
    setReconnecting(true);
    setTestResult(null);
    const st = await autoConnectAIBrain();
    setReconnecting(false);
    setTestResult({
      ok: true,
      message: `🟢 Đã tự động kết nối AI Brain: ${st.activeLabel}${st.latencyMs ? ` (${st.latencyMs}ms)` : ''}`,
    });
  };

  const handleSaveAndTest = async () => {
    setTesting(true);
    setTestResult(null);
    await saveAiBrainConfig({
      provider,
      apiKey: apiKey.trim() || undefined,
      model,
      baseUrl,
      autoVoiceReply: companyProfile.llmAutoVoiceReply ?? true,
    });
    const res = await testLLMConnection(provider, apiKey, model, baseUrl);
    setTestResult(res);
    setTesting(false);
  };

  return (
    <div className={compact ? 'space-y-2.5 text-xs' : 'pt-2.5 border-t border-slate-800/90 space-y-2.5 text-xs'}>
      {/* Live Auto-Connected Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-950/70 via-slate-900/90 to-emerald-950/60 border border-cyan-400/35">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_10px_rgba(52,211,153,0.95)] shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-extrabold text-cyan-200 flex items-center gap-1">
                <Brain className="w-3.5 h-3.5 text-cyan-400" />
                Trí tuệ AI (Auto-Connect):
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10px] font-black truncate max-w-[210px]">
                {aiStatus.activeLabel}
              </span>
              {aiStatus.latencyMs !== null && (
                <span className="text-[10px] font-mono text-cyan-300">{aiStatus.latencyMs}ms</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1 mt-1 text-[9.5px]">
              {(
                [
                  ['Gemini', aiStatus.detected.gemini],
                  ['Groq', aiStatus.detected.groq],
                  ['OpenAI', aiStatus.detected.openai],
                  ['OpenRouter', aiStatus.detected.openrouter],
                  ['Business AI', aiStatus.detected.smartEngine],
                ] as const
              ).map(([name, ready]) => (
                <span
                  key={name}
                  className={`px-1.5 py-0.2 rounded border font-semibold ${
                    ready
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                      : 'bg-slate-950/70 border-white/10 text-slate-500'
                  }`}
                >
                  {ready ? '● ' : '○ '}
                  {name}
                </span>
              ))}
              {aiStatus.hasSavedKey && (
                <span className="text-slate-400 font-mono ml-1">Key Cloud: {aiStatus.keyPreview}</span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={reconnecting}
          onClick={() => void handleAutoReconnect()}
          className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-cyan-400 text-cyan-200 hover:text-slate-950 text-[10.5px] font-extrabold flex items-center gap-1 transition shrink-0"
        >
          <RefreshCw className={`w-3 h-3 ${reconnecting ? 'animate-spin' : ''}`} />
          Tự kết nối
        </button>
      </div>

      {/* Provider Selector + Key + Save & Test */}
      <div className={compact ? 'space-y-2' : 'grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end'}>
        <div className={compact ? '' : 'md:col-span-4'}>
          <label className="text-[10px] text-cyan-300 font-bold block mb-1">
            Chế độ Trí tuệ AI (Lưu đồng bộ 24/7 trên Cloud)
          </label>
          <select
            value={provider}
            onChange={(e) => {
              const next = e.target.value as LLMProvider;
              updateCompanyProfile({ llmProvider: next });
              void saveAiBrainConfig({ provider: next });
              setTestResult(null);
            }}
            className="w-full bg-slate-900 border border-cyan-500/40 rounded-lg px-2.5 py-1.5 text-white text-xs"
          >
            {PROVIDER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className={compact ? '' : 'md:col-span-5'}>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] text-slate-400">
              API Key (Tự lưu trên trình duyệt &amp; ổ đĩa `/data`)
            </label>
            <div className="flex items-center gap-2 text-[9.5px]">
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-cyan-300 hover:underline inline-flex items-center gap-0.5"
              >
                Lấy Key Gemini Free <ExternalLink className="w-2.5 h-2.5" />
              </a>
              <a
                href="https://console.groq.com/keys"
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-300 hover:underline inline-flex items-center gap-0.5"
              >
                Groq Free <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>
          </div>
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(e) => updateCompanyProfile({ llmApiKey: e.target.value })}
              placeholder={
                aiStatus.hasSavedKey && !apiKey
                  ? `Đã lưu Key trên Server (${aiStatus.keyPreview}) — nhập mới để thay`
                  : currentMeta.placeholder
              }
              disabled={provider === 'OFFLINE'}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-2.5 pr-8 py-1.5 text-white text-xs disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              title={showKey ? 'Ẩn Key' : 'Hiện Key'}
            >
              {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div className={compact ? 'flex gap-2' : 'md:col-span-3 flex items-center gap-1.5'}>
          <button
            type="button"
            disabled={testing}
            onClick={() => void handleSaveAndTest()}
            className="w-full px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black flex items-center justify-center gap-1 transition"
          >
            <Zap className="w-3.5 h-3.5" />
            {testing ? 'Đang kết nối...' : 'Lưu & Test AI'}
          </button>
        </div>
      </div>

      {/* Optional Custom Model / Ollama URL */}
      {(provider === 'OLLAMA' || provider === 'OPENROUTER' || provider === 'GEMINI' || provider === 'OPENAI') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] text-slate-400 block mb-0.5">Model tùy chỉnh (để trống = tự chọn tốt nhất)</label>
            <input
              value={model}
              onChange={(e) => updateCompanyProfile({ llmModel: e.target.value })}
              placeholder={
                provider === 'GEMINI'
                  ? 'gemini-3-flash-preview / gemini-3.1-flash-lite'
                  : provider === 'OPENAI'
                  ? 'gpt-4o-mini / gpt-4.1-mini'
                  : provider === 'OLLAMA'
                  ? 'llama3.2 / qwen2.5:7b'
                  : 'google/gemini-2.0-flash-001'
              }
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-[11px] text-cyan-200 font-mono"
            />
          </div>
          {provider === 'OLLAMA' && (
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">Ollama Base URL</label>
              <input
                value={baseUrl}
                onChange={(e) => updateCompanyProfile({ llmBaseUrl: e.target.value })}
                placeholder="http://127.0.0.1:11434/v1"
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-[11px] text-slate-200 font-mono"
              />
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-400">
        <span className="flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-cyan-400 shrink-0" />
          {currentMeta.hint}
        </span>
      </div>

      {testResult && (
        <div
          className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 ${
            testResult.ok
              ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
              : 'bg-rose-500/15 border border-rose-500/40 text-rose-300'
          }`}
        >
          {testResult.ok && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
          <span>{testResult.message}</span>
        </div>
      )}
    </div>
  );
};
