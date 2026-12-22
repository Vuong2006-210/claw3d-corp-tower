import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  AtSign,
  Bell,
  Bot,
  Brain,
  Camera,
  ChevronDown,
  ClipboardList,
  Clock,
  CloudRain,
  Columns3,
  Compass,
  Dices,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Film,
  Flame,
  Gamepad2,
  Layers,
  MessageSquare,
  Mic,
  MicOff,
  Moon,
  Music,
  Pause,
  Play,
  RotateCcw,
  Search,
  Send,
  SkipForward,
  SlidersHorizontal,
  Square,
  Sun,
  Sunset,
  Terminal,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { AGENTS, AgentRole, ZONES } from '../shared/officeData';
import { useOfficeStore } from '../store/officeStore';
import { useBusinessStore } from '../store/businessStore';
import { autonomousEngine } from '../engine/AutonomousEngine';
import { demoDirector, DemoDirectorState } from '../engine/DemoDirector';
import { executeVoiceCommand } from '../engine/VoiceCommandParser';
import { OfficeMinimap } from './OfficeMinimap';
import { DailyReportHUD } from './DailyReportHUD';

type OpenMenu = 'NONE' | 'AUTO' | 'MODES' | 'UTILS';
type ElevatorSpot = 'ROOF' | 4 | 3 | 2 | 1 | 0 | 'PLAZA';

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: { [index: number]: { [index: number]: { transcript: string } } } }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function formatCompactVnd(amount: number): string {
  if (amount >= 1_000_000_000) return `${(amount / 1_000_000_000).toFixed(2)} tỷ`;
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(1)} tr`;
  return `${Math.round(amount).toLocaleString('vi-VN')} đ`;
}

export const OfficeHUD: React.FC = () => {
  const connected = useOfficeStore((s) => s.connected);
  const officeTime = useOfficeStore((s) => s.officeTime);
  const lightingMode = useOfficeStore((s) => s.lightingMode);
  const weatherMode = useOfficeStore((s) => s.weatherMode);
  const cameraMode = useOfficeStore((s) => s.cameraMode);
  const crisisActive = useOfficeStore((s) => s.crisisActive);
  const notifications = useOfficeStore((s) => s.notifications);
  const kanban = useOfficeStore((s) => s.kanban);
  const autoPilotEnabled = useOfficeStore((s) => s.autoPilotEnabled);
  const simSpeed = useOfficeStore((s) => s.simSpeed);
  const pendingApprovals = useOfficeStore((s) => s.pendingApprovals);
  const sfxEnabled = useOfficeStore((s) => s.sfxEnabled);
  const voiceEnabled = useOfficeStore((s) => s.voiceEnabled);
  const voiceMode = useOfficeStore((s) => s.voiceMode);
  const lofiEnabled = useOfficeStore((s) => s.lofiEnabled);
  const showLiveChat = useOfficeStore((s) => s.showLiveChat);
  const nearbyAgent = useOfficeStore((s) => s.nearbyAgent);
  const nearbyZone = useOfficeStore((s) => s.nearbyZone);
  const nearbyGreeting = useOfficeStore((s) => s.nearbyGreeting);
  const celebrationUntil = useOfficeStore((s) => s.celebrationUntil);
  const celebrationReason = useOfficeStore((s) => s.celebrationReason);
  const graphicsQuality = useOfficeStore((s) => s.graphicsQuality);
  const activeFloor = useOfficeStore((s) => s.activeFloor);
  const explodedView = useOfficeStore((s) => s.explodedView);
  const heatmapMode = useOfficeStore((s) => s.heatmapMode);
  const cleanMode = useOfficeStore((s) => s.cleanMode);

  const sendCommand = useOfficeStore((s) => s.sendCommand);
  const setLightingMode = useOfficeStore((s) => s.setLightingMode);
  const setWeatherMode = useOfficeStore((s) => s.setWeatherMode);
  const openBusinessOS = useOfficeStore((s) => s.openBusinessOS);
  const setFocusPoint = useOfficeStore((s) => s.setFocusPoint);
  const setCameraOrbit = useOfficeStore((s) => s.setCameraOrbit);
  const setCameraTour = useOfficeStore((s) => s.setCameraTour);
  const setCameraChairman = useOfficeStore((s) => s.setCameraChairman);
  const toggleKanban = useOfficeStore((s) => s.toggleKanban);
  const toggleTelemetry = useOfficeStore((s) => s.toggleTelemetry);
  const toggleLiveChat = useOfficeStore((s) => s.toggleLiveChat);
  const openDailyReport = useOfficeStore((s) => s.openDailyReport);
  const selectAgent = useOfficeStore((s) => s.selectAgent);
  const toggleAutoPilot = useOfficeStore((s) => s.toggleAutoPilot);
  const setSimSpeed = useOfficeStore((s) => s.setSimSpeed);
  const toggleApprovals = useOfficeStore((s) => s.toggleApprovals);
  const toggleSfx = useOfficeStore((s) => s.toggleSfx);
  const toggleVoice = useOfficeStore((s) => s.toggleVoice);
  const setVoiceMode = useOfficeStore((s) => s.setVoiceMode);
  const startMeetingWithVoice = useOfficeStore((s) => s.startMeetingWithVoice);
  const toggleLofi = useOfficeStore((s) => s.toggleLofi);
  const cycleGraphicsQuality = useOfficeStore((s) => s.cycleGraphicsQuality);
  const setActiveFloor = useOfficeStore((s) => s.setActiveFloor);
  const toggleExplodedView = useOfficeStore((s) => s.toggleExplodedView);
  const toggleHeatmapMode = useOfficeStore((s) => s.toggleHeatmapMode);
  const toggleCleanMode = useOfficeStore((s) => s.toggleCleanMode);
  const triggerScreenshot = useOfficeStore((s) => s.triggerScreenshot);
  const addNotification = useOfficeStore((s) => s.addNotification);

  const companyProfile = useBusinessStore((s) => s.companyProfile);
  const products = useBusinessStore((s) => s.products);
  const aiBrainStatus = useBusinessStore((s) => s.aiBrainStatus);
  const orders = useBusinessStore((s) => s.orders);
  const customers = useBusinessStore((s) => s.customers);
  const cashbook = useBusinessStore((s) => s.cashbook);
  const marketingVideos = useBusinessStore((s) => s.marketingVideos);
  const techTickets = useBusinessStore((s) => s.techTickets);
  const staff = useBusinessStore((s) => s.staff);
  const dismissedRoles = useBusinessStore((s) => s.dismissedRoles);

  const totalRevenue = useMemo(
    () => cashbook.filter((c) => c.type === 'THU').reduce((sum, c) => sum + c.amount, 0),
    [cashbook]
  );
  const lowStockCount = useMemo(() => products.filter((p) => p.stock <= 5).length, [products]);
  const alertBadgeCount = pendingApprovals.length + (lowStockCount > 0 ? 1 : 0);
  const completedTasksCount = useMemo(
    () =>
      kanban.filter((t) => t.status === 'DONE').length +
      techTickets.filter((t) => t.status === 'Hoàn thành').length +
      orders.length,
    [kanban, techTickets, orders.length]
  );

  const [openMenu, setOpenMenu] = useState<OpenMenu>('NONE');
  const [showDailyHUD, setShowDailyHUD] = useState(false);
  const [activeSpot, setActiveSpot] = useState<ElevatorSpot>(0);
  const [cmdInput, setCmdInput] = useState('');
  const [showTagPicker, setShowTagPicker] = useState(false);
  const [tagSearch, setTagSearch] = useState('');
  const [listening, setListening] = useState(false);
  const [demoState, setDemoState] = useState<DemoDirectorState>(() => demoDirector.getState());

  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    return demoDirector.subscribe(setDemoState);
  }, []);

  // Keep elevator spot synced with external activeFloor changes
  useEffect(() => {
    if (activeFloor >= 1 && activeFloor <= 4) {
      setActiveSpot(activeFloor);
    } else if (activeFloor === 0 && activeSpot !== 'ROOF' && activeSpot !== 'PLAZA') {
      setActiveSpot(0);
    }
  }, [activeFloor]);

  // Global keyboard shortcuts:
  // H -> Clean Mode | 0 -> Full Tower | 1..4 -> Floor 1..4 | E -> Exploded View | M -> Heatmap | Escape -> close menus
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Escape') {
        setOpenMenu('NONE');
        setShowTagPicker(false);
        setShowDailyHUD(false);
        return;
      }
      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'h') {
        e.preventDefault();
        toggleCleanMode();
      } else if (k === '0') {
        e.preventDefault();
        setActiveSpot(0);
        setActiveFloor(0);
        setCameraOrbit();
      } else if (k === '1' || k === '2' || k === '3' || k === '4') {
        e.preventDefault();
        const fl = Number(k) as 1 | 2 | 3 | 4;
        setActiveSpot(fl);
        setActiveFloor(fl);
      } else if (k === 'e') {
        e.preventDefault();
        toggleExplodedView();
      } else if (k === 'm') {
        e.preventDefault();
        toggleHeatmapMode();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleCleanMode, setActiveFloor, setCameraOrbit, toggleExplodedView, toggleHeatmapMode]);

  const activeAgents = useMemo(
    () => AGENTS.filter((a) => !dismissedRoles.includes(a.id)),
    [dismissedRoles]
  );

  // Group filtered agents cleanly by Floor (Tầng 1..4) for the @ Tag picker
  const groupedTagAgents = useMemo(() => {
    const q = tagSearch.trim().toLowerCase();
    const list = !q
      ? activeAgents
      : activeAgents.filter(
          (a) =>
            a.id.toLowerCase().includes(q) ||
            a.name.toLowerCase().includes(q) ||
            a.title.toLowerCase().includes(q) ||
            ZONES[a.zone]?.name.toLowerCase().includes(q)
        );
    const groups: { floor: 1 | 2 | 3 | 4; label: string; items: typeof activeAgents }[] = [
      { floor: 1, label: 'Tầng 1 · Điều hành & Vận hành', items: [] },
      { floor: 2, label: 'Tầng 2 · R&D AI Lab & Học viện', items: [] },
      { floor: 3, label: 'Tầng 3 · Cloud NOC & Media Hub', items: [] },
      { floor: 4, label: 'Tầng 4 · HĐQT & Sky VIP', items: [] },
    ];
    for (const a of list) {
      const fl = (a.floor ?? 1) as 1 | 2 | 3 | 4;
      groups[fl - 1].items.push(a);
    }
    return groups.filter((g) => g.items.length > 0);
  }, [activeAgents, tagSearch]);

  const toggleMenu = (m: OpenMenu) => {
    setShowDailyHUD(false);
    setOpenMenu((cur) => (cur === m ? 'NONE' : m));
  };

  const handleCycleLighting = () => {
    if (lightingMode === 'DAY') {
      setLightingMode('SUNSET');
      addNotification('info', '🌅 Đã chuyển ánh sáng Hoàng hôn');
    } else if (lightingMode === 'SUNSET') {
      setLightingMode('NIGHT');
      addNotification('info', '🌙 Đã chuyển chế độ Đêm Neon');
    } else {
      setLightingMode('DAY');
      addNotification('info', '☀️ Đã chuyển ánh sáng Ban ngày');
    }
  };

  const handleElevatorSelect = (spot: ElevatorSpot) => {
    setActiveSpot(spot);
    setOpenMenu('NONE');
    if (spot === 'ROOF') {
      setActiveFloor(0);
      setFocusPoint({ x: -12, y: 18.2, z: 0 });
    } else if (spot === 'PLAZA') {
      setActiveFloor(0);
      setFocusPoint({ x: 0, y: 1.2, z: 28.5 });
    } else if (spot === 0) {
      setActiveFloor(0);
      setCameraOrbit();
    } else {
      setActiveFloor(spot);
    }
  };

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = cmdInput.trim();
    if (!text) return;
    sendCommand(text);
    setCmdInput('');
    setShowTagPicker(false);
    setTagSearch('');
  };

  const handleInputChange = (val: string) => {
    setCmdInput(val);
    const match = val.match(/@([a-zA-Z0-9_]*)$/);
    if (match) {
      setShowTagPicker(true);
      setTagSearch(match[1]);
    } else if (showTagPicker && !val.includes('@')) {
      setShowTagPicker(false);
    }
  };

  const handlePickAgentTag = (role: AgentRole, followNow = false) => {
    if (followNow) {
      selectAgent(role);
      setShowTagPicker(false);
      setTagSearch('');
      return;
    }
    const replaced = cmdInput.match(/@([a-zA-Z0-9_]*)$/)
      ? cmdInput.replace(/@([a-zA-Z0-9_]*)$/, `${role} `)
      : `${cmdInput ? `${cmdInput.trim()} ` : ''}${role} `;
    setCmdInput(replaced);
    setShowTagPicker(false);
    setTagSearch('');
    inputRef.current?.focus();
  };

  const handleVoiceToggle = () => {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }

    const SpeechCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;

    if (!SpeechCtor) {
      addNotification('info', '🎙️ Trình duyệt chưa hỗ trợ giọng nói (Hãy dùng Chrome/Edge).');
      return;
    }

    const rec = new SpeechCtor();
    rec.lang = 'vi-VN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setCmdInput(transcript);
        const parsed = executeVoiceCommand(transcript);
        if (parsed.handled) {
          addNotification('success', parsed.actionLabel);
          setCmdInput('');
        }
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  // ================= CLEAN PRESENTATION MODE (Key H) =================
  if (cleanMode) {
    return (
      <div className="pointer-events-none fixed inset-0 z-30 flex items-end justify-end p-4">
        <div className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-slate-950/65 hover:bg-slate-950/90 backdrop-blur-xl border border-white/15 text-slate-200 text-xs shadow-2xl opacity-45 hover:opacity-100 transition">
          <button
            type="button"
            onClick={triggerScreenshot}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-400/20 hover:bg-cyan-400 text-cyan-200 hover:text-slate-950 font-bold transition"
            title="Chụp ảnh Tòa nhà 3D (.PNG)"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Chụp ảnh</span>
          </button>
          <button
            type="button"
            onClick={toggleCleanMode}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white font-semibold transition"
            title="Hiện lại giao diện (Phím H)"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Hiện HUD (H)</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* ================= 1. FLOATING 3-PILL GLASS TOPBAR (12px inset) ================= */}
      <header className="w-full px-3 pt-3 flex items-center justify-between gap-2.5">
        {/* ĐẢO TRÁI: Logo CLAW3D + Clock + Quản trị OS + Báo cáo ngày */}
        <div className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#0B1120]/76 backdrop-blur-2xl border border-white/12 shadow-[0_10px_32px_rgba(0,0,0,0.45)] min-w-0">
          <div className="flex items-center gap-2 pl-1 pr-1.5 shrink-0">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center text-slate-950 font-black text-[11px] shadow-lg shadow-emerald-500/25">
              3D
            </div>
            <span className="hidden sm:inline text-xs font-black tracking-tight text-white">
              CLAW3D
            </span>
          </div>

          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/[0.08] text-[11px] font-mono text-slate-200 shrink-0">
            <Clock className="w-3 h-3 text-amber-400" />
            <span>{officeTime}</span>
            <span className="hidden xl:inline text-white/20">·</span>
            <span id="claw3d-fps-badge" className="hidden xl:inline text-[10px] font-bold text-emerald-400 tabular-nums">
              60 FPS
            </span>
            <button
              type="button"
              onClick={cycleGraphicsQuality}
              className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[9.5px] font-sans font-extrabold border transition ${
                graphicsQuality === 'ECO'
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                  : graphicsQuality === 'BALANCED'
                  ? 'bg-cyan-500/20 border-cyan-400/40 text-cyan-200'
                  : 'bg-fuchsia-500/20 border-fuchsia-400/40 text-fuchsia-200'
              }`}
              title="Bấm để chuyển nhanh chế độ đồ họa: Siêu Mượt (ECO) → Cân Bằng → Siêu Đẹp (ULTRA)"
            >
              {graphicsQuality === 'ECO' ? '⚡ Mượt' : graphicsQuality === 'BALANCED' ? '⚖️ Cân' : '✨ Đẹp'}
            </button>
            {connected ? (
              <Wifi className="w-3 h-3 text-emerald-400" />
            ) : (
              <WifiOff className="w-3 h-3 text-rose-400" />
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setOpenMenu('NONE');
              setShowDailyHUD(false);
              openBusinessOS('SALES');
            }}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 hover:brightness-110 active:scale-[0.98] text-slate-950 text-xs font-extrabold shadow-lg shadow-emerald-500/25 transition shrink-0"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Quản trị OS</span>
            {alertBadgeCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-black">
                {alertBadgeCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenMenu('NONE');
              setShowDailyHUD((v) => !v);
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition shrink-0 ${
              showDailyHUD
                ? 'bg-[#0068FF] text-white border-sky-300 shadow-lg shadow-[#0068FF]/30'
                : 'bg-white/[0.06] hover:bg-white/[0.14] text-slate-100 border-white/10'
            }`}
            title="Mở nhanh Báo cáo ngày & Gửi Zalo"
          >
            <ClipboardList className="w-3.5 h-3.5 text-emerald-300" />
            <span className="hidden xl:inline">Báo cáo ngày</span>
            <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/25 text-emerald-300 text-[10px] font-extrabold">
              {completedTasksCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenMenu('NONE');
              window.dispatchEvent(new Event('claw3d-toggle-ai-brain'));
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-gradient-to-r from-violet-500/25 via-cyan-500/20 to-emerald-500/20 hover:from-cyan-400 hover:to-emerald-400 border border-cyan-400/40 text-cyan-100 hover:text-slate-950 text-xs font-extrabold transition"
            title={`Trí tuệ AI: ${aiBrainStatus.activeLabel} — Bấm để hỏi AI hoặc cấu hình ngay trên màn hình chính`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <Brain className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline">
              AI: {aiBrainStatus.activeId === 'AUTO_CLOUD' || aiBrainStatus.activeId === 'SMART_ENGINE' ? 'Auto' : aiBrainStatus.activeId}
            </span>
          </button>
        </div>

        {/* ĐẢO GIỮA: Executive KPI Ticker (Doanh thu hôm nay + 40/40 Active) */}
        <div className="pointer-events-auto hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#0B1120]/76 backdrop-blur-2xl border border-white/12 shadow-[0_10px_32px_rgba(0,0,0,0.45)]">
          <button
            type="button"
            onClick={() => {
              setOpenMenu('NONE');
              openBusinessOS('FINANCE');
            }}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-400/25 transition"
            title="Bấm để mở nhanh Tab Tài chính & Báo cáo"
          >
            <span className="text-xs">💰</span>
            <span className="text-[11px] text-slate-300 font-medium">Doanh thu:</span>
            <span className="text-xs font-black text-emerald-300 tabular-nums">
              {formatCompactVnd(totalRevenue)}
            </span>
          </button>

          <div className="h-4 w-px bg-white/10" />

          <button
            type="button"
            onClick={() => {
              setOpenMenu('NONE');
              openBusinessOS('HR');
            }}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/12 hover:bg-cyan-500/22 border border-cyan-400/25 transition"
            title="Bấm để mở nhanh Tab Nhân sự & Công việc"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-extrabold text-white tabular-nums">
              🤖 {activeAgents.length}/{AGENTS.length} Active
            </span>
          </button>
        </div>

        {/* ĐẢO PHẢI: Auto 1x + Dropdown Chế độ + Cycle Ngày/Hoàng hôn/Đêm Neon + Cài đặt */}
        <div className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#0B1120]/76 backdrop-blur-2xl border border-white/12 shadow-[0_10px_32px_rgba(0,0,0,0.45)]">
          {/* Auto-Pilot Split Pill */}
          <div className="relative flex items-center">
            <button
              type="button"
              onClick={toggleAutoPilot}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-l-full text-xs font-bold border transition ${
                autoPilotEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35'
                  : 'bg-white/[0.05] text-slate-400 border-white/10 hover:text-white'
              }`}
              title="Bật / Tạm dừng Auto-Pilot"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Auto {autoPilotEnabled ? `${simSpeed}x` : 'OFF'}</span>
            </button>
            <button
              type="button"
              onClick={() => toggleMenu('AUTO')}
              className="px-1.5 py-1.5 rounded-r-full bg-white/[0.06] hover:bg-white/15 border-y border-r border-white/10 text-slate-300 transition"
              title="Tốc độ mô phỏng"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {openMenu === 'AUTO' && (
              <div className="animate-hud-in absolute right-0 top-11 w-48 p-2.5 rounded-2xl bg-[#0B1120]/95 backdrop-blur-2xl border border-white/15 shadow-2xl z-50 space-y-2">
                <div className="text-[11px] font-bold text-slate-300 px-1">Tốc độ vận hành</div>
                <div className="grid grid-cols-3 gap-1">
                  {([1, 2, 5] as const).map((sp) => (
                    <button
                      key={sp}
                      onClick={() => {
                        setSimSpeed(sp);
                        autonomousEngine.restartInterval();
                        setOpenMenu('NONE');
                      }}
                      className={`py-1.5 rounded-xl text-xs font-extrabold transition ${
                        simSpeed === sp ? 'bg-cyan-400 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => {
                    toggleAutoPilot();
                    setOpenMenu('NONE');
                  }}
                  className="w-full py-1.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-slate-200 transition"
                >
                  {autoPilotEnabled ? '⏸️ Tạm dừng Auto-Pilot' : '▶️ Bật Auto-Pilot'}
                </button>
              </div>
            )}
          </div>

          {/* Dropdown: 🎮 Chế độ (Đi dạo, Demo, Bản đồ nhiệt, Chế độ sạch, Chụp ảnh PNG, Lệnh nhanh) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('MODES')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                openMenu === 'MODES' || heatmapMode || demoState.active || cameraMode === 'CHAIRMAN' || crisisActive
                  ? crisisActive
                    ? 'bg-rose-500 text-white border-rose-400 animate-pulse'
                    : 'bg-cyan-400 text-slate-950 border-cyan-300 shadow-lg shadow-cyan-500/25'
                  : 'bg-white/[0.06] hover:bg-white/[0.14] text-slate-100 border-white/10'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>Chế độ</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-80" />
            </button>

            {openMenu === 'MODES' && (
              <div className="animate-hud-in absolute right-0 top-11 w-64 p-2 rounded-2xl bg-[#0B1120]/95 backdrop-blur-2xl border border-white/15 shadow-2xl z-50 space-y-1 text-xs">
                <button
                  onClick={() => {
                    setOpenMenu('NONE');
                    startMeetingWithVoice('STANDUP');
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-400 text-cyan-200 hover:text-slate-950 border border-cyan-400/35 font-extrabold transition"
                >
                  <span className="flex items-center gap-2">
                    <Mic className="w-4 h-4" />
                    🎙️ Mở Họp Có Tiếng Ngay
                  </span>
                  <span className="text-[9.5px] font-mono">5–6 lượt</span>
                </button>

                <button
                  onClick={() => {
                    setOpenMenu('NONE');
                    if (cameraMode === 'CHAIRMAN') setCameraOrbit();
                    else setCameraChairman();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition ${
                    cameraMode === 'CHAIRMAN'
                      ? 'bg-amber-400 text-slate-950 font-extrabold'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-amber-400" />
                    Đi dạo Chủ tịch (WASD)
                  </span>
                  {cameraMode === 'CHAIRMAN' && <span className="text-[10px]">BẬT</span>}
                </button>

                <button
                  onClick={() => {
                    setOpenMenu('NONE');
                    if (demoState.active) demoDirector.stop();
                    else demoDirector.start();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition ${
                    demoState.active
                      ? 'bg-fuchsia-500 text-white font-extrabold'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Film className="w-4 h-4 text-fuchsia-400" />
                    Auto-Demo Thuyết trình
                  </span>
                  {demoState.active && <span className="text-[10px]">ĐANG CHẠY</span>}
                </button>

                <button
                  onClick={() => {
                    toggleHeatmapMode();
                    setOpenMenu('NONE');
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition ${
                    heatmapMode
                      ? 'bg-orange-500/25 text-orange-200 border border-orange-400/40 font-bold'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Flame className="w-4 h-4 text-orange-400" />
                    Bản đồ nhiệt Phòng ban
                  </span>
                  <span className="text-[10px] font-bold">{heatmapMode ? 'BẬT' : 'TẮT'}</span>
                </button>

                <button
                  onClick={() => {
                    setOpenMenu('NONE');
                    toggleCleanMode();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-slate-200 hover:bg-white/10 transition"
                >
                  <span className="flex items-center gap-2">
                    <EyeOff className="w-4 h-4 text-sky-400" />
                    Quay phim / Ẩn HUD sạch
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono">H</span>
                </button>

                <button
                  onClick={() => {
                    setOpenMenu('NONE');
                    triggerScreenshot();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/30 text-cyan-200 font-bold border border-cyan-400/25 transition"
                >
                  <Camera className="w-4 h-4 text-cyan-300" />
                  <span>📸 Chụp ảnh Tòa nhà (.PNG)</span>
                </button>

                <div className="h-px bg-white/10 my-1" />

                <button
                  onClick={() => {
                    if (cameraMode === 'TOUR') setCameraOrbit();
                    else setCameraTour();
                    setOpenMenu('NONE');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 rounded-xl text-slate-200 hover:bg-white/10 transition"
                >
                  <Compass className="w-4 h-4 text-amber-300" />
                  <span>{cameraMode === 'TOUR' ? 'Dừng tham quan 360°' : 'Tham quan 360° tự động'}</span>
                </button>

                <button
                  onClick={() => {
                    sendCommand('/standup');
                    setOpenMenu('NONE');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 rounded-xl text-slate-200 hover:bg-white/10 transition"
                >
                  <Users className="w-4 h-4 text-indigo-400" />
                  <span>Triệu tập họp giao ban</span>
                </button>

                <button
                  onClick={() => {
                    sendCommand('/crisis');
                    setOpenMenu('NONE');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 rounded-xl text-rose-300 hover:bg-rose-500/20 transition"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                  <span>Diễn tập sự cố P0</span>
                </button>

                <button
                  onClick={() => {
                    autonomousEngine.triggerRandomEvent();
                    setOpenMenu('NONE');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 rounded-xl text-slate-200 hover:bg-white/10 transition"
                >
                  <Dices className="w-4 h-4 text-cyan-400" />
                  <span>Sự kiện kinh doanh mới</span>
                </button>

                <button
                  onClick={() => {
                    openDailyReport();
                    setOpenMenu('NONE');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 rounded-xl text-emerald-300 hover:bg-emerald-500/20 font-semibold transition"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                  <span>Tổng kết ngày & Xuất Excel</span>
                </button>

                <button
                  onClick={() => {
                    toggleApprovals();
                    setOpenMenu('NONE');
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-slate-200 hover:bg-white/10 transition"
                >
                  <span className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-amber-300" />
                    Hộp chờ duyệt
                  </span>
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-bold">
                    {pendingApprovals.length}
                  </span>
                </button>

                <button
                  onClick={() => {
                    sendCommand('/reset');
                    setOpenMenu('NONE');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 rounded-xl text-slate-400 hover:bg-white/10 hover:text-white transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Đưa tất cả nhân sự về bàn</span>
                </button>
              </div>
            )}
          </div>

          {/* 1-Click Lighting Switcher: Ngày / Hoàng hôn / Đêm Neon */}
          <button
            type="button"
            onClick={handleCycleLighting}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-bold border transition ${
              lightingMode === 'NIGHT'
                ? 'bg-indigo-500/25 text-indigo-200 border-indigo-400/40'
                : lightingMode === 'SUNSET'
                ? 'bg-orange-500/25 text-orange-200 border-orange-400/40'
                : 'bg-amber-400/20 text-amber-200 border-amber-300/35'
            }`}
            title="Chuyển nhanh ánh sáng: Ban ngày → Hoàng hôn → Đêm Neon"
          >
            {lightingMode === 'DAY' ? (
              <Sun className="w-3.5 h-3.5 text-amber-300" />
            ) : lightingMode === 'SUNSET' ? (
              <Sunset className="w-3.5 h-3.5 text-orange-300" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-indigo-300" />
            )}
            <span className="hidden xl:inline">
              {lightingMode === 'DAY' ? 'Ngày' : lightingMode === 'SUNSET' ? 'Hoàng hôn' : 'Đêm'}
            </span>
          </button>

          {/* Compact Settings Popover (Âm thanh, Thời tiết, Chất lượng, Kanban, Live Chat) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('UTILS')}
              className={`p-1.5 rounded-full border transition ${
                openMenu === 'UTILS'
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                  : 'bg-white/[0.06] hover:bg-white/15 text-slate-200 border-white/10'
              }`}
              title="Cài đặt Âm thanh, Thời tiết, Đồ họa & Bảng công cụ"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            {openMenu === 'UTILS' && (
              <div className="animate-hud-in absolute right-0 top-11 w-64 p-3 rounded-2xl bg-[#0B1120]/95 backdrop-blur-2xl border border-white/15 shadow-2xl z-50 space-y-3 text-xs">
                <div className="flex items-center justify-between font-bold text-white pb-1.5 border-b border-white/10">
                  <span>⚙️ Cài đặt Không gian 3D</span>
                  <button onClick={() => setOpenMenu('NONE')} className="text-slate-400 hover:text-white text-[11px]">
                    Đóng
                  </button>
                </div>

                {/* Weather */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Thời tiết</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        ['SUNNY', 'Nắng', Sun],
                        ['RAIN', 'Mưa', CloudRain],
                        ['NEON_NIGHT', 'Neon', Moon],
                      ] as const
                    ).map(([w, label, Icon]) => (
                      <button
                        key={w}
                        onClick={() => setWeatherMode(w)}
                        className={`flex items-center justify-center gap-1 py-1.5 rounded-xl text-xs font-semibold transition ${
                          weatherMode === w ? 'bg-sky-400 text-slate-950 font-bold' : 'bg-white/5 text-slate-300 hover:bg-white/12'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Audio & Multi-Character 3D Voice */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    Âm thanh &amp; Tiếng nói 60 Nhân vật 3D
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      onClick={toggleSfx}
                      className={`flex items-center justify-center gap-1 py-1.5 rounded-xl text-xs font-semibold transition ${
                        sfxEnabled
                          ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                          : 'bg-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                      SFX
                    </button>
                    <button
                      onClick={toggleVoice}
                      className={`flex items-center justify-center gap-1 py-1.5 rounded-xl text-xs font-semibold transition ${
                        voiceEnabled
                          ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-400/40'
                          : 'bg-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {voiceEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                      {voiceMode === 'OFF' ? 'Tắt' : voiceMode === 'FOCUS' ? 'Họp/Giao' : 'Toàn VP'}
                    </button>
                    <button
                      onClick={toggleLofi}
                      className={`flex items-center justify-center gap-1 py-1.5 rounded-xl text-xs font-semibold transition ${
                        lofiEnabled
                          ? 'bg-violet-500/30 text-violet-200 border border-violet-400/40'
                          : 'bg-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Music className="w-3.5 h-3.5" />
                      Nhạc
                    </button>
                  </div>

                  {/* 3-Mode Voice Selector */}
                  <div className="grid grid-cols-3 gap-1 pt-0.5">
                    {(
                      [
                        ['OFF', '🔇 Tắt'],
                        ['FOCUS', '🎯 Họp & Sếp'],
                        ['ALL', '🗣️ Toàn VP'],
                      ] as const
                    ).map(([mKey, mLabel]) => (
                      <button
                        key={mKey}
                        onClick={() => setVoiceMode(mKey)}
                        className={`py-1 px-1 rounded-lg text-[10px] font-bold border transition ${
                          voiceMode === mKey
                            ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                            : 'bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/10'
                        }`}
                      >
                        {mLabel}
                      </button>
                    ))}
                  </div>

                  {/* 4 Quick Voiced Meeting Launchers */}
                  <div className="pt-1 space-y-1">
                    <div className="text-[9.5px] font-semibold text-cyan-300/90">
                      🎙️ Triệu tập Họp có tiếng (tuần tự từng người):
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        onClick={() => {
                          setOpenMenu('NONE');
                          startMeetingWithVoice('STANDUP');
                        }}
                        className="py-1 px-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-400 text-sky-200 hover:text-slate-950 border border-sky-400/35 text-[9.5px] font-bold transition"
                      >
                        ☀️ Giao ban sáng
                      </button>
                      <button
                        onClick={() => {
                          setOpenMenu('NONE');
                          startMeetingWithVoice('SALES_MARKETING');
                        }}
                        className="py-1 px-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-400 text-emerald-200 hover:text-slate-950 border border-emerald-400/35 text-[9.5px] font-bold transition"
                      >
                        📈 Đẩy doanh số
                      </button>
                      <button
                        onClick={() => {
                          setOpenMenu('NONE');
                          startMeetingWithVoice('CRISIS_STOCK');
                        }}
                        className="py-1 px-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-400 text-amber-200 hover:text-slate-950 border border-amber-400/35 text-[9.5px] font-bold transition"
                      >
                        🚨 Họp khẩn kho
                      </button>
                      <button
                        onClick={() => {
                          setOpenMenu('NONE');
                          startMeetingWithVoice('TECH_AI_4FLOORS');
                        }}
                        className="py-1 px-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-400 text-violet-200 hover:text-slate-950 border border-violet-400/35 text-[9.5px] font-bold transition"
                      >
                        🤖 R&amp;D 4 Tầng
                      </button>
                    </div>
                  </div>
                </div>

                {/* Graphics Quality + Tools */}
                <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/10">
                  <button
                    onClick={cycleGraphicsQuality}
                    className="flex items-center justify-center gap-1 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 text-slate-200 font-semibold transition"
                  >
                    <Zap className="w-3 h-3 text-amber-300" />
                    {graphicsQuality === 'ECO' ? '60FPS' : graphicsQuality === 'ULTRA' ? 'Siêu nét' : 'Cân bằng'}
                  </button>
                  <button
                    onClick={() => {
                      toggleLiveChat();
                      setOpenMenu('NONE');
                    }}
                    className="flex items-center justify-center gap-1 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 text-slate-200 font-semibold transition"
                  >
                    <MessageSquare className="w-3 h-3 text-sky-300" />
                    {showLiveChat ? 'Ẩn Chat' : 'Hiện Chat'}
                  </button>
                  <button
                    onClick={() => {
                      toggleKanban();
                      setOpenMenu('NONE');
                    }}
                    className="flex items-center justify-center gap-1 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 text-cyan-300 font-semibold transition"
                  >
                    <Columns3 className="w-3 h-3" />
                    Kanban
                  </button>
                  <button
                    onClick={() => {
                      window.dispatchEvent(new Event('claw3d-open-palette'));
                      setOpenMenu('NONE');
                    }}
                    className="flex items-center justify-center gap-1 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 text-slate-200 font-semibold transition"
                  >
                    <Search className="w-3 h-3 text-cyan-300" />
                    Tìm ⌘K
                  </button>
                </div>

                <button
                  onClick={() => {
                    toggleTelemetry();
                    setOpenMenu('NONE');
                  }}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-emerald-500/20 text-emerald-300 font-semibold border border-white/10 transition"
                >
                  <Terminal className="w-3.5 h-3.5" />
                  Nhật ký Hệ thống Trực tiếp
                </button>

                {/* Compact Keyboard Shortcuts Cheat-sheet */}
                <div className="pt-2 border-t border-white/10 text-[10px] text-slate-400 space-y-1">
                  <div className="font-bold text-slate-300">⌨️ Phím tắt nhanh</div>
                  <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
                    <span><b className="text-cyan-300 font-mono">1–4 / 0</b> Chọn tầng</span>
                    <span><b className="text-cyan-300 font-mono">E</b> Tách tầng</span>
                    <span><b className="text-cyan-300 font-mono">M</b> Bản đồ nhiệt</span>
                    <span><b className="text-cyan-300 font-mono">H</b> Ẩn HUD sạch</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Heatmap Legend Pill (only shown when Workload Heatmap is active) */}
      {heatmapMode && (
        <div className="pointer-events-auto self-center mt-2 px-3.5 py-1.5 rounded-full bg-slate-950/82 backdrop-blur-xl border border-orange-400/40 shadow-xl flex items-center gap-3 text-[11px] font-bold text-slate-100 animate-hud-in">
          <span className="flex items-center gap-1 text-orange-300">
            <Flame className="w-3.5 h-3.5" />
            Bản đồ nhiệt
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Ổn định
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Cao điểm
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" /> Cảnh báo P0 / Kho thấp
          </span>
        </div>
      )}

      {/* Auto-Demo AI Tour Director Progress Overlay (All 15 Departments · 4 Floors + Rooftop) */}
      {demoState.active && (
        <div className="pointer-events-auto self-center mt-2 w-[94%] max-w-2xl p-3.5 rounded-2xl bg-[#0B1120]/90 backdrop-blur-2xl border border-fuchsia-400/45 shadow-2xl animate-hud-in space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-extrabold text-fuchsia-200">
              <Film className="w-4 h-4 text-fuchsia-400 animate-pulse shrink-0" />
              <span className="px-1.5 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[10px] font-bold">
                {demoState.floorLabel}
              </span>
              <span>
                TOUR AI ({demoState.stageIndex + 1}/{demoState.totalStages}) — {demoState.stageTitle}
              </span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-bold border ${
                  demoState.composing
                    ? 'bg-amber-500/20 border-amber-400/40 text-amber-200 animate-pulse'
                    : demoState.aiComposed
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                    : 'bg-indigo-500/20 border-indigo-400/40 text-indigo-200'
                }`}
              >
                {demoState.composing
                  ? '✨ AI đang soạn bài...'
                  : demoState.aiComposed
                  ? `✨ AI Biên Soạn · ${demoState.presenterRole}`
                  : `🎙️ ${demoState.presenterRole}`}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => demoDirector.prevStage()}
                title="Phòng trước"
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold"
              >
                ⏮
              </button>
              <button
                onClick={() => demoDirector.togglePause()}
                title={demoState.paused ? 'Tiếp tục' : 'Tạm dừng'}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
              >
                {demoState.paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => demoDirector.nextStage()}
                title="Phòng tiếp theo"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => demoDirector.stop()}
                title="Dừng Auto-Demo"
                className="p-1.5 rounded-lg bg-rose-500/30 hover:bg-rose-500 text-rose-100"
              >
                <Square className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <p className="text-[12px] text-slate-100 leading-relaxed max-h-20 overflow-y-auto claw-scroll pr-1">
            {demoState.subtitle}
          </p>

          {/* Interactive 17-Stop Quick Room Selector Bar */}
          <div className="flex items-center gap-1 pt-0.5">
            {demoState.stagesPreview.map((st, idx) => (
              <button
                key={`tour-stop-${idx}`}
                onClick={() => demoDirector.jumpToStage(idx)}
                title={`${idx + 1}. ${st.floorLabel} — ${st.title}`}
                className={`h-2 flex-1 rounded-full transition-all ${
                  idx === demoState.stageIndex
                    ? 'bg-gradient-to-r from-fuchsia-400 to-cyan-300 scale-y-125'
                    : idx < demoState.stageIndex
                    ? 'bg-emerald-400/70 hover:bg-emerald-300'
                    : 'bg-white/15 hover:bg-white/35'
                }`}
              />
            ))}
          </div>
        </div>
      )}

      {/* ================= 2. VERTICAL GLASS ELEVATOR RAIL (RIGHT EDGE) ================= */}
      <aside className="pointer-events-auto fixed right-3 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-1 p-1.5 rounded-2xl bg-slate-950/72 backdrop-blur-xl border border-white/15 shadow-[0_12px_40px_rgba(0,0,0,0.55)]">
        {(
          [
            { id: 'ROOF' as ElevatorSpot, icon: '🚁', label: 'Mái', title: 'Sân đỗ Trực thăng & Mái tòa nhà' },
            { id: 4 as ElevatorSpot, icon: '', label: 'T4', title: 'Tầng 4 · HĐQT & Sky VIP' },
            { id: 3 as ElevatorSpot, icon: '', label: 'T3', title: 'Tầng 3 · Cloud NOC & Media Hub' },
            { id: 2 as ElevatorSpot, icon: '', label: 'T2', title: 'Tầng 2 · R&D AI Lab & Học viện' },
            { id: 1 as ElevatorSpot, icon: '', label: 'T1', title: 'Tầng 1 · Điều hành & Vận hành' },
            { id: 0 as ElevatorSpot, icon: '🏢', label: 'Toàn tòa', title: 'Toàn cảnh Tòa nhà 4 Tầng' },
            { id: 'PLAZA' as ElevatorSpot, icon: '🌳', label: 'Sảnh', title: 'Quảng trường & Đài phun nước' },
          ]
        ).map((item) => {
          const isActive = activeSpot === item.id;
          return (
            <button
              key={String(item.id)}
              type="button"
              onClick={() => handleElevatorSelect(item.id)}
              title={item.title}
              className={`w-[58px] py-1.5 px-1 rounded-xl text-[11px] font-extrabold transition flex flex-col items-center justify-center leading-tight ${
                isActive
                  ? 'bg-gradient-to-b from-cyan-400 to-sky-400 text-slate-950 shadow-lg shadow-cyan-500/30'
                  : 'text-slate-200 hover:bg-white/12 hover:text-white'
              }`}
            >
              {item.icon && <span className="text-xs leading-none mb-0.5">{item.icon}</span>}
              <span>{item.label}</span>
            </button>
          );
        })}

        <div className="w-8 h-px bg-white/15 my-0.5" />

        {/* Exploded View Toggle directly under Elevator Rail */}
        <button
          type="button"
          onClick={toggleExplodedView}
          title="Tách giãn khoảng cách 4 tầng theo chiều dọc để quan sát xuyên suốt"
          className={`w-[58px] py-2 px-1 rounded-xl text-[10px] font-extrabold transition flex flex-col items-center gap-0.5 leading-tight border ${
            explodedView
              ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-lg shadow-amber-400/30'
              : 'bg-white/[0.05] text-slate-200 border-white/10 hover:bg-white/15'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Tách tầng</span>
        </button>
      </aside>

      {/* ================= 3. SLIM TOAST NOTIFICATIONS & CHAIRMAN WALK CARD ================= */}
      <div className="fixed top-[68px] right-4 z-20 flex flex-col items-end gap-2 pointer-events-none">
        {celebrationUntil > Date.now() && celebrationReason && (
          <div className="px-4 py-2 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 text-slate-950 font-black text-xs shadow-2xl animate-bounce border border-white">
            {celebrationReason}
          </div>
        )}

        {notifications.slice(0, 2).map((n) => (
          <div
            key={n.id}
            className={`animate-toast-in max-w-xs px-3.5 py-2 rounded-2xl text-xs backdrop-blur-2xl border shadow-2xl leading-snug ${
              n.level === 'crisis'
                ? 'bg-rose-950/85 border-rose-400/50 text-rose-100'
                : n.level === 'success'
                ? 'bg-emerald-950/85 border-emerald-400/50 text-emerald-100'
                : 'bg-[#0B1120]/82 border-white/15 text-slate-100'
            }`}
          >
            <span className="font-mono text-[10px] opacity-65 mr-1.5">[{n.time}]</span>
            {n.message}
          </div>
        ))}

        {cameraMode === 'CHAIRMAN' && (
          <div className="animate-hud-in pointer-events-auto mt-1 mr-16 w-72 p-3.5 rounded-2xl bg-[#0B1120]/88 backdrop-blur-2xl border border-amber-400/50 shadow-2xl text-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-amber-300">👑 CHỦ TỊCH ĐI DẠO</span>
              <button
                onClick={setCameraOrbit}
                className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] text-slate-200"
              >
                ESC Thoát
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Dùng <b className="text-white">W / A / S / D</b> bước qua các phòng ban.
            </p>
            {nearbyZone ? (
              (() => {
                const z = ZONES[nearbyZone];
                const totalDebt = customers.reduce((s, c) => s + c.debt, 0);
                const openTech = techTickets.filter((t) => t.status !== 'Hoàn thành').length;
                const kpiLine =
                  nearbyZone === 'ZONE_SALES'
                    ? `Kho: ${products.length} mã (${lowStockCount} sắp hết) · ${orders.length} đơn`
                    : nearbyZone === 'ZONE_CRM'
                    ? `CRM: ${customers.length} khách hàng · Đa kênh`
                    : nearbyZone === 'ZONE_MARKETING'
                    ? `Studio AI: ${marketingVideos.length} video đã xuất bản`
                    : nearbyZone === 'ZONE_FINANCE'
                    ? `Thu: ${formatCompactVnd(totalRevenue)} · Nợ: ${formatCompactVnd(totalDebt)}`
                    : nearbyZone === 'ZONE_HR' || nearbyZone === 'ZONE_EXEC'
                    ? `Nhân sự: ${staff.length} người · Mục tiêu: ${formatCompactVnd(companyProfile.revenueTarget)}`
                    : nearbyZone === 'ZONE_TECH'
                    ? `Kỹ thuật: ${openTech} yêu cầu đang mở`
                    : 'Khu vực chung CLAW3D Tower';
                const modKey = z.moduleKey ?? 'HR';

                return (
                  <div className="p-2.5 rounded-xl bg-white/[0.05] border border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: z.color }} />
                        {z.name}
                      </span>
                      {nearbyAgent && <span className="text-[10px] font-bold text-cyan-300">{nearbyAgent}</span>}
                    </div>
                    <div className="text-[11px] text-emerald-300 font-medium">{kpiLine}</div>
                    {nearbyGreeting && (
                      <div className="text-[11px] italic text-slate-200 bg-black/40 p-2 rounded-lg border border-white/10">
                        “{nearbyGreeting}”
                      </div>
                    )}
                    <button
                      onClick={() => openBusinessOS(modKey)}
                      className="w-full py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 hover:brightness-110 text-slate-950 font-extrabold text-xs transition"
                    >
                      Mở Quản trị {z.name.replace('Phòng ', '')} →
                    </button>
                  </div>
                );
              })()
            ) : (
              <div className="text-[11px] text-slate-300 bg-white/[0.04] p-2 rounded-xl border border-white/10">
                Tiến lại gần phòng ban hoặc nhân sự để tương tác!
              </div>
            )}
          </div>
        )}
      </div>

      {/* ================= 4. SINGLE SLEEK SPOTLIGHT COMMAND BAR (BOTTOM CENTER) ================= */}
      <div className="w-full px-4 pb-4 flex flex-col items-center">
        <div className="relative w-full max-w-[540px] pointer-events-auto">
          {/* Floor-Grouped 40-Agent @ Tag Popup */}
          {showTagPicker && (
            <div className="animate-hud-in absolute bottom-14 left-0 right-0 p-2.5 rounded-2xl bg-[#0B1120]/95 backdrop-blur-2xl border border-white/15 shadow-2xl z-40 space-y-2">
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/[0.06] border border-white/10">
                <Search className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <input
                  value={tagSearch}
                  onChange={(e) => setTagSearch(e.target.value)}
                  placeholder={`Tìm nhanh trong ${activeAgents.length} nhân sự theo tầng, @Role hoặc tên...`}
                  className="flex-1 bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none"
                  autoFocus
                />
                <span className="text-[10px] font-mono text-slate-400">
                  {groupedTagAgents.reduce((s, g) => s + g.items.length, 0)} người
                </span>
              </div>

              <div className="max-h-64 overflow-y-auto space-y-2.5 pr-1">
                {groupedTagAgents.map((group) => (
                  <div key={group.floor} className="space-y-1">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300/90 px-1.5">
                      {group.label}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                      {group.items.map((a) => {
                        const zColor = ZONES[a.zone]?.color ?? '#38bdf8';
                        return (
                          <div
                            key={a.id}
                            className="flex items-center justify-between gap-1 px-2 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.10] border border-white/[0.06] transition"
                          >
                            <button
                              type="button"
                              onClick={() => handlePickAgentTag(a.id, false)}
                              className="flex items-center gap-2 min-w-0 flex-1 text-left"
                            >
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: zColor }}
                              />
                              <div className="min-w-0">
                                <div className="text-[11px] font-bold text-white truncate">
                                  {a.id} <span className="font-normal text-slate-400">· {a.name}</span>
                                </div>
                                <div className="text-[10px] text-slate-400 truncate">{a.title}</div>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePickAgentTag(a.id, true)}
                              className="px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-400 hover:text-slate-950 text-[10px] font-bold text-cyan-300 shrink-0 transition"
                              title="Bám theo góc nhìn thứ 3 & mở thẻ hồ sơ"
                            >
                              Bám theo
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {groupedTagAgents.length === 0 && (
                  <div className="text-center text-xs text-slate-500 py-4">
                    Không tìm thấy nhân sự phù hợp.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Single Sleek Rounded Spotlight Pill */}
          <form
            onSubmit={handleCommandSubmit}
            className="flex items-center gap-1.5 px-2 py-1.5 rounded-full bg-[#0B1120]/80 backdrop-blur-2xl border border-white/15 shadow-[0_14px_40px_rgba(0,0,0,0.55)] focus-within:border-cyan-400/60 transition"
          >
            {/* @ Tag Picker Button */}
            <button
              type="button"
              onClick={() => {
                setShowTagPicker((v) => !v);
                setTagSearch('');
              }}
              className={`flex items-center gap-1 px-3 h-8 rounded-full text-xs font-bold border transition shrink-0 ${
                showTagPicker
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                  : 'bg-white/[0.06] hover:bg-white/15 text-cyan-300 border-white/10'
              }`}
              title={`Chọn nhanh trong ${activeAgents.length} nhân sự theo từng tầng`}
            >
              <AtSign className="w-3.5 h-3.5" />
              <span>Tag</span>
            </button>

            {/* Input */}
            <input
              ref={inputRef}
              value={cmdInput}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder={`Ra lệnh cho ${activeAgents.length} nhân sự AI, gõ @Tag hoặc hỏi KPI...`}
              className="flex-1 min-w-0 bg-transparent px-2 text-[13px] text-white placeholder-slate-400 focus:outline-none"
            />

            {/* Voice Mic */}
            <button
              type="button"
              onClick={handleVoiceToggle}
              className={`flex items-center justify-center w-8 h-8 rounded-full transition shrink-0 ${
                listening
                  ? 'bg-rose-500 text-white animate-pulse shadow-lg shadow-rose-500/40'
                  : 'bg-white/[0.06] hover:bg-white/15 text-cyan-300'
              }`}
              title={listening ? 'Đang nghe giọng nói...' : 'Ra lệnh bằng giọng nói tiếng Việt'}
            >
              <Mic className="w-4 h-4" />
            </button>

            {/* Send */}
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 h-8 rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 active:scale-[0.98] text-slate-950 text-xs font-extrabold shadow-lg shadow-cyan-500/20 transition shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Gửi</span>
            </button>
          </form>
        </div>
      </div>

      {/* Floating Daily Report & Zalo Sender HUD Widget */}
      <DailyReportHUD open={showDailyHUD} onClose={() => setShowDailyHUD(false)} />

      {/* Collapsible 2D Minimap (Bottom Right) */}
      <OfficeMinimap />
    </div>
  );
};
