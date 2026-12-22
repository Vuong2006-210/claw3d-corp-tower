import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Brain,
  Check,
  Copy,
  FileSpreadsheet,
  GitBranch,
  GripHorizontal,
  Maximize2,
  MessageCircle,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Play,
  Plus,
  Search,
  Send,
  Settings,
  Sliders,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { AgentRole } from '../shared/officeData';
import { useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';
import { BACKEND_ORIGIN } from '../config/api';
import { askAgentLLM, autoConnectAIBrain } from '../engine/LLMClient';
import { audioManager } from '../engine/AudioManager';
import { startLiveChairmanVoiceMeeting, startVoicedMeeting } from '../engine/MeetingVoiceDirector';
import { syncBusinessWithCloud } from '../services/cloudSync';
import { getAuthHeaders } from '../services/authService';
import { exportDailyReportToExcel } from '../utils/exportDailyExcel';
import { AIBrainConfigPanel } from './AIBrainConfigPanel';

type BrainTab = 'ASK' | 'TOOLS' | 'MEETING' | 'RAG' | 'WORKFLOW' | 'CONFIG';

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
  {
    label: '📜 Hỏi Chính sách Bảo hành',
    role: '@CS',
    prompt: 'Tra cứu Kho Tri Thức nội bộ: chính sách bảo hành phần cứng và chiết khấu B2B hiện tại như thế nào?',
  },
  {
    label: '☁️ Rà soát Hạ tầng 4 Tầng',
    role: '@CTO',
    prompt: 'Đánh giá nhanh tình trạng máy chủ Cloud 24/7, Bot Zalo và hiệu năng hệ thống.',
  },
];

const AGENT_CHOICES: { role: AgentRole; label: string }[] = [
  { role: '@CEO', label: '@CEO · Tổng Giám Đốc (T1)' },
  { role: '@CFO', label: '@CFO · Giám Đốc Tài Chính (T1)' },
  { role: '@Sales', label: '@Sales · Trưởng Phòng KD (T1)' },
  { role: '@CMO', label: '@CMO · Giám Đốc Marketing (T1)' },
  { role: '@CS', label: '@CS · CSKH Đa Kênh (T1)' },
  { role: '@CTO', label: '@CTO · Giám Đốc Kỹ Thuật (T1)' },
  { role: '@HR', label: '@HR · Giám Đốc Nhân Sự (T1)' },
  { role: '@Legal', label: '@Legal · Pháp Chế & Hợp Đồng (T1)' },
  { role: '@Warehouse', label: '@Warehouse · Thủ Kho 3D (T1)' },
  { role: '@AI_Lead', label: '@AI_Lead · Trưởng Phòng R&D (T2)' },
  { role: '@CloudArch', label: '@CloudArch · Kiến Trúc Cloud (T3)' },
  { role: '@Livestreamer', label: '@Livestreamer · Media Hub (T3)' },
];

const TOOL_QUICK_COMMANDS = [
  { label: '📦 Nhập kho hàng sắp hết (+20)', prompt: 'Kiểm tra mã sắp hết và nhập thêm 20 cái vào kho thật' },
  { label: '💳 Tạo đơn VIP + VietQR', prompt: 'Tạo đơn hàng cho anh Minh 1 gói CLAW-ENT kèm mã VietQR' },
  { label: '📨 Bắn báo cáo Zalo ngay', prompt: 'Gửi báo cáo doanh thu hôm nay về Zalo ngay' },
  { label: '🎬 Quay 1 Video AI có MC', prompt: 'Quay ngay 1 video quảng cáo có MC cho sản phẩm tồn nhiều nhất' },
  { label: '💰 Đối soát Sổ quỹ & Công nợ', prompt: 'Đối soát dòng tiền, doanh thu thực thu và công nợ hiện tại' },
  { label: '🔍 Quét kho mã sắp hết', prompt: 'Kiểm tra danh sách các sản phẩm tồn kho thấp dưới 5 cái' },
];

const MEETING_PRESETS = [
  { label: '📈 Đẩy doanh thu tháng này', q: 'Đánh giá doanh thu hôm nay và đề xuất giải pháp đẩy đơn nhanh nhất?' },
  { label: '📦 Giải quyết hàng tồn & Kho', q: 'Tồn kho đang có mã nào sắp hết và mã nào cần quay video đẩy bán ngay?' },
  { label: '🤖 Chiến lược AI & 4 Tầng', q: 'Đánh giá hiệu quả vận hành 4 tầng, Bot Zalo và trang bán hàng /shop.' },
];

