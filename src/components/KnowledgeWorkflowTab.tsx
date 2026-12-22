import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  GitBranch,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import { BACKEND_ORIGIN } from '../config/api';
import { getAuthHeaders } from '../services/authService';
import { syncBusinessWithCloud } from '../services/cloudSync';

interface KbDocSummary {
  id: string;
  title: string;
  category: string;
  tags: string[];
  chunkCount: number;
  sizeBytes: number;
  preview: string;
  createdAt: string;
}

interface KbOverview {
  totalDocs: number;
  totalChunks: number;
  storageDir: string;
  queryStats: { totalSearches: number; totalHits: number; lastQueryAt: string | null };
  docs: KbDocSummary[];
}

interface KbSearchHit {
  chunkId: string;
  docId: string;
  docTitle: string;
  category: string;
  chunkIndex: number;
  text: string;
  score: number;
  matchedTerms: string[];
}

interface WorkflowNode {
  id: string;
  type: string;
  role: string;
  title: string;
  config?: Record<string, unknown>;
}

interface WorkflowItem {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  trigger: string;
  condition: Record<string, unknown>;
  nodes: WorkflowNode[];
  runCount: number;
  lastRunAt: string | null;
}

interface WorkflowStepResult {
  nodeId: string;
  type: string;
  role: string;
  title: string;
  status: 'SUCCESS' | 'ERROR';
  durationMs: number;
  output: string;
  qrUrl?: string;
  citations?: string[];
}

interface WorkflowRunRecord {
  runId: string;
  workflowId: string;
  workflowName: string;
  trigger: string;
  dryRun: boolean;
  status: string;
  totalDurationMs: number;
  steps: WorkflowStepResult[];
  ranAt: string;
}

interface WorkflowOverview {
  triggerTypes: { id: string; label: string }[];
  nodeCatalog: { type: string; defaultRole: string; label: string }[];
  workflows: WorkflowItem[];
  recentRuns: WorkflowRunRecord[];
}

const KB_CATEGORIES = [
  'Bảng giá & Chiết khấu',
  'Bảo hành & Giao vận',
  'Quy trình SOP',
  'Hợp đồng mẫu',
  'Tài liệu sản phẩm',
  'Tài liệu nội bộ',
];

const QUICK_RAG_TESTS = [
  'Chính sách bảo hành phần cứng POS và Server bao nhiêu tháng?',
  'Đơn B2B trên 30 triệu được chiết khấu bao nhiêu phần trăm?',
  'Quy trình SOP xử lý đơn hàng VIP trên 10 triệu gồm mấy bước?',
];

