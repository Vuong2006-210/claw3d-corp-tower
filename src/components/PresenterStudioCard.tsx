import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  KeyRound,
  Mic2,
  Play,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Zap,
} from 'lucide-react';
import { AI_VIDEO_API_BASE as API_BASE, toAbsoluteBackendUrl } from '../config/api';
import { getAuthHeaders } from '../services/authService';
import { useBusinessStore } from '../store/businessStore';
import { saveAiBrainConfig, testLLMConnection } from '../engine/LLMClient';
import { TtsVoiceId } from '../engine/VideoGenerator';

export type PresenterLayoutMode = 'auto_aroll_pip' | 'split_stage' | 'presenter_only';

export interface PresenterItem {
  id: string;
  name: string;
  roleTitle: string;
  gender: 'male' | 'female';
  voice: TtsVoiceId;
  fileName: string;
  imageUrl: string;
  createdAt: string;
}

interface PresenterStudioCardProps {
  selectedPresenterId: string;
  onSelectPresenter: (p: PresenterItem | null) => void;
  presenterLayout: PresenterLayoutMode;
  onChangeLayout: (layout: PresenterLayoutMode) => void;
  onSyncVoice: (voice: TtsVoiceId) => void;
  onGeminiConnected?: () => void;
}

export const PresenterStudioCard: React.FC<PresenterStudioCardProps> = ({
  selectedPresenterId,
  onSelectPresenter,
  presenterLayout,
  onChangeLayout,
  onSyncVoice,
  onGeminiConnected,
}) => {
  const aiStatus = useBusinessStore((s) => s.aiBrainStatus);
  const companyProfile = useBusinessStore((s) => s.companyProfile);

  const [presenters, setPresenters] = useState<PresenterItem[]>([]);
  const [mcName, setMcName] = useState(companyProfile.name ? 'Ngọc Vương' : 'MC Đại Diện');
  const [mcRole, setMcRole] = useState(`Đại diện ${companyProfile.name || 'CLAW3D'}`);
  const [mcGender, setMcGender] = useState<'male' | 'female'>('male');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const userDisabledMcRef = useRef(false);
  const autoSelectedOnceRef = useRef(false);

  // Quick 1-Click Gemini Pro Connect Drawer
  const [showGeminiConnect, setShowGeminiConnect] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState(companyProfile.llmApiKey || '');
  const [testingGemini, setTestingGemini] = useState(false);
  const [geminiNotice, setGeminiNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Studio Pro: Real Lip-Sync (Fal.ai), Voice Clone (ElevenLabs) & Auto-Daily Video Scheduler
  const [showProDrawer, setShowProDrawer] = useState(false);
  const [proStatus, setProStatus] = useState<{
    lipSyncEnabled: boolean;
    lipSyncReady: boolean;
    falKeyPreview: string;
    voiceCloneEnabled: boolean;
    voiceCloneReady: boolean;
    elevenLabsKeyPreview: string;
    elevenLabsVoiceId: string;
    autoDailyEnabled: boolean;
    scheduleTime: string;
    targetPlatform: string;
    autoSendZaloApproval: boolean;
    lastRunAt?: string | null;
    pendingApproval?: {
      jobId: string;
      title: string;
      videoUrl?: string | null;
      status: string;
      createdAt?: string;
    } | null;
  } | null>(null);
  const [falKeyInput, setFalKeyInput] = useState('');
  const [elKeyInput, setElKeyInput] = useState('');
  const [elVoiceIdInput, setElVoiceIdInput] = useState('');
  const [schedTime, setSchedTime] = useState('09:00');
  const [proSaving, setProSaving] = useState(false);
  const [proMsg, setProMsg] = useState<string | null>(null);

  const loadProConfig = useCallback(async () => {
    try {
      const resp = await fetch(`${API_BASE}/pro-config`);
      const data = await resp.json();
      if (data?.ok) {
        setProStatus(data);
        setElVoiceIdInput(data.elevenLabsVoiceId || '');
        setSchedTime(data.scheduleTime || '09:00');
      }
    } catch {
      // ignore offline
    }
  }, []);

  const loadPresenters = useCallback(async () => {
    try {
      const resp = await fetch(`${API_BASE}/presenters`);
      const data = (await resp.json()) as { ok?: boolean; presenters?: PresenterItem[] };
      if (data.ok && Array.isArray(data.presenters)) {
        const mapped = data.presenters.map((p) => ({
          ...p,
          imageUrl: toAbsoluteBackendUrl(p.imageUrl),
        }));
        setPresenters(mapped);
        // Auto-select the newest saved MC portrait on first load so user's MC is always active & voice-matched
        if (mapped.length > 0 && !selectedPresenterId && !userDisabledMcRef.current && !autoSelectedOnceRef.current) {
          autoSelectedOnceRef.current = true;
          onSelectPresenter(mapped[0]);
          onSyncVoice(mapped[0].voice);
        }
      }
    } catch {
      // backend offline
    }
  }, [onSelectPresenter, onSyncVoice, selectedPresenterId]);

  useEffect(() => {
    void loadPresenters();
    void loadProConfig();
  }, [loadPresenters, loadProConfig]);

  const handleSaveProConfig = async (patch: Record<string, unknown>) => {
    setProSaving(true);
    setProMsg(null);
    try {
      const resp = await fetch(`${API_BASE}/pro-config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify(patch),
      });
      const data = await resp.json();
      if (resp.ok && data?.ok) {
        setProStatus(data);
        setFalKeyInput('');
        setElKeyInput('');
        setProMsg('✅ Đã lưu cấu hình Studio Pro vào /data!');
      } else {
        setProMsg(`⚠️ ${data?.error || 'Không lưu được cấu hình Studio Pro.'}`);
      }
    } catch {
      setProMsg('⚠️ Lỗi kết nối máy chủ.');
    } finally {
      setProSaving(false);
    }
  };

  const handleRunAutoScheduleNow = async () => {
    setProSaving(true);
    setProMsg('🎬 Đang kích hoạt tự động quay video sản phẩm & gửi Zalo duyệt...');
    try {
      const resp = await fetch(`${API_BASE}/pro-scheduler/run-now`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ presenterId: selectedPresenterId || undefined }),
      });
      const data = await resp.json();
      if (resp.ok && data?.ok) {
        setProStatus(data.proStatus || proStatus);
        setProMsg(`🚀 Đã khởi chạy dựng video "${data.title}" (Job: ${data.jobId}) — xong sẽ tự báo Zalo duyệt!`);
      } else {
        setProMsg(`⚠️ ${data?.error || 'Không chạy được lịch tự động.'}`);
      }
    } catch {
      setProMsg('⚠️ Không kết nối được máy chủ.');
    } finally {
      setProSaving(false);
    }
  };

  const handleApprovePendingVideo = async () => {
    setProSaving(true);
    try {
      const resp = await fetch(`${API_BASE}/pro-scheduler/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ note: 'Chủ tịch đã duyệt đăng' }),
      });
      const data = await resp.json();
      if (resp.ok && data?.ok) {
        setProStatus(data);
        setProMsg('✅ Đã duyệt đăng video tự động lên kênh!');
      }
    } finally {
      setProSaving(false);
    }
  };

  const activePresenter = presenters.find((p) => p.id === selectedPresenterId) || null;

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Không đọc được ảnh từ máy.'));
        reader.readAsDataURL(file);
      });

      const resp = await fetch(`${API_BASE}/presenters`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: mcName.trim() || 'MC Đại Diện',
          roleTitle: mcRole.trim() || `Đại diện ${companyProfile.name || 'CLAW3D'}`,
          gender: mcGender,
          dataUrl,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        presenter?: PresenterItem;
        presenters?: PresenterItem[];
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.presenter) {
        throw new Error(data.error || 'Lỗi lưu ảnh người thuyết trình.');
      }

      const mappedList = (data.presenters || []).map((p) => ({
        ...p,
        imageUrl: toAbsoluteBackendUrl(p.imageUrl),
      }));
      setPresenters(mappedList);

      const created: PresenterItem = {
        ...data.presenter,
        imageUrl: toAbsoluteBackendUrl(data.presenter.imageUrl),
      };
      onSelectPresenter(created);
      onSyncVoice(created.voice);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Lỗi tải ảnh lên máy chủ.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeletePresenter = async (id: string) => {
    try {
      const resp = await fetch(`${API_BASE}/presenters/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = (await resp.json()) as { ok?: boolean; presenters?: PresenterItem[] };
      if (data.ok) {
        const mapped = (data.presenters || []).map((p) => ({
          ...p,
          imageUrl: toAbsoluteBackendUrl(p.imageUrl),
        }));
        setPresenters(mapped);
        if (selectedPresenterId === id) {
          onSelectPresenter(null);
        }
      }
    } catch {
      // ignore
    }
  };

  const handleConnectGeminiPro = async () => {
    const key = geminiKeyInput.trim();
    if (!key) {
      setGeminiNotice({ ok: false, text: 'Vui lòng dán mã Gemini API Key (bắt đầu bằng AIza...) lấy từ Google AI Studio.' });
      return;
    }
    setTestingGemini(true);
    setGeminiNotice(null);
    await saveAiBrainConfig({
      provider: 'GEMINI',
      apiKey: key,
      model: '',
    });
    const res = await testLLMConnection('GEMINI', key);
    setGeminiNotice({ ok: res.ok, text: res.message });
    setTestingGemini(false);
    if (res.ok) {
      setShowGeminiConnect(false);
      onGeminiConnected?.();
    }
  };

  const geminiReady = aiStatus.detected.gemini;

  return (
    <div className="space-y-2.5">
      {/* 1. Gemini Pro Auto-Connect Status & 1-Click Key Linker */}
      <div className="p-2.5 rounded-xl bg-gradient-to-r from-indigo-950/75 via-slate-900/90 to-cyan-950/65 border border-cyan-400/35 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                geminiReady ? 'bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]' : 'bg-amber-400'
              }`}
            />
            <span className="font-extrabold text-white flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
              Đạo Diễn Gemini Pro:
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                geminiReady
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                  : 'bg-amber-500/15 border-amber-400/35 text-amber-200'
              }`}
            >
              {geminiReady
                ? '🟢 Tự động kết nối (Gemini 3 Flash / 3.1 Lite)'
                : '⚡ Chưa gắn Key Gemini (đang dùng Auto-AI)'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-cyan-200 text-[10px] font-bold inline-flex items-center gap-1 transition"
              title="Đăng nhập tài khoản Google Gemini Pro của bạn để lấy Key miễn phí trong 10 giây"
            >
              Lấy Key (10s)
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
            <button
              type="button"
              onClick={() => setShowGeminiConnect((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-[10.5px] font-black inline-flex items-center gap-1 transition"
            >
              <KeyRound className="w-3 h-3" />
              {geminiReady ? 'Đổi Key' : 'Kết nối Gemini Pro'}
            </button>
          </div>
        </div>

        {showGeminiConnect && (
          <div className="pt-2 border-t border-white/10 space-y-1.5 text-xs">
            <div className="text-[10.5px] text-slate-300">
              Dán <b>Gemini API Key</b> (tạo miễn phí bằng tài khoản Google Gemini Pro tại Google AI Studio) — hệ thống tự lưu vào ổ đĩa <code className="text-cyan-300">/data</code> và dùng chung cho cả <b>Video Studio, 60 nhân sự 3D &amp; Bot Zalo</b>:
            </div>
            <div className="flex gap-1.5">
              <input
                type="password"
                value={geminiKeyInput}
                onChange={(e) => setGeminiKeyInput(e.target.value)}
                placeholder="AQ... hoặc AIzaSy..."
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-cyan-400/45 text-white text-xs font-mono"
              />
              <button
                type="button"
                disabled={testingGemini}
                onClick={() => void handleConnectGeminiPro()}
                className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1 disabled:opacity-50 shrink-0"
              >
                <Zap className="w-3.5 h-3.5" />
                {testingGemini ? 'Đang kết nối...' : 'Lưu & Tự động kết nối'}
              </button>
            </div>
          </div>
        )}

        {geminiNotice && (
          <div
            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold flex items-center gap-1.5 ${
              geminiNotice.ok
                ? 'bg-emerald-500/15 border border-emerald-400/40 text-emerald-300'
                : 'bg-rose-500/15 border border-rose-400/40 text-rose-300'
            }`}
          >
            {geminiNotice.ok && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
            <span>{geminiNotice.text}</span>
          </div>
        )}
      </div>

      {/* 2. Human Presenter (MC) Upload & Multi-Layout Selector */}
      <div className="p-3 rounded-xl bg-gradient-to-br from-emerald-950/45 via-slate-900/90 to-cyan-950/40 border border-emerald-400/35 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-300">
            <UserCheck className="w-4 h-4" />
            <span>👤 Ảnh Người Thuyết Trình (MC Giới Thiệu Sản Phẩm · Khớp Lời &amp; Hình)</span>
          </div>
          {activePresenter && (
            <button
              type="button"
              onClick={() => {
                userDisabledMcRef.current = true;
                onSelectPresenter(null);
              }}
              className="text-[10px] text-slate-400 hover:text-rose-300 font-bold"
            >
              ✕ Tắt MC (chỉ chiếu SP)
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          {/* Active Portrait Preview or Upload Drop Box */}
          <div className="md:col-span-3 flex flex-col items-center gap-1.5">
            {activePresenter ? (
              <div className="relative w-20 h-24 rounded-xl overflow-hidden border-2 border-emerald-400 shadow-lg shadow-emerald-500/20">
                <img
                  src={activePresenter.imageUrl}
                  alt={activePresenter.name}
                  className="w-full h-full object-cover object-top"
                />
                <span className="absolute bottom-0 inset-x-0 bg-slate-950/85 text-[9px] text-emerald-300 font-bold text-center py-0.5 truncate px-1">
                  {activePresenter.name}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-20 h-24 rounded-xl border-2 border-dashed border-emerald-400/45 hover:border-emerald-400 bg-slate-950/70 flex flex-col items-center justify-center gap-1 text-emerald-300 transition"
              >
                <UserPlus className="w-5 h-5" />
                <span className="text-[9.5px] font-bold text-center leading-tight px-1">Thêm ảnh MC</span>
              </button>
            )}
          </div>

          {/* MC Details & Upload Trigger */}
          <div className="md:col-span-9 space-y-2 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              <input
                value={mcName}
                onChange={(e) => setMcName(e.target.value)}
                placeholder="Tên MC (VD: Ngọc Vương)"
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-white text-[11px]"
              />
              <input
                value={mcRole}
                onChange={(e) => setMcRole(e.target.value)}
                placeholder="Chức danh (Lower-Third)"
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-white text-[11px]"
              />
              <select
                value={mcGender}
                onChange={(e) => {
                  const g = e.target.value as 'male' | 'female';
                  setMcGender(g);
                  onSyncVoice(g === 'male' ? 'vi-VN-NamMinhNeural' : 'vi-VN-HoaiMyNeural');
                }}
                className="px-2 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-cyan-200 text-[11px] font-bold"
              >
                <option value="male">👨 MC Nam (Nam Minh)</option>
                <option value="female">👩 MC Nữ (Hoài My)</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] inline-flex items-center gap-1.5 transition"
              >
                <Upload className="w-3.5 h-3.5" />
                {uploading ? 'Đang tải ảnh MC...' : '📤 Tải ảnh người thật lên'}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleUploadPhoto(e)}
                className="hidden"
              />

              {/* Layout Mode Selector */}
              {(
                [
                  ['auto_aroll_pip', '🎬 A-Roll MC + SP PiP'],
                  ['split_stage', '🪞 Chia đôi SP / MC'],
                  ['presenter_only', '👤 MC Toàn khung'],
                ] as const
              ).map(([modeKey, modeLabel]) => (
                <button
                  key={modeKey}
                  type="button"
                  onClick={() => onChangeLayout(modeKey)}
                  className={`px-2 py-1.5 rounded-lg text-[10.5px] font-bold border transition ${
                    presenterLayout === modeKey
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                      : 'bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/10'
                  }`}
                >
                  {modeLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Saved Presenters Library (Stored persistently on /data/presenters/) */}
        {presenters.length > 0 && (
          <div className="pt-2 border-t border-white/10 flex items-center gap-2 overflow-x-auto pb-0.5">
            <span className="text-[10px] text-slate-400 font-bold shrink-0">Ảnh MC đã lưu:</span>
            {presenters.map((p) => {
              const selected = p.id === selectedPresenterId;
              return (
                <div
                  key={p.id}
                  className={`flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-xl border shrink-0 transition cursor-pointer ${
                    selected
                      ? 'bg-emerald-500/20 border-emerald-400 text-white'
                      : 'bg-slate-950/75 border-white/10 text-slate-300 hover:border-cyan-400/50'
                  }`}
                  onClick={() => {
                    userDisabledMcRef.current = false;
                    onSelectPresenter(p);
                    onSyncVoice(p.voice);
                  }}
                >
                  <img
                    src={p.imageUrl}
                    alt={p.name}
                    className="w-7 h-7 rounded-lg object-cover object-top"
                  />
                  <div className="leading-tight">
                    <div className="text-[10.5px] font-bold max-w-[90px] truncate">{p.name}</div>
                    <div className="text-[9px] text-slate-400">
                      {p.gender === 'male' ? 'Nam Minh' : 'Hoài My'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      void handleDeletePresenter(p.id);
                    }}
                    className="p-0.5 text-slate-500 hover:text-rose-400 ml-0.5"
                    title="Xóa ảnh MC này"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {uploadError && (
          <div className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/40 text-rose-300 text-[10.5px] font-semibold">
            {uploadError}
          </div>
        )}
      </div>

      {/* 3. Studio Pro Drawer: Real Lip-Sync (Fal.ai), Voice Clone (ElevenLabs) & Auto-Daily Scheduler */}
      <div className="rounded-xl bg-slate-950/75 border border-fuchsia-400/30 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowProDrawer((v) => !v)}
          className="w-full px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-white/[0.03] transition"
        >
          <div className="flex items-center gap-2 font-extrabold text-fuchsia-200">
            <Mic2 className="w-3.5 h-3.5 text-fuchsia-400" />
            <span>Studio Pro: Lip-Sync Thật · Nhái Giọng · Lịch Tự Quay</span>
            <span className="px-1.5 py-0.5 rounded-full text-[9.5px] bg-fuchsia-500/15 border border-fuchsia-400/35 text-fuchsia-200">
              {proStatus?.lipSyncReady ? 'Lip-Sync BẬT' : 'Talking MC Free'}
            </span>
            {proStatus?.voiceCloneReady && (
              <span className="px-1.5 py-0.5 rounded-full text-[9.5px] bg-emerald-500/20 border border-emerald-400/35 text-emerald-200">
                🎙️ Voice Clone BẬT
              </span>
            )}
            {proStatus?.autoDailyEnabled && (
              <span className="px-1.5 py-0.5 rounded-full text-[9.5px] bg-cyan-500/20 border border-cyan-400/35 text-cyan-200">
                ⏰ {proStatus.scheduleTime}
              </span>
            )}
          </div>
          {showProDrawer ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {showProDrawer && (
          <div className="px-3 pb-3 pt-2 border-t border-white/10 space-y-2.5 text-[11px]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-white/10 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-cyan-200">👄 Nhép miệng thật (Fal SadTalker)</span>
                  <button
                    type="button"
                    onClick={() => void handleSaveProConfig({ lipSyncEnabled: !proStatus?.lipSyncEnabled })}
                    className={`px-2 py-0.5 rounded text-[10px] font-black ${
                      proStatus?.lipSyncEnabled ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {proStatus?.lipSyncEnabled ? 'ĐANG BẬT' : 'ĐANG TẮT'}
                  </button>
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="password"
                    value={falKeyInput}
                    onChange={(e) => setFalKeyInput(e.target.value)}
                    placeholder={proStatus?.falKeyPreview || 'Dán FAL_KEY (fal.ai)...'}
                    className="flex-1 px-2 py-1 rounded-lg bg-slate-950 border border-white/15 text-white font-mono text-[10.5px]"
                  />
                  <button
                    type="button"
                    disabled={proSaving}
                    onClick={() => void handleSaveProConfig({ falApiKey: falKeyInput, lipSyncEnabled: true })}
                    className="px-2.5 py-1 rounded-lg bg-cyan-400 text-slate-950 font-black text-[10.5px]"
                  >
                    Lưu
                  </button>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-white/10 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-fuchsia-200">🎙️ Nhái giọng thật (ElevenLabs)</span>
                  <button
                    type="button"
                    onClick={() => void handleSaveProConfig({ voiceCloneEnabled: !proStatus?.voiceCloneEnabled })}
                    className={`px-2 py-0.5 rounded text-[10px] font-black ${
                      proStatus?.voiceCloneEnabled ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {proStatus?.voiceCloneEnabled ? 'ĐANG BẬT' : 'ĐANG TẮT'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="password"
                    value={elKeyInput}
                    onChange={(e) => setElKeyInput(e.target.value)}
                    placeholder={proStatus?.elevenLabsKeyPreview || 'API Key ElevenLabs'}
                    className="px-2 py-1 rounded-lg bg-slate-950 border border-white/15 text-white font-mono text-[10.5px]"
                  />
                  <div className="flex gap-1">
                    <input
                      value={elVoiceIdInput}
                      onChange={(e) => setElVoiceIdInput(e.target.value)}
                      placeholder="Voice ID của bạn"
                      className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-slate-950 border border-white/15 text-white font-mono text-[10.5px]"
                    />
                    <button
                      type="button"
                      disabled={proSaving}
                      onClick={() =>
                        void handleSaveProConfig({
                          elevenLabsApiKey: elKeyInput || undefined,
                          elevenLabsVoiceId: elVoiceIdInput,
                          voiceCloneEnabled: true,
                        })
                      }
                      className="px-2 py-1 rounded-lg bg-fuchsia-400 text-slate-950 font-black text-[10.5px]"
                    >
                      Lưu
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-gradient-to-r from-slate-900/90 to-indigo-950/60 border border-indigo-400/30 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <CalendarClock className="w-4 h-4 text-amber-300" />
                <span className="font-bold text-white">Tự quay video sản phẩm hằng ngày &amp; gửi Zalo duyệt:</span>
                <input
                  type="time"
                  value={schedTime}
                  onChange={(e) => setSchedTime(e.target.value)}
                  className="px-2 py-0.5 rounded-lg bg-slate-950 border border-white/15 text-amber-300 font-mono text-[11px]"
                />
                <button
                  type="button"
                  disabled={proSaving}
                  onClick={() =>
                    void handleSaveProConfig({
                      autoDailyEnabled: !proStatus?.autoDailyEnabled,
                      scheduleTime: schedTime,
                      autoSendZaloApproval: true,
                    })
                  }
                  className={`px-2.5 py-1 rounded-lg font-black text-[10.5px] ${
                    proStatus?.autoDailyEnabled
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  {proStatus?.autoDailyEnabled ? '✅ Lịch tự động: BẬT' : '⏰ Bật lịch tự động'}
                </button>
              </div>
              <button
                type="button"
                disabled={proSaving}
                onClick={() => void handleRunAutoScheduleNow()}
                className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950 font-black text-[10.5px] inline-flex items-center gap-1"
              >
                <Play className="w-3 h-3" />
                Quay thử 1 video ngay
              </button>
            </div>

            {proStatus?.pendingApproval && (
              <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-400/35 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[10.5px] text-emerald-200">
                  🎬 Video tự động gần nhất: <b>{proStatus.pendingApproval.title}</b> ({proStatus.pendingApproval.status})
                </div>
                <div className="flex items-center gap-1.5">
                  {proStatus.pendingApproval.videoUrl && (
                    <a
                      href={toAbsoluteBackendUrl(proStatus.pendingApproval.videoUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2 py-0.5 rounded bg-white/10 text-cyan-200 font-bold"
                    >
                      Xem MP4
                    </a>
                  )}
                  {proStatus.pendingApproval.status !== 'APPROVED' && (
                    <button
                      type="button"
                      onClick={() => void handleApprovePendingVideo()}
                      className="px-2.5 py-0.5 rounded bg-emerald-400 text-slate-950 font-black"
                    >
                      ✅ Duyệt đăng ngay
                    </button>
                  )}
                </div>
              </div>
            )}

            {proMsg && <div className="text-[10.5px] text-cyan-200 font-semibold">{proMsg}</div>}
          </div>
        )}
      </div>
    </div>
  );
};