interface ExecutedToolBadge {
  tool: string;
  ok: boolean;
  badge: string;
  detail: string;
  data?: { qrUrl?: string; jobId?: string; orderId?: string };
}

interface HistoryEntry {
  id: string;
  role: AgentRole;
  prompt: string;
  reply: string;
  provider: string;
  latencyMs?: number;
  time: string;
  executed?: ExecutedToolBadge[];
  citations?: { docTitle: string; score?: number }[];
}

interface MiniWorkflow {
  id: string;
  name: string;
  trigger: string;
  enabled: boolean;
  runCount: number;
  nodes: { id: string; role: string; title: string }[];
}

interface MiniRagHit {
  chunkId: string;
  docTitle: string;
  category: string;
  score: number;
  text: string;
}

/**
 * Super-Executive Floating AI Brain Command Center (Draggable + Resizable + Visible Scrollbars + 6 Full Tabs).
 */
export const AIBrainHUD: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [subTab, setSubTab] = useState<BrainTab>('ASK');
  const [expanded, setExpanded] = useState(false);
  const [panelWidth, setPanelWidth] = useState(460);
  const [panelHeight, setPanelHeight] = useState(560);
  const [posOffset, setPosOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const [targetRole, setTargetRole] = useState<AgentRole>('@CEO');
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [listening, setListening] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [zaloSentId, setZaloSentId] = useState<string | null>(null);

  // Sliders (Thanh kéo điều chỉnh trực quan)
  const [voiceSpeed, setVoiceSpeed] = useState(1.05);
  const [creativity, setCreativity] = useState(0.65);

  // Quick RAG Tab State
  const [ragQuery, setRagQuery] = useState('');
  const [ragHits, setRagHits] = useState<MiniRagHit[]>([]);
  const [ragAnswer, setRagAnswer] = useState<string | null>(null);
  const [ragNoteTitle, setRagNoteTitle] = useState('');
  const [ragNoteText, setRagNoteText] = useState('');
  const [showQuickAddRag, setShowQuickAddRag] = useState(false);
  const [ragBusy, setRagBusy] = useState(false);

  // Quick Workflow Tab State
  const [workflows, setWorkflows] = useState<MiniWorkflow[]>([]);
  const [runningWfId, setRunningWfId] = useState<string | null>(null);
  const [wfStatusMsg, setWfStatusMsg] = useState<string | null>(null);

  const recogRef = useRef<{ stop: () => void } | null>(null);
  const dragStateRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const resizeStateRef = useRef<{ startX: number; startY: number; origW: number; origH: number } | null>(null);

  const aiStatus = useBusinessStore((s) => s.aiBrainStatus);
  const autoVoiceReply = useBusinessStore((s) => s.companyProfile.llmAutoVoiceReply ?? true);
  const updateCompanyProfile = useBusinessStore((s) => s.updateCompanyProfile);
  const showBusinessOS = useOfficeStore((s) => s.showBusinessOS);
  const cleanMode = useOfficeStore((s) => s.cleanMode);

  useEffect(() => {
    const onToggle = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tab?: BrainTab }>).detail;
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

  const loadWorkflows = useCallback(async () => {
    try {
      const r = await fetch(`${BACKEND_ORIGIN}/api/workflows`);
      const d = await r.json();
      if (d?.ok && Array.isArray(d.workflows)) setWorkflows(d.workflows);
    } catch {
      // ignore offline
    }
  }, []);

  useEffect(() => {
    if (open) {
      void autoConnectAIBrain();
      void loadWorkflows();
    }
  }, [open, loadWorkflows]);

  // Drag-to-move & Drag-to-resize mouse handlers
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (dragStateRef.current) {
        const dx = e.clientX - dragStateRef.current.startX;
        const dy = e.clientY - dragStateRef.current.startY;
        setPosOffset({
          x: Math.max(-window.innerWidth + 280, Math.min(80, dragStateRef.current.origX + dx)),
          y: Math.max(-40, Math.min(window.innerHeight - 240, dragStateRef.current.origY + dy)),
        });
      }
      if (resizeStateRef.current) {
        const dx = resizeStateRef.current.startX - e.clientX; // dragging left edge widens leftwards
        const dy = e.clientY - resizeStateRef.current.startY; // dragging bottom edge tallens downwards
        setPanelWidth(Math.max(380, Math.min(680, resizeStateRef.current.origW + dx)));
        setPanelHeight(Math.max(380, Math.min(window.innerHeight - 105, resizeStateRef.current.origH + dy)));
      }
    };
    const onUp = () => {
      dragStateRef.current = null;
      resizeStateRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  if (!open || showBusinessOS || cleanMode) return null;

  const runToolAction = async (promptText: string) => {
    const q = promptText.trim();
    if (!q || thinking) return;
    setThinking(true);
    setInput('');
    const t0 = Date.now();
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/ai/agent-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: q }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        role?: AgentRole;
        reply?: string;
        modelUsed?: string;
        executed?: ExecutedToolBadge[];
        error?: string;
      };
      const office = useOfficeStore.getState();
      const role = (data.role || '@COO') as AgentRole;
      const replyText = data.ok ? data.reply || 'Đã thực thi xong!' : data.error || 'Không thực thi được lệnh.';

      setHistory((prev) => [
        {
          id: `${Date.now()}`,
          role,
          prompt: q,
          reply: replyText,
          provider: `TOOL · ${data.modelUsed || 'gemini-3'}`,
          latencyMs: Date.now() - t0,
          time: office.officeTime,
          executed: data.executed || [],
        },
        ...prev.slice(0, 14),
      ]);

      void syncBusinessWithCloud(false);

      office.pushLocalOfficeChat({ category: 'CHAIRMAN', sender: 'Chairman', target: role, text: `⚡ [Sai việc thật] ${q}` });
      office.pushLocalOfficeChat({ category: 'DIALOGUE', sender: role, target: 'Chairman', text: replyText });
      office.dispatchAutonomousAction({
        kind: 'DESK_WORK',
        agent: role,
        speech: replyText.slice(0, 95),
        screen: `⚡ ĐÃ THỰC THI THẬT`,
        animation: 'presenting',
      });

      if (autoVoiceReply) {
        if (audioManager.getVoiceMode() === 'OFF') office.setVoiceMode('FOCUS', { silent: true });
        audioManager.speakVietnamese(replyText, role, 'URGENT');
      }
    } finally {
      setThinking(false);
    }
  };

  const runLiveMeeting = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || thinking) return;
    setThinking(true);
    setInput('');
    const t0 = Date.now();
    try {
      const res = await startLiveChairmanVoiceMeeting(q);
      const office = useOfficeStore.getState();
      setHistory((prev) => [
        {
          id: `${Date.now()}`,
          role: '@CEO',
          prompt: `🎙️ Họp: ${q}`,
          reply: res.turns.map((t) => `${t.role}: ${t.text}`).join('\n'),
          provider: `HỌP 3D · ${res.source}`,
          latencyMs: Date.now() - t0,
          time: office.officeTime,
        },
        ...prev.slice(0, 14),
      ]);
    } finally {
      setThinking(false);
    }
  };

  const toggleVoiceMic = () => {
    if (listening && recogRef.current) {
      recogRef.current.stop();
      setListening(false);
      return;
    }
    const SR =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SR) {
      useOfficeStore.getState().addNotification('crisis', 'Trình duyệt chưa hỗ trợ thu âm giọng nói (hãy dùng Chrome/Edge).');
      return;
    }
    const recog = new SR() as {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    };
    recog.lang = 'vi-VN';
    recog.interimResults = false;
    recog.maxAlternatives = 1;
    recog.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setInput(transcript);
        if (subTab === 'MEETING') void runLiveMeeting(transcript);
        else if (subTab === 'TOOLS') void runToolAction(transcript);
        else void runPrompt(transcript);
      }
    };
    recog.onerror = () => setListening(false);
    recog.onend = () => setListening(false);
    recogRef.current = recog;
    setListening(true);
    recog.start();
  };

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
          citations: res.citations,
        },
        ...prev.slice(0, 14),
      ]);

      office.pushLocalOfficeChat({ category: 'CHAIRMAN', sender: 'Chairman', target: role, text: q });
      office.pushLocalOfficeChat({ category: 'DIALOGUE', sender: role, target: 'Chairman', text: res.reply });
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

  const handleSendReplyToZalo = async (item: HistoryEntry) => {
    try {
      await fetch(`${BACKEND_ORIGIN}/api/zalo-bot/send-custom`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          message: `🧠 [AI BRAIN · ${item.role}]\n❓ ${item.prompt}\n\n💬 ${item.reply}`,
        }),
      });
      setZaloSentId(item.id);
      useOfficeStore.getState().addNotification('success', '📨 Đã gửi câu trả lời AI về Bot Zalo!');
      window.setTimeout(() => setZaloSentId((cur) => (cur === item.id ? null : cur)), 2500);
    } catch {
      useOfficeStore.getState().addNotification('crisis', 'Không gửi được sang Bot Zalo.');
    }
  };

  const handleQuickRagSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? ragQuery).trim();
    if (!q) return;
    if (queryOverride) setRagQuery(queryOverride);
    setRagBusy(true);
    setRagAnswer(null);
    try {
      const r = await fetch(`${BACKEND_ORIGIN}/api/kb/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, askAi: true, topK: 3 }),
      });
      const d = await r.json();
      if (d?.ok) {
        setRagHits(d.hits || []);
        setRagAnswer(d.aiAnswer?.reply || null);
      }
    } finally {
      setRagBusy(false);
    }
  };

  const handleQuickAddRagNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ragNoteText.trim()) return;
    setRagBusy(true);
    try {
      const r = await fetch(`${BACKEND_ORIGIN}/api/kb/docs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          title: ragNoteTitle.trim() || `GhiChu_${Date.now().toString(36)}.md`,
          category: 'Tài liệu nội bộ',
          content: ragNoteText.trim(),
        }),
      });
      const d = await r.json();
      if (r.ok && d?.ok) {
        setRagNoteTitle('');
        setRagNoteText('');
        setShowQuickAddRag(false);
        useOfficeStore.getState().addNotification('success', `📚 Đã nạp "${d.doc.title}" vào Kho Tri Thức RAG!`);
      }
    } finally {
      setRagBusy(false);
    }
  };

  const handleRunMiniWf = async (wf: MiniWorkflow, dryRun: boolean) => {
    setRunningWfId(wf.id);
    setWfStatusMsg(null);
    try {
      const r = await fetch(`${BACKEND_ORIGIN}/api/workflows/${encodeURIComponent(wf.id)}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ dryRun }),
      });
      const d = await r.json();
      if (r.ok && d?.ok) {
        setWfStatusMsg(`✅ "${wf.name}" xong ${d.run.steps.length} bước trong ${d.run.totalDurationMs}ms!`);
        if (d.overview?.workflows) setWorkflows(d.overview.workflows);
      }
    } finally {
      setRunningWfId(null);
    }
  };

  const handleToggleMiniWf = async (wf: MiniWorkflow) => {
    const r = await fetch(`${BACKEND_ORIGIN}/api/workflows/${encodeURIComponent(wf.id)}/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ enabled: !wf.enabled }),
    });
    const d = await r.json();
    if (d?.overview?.workflows) setWorkflows(d.overview.workflows);
  };

  const effWidth = expanded ? Math.min(640, window.innerWidth - 36) : panelWidth;
  const effHeight = expanded ? Math.min(window.innerHeight - 108, 760) : panelHeight;

  return (
    <div
      style={{
        width: `${effWidth}px`,
        height: `${effHeight}px`,
        transform: `translate3d(${posOffset.x}px, ${posOffset.y}px, 0)`,
      }}
      className="animate-drawer-in pointer-events-auto fixed top-[68px] right-[84px] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-100px)] z-30 rounded-2xl bg-[#0B1120]/92 backdrop-blur-xl border border-cyan-400/45 shadow-[0_24px_65px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden select-none"
    >
      {/* Draggable Header Bar */}
      <div
        onMouseDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          dragStateRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            origX: posOffset.x,
            origY: posOffset.y,
          };
        }}
        className="shrink-0 px-3.5 py-2.5 border-b border-white/10 bg-gradient-to-r from-cyan-950/75 via-slate-950/90 to-emerald-950/55 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
        title="Giữ và kéo thanh tiêu đề này để di chuyển bảng AI Brain"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-400 to-emerald-400 text-slate-950 flex items-center justify-center shrink-0 shadow-lg shadow-cyan-500/25">
            <Brain className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="text-xs font-black text-white tracking-wide truncate">AI BRAIN · TRUNG TÂM TRÍ TUỆ</h3>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            </div>
            <p className="text-[10px] text-cyan-200/90 truncate font-semibold flex items-center gap-1">
              <GripHorizontal className="w-3 h-3 text-slate-400 shrink-0" />
              {aiStatus.activeLabel}
              {aiStatus.latencyMs !== null ? ` · ${aiStatus.latencyMs}ms` : ' · Tự động kết nối 24/7'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="p-1.5 rounded-xl text-slate-300 hover:text-cyan-300 hover:bg-white/10 transition"
            title={expanded ? 'Thu gọn bảng' : 'Phóng to bảng AI Brain'}
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition"
            aria-label="Đóng AI Brain"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable 6-Tab Navigation Strip + Voice Toggle */}
      <div className="shrink-0 px-3 pt-2 pb-1.5 border-b border-white/10 bg-slate-950/60 space-y-1.5">
        <div className="flex items-center gap-1 overflow-x-auto claw-scroll pb-1">
          {(
            [
              { id: 'ASK', label: 'Hỏi AI', icon: MessageSquare, activeCls: 'bg-cyan-400 text-slate-950' },
              { id: 'TOOLS', label: 'Sai việc', icon: Zap, activeCls: 'bg-amber-400 text-slate-950' },
              { id: 'MEETING', label: 'Họp Mic', icon: Users, activeCls: 'bg-fuchsia-400 text-slate-950' },
              { id: 'RAG', label: 'Tri thức', icon: BookOpen, activeCls: 'bg-emerald-400 text-slate-950' },
              { id: 'WORKFLOW', label: 'Workflow', icon: GitBranch, activeCls: 'bg-rose-400 text-slate-950' },
              { id: 'CONFIG', label: 'Cài đặt', icon: Settings, activeCls: 'bg-sky-400 text-slate-950' },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-extrabold flex items-center gap-1 whitespace-nowrap shrink-0 transition ${
                  subTab === t.id ? `${t.activeCls} shadow-md` : 'bg-white/[0.05] text-slate-300 hover:bg-white/12'
                }`}
              >
                <Icon className="w-3 h-3" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Compact Control Bar: Voice Read Toggle + Quick Sliders (Thanh kéo Tốc độ & Sáng tạo) */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <Sliders className="w-3 h-3 text-cyan-400 shrink-0" />
            <label className="flex items-center gap-1.5 text-slate-300 font-semibold">
              <span>Giọng {voiceSpeed.toFixed(2)}x</span>
              <input
                type="range"
                min={0.8}
                max={1.4}
                step={0.05}
                value={voiceSpeed}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setVoiceSpeed(val);
                  audioManager.setSpeechRate(val);
                }}
                className="w-16 accent-cyan-400 cursor-pointer h-1.5"
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-300 font-semibold">
              <span>AI {Math.round(creativity * 100)}%</span>
              <input
                type="range"
                min={0.2}
                max={1.0}
                step={0.1}
                value={creativity}
                onChange={(e) => setCreativity(Number(e.target.value))}
                className="w-14 accent-emerald-400 cursor-pointer h-1.5"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() => updateCompanyProfile({ llmAutoVoiceReply: !autoVoiceReply })}
            className={`px-2 py-0.5 rounded-lg font-bold border flex items-center gap-1 transition shrink-0 ${
              autoVoiceReply
                ? 'bg-cyan-500/20 border-cyan-400/40 text-cyan-200'
                : 'bg-white/5 border-white/10 text-slate-400'
            }`}
          >
            <Volume2 className="w-3 h-3" />
            {autoVoiceReply ? 'Đọc 3D: BẬT' : 'Đọc 3D: TẮT'}
          </button>
        </div>
      </div>

      {/* Main Scrollable Content Area (Visible Cyan Scrollbar!) */}
      <div className="p-3.5 overflow-y-auto claw-scroll flex-1 space-y-3 select-text">
        {subTab === 'CONFIG' ? (
          <AIBrainConfigPanel compact />
        ) : subTab === 'RAG' ? (
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-emerald-300 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                Tra cứu nhanh Kho Tri Thức Nội Bộ RAG
              </span>
              <button
                type="button"
                onClick={() => setShowQuickAddRag((v) => !v)}
                className="px-2 py-1 rounded-lg bg-emerald-400/20 hover:bg-emerald-400 text-emerald-200 hover:text-slate-950 border border-emerald-400/40 text-[10px] font-black flex items-center gap-1 transition"
              >
                <Plus className="w-3 h-3" />
                Nạp ghi chú
              </button>
            </div>

            {showQuickAddRag && (
              <form onSubmit={handleQuickAddRagNote} className="p-2.5 rounded-xl bg-slate-900 border border-emerald-400/35 space-y-1.5">
                <input
                  value={ragNoteTitle}
                  onChange={(e) => setRagNoteTitle(e.target.value)}
                  placeholder="Tiêu đề tài liệu / chính sách..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white"
                />
                <textarea
                  rows={2}
                  value={ragNoteText}
                  onChange={(e) => setRagNoteText(e.target.value)}
                  placeholder="Dán nội dung giá, khuyến mãi hoặc quy định để 60 AI Agents học ngay..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={ragBusy || !ragNoteText.trim()}
                  className="w-full py-1.5 rounded-lg bg-emerald-400 text-slate-950 font-black text-[11px]"
                >
                  Lưu &amp; Lập chỉ mục RAG ngay
                </button>
              </form>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleQuickRagSearch();
              }}
              className="flex gap-1.5"
            >
              <input
                value={ragQuery}
                onChange={(e) => setRagQuery(e.target.value)}
                placeholder="Hỏi giá, chiết khấu B2B, bảo hành, SOP..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-emerald-400/35 text-xs text-white"
              />
              <button
                type="submit"
                disabled={ragBusy || !ragQuery.trim()}
                className="px-3 py-2 rounded-xl bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1"
              >
                <Search className="w-3.5 h-3.5" />
                {ragBusy ? '...' : 'Tìm'}
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {['Chiết khấu B2B 30tr?', 'Bảo hành POS mấy tháng?', 'Quy trình đơn VIP?'].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void handleQuickRagSearch(q)}
                  className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-emerald-500/20 border border-white/10 text-[10.5px] text-slate-200"
                >
                  🔍 {q}
                </button>
              ))}
            </div>

            {ragAnswer && (
              <div className="p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-400/40 text-slate-100 leading-relaxed whitespace-pre-line">
                {ragAnswer}
              </div>
            )}

            {ragHits.map((h) => (
              <div key={h.chunkId} className="p-2.5 rounded-xl bg-slate-900/85 border border-white/10 space-y-1 text-[11px]">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-cyan-300 truncate">📚 {h.docTitle}</span>
                  <span className="font-mono text-emerald-300">Score {h.score}</span>
                </div>
                <p className="text-slate-300 line-clamp-3">{h.text}</p>
              </div>
            ))}
          </div>
        ) : subTab === 'WORKFLOW' ? (
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-rose-300 flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5" />
                Điều khiển nhanh Dây chuyền Đa Agent ({workflows.length})
              </span>
              <button
                type="button"
                onClick={() => useOfficeStore.getState().openBusinessOS('KNOWLEDGE')}
                className="text-[10px] font-bold text-cyan-300 underline"
              >
                Mở trình tạo full →
              </button>
            </div>

            {wfStatusMsg && (
              <div className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold">
                {wfStatusMsg}
              </div>
            )}

            <div className="space-y-2">
              {workflows.map((wf) => (
                <div key={wf.id} className="p-2.5 rounded-xl bg-slate-900/90 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white truncate">{wf.name}</span>
                    <button
                      type="button"
                      onClick={() => void handleToggleMiniWf(wf)}
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-black border shrink-0 ${
                        wf.enabled
                          ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                          : 'bg-white/5 border-white/15 text-slate-400'
                      }`}
                    >
                      {wf.enabled ? '● BẬT' : '○ TẮT'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1 text-[9.5px]">
                    {wf.nodes.map((n) => (
                      <span key={n.id} className="px-1.5 py-0.5 rounded bg-slate-950 border border-white/10 text-cyan-200">
                        {n.role}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-slate-400">Đã chạy {wf.runCount} lần</span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={runningWfId === wf.id}
                        onClick={() => void handleRunMiniWf(wf, true)}
                        className="px-2 py-0.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-400 text-cyan-200 hover:text-slate-950 font-black flex items-center gap-1"
                      >
                        <Play className="w-2.5 h-2.5" />
                        {runningWfId === wf.id ? '...' : 'Thử'}
                      </button>
                      <button
                        type="button"
                        disabled={runningWfId === wf.id}
                        onClick={() => void handleRunMiniWf(wf, false)}
                        className="px-2 py-0.5 rounded-lg bg-emerald-400 text-slate-950 font-black flex items-center gap-1"
                      >
                        <Zap className="w-2.5 h-2.5" />
                        Chạy thật
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Quick Executive Prompt Chips (Adapts to ASK / TOOLS / MEETING mode) */}
            {subTab === 'TOOLS' ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1">
                    <Zap className="w-3 h-3" />
                    AI Thực Thi Việc Thật (Ghi DB · VietQR · Zalo · Video)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const r = exportDailyReportToExcel();
                      useOfficeStore.getState().addNotification('success', `📊 Đã tải file ${r.fileName}!`);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-extrabold text-emerald-200 flex items-center gap-1"
                  >
                    <FileSpreadsheet className="w-3 h-3" />
                    Excel ngày
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {TOOL_QUICK_COMMANDS.map((tc) => (
                    <button
                      key={tc.label}
                      type="button"
                      disabled={thinking}
                      onClick={() => void runToolAction(tc.prompt)}
                      className="text-left px-2.5 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/25 border border-amber-400/30 text-[11px] font-bold text-amber-100 transition disabled:opacity-50"
                    >
                      {tc.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : subTab === 'MEETING' ? (
              <div className="p-2.5 rounded-xl bg-fuchsia-500/10 border border-fuchsia-400/30 space-y-2 text-[11px] text-fuchsia-100">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-fuchsia-300 flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5" />
                    Họp Đối Đáp Trực Tiếp Bằng Giọng Nói 3D
                  </span>
                  <button
                    type="button"
                    onClick={() => startVoicedMeeting('TECH_AI_4FLOORS', { forceEnableVoice: true, focusCamera: true })}
                    className="px-2 py-0.5 rounded-lg bg-fuchsia-400 text-slate-950 font-black text-[10px]"
                  >
                    ▶ Họp 4 tầng
                  </button>
                </div>
                <div className="flex flex-col gap-1">
                  {MEETING_PRESETS.map((mp) => (
                    <button
                      key={mp.label}
                      type="button"
                      disabled={thinking}
                      onClick={() => void runLiveMeeting(mp.q)}
                      className="text-left px-2.5 py-1.5 rounded-lg bg-slate-950/75 hover:bg-fuchsia-500/25 border border-white/10 text-[10.5px] font-bold text-slate-100 transition"
                    >
                      {mp.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-400" />
                    Hỏi nhanh 1 chạm (12 lãnh đạo 4 tầng)
                  </span>
                  <select
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value as AgentRole)}
                    className="bg-slate-900 border border-white/15 rounded-lg px-2 py-0.5 text-[10.5px] text-cyan-200 font-bold max-w-[180px]"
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
            )}

            {/* Free-form Prompt Input + Live Vietnamese Microphone */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (subTab === 'TOOLS') void runToolAction(input);
                else if (subTab === 'MEETING') void runLiveMeeting(input);
                else void runPrompt(input);
              }}
              className="flex gap-1.5"
            >
              <button
                type="button"
                onClick={toggleVoiceMic}
                className={`px-2.5 py-2 rounded-xl border font-bold text-xs flex items-center justify-center transition shrink-0 ${
                  listening
                    ? 'bg-rose-500 border-rose-300 text-white animate-pulse'
                    : 'bg-white/[0.07] hover:bg-white/15 border-white/15 text-cyan-300'
                }`}
                title="Bấm để nói tiếng Việt trực tiếp (Web Speech API)"
              >
                {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  listening
                    ? '🔴 Đang nghe Chủ tịch nói tiếng Việt...'
                    : subTab === 'TOOLS'
                    ? 'VD: Nhập thêm 20 cái CLAW-ENT hoặc gửi Zalo ngay...'
                    : subTab === 'MEETING'
                    ? 'Nói/gõ chủ đề họp để @CEO @CFO @CMO thảo luận...'
                    : `Hỏi ${targetRole} bất cứ điều gì về công ty...`
                }
                className="flex-1 bg-slate-950/90 border border-cyan-500/35 focus:border-cyan-400 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={thinking || !input.trim()}
                className="px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 disabled:opacity-40 text-slate-950 font-black text-xs flex items-center gap-1 transition shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                {thinking ? '...' : subTab === 'TOOLS' ? 'Chạy' : subTab === 'MEETING' ? 'Họp' : 'Hỏi'}
              </button>
            </form>

            {/* AI Conversation Feed */}
            <div className="space-y-2">
              {history.length > 0 && (
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>Lịch sử hội thoại ({history.length})</span>
                  <button
                    type="button"
                    onClick={() => setHistory([])}
                    className="hover:text-rose-300 flex items-center gap-1 font-bold"
                  >
                    <Trash2 className="w-3 h-3" />
                    Xóa lịch sử
                  </button>
                </div>
              )}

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
                    Chọn 1 trong 6 tab ở trên, kéo góc dưới trái để thay đổi kích thước bảng hoặc bấm Micro nói trực tiếp bằng tiếng Việt.
                  </div>
                </div>
              )}

              {history.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl bg-slate-900/90 border border-white/10 space-y-1.5 text-[11.5px]"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-black text-cyan-300">{item.role}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400 font-mono">
                        {item.provider}
                        {item.latencyMs ? ` · ${item.latencyMs}ms` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (audioManager.getVoiceMode() === 'OFF') {
                            useOfficeStore.getState().setVoiceMode('FOCUS', { silent: true });
                          }
                          audioManager.speakVietnamese(item.reply, item.role, 'URGENT');
                        }}
                        className="p-1 rounded bg-white/5 hover:bg-cyan-500/25 text-cyan-300"
                        title="Đọc lại bằng giọng nói 3D"
                      >
                        <Volume2 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(item.reply);
                          setCopiedId(item.id);
                          window.setTimeout(() => setCopiedId((c) => (c === item.id ? null : c)), 1800);
                        }}
                        className="p-1 rounded bg-white/5 hover:bg-white/15 text-slate-300"
                        title="Sao chép câu trả lời"
                      >
                        {copiedId === item.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSendReplyToZalo(item)}
                        className="p-1 rounded bg-[#0068FF]/25 hover:bg-[#0068FF] text-sky-300 hover:text-white"
                        title="Chuyển tiếp câu trả lời này về Bot Zalo"
                      >
                        {zaloSentId === item.id ? <Check className="w-3 h-3 text-emerald-300" /> : <MessageCircle className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                  <div className="text-slate-400 text-[10.5px] italic">“{item.prompt}”</div>
                  <div className="text-slate-100 leading-relaxed whitespace-pre-line">{item.reply}</div>
                  {item.citations && item.citations.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {item.citations.map((c, idx) => (
                        <span
                          key={`${c.docTitle}-${idx}`}
                          className="px-1.5 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-400/35 text-[9.5px] font-bold text-cyan-200"
                        >
                          📚 Nguồn: {c.docTitle}
                        </span>
                      ))}
                    </div>
                  )}
                  {item.executed && item.executed.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {item.executed.map((ex, idx) => (
                        <div
                          key={`${ex.tool}-${idx}`}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                            ex.ok
                              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                              : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                          }`}
                          title={ex.detail}
                        >
                          {ex.badge}
                          {ex.data?.qrUrl && (
                            <a
                              href={ex.data.qrUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ml-1.5 underline text-cyan-300"
                            >
                              Mở QR
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Bottom Resize Handle Bar (Thanh kéo giãn kích thước trực quan) */}
      <div className="shrink-0 px-3 py-1 border-t border-white/10 bg-slate-950/85 flex items-center justify-between text-[9.5px] text-slate-400">
        <div
          onMouseDown={(e) => {
            e.preventDefault();
            setExpanded(false);
            resizeStateRef.current = {
              startX: e.clientX,
              startY: e.clientY,
              origW: effWidth,
              origH: effHeight,
            };
          }}
          className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-500/15 hover:bg-cyan-400/30 border border-cyan-400/35 text-cyan-300 font-bold cursor-nesw-resize"
          title="Giữ và kéo góc này để chỉnh rộng / cao bảng AI Brain"
        >
          ↙ Kéo đổi cỡ
        </div>
        <span>Cuộn mượt · Giữ tiêu đề để di chuyển</span>
      </div>
    </div>
  );
};
