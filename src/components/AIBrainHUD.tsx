import React, { useEffect, useState } from 'react';
import {
  Brain,
  MessageSquare,
  Send,
  Settings,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { AgentRole } from '../shared/officeData';
import { useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';
import { askAgentLLM, autoConnectAIBrain } from '../engine/LLMClient';
import { audioManager } from '../engine/AudioManager';
import { AIBrainConfigPanel } from './AIBrainConfigPanel';

const QUICK_PROMPTS: { label: string; role: AgentRole; prompt: string }[] = [
  {
    label: '📊 Phân tích Doanh thu & Quỹ',
    role: '@CFO',
    prompt: 'Phân tích nhanh doanh thu, lợi nhuận, tồn quỹ và công nợ cần thu hồi hôm nay.',
  },
  {
    label: '📦 Chiến lược Đẩy Kho & POS',
    role: '@Sales',
    prompt: 'Kiểm tra mã hàng sắp hết kho và đề xuất chiến lược đẩy số bán hàng POS hôm nay.',
  },
  {
    label: '🎬 Ý tưởng Video @nocvuong06',
    role: '@CMO',
    prompt: 'Đề xuất 1 kịch bản video TikTok viral cho sản phẩm chủ lực đăng lên @nocvuong06.',
  },
  {
    label: '🚀 Kế hoạch Tăng tốc KPI',
    role: '@CEO',
    prompt: 'Lên kế hoạch hành động 4 bước tăng tốc KPI hôm nay cho toàn thể 60 nhân sự 4 tầng.',
  },
];

const AGENT_CHOICES: { role: AgentRole; label: string }[] = [
  { role: '@CEO', label: '@CEO · Tổng Giám Đốc' },
  { role: '@CFO', label: '@CFO · Tài Chính' },
  { role: '@Sales', label: '@Sales · Kinh Doanh' },
  { role: '@CMO', label: '@CMO · Marketing' },
  { role: '@CS', label: '@CS · CSKH Đa Kênh' },
  { role: '@CTO', label: '@CTO · Kỹ Thuật' },
  { role: '@HR', label: '@HR · Nhân Sự' },
];

interface HistoryEntry {
  id: string;
  role: AgentRole;
  prompt: string;
  reply: string;
  provider: string;
  latencyMs?: number;
  time: string;
}

/**
 * Floating Main-Screen AI Brain Command Center (accessible 1-click from Topbar `🧠 AI Brain`).
 * Auto-connects on app startup and lets the Chairman chat with Real AI or tune AI providers right over the 3D scene!
 */
export const AIBrainHUD: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [subTab, setSubTab] = useState<'ASK' | 'CONFIG'>('ASK');
  const [targetRole, setTargetRole] = useState<AgentRole>('@CEO');
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const aiStatus = useBusinessStore((s) => s.aiBrainStatus);
  const autoVoiceReply = useBusinessStore((s) => s.companyProfile.llmAutoVoiceReply ?? true);
  const updateCompanyProfile = useBusinessStore((s) => s.updateCompanyProfile);
  const showBusinessOS = useOfficeStore((s) => s.showBusinessOS);
  const cleanMode = useOfficeStore((s) => s.cleanMode);

  useEffect(() => {
    const onToggle = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tab?: 'ASK' | 'CONFIG' }>).detail;
      if (detail?.tab) {
        setSubTab(detail.tab);
        setOpen(true);
      } else {
        setOpen((v) => !v);
      }
    };
    window.addEventListener('claw3d-toggle-ai-brain', onToggle);
    return () => window.removeEventListener('claw3d-toggle-ai-brain', onToggle);
  }, []);

  // Refresh live AI status whenever panel opens
  useEffect(() => {
    if (open) {
      void autoConnectAIBrain();
    }
  }, [open]);

  if (!open || showBusinessOS || cleanMode) return null;

  const runPrompt = async (promptText: string, roleOverride?: AgentRole) => {
    const q = promptText.trim();
    if (!q || thinking) return;
    const role = roleOverride || targetRole;
    setThinking(true);
    setInput('');

    try {
      const res = await askAgentLLM(role, q);
      const office = useOfficeStore.getState();

      setHistory((prev) => [
        {
          id: `${Date.now()}`,
          role,
          prompt: q,
          reply: res.reply,
          provider: res.modelUsed || res.providerUsed,
          latencyMs: res.latencyMs,
          time: office.officeTime,
        },
        ...prev.slice(0, 7),
      ]);

      // Sync live reply into 3D character animation, speech bubble & Live Office Chat!
      office.pushLocalOfficeChat({
        category: 'CHAIRMAN',
        sender: 'Chairman',
        target: role,
        text: q,
      });
      office.pushLocalOfficeChat({
        category: 'DIALOGUE',
        sender: role,
        target: 'Chairman',
        text: res.reply,
      });
      office.dispatchAutonomousAction({
        kind: 'DESK_WORK',
        agent: role,
        speech: res.reply.slice(0, 95),
        screen: `🧠 AI: ${q.slice(0, 26)}`,
        animation: 'presenting',
      });

      if (autoVoiceReply) {
        if (audioManager.getVoiceMode() === 'OFF') {
          office.setVoiceMode('FOCUS', { silent: true });
        }
        audioManager.speakVietnamese(res.reply, role, 'URGENT');
      }
    } finally {
      setThinking(false);
    }
  };

  return (
    <div className="animate-drawer-in pointer-events-auto fixed top-[68px] left-4 sm:left-auto sm:right-[84px] z-30 w-[min(430px,calc(100vw-2rem))] max-h-[calc(100vh-148px)] rounded-2xl bg-[#0B1120]/90 backdrop-blur-2xl border border-cyan-400/40 shadow-[0_24px_65px_rgba(0,0,0,0.72)] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/10 bg-gradient-to-r from-cyan-950/60 via-slate-950/80 to-emerald-950/40 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-400 to-emerald-400 text-slate-950 flex items-center justify-center shrink-0 shadow-lg shadow-cyan-500/25">
            <Brain className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="text-xs font-black text-white tracking-wide">AI BRAIN · TRUNG TÂM TRÍ TUỆ</h3>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <p className="text-[10px] text-cyan-200/90 truncate font-semibold">
              {aiStatus.activeLabel}
              {aiStatus.latencyMs !== null ? ` · ${aiStatus.latencyMs}ms` : ' · Tự động kết nối 24/7'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition"
          aria-label="Đóng AI Brain"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Sub-Tab Bar */}
      <div className="px-3 pt-2 pb-1.5 border-b border-white/10 flex items-center justify-between gap-2 bg-slate-950/50">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSubTab('ASK')}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold flex items-center gap-1.5 transition ${
              subTab === 'ASK'
                ? 'bg-cyan-400 text-slate-950 shadow-md'
                : 'bg-white/[0.05] text-slate-300 hover:bg-white/10'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Hỏi AI Trực Tiếp
          </button>
          <button
            type="button"
            onClick={() => setSubTab('CONFIG')}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold flex items-center gap-1.5 transition ${
              subTab === 'CONFIG'
                ? 'bg-emerald-400 text-slate-950 shadow-md'
                : 'bg-white/[0.05] text-slate-300 hover:bg-white/10'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            Cấu Hình &amp; API Key
          </button>
        </div>

        <button
          type="button"
          onClick={() => updateCompanyProfile({ llmAutoVoiceReply: !autoVoiceReply })}
          className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 transition ${
            autoVoiceReply
              ? 'bg-cyan-500/20 border-cyan-400/40 text-cyan-200'
              : 'bg-white/5 border-white/10 text-slate-400'
          }`}
          title="Tự động đọc câu trả lời AI bằng giọng nói nhân vật 3D"
        >
          <Volume2 className="w-3 h-3" />
          {autoVoiceReply ? 'Đọc 3D: BẬT' : 'Đọc 3D: TẮT'}
        </button>
      </div>

      {/* Body */}
      <div className="p-3.5 overflow-y-auto flex-1 space-y-3">
        {subTab === 'CONFIG' ? (
          <AIBrainConfigPanel compact />
        ) : (
          <>
            {/* Quick Executive Prompt Chips */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  Hỏi nhanh 1 chạm (dữ liệu thật 6 phân hệ)
                </span>
                <select
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value as AgentRole)}
                  className="bg-slate-900 border border-white/15 rounded-lg px-2 py-0.5 text-[10.5px] text-cyan-200 font-bold"
                >
                  {AGENT_CHOICES.map((a) => (
                    <option key={a.role} value={a.role}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp.label}
                    type="button"
                    disabled={thinking}
                    onClick={() => {
                      setTargetRole(qp.role);
                      void runPrompt(qp.prompt, qp.role);
                    }}
                    className="text-left px-2.5 py-2 rounded-xl bg-white/[0.05] hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-400/45 text-[11px] font-bold text-slate-100 transition disabled:opacity-50"
                  >
                    {qp.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Free-form Prompt Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runPrompt(input);
              }}
              className="flex gap-1.5"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Hỏi ${targetRole} bất cứ điều gì về công ty...`}
                className="flex-1 bg-slate-950/90 border border-cyan-500/35 focus:border-cyan-400 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={thinking || !input.trim()}
                className="px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 disabled:opacity-40 text-slate-950 font-black text-xs flex items-center gap-1 transition shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                {thinking ? '...' : 'Hỏi'}
              </button>
            </form>

            {/* AI Conversation Feed */}
            <div className="space-y-2 max-h-[270px] overflow-y-auto pr-0.5">
              {thinking && (
                <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-400/35 text-[11px] text-cyan-200 animate-pulse flex items-center gap-2">
                  <Brain className="w-4 h-4 animate-spin" />
                  <span>{targetRole} đang phân tích dữ liệu Business OS &amp; suy luận AI...</span>
                </div>
              )}

              {history.length === 0 && !thinking && (
                <div className="p-4 rounded-xl border border-dashed border-white/15 text-center text-[11px] text-slate-400 space-y-1">
                  <div className="text-cyan-300 font-bold">🟢 Trí tuệ AI đã tự động kết nối sẵn sàng!</div>
                  <div>
                    Bấm 1 trong 4 câu hỏi nhanh ở trên hoặc nhập câu hỏi bất kỳ — nhân sự 3D tương ứng sẽ phân tích số liệu thật và trả lời ngay bằng giọng nói.
                  </div>
                </div>
              )}

              {history.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl bg-slate-900/85 border border-white/10 space-y-1.5 text-[11.5px]"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-black text-cyan-300">{item.role}</span>
                    <span className="text-slate-400 font-mono">
                      {item.provider}
                      {item.latencyMs ? ` · ${item.latencyMs}ms` : ''} · {item.time}
                    </span>
                  </div>
                  <div className="text-slate-400 text-[10.5px] italic">“{item.prompt}”</div>
                  <div className="text-slate-100 leading-relaxed whitespace-pre-line">{item.reply}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