export const KnowledgeWorkflowTab: React.FC = () => {
  const [subTab, setSubTab] = useState<'RAG' | 'WORKFLOW'>('RAG');

  // --- RAG Knowledge Brain state ---
  const [kb, setKb] = useState<KbOverview | null>(null);
  const [kbLoading, setKbLoading] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState(KB_CATEGORIES[0]);
  const [docTags, setDocTags] = useState('');
  const [docContent, setDocContent] = useState('');
  const [kbNotice, setKbNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [expandedDoc, setExpandedDoc] = useState<{ id: string; content: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [ragQuery, setRagQuery] = useState('');
  const [ragSearching, setRagSearching] = useState(false);
  const [ragHits, setRagHits] = useState<KbSearchHit[]>([]);
  const [ragAiAnswer, setRagAiAnswer] = useState<{
    reply: string;
    modelUsed?: string;
    citations?: { docTitle: string; score: number }[];
  } | null>(null);

  // --- AI Workflow Engine state ---
  const [wfData, setWfData] = useState<WorkflowOverview | null>(null);
  const [wfNotice, setWfNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [runningWfId, setRunningWfId] = useState<string | null>(null);
  const [activeRun, setActiveRun] = useState<WorkflowRunRecord | null>(null);
  const [showCreateWf, setShowCreateWf] = useState(false);
  const [newWfName, setNewWfName] = useState('');
  const [newWfDesc, setNewWfDesc] = useState('');
  const [newWfTrigger, setNewWfTrigger] = useState('ORDER_CREATED');
  const [newWfMinAmount, setNewWfMinAmount] = useState('5000000');
  const [newWfNodes, setNewWfNodes] = useState<WorkflowNode[]>([
    { id: 'n1', type: 'CHECK_STOCK', role: '@Warehouse', title: 'Kiểm tra & khóa tồn kho' },
    { id: 'n2', type: 'AI_DRAFT_CONTRACT', role: '@Legal', title: 'AI soạn tóm tắt hợp đồng theo RAG' },
    { id: 'n3', type: 'SEND_ZALO_ALERT', role: '@Secretary', title: 'Báo cáo ngay qua Bot Zalo' },
  ]);

  const loadKb = useCallback(async () => {
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/kb/docs`);
      const data = await resp.json();
      if (data?.ok) setKb(data);
    } catch {
      // backend offline
    }
  }, []);

  const loadWorkflows = useCallback(async () => {
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/workflows`);
      const data = await resp.json();
      if (data?.ok) setWfData(data);
    } catch {
      // backend offline
    }
  }, []);

  useEffect(() => {
    void loadKb();
    void loadWorkflows();
  }, [loadKb, loadWorkflows]);

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setKbLoading(true);
    setKbNotice(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Không đọc được file từ máy.'));
        reader.readAsDataURL(file);
      });
      const resp = await fetch(`${BACKEND_ORIGIN}/api/kb/docs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          title: file.name,
          fileName: file.name,
          category: docCategory,
          tags: docTags,
          fileBase64: base64,
        }),
      });
      const data = await resp.json();
      if (resp.ok && data?.ok) {
        if (data.overview) setKb(data.overview);
        setKbNotice({
          ok: true,
          text: `✅ Đã nạp "${data.doc.title}" (${data.doc.chunkCount} đoạn tri thức) — 60 AI Agents & /shop đã học xong!`,
        });
      } else {
        setKbNotice({ ok: false, text: data?.error || 'Không nạp được tài liệu.' });
      }
    } catch (err) {
      setKbNotice({ ok: false, text: err instanceof Error ? err.message : 'Lỗi tải file.' });
    } finally {
      setKbLoading(false);
    }
  };

  const handleSaveTextDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docContent.trim()) return;
    setKbLoading(true);
    setKbNotice(null);
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/kb/docs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          title: docTitle.trim() || `TaiLieu_${new Date().toLocaleDateString('vi-VN').replace(/\//g, '-')}.md`,
          category: docCategory,
          tags: docTags,
          content: docContent,
        }),
      });
      const data = await resp.json();
      if (resp.ok && data?.ok) {
        if (data.overview) setKb(data.overview);
        setDocTitle('');
        setDocTags('');
        setDocContent('');
        setKbNotice({
          ok: true,
          text: `✅ Đã lập chỉ mục "${data.doc.title}" (${data.doc.chunkCount} chunks) vào Kho Tri Thức RAG!`,
        });
      } else {
        setKbNotice({ ok: false, text: data?.error || 'Không lưu được tài liệu.' });
      }
    } catch {
      setKbNotice({ ok: false, text: 'Lỗi kết nối máy chủ.' });
    } finally {
      setKbLoading(false);
    }
  };

  const handleDeleteDoc = async (id: string) => {
    const resp = await fetch(`${BACKEND_ORIGIN}/api/kb/docs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const data = await resp.json();
    if (data?.overview) setKb(data.overview);
    if (expandedDoc?.id === id) setExpandedDoc(null);
  };

  const handleInspectDoc = async (id: string) => {
    if (expandedDoc?.id === id) {
      setExpandedDoc(null);
      return;
    }
    const resp = await fetch(`${BACKEND_ORIGIN}/api/kb/docs/${encodeURIComponent(id)}`);
    const data = await resp.json();
    if (data?.ok && data.doc) {
      setExpandedDoc({ id, content: data.doc.content });
    }
  };

  const handleRagSearch = async (queryOverride?: string, askAi = true) => {
    const q = (queryOverride ?? ragQuery).trim();
    if (!q) return;
    if (queryOverride) setRagQuery(queryOverride);
    setRagSearching(true);
    setRagAiAnswer(null);
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/kb/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, askAi, topK: 4 }),
      });
      const data = await resp.json();
      if (data?.ok) {
        setRagHits(Array.isArray(data.hits) ? data.hits : []);
        setRagAiAnswer(data.aiAnswer || null);
        void loadKb();
      }
    } finally {
      setRagSearching(false);
    }
  };

  const handleToggleWf = async (wf: WorkflowItem) => {
    const resp = await fetch(`${BACKEND_ORIGIN}/api/workflows/${encodeURIComponent(wf.id)}/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ enabled: !wf.enabled }),
    });
    const data = await resp.json();
    if (data?.overview) setWfData(data.overview);
  };

  const handleDeleteWf = async (id: string) => {
    const resp = await fetch(`${BACKEND_ORIGIN}/api/workflows/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const data = await resp.json();
    if (data?.overview) setWfData(data.overview);
  };

  const handleRunWf = async (wf: WorkflowItem, dryRun: boolean) => {
    setRunningWfId(wf.id);
    setWfNotice(null);
    try {
      const resp = await fetch(`${BACKEND_ORIGIN}/api/workflows/${encodeURIComponent(wf.id)}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          dryRun,
          payload: {
            amount: 15_000_000,
            order: { id: 'ORD-DEMO-VIP', customerName: 'Công ty Đối Tác VIP', total: 15_000_000 },
          },
        }),
      });
      const data = await resp.json();
      if (resp.ok && data?.ok) {
        setActiveRun(data.run);
        if (data.overview) setWfData(data.overview);
        setWfNotice({
          ok: true,
          text: `✅ Đã chạy ${dryRun ? 'thử' : 'THẬT'} "${wf.name}" xong ${data.run.steps.length} bước trong ${data.run.totalDurationMs}ms!`,
        });
        if (!dryRun) void syncBusinessWithCloud(false);
      } else {
        setWfNotice({ ok: false, text: data?.error || 'Lỗi chạy Workflow.' });
      }
    } catch {
      setWfNotice({ ok: false, text: 'Không kết nối được máy chủ Workflow.' });
    } finally {
      setRunningWfId(null);
    }
  };

  const handleCreateWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWfName.trim() || newWfNodes.length === 0) return;
    const condition: Record<string, unknown> = {};
    if (newWfTrigger === 'ORDER_CREATED' && Number(newWfMinAmount) > 0) {
      condition.minAmountVnd = Number(newWfMinAmount);
    }
    const resp = await fetch(`${BACKEND_ORIGIN}/api/workflows`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({
        name: newWfName.trim(),
        description: newWfDesc.trim() || `Dây chuyền ${newWfNodes.length} bước tự động đa nhân sự AI`,
        trigger: newWfTrigger,
        condition,
        nodes: newWfNodes,
        enabled: true,
      }),
    });
    const data = await resp.json();
    if (resp.ok && data?.ok) {
      if (data.overview) setWfData(data.overview);
      setNewWfName('');
      setNewWfDesc('');
      setShowCreateWf(false);
      setWfNotice({ ok: true, text: `🚀 Đã tạo & kích hoạt Workflow "${data.workflow.name}"!` });
    } else {
      setWfNotice({ ok: false, text: data?.error || 'Không tạo được Workflow.' });
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('RAG')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition ${
              subTab === 'RAG'
                ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 shadow-lg'
                : 'bg-white/[0.06] text-slate-300 hover:bg-white/12'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            🧠 Kho Tri Thức Nội Bộ RAG ({kb?.totalDocs ?? 0} tài liệu · {kb?.totalChunks ?? 0} đoạn)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('WORKFLOW')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition ${
              subTab === 'WORKFLOW'
                ? 'bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950 shadow-lg'
                : 'bg-white/[0.06] text-slate-300 hover:bg-white/12'
            }`}
          >
            <GitBranch className="w-4 h-4" />
            🔗 Dây Chuyền Tự Động Hóa AI ({wfData?.workflows?.length ?? 0} luồng)
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            void loadKb();
            void loadWorkflows();
          }}
          className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 text-[11px] font-bold text-cyan-200 flex items-center gap-1"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Làm mới
        </button>
      </div>

      {/* ===================================================================== */}
      {/* SUB-TAB 1: COMPANY KNOWLEDGE BRAIN (RAG)                              */}
      {/* ===================================================================== */}
      {subTab === 'RAG' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left 7 Cols: Upload/Add Doc + Indexed Docs List */}
          <div className="lg:col-span-7 space-y-3">
            <div className="p-3.5 rounded-2xl bg-slate-900/85 border border-cyan-400/30 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-black text-white flex items-center gap-1.5">
                    <Upload className="w-4 h-4 text-cyan-400" />
                    Nạp Tài Liệu Cho 60 Nhân Sự AI, Bot Zalo &amp; Chat /shop Học Ngay
                  </div>
                  <div className="text-[10.5px] text-slate-400">
                    Hỗ trợ tải tệp <code className="text-cyan-300">.pdf, .txt, .md, .csv, .json</code> hoặc dán trực tiếp bảng giá, chính sách bảo hành, SOP.
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,.csv,.json,.pdf"
                  onChange={handleUploadFile}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={kbLoading}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs flex items-center gap-1.5 shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Tải File Lên
                </button>
              </div>

              <form onSubmit={handleSaveTextDoc} className="space-y-2 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="Tên tài liệu (VD: ChinhSach_2026.md)"
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-white"
                  />
                  <select
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-cyan-200 font-semibold"
                  >
                    {KB_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    value={docTags}
                    onChange={(e) => setDocTags(e.target.value)}
                    placeholder="Từ khóa (VD: giá, bảo hành, ship)"
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-white"
                  />
                </div>
                <textarea
                  rows={3}
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  placeholder="Dán nội dung bảng giá chiết khấu, quy trình SOP, điều khoản bảo hành tại đây để AI trích nguồn chính xác..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white text-xs leading-relaxed"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-400">
                    Lưu bền vững tại <code className="text-emerald-300">/data/rag_kb</code> · Đã phục vụ{' '}
                    <b>{kb?.queryStats?.totalSearches ?? 0}</b> lượt truy xuất ({kb?.queryStats?.totalHits ?? 0} khớp nguồn)
                  </span>
                  <button
                    type="submit"
                    disabled={kbLoading || !docContent.trim()}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-slate-950 font-black text-xs"
                  >
                    {kbLoading ? 'Đang lập chỉ mục...' : '+ Lưu vào Kho Tri Thức'}
                  </button>
                </div>
              </form>

              {kbNotice && (
                <div
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold ${
                    kbNotice.ok
                      ? 'bg-emerald-500/15 border border-emerald-400/40 text-emerald-200'
                      : 'bg-rose-500/15 border border-rose-400/40 text-rose-200'
                  }`}
                >
                  {kbNotice.text}
                </div>
              )}
            </div>

            {/* Indexed Docs List */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-slate-200">
                📚 Tài liệu đã lập chỉ mục ({kb?.docs?.length ?? 0})
              </div>
              {(kb?.docs || []).map((doc) => (
                <div
                  key={doc.id}
                  className="p-3 rounded-xl bg-slate-900/80 border border-white/10 space-y-1.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-white flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span className="truncate">{doc.title}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px]">
                        <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-200 border border-cyan-400/30 font-bold">
                          {doc.category}
                        </span>
                        <span className="text-slate-400">
                          {doc.chunkCount} chunks · {(doc.sizeBytes / 1024).toFixed(1)} KB
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleInspectDoc(doc.id)}
                        className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/15 text-[10.5px] font-bold text-slate-200"
                      >
                        {expandedDoc?.id === doc.id ? 'Thu gọn' : 'Xem'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteDoc(doc.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                        title="Xóa tài liệu"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {expandedDoc?.id === doc.id ? (
                    <pre className="p-2.5 rounded-lg bg-slate-950 border border-white/10 text-[11px] text-slate-200 whitespace-pre-wrap max-h-48 overflow-y-auto font-sans">
                      {expandedDoc.content}
                    </pre>
                  ) : (
                    <p className="text-[11px] text-slate-400 line-clamp-2">{doc.preview}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Right 5 Cols: Live RAG Search & AI Citation Playground */}
          <div className="lg:col-span-5 p-3.5 rounded-2xl bg-slate-950/90 border border-emerald-400/30 space-y-3">
            <div>
              <div className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                Kiểm Thử Truy Xuất RAG &amp; Trích Nguồn Gemini 3
              </div>
              <p className="text-[10.5px] text-slate-400 mt-0.5">
                Hỏi thử bất kỳ chính sách nào để xem AI tự tìm đúng đoạn tài liệu và trả lời kèm <code className="text-emerald-300">[Nguồn: ...]</code>.
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              {QUICK_RAG_TESTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void handleRagSearch(q, true)}
                  className="text-left px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-emerald-500/20 border border-white/10 text-[11px] text-slate-200 transition"
                >
                  🔍 {q}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleRagSearch(undefined, true);
              }}
              className="flex gap-1.5"
            >
              <input
                value={ragQuery}
                onChange={(e) => setRagQuery(e.target.value)}
                placeholder="Nhập câu hỏi kiểm tra tri thức nội bộ..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white"
              />
              <button
                type="submit"
                disabled={ragSearching || !ragQuery.trim()}
                className="px-3.5 py-2 rounded-xl bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1 shrink-0 disabled:opacity-40"
              >
                <Search className="w-3.5 h-3.5" />
                {ragSearching ? '...' : 'Hỏi RAG'}
              </button>
            </form>

            {ragAiAnswer && (
              <div className="p-3 rounded-xl bg-gradient-to-br from-emerald-950/60 to-cyan-950/50 border border-emerald-400/40 space-y-2 text-xs">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-black text-emerald-300">🤖 Câu trả lời AI có trích nguồn</span>
                  <span className="font-mono text-cyan-300">{ragAiAnswer.modelUsed}</span>
                </div>
                <div className="text-slate-100 leading-relaxed whitespace-pre-line">{ragAiAnswer.reply}</div>
                {ragAiAnswer.citations && ragAiAnswer.citations.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1 border-t border-white/10">
                    {ragAiAnswer.citations.map((c, idx) => (
                      <span
                        key={`${c.docTitle}-${idx}`}
                        className="px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-[10px] font-bold text-cyan-200"
                      >
                        📚 {c.docTitle} (score {c.score})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {ragHits.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-bold text-slate-400">
                  Các đoạn (chunks) khớp ngữ nghĩa cao nhất ({ragHits.length}):
                </div>
                {ragHits.map((h) => (
                  <div
                    key={h.chunkId}
                    className="p-2.5 rounded-xl bg-slate-900/90 border border-white/10 space-y-1 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-bold text-cyan-300 truncate">
                        {h.docTitle} · đoạn #{h.chunkIndex}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono font-bold shrink-0">
                        Score {h.score}
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed line-clamp-4">{h.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: MULTI-AGENT AI WORKFLOW ENGINE                             */}
      {/* ===================================================================== */}
      {subTab === 'WORKFLOW' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-300">
              Khi có sự kiện thật (<b className="text-white">/shop đơn mới · SePay tiền về · Tồn kho thấp · Lịch 08:30</b>), dây chuyền tự chạy chuỗi nhân sự AI và đồng bộ diễn hoạt lên Tòa nhà 3D!
            </div>
            <button
              type="button"
              onClick={() => setShowCreateWf((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {showCreateWf ? 'Đóng trình tạo' : 'Tạo Workflow mới'}
            </button>
          </div>

          {wfNotice && (
            <div
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 ${
                wfNotice.ok
                  ? 'bg-emerald-500/15 border border-emerald-400/40 text-emerald-200'
                  : 'bg-rose-500/15 border border-rose-400/40 text-rose-200'
              }`}
            >
              {wfNotice.ok && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{wfNotice.text}</span>
            </div>
          )}

          {/* Visual Custom Workflow Builder */}
          {showCreateWf && (
            <form
              onSubmit={handleCreateWorkflow}
              className="p-4 rounded-2xl bg-slate-900/90 border border-amber-400/40 space-y-3 text-xs"
            >
              <div className="font-black text-amber-300 flex items-center gap-1.5">
                <Zap className="w-4 h-4" />
                Trình Tạo Dây Chuyền Tự Động Hóa Đa Agent
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                <input
                  required
                  value={newWfName}
                  onChange={(e) => setNewWfName(e.target.value)}
                  placeholder="Tên Workflow (VD: Luồng Chăm Sóc Đơn > 5tr)"
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white"
                />
                <select
                  value={newWfTrigger}
                  onChange={(e) => setNewWfTrigger(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-amber-200 font-bold"
                >
                  {(wfData?.triggerTypes || []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                {newWfTrigger === 'ORDER_CREATED' ? (
                  <input
                    type="number"
                    value={newWfMinAmount}
                    onChange={(e) => setNewWfMinAmount(e.target.value)}
                    placeholder="Điều kiện giá trị đơn tối thiểu (VNĐ)"
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-mono"
                  />
                ) : (
                  <input
                    value={newWfDesc}
                    onChange={(e) => setNewWfDesc(e.target.value)}
                    placeholder="Mô tả ngắn quy trình..."
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white"
                  />
                )}
              </div>

              {/* Addable Node Palette */}
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-bold text-slate-400">Bấm thêm bước (Node) vào dây chuyền:</div>
                <div className="flex flex-wrap gap-1.5">
                  {(wfData?.nodeCatalog || []).map((nc) => (
                    <button
                      key={nc.type}
                      type="button"
                      onClick={() =>
                        setNewWfNodes((prev) => [
                          ...prev,
                          {
                            id: `n${Date.now().toString(36).slice(-3)}`,
                            type: nc.type,
                            role: nc.defaultRole,
                            title: nc.label,
                          },
                        ])
                      }
                      className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-cyan-500/20 border border-white/10 text-[10.5px] font-bold text-cyan-200"
                    >
                      + {nc.defaultRole} · {nc.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Current Visual Chain */}
              <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-slate-950/90 border border-white/10">
                {newWfNodes.map((n, idx) => (
                  <React.Fragment key={n.id + idx}>
                    <div className="px-2.5 py-1 rounded-lg bg-indigo-500/20 border border-indigo-400/40 text-[11px] font-bold text-white flex items-center gap-1.5">
                      <span className="text-cyan-300">{n.role}</span>
                      <span>{n.title}</span>
                      <button
                        type="button"
                        onClick={() => setNewWfNodes((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-rose-400"
                      >
                        ×
                      </button>
                    </div>
                    {idx < newWfNodes.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-slate-500" />}
                  </React.Fragment>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-400 text-slate-950 font-black text-xs"
                >
                  💾 Lưu &amp; Kích Hoạt Workflow
                </button>
              </div>
            </form>
          )}

          {/* Workflows List */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {(wfData?.workflows || []).map((wf) => (
              <div
                key={wf.id}
                className={`p-3.5 rounded-2xl border space-y-2.5 transition ${
                  wf.enabled
                    ? 'bg-slate-900/90 border-cyan-400/35'
                    : 'bg-slate-950/70 border-white/10 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-black text-white">{wf.name}</div>
                    <p className="text-[11px] text-slate-400 mt-0.5">{wf.description}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleWf(wf)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                        wf.enabled
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                          : 'bg-white/5 border-white/15 text-slate-400'
                      }`}
                    >
                      {wf.enabled ? '● BẬT' : '○ TẮT'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteWf(wf.id)}
                      className="p-1 text-slate-500 hover:text-rose-400"
                      title="Xóa Workflow"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Visual Pipeline Diagram */}
                <div className="flex flex-wrap items-center gap-1 p-2 rounded-xl bg-slate-950/90 border border-white/10 text-[10px]">
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-200 font-black">
                    ⚡ {wf.trigger}
                  </span>
                  {wf.nodes.map((node) => (
                    <React.Fragment key={node.id}>
                      <ArrowRight className="w-3 h-3 text-slate-600 shrink-0" />
                      <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-slate-200 font-semibold">
                        <b className="text-cyan-300">{node.role}</b> {node.title}
                      </span>
                    </React.Fragment>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10.5px]">
                  <span className="text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Đã chạy: <b className="text-white">{wf.runCount}</b> lần
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={runningWfId === wf.id}
                      onClick={() => void handleRunWf(wf, true)}
                      className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-400 text-cyan-200 hover:text-slate-950 border border-cyan-400/40 font-black flex items-center gap-1 transition"
                    >
                      <Play className="w-3 h-3" />
                      {runningWfId === wf.id ? 'Đang chạy...' : 'Chạy thử'}
                    </button>
                    <button
                      type="button"
                      disabled={runningWfId === wf.id}
                      onClick={() => void handleRunWf(wf, false)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black flex items-center gap-1 transition"
                    >
                      <Zap className="w-3 h-3" />
                      Chạy thật
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Live Step-by-Step Execution Trace */}
          {activeRun && (
            <div className="p-4 rounded-2xl bg-slate-950/95 border border-emerald-400/40 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="font-black text-emerald-300">
                  ⚡ Kết quả thực thi: {activeRun.workflowName} ({activeRun.runId})
                </div>
                <span className="font-mono text-[11px] text-cyan-300">
                  {activeRun.status} · Tổng {activeRun.totalDurationMs}ms · {activeRun.dryRun ? 'Chạy thử' : 'Chạy thật'}
                </span>
              </div>
              <div className="space-y-1.5">
                {activeRun.steps.map((st, idx) => (
                  <div
                    key={st.nodeId + idx}
                    className="p-2.5 rounded-xl bg-slate-900/90 border border-white/10 text-[11px] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">
                        #{idx + 1} <span className="text-cyan-300">{st.role}</span> — {st.title}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                          st.status === 'SUCCESS'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {st.status} · {st.durationMs}ms
                      </span>
                    </div>
                    <div className="text-slate-300 leading-relaxed">{st.output}</div>
                    {st.qrUrl && (
                      <a
                        href={st.qrUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-[10.5px] font-bold text-cyan-300 underline"
                      >
                        📲 Mở mã VietQR vừa tạo
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent Run History */}
          {wfData && wfData.recentRuns.length > 0 && (
            <div className="p-3 rounded-2xl bg-slate-900/70 border border-white/10 space-y-2">
              <div className="text-xs font-extrabold text-slate-200">📜 Nhật ký chạy Workflow gần đây</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                {wfData.recentRuns.slice(0, 6).map((r) => (
                  <button
                    key={r.runId}
                    type="button"
                    onClick={() => setActiveRun(r)}
                    className="text-left p-2 rounded-xl bg-slate-950/80 hover:bg-white/[0.06] border border-white/10 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="truncate font-bold text-slate-200">{r.workflowName}</span>
                    <span className="font-mono text-[10px] text-emerald-300 shrink-0">
                      {r.steps.length} bước · {r.totalDurationMs}ms
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
