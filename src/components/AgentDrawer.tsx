import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BatteryCharging,
  Building2,
  Coffee,
  Check,
  Mic,
  Monitor,
  Navigation,
  Pencil,
  Send,
  Sparkles,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import { AGENTS, AgentMood, ZONES } from '../shared/officeData';
import { ChatEntry, useOfficeStore } from '../store/officeStore';
import { useBusinessStore } from '../store/businessStore';
import { getTaskPresetsForRole } from '../utils/taskPresets';
import { speakAgentQuickReport } from '../engine/MeetingVoiceDirector';

const EMPTY_CHAT: ChatEntry[] = [];

const MOOD_STYLE: Record<AgentMood, { label: string; cls: string }> = {
  'Hào hứng': { label: '🎉 Hào hứng', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  'Tập trung': { label: '🎯 Tập trung', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' },
  'Căng thẳng': { label: '⚠️ Căng thẳng', cls: 'bg-red-500/20 text-red-300 border-red-500/40' },
  'Mệt mỏi': { label: '☕ Mệt mỏi', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
};

export const AgentDrawer: React.FC = () => {
  const selectedAgent = useOfficeStore((s) => s.selectedAgent);
  const cleanMode = useOfficeStore((s) => s.cleanMode);
  const selectAgent = useOfficeStore((s) => s.selectAgent);
  const tel = useOfficeStore((s) => (s.selectedAgent ? s.agents[s.selectedAgent] : null));
  const vital = useOfficeStore((s) => (s.selectedAgent ? s.agentVitals[s.selectedAgent] : null));
  const chat = useOfficeStore((s) =>
    s.selectedAgent ? s.chatByAgent[s.selectedAgent] ?? EMPTY_CHAT : EMPTY_CHAT
  );
  const kanban = useOfficeStore((s) => s.kanban);
  const followAgent = useOfficeStore((s) => s.followAgent);

  const sendCommand = useOfficeStore((s) => s.sendCommand);
  const assignTaskToAgent = useOfficeStore((s) => s.assignTaskToAgent);
  const rewardAgent = useOfficeStore((s) => s.rewardAgent);
  const setCameraFollow = useOfficeStore((s) => s.setCameraFollow);
  const setCameraOrbit = useOfficeStore((s) => s.setCameraOrbit);
  const openBusinessOS = useOfficeStore((s) => s.openBusinessOS);

  const [msg, setMsg] = useState('');
  const [showQuickAssign, setShowQuickAssign] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const staffMember = useBusinessStore((s) =>
    selectedAgent ? s.staff.find((st) => st.role === selectedAgent) ?? null : null
  );
  const updateStaffProfile = useBusinessStore((s) => s.updateStaffProfile);

  const def = useMemo(
    () => (selectedAgent ? AGENTS.find((a) => a.id === selectedAgent) ?? null : null),
    [selectedAgent]
  );

  const presets = useMemo(
    () => (selectedAgent ? getTaskPresetsForRole(selectedAgent) : []),
    [selectedAgent]
  );

  const agentKpiCount = useMemo(() => {
    if (!selectedAgent) return 0;
    const doneKanban = kanban.filter((t) => t.assignee === selectedAgent && t.status === 'DONE').length;
    const historyCount = vital?.history.length ?? 0;
    return doneKanban + historyCount;
  }, [selectedAgent, kanban, vital?.history.length]);

  if (!selectedAgent || cleanMode || !def || !tel || !vital) return null;

  const zoneDef = ZONES[def.zone];
  const moodBadge = MOOD_STYLE[vital.mood];
  const energyBarColor =
    vital.energy < 30 ? 'bg-red-500' : vital.energy < 60 ? 'bg-amber-400' : 'bg-emerald-400';
  const isFollowing = followAgent === def.id;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msg.trim()) return;
    sendCommand(msg, selectedAgent);
    setMsg('');
  };

  return (
    <div className="animate-drawer-in pointer-events-auto fixed top-[68px] right-[84px] bottom-20 w-[336px] max-w-[calc(100vw-6rem)] bg-[#0B1120]/84 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.6)] flex flex-col overflow-hidden z-30">
      {/* Header */}
      <div className="p-3.5 border-b border-white/10 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: zoneDef.color, boxShadow: `0 0 10px ${zoneDef.color}` }}
            />
            <span className="text-sm font-black text-white">{def.id}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-cyan-200 border border-white/15 font-bold">
              Tầng {def.floor ?? 1}
            </span>
            <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${moodBadge.cls}`}>
              {moodBadge.label}
            </span>
          </div>
          {renaming ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (nameDraft.trim() && selectedAgent) {
                  updateStaffProfile(selectedAgent, { name: nameDraft.trim() });
                }
                setRenaming(false);
              }}
              className="flex items-center gap-1 mt-1"
            >
              <input
                autoFocus
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="flex-1 min-w-0 px-2 py-0.5 rounded-lg bg-slate-900 border border-cyan-400/60 text-xs text-white font-semibold focus:outline-none"
              />
              <button
                type="submit"
                className="p-1 rounded-lg bg-emerald-400 text-slate-950"
                title="Lưu tên"
              >
                <Check className="w-3 h-3" />
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-1.5 mt-1">
              <p className="text-xs text-slate-200 font-semibold truncate">
                {staffMember?.name || def.name} ·{' '}
                <span className="text-slate-400 font-normal">{staffMember?.title || def.title}</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  setNameDraft(staffMember?.name || def.name);
                  setRenaming(true);
                }}
                className="p-0.5 rounded text-slate-400 hover:text-cyan-300 shrink-0"
                title="Đổi tên nhân sự nhanh"
              >
                <Pencil className="w-3 h-3" />
              </button>
            </div>
          )}
          <p className="text-[11px] text-slate-400 truncate mt-0.5">{zoneDef.name}</p>
        </div>
        <button
          onClick={() => selectAgent(null)}
          className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
          aria-label="Đóng thẻ nhân sự"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Energy Bar + Today KPI + Current Task */}
      <div className="px-3.5 py-2.5 border-b border-white/10 bg-white/[0.03] space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div className="p-2 rounded-xl bg-slate-950/60 border border-white/[0.08]">
            <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
              <span className="flex items-center gap-1">
                <BatteryCharging className="w-3 h-3 text-emerald-400" /> Năng lượng
              </span>
              <span className="font-mono font-bold text-white">{vital.energy}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${energyBarColor}`}
                style={{ width: `${vital.energy}%` }}
              />
            </div>
          </div>
          <div className="p-2 rounded-xl bg-slate-950/60 border border-white/[0.08] flex flex-col justify-between">
            <div className="flex items-center gap-1 text-[10px] text-slate-400">
              <TrendingUp className="w-3 h-3 text-cyan-400" /> KPI hôm nay
            </div>
            <div className="text-xs font-black text-emerald-300">
              {agentKpiCount} đầu việc <span className="text-[10px] font-normal text-slate-400">· {tel.status}</span>
            </div>
          </div>
        </div>

        <div className="text-[11px] text-slate-300 truncate">
          <Sparkles className="w-3 h-3 inline text-amber-400 mr-1" />
          Đang làm: <span className="text-white font-semibold">{tel.screen_display}</span>
        </div>
      </div>

      {/* 4 Prominent 1-Click Action Buttons + Follow Cam & OS */}
      <div className="px-3.5 py-2.5 border-b border-white/10 space-y-2">
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => setShowQuickAssign((v) => !v)}
            className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-[9.5px] font-extrabold border transition ${
              showQuickAssign
                ? 'bg-cyan-400 text-slate-950 border-cyan-300 shadow-lg shadow-cyan-500/25'
                : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border-cyan-400/30'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Giao việc</span>
          </button>

          <button
            type="button"
            onClick={() => speakAgentQuickReport(def.id)}
            className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-[9.5px] font-extrabold bg-emerald-500/15 hover:bg-emerald-400 hover:text-slate-950 text-emerald-200 border border-emerald-400/30 transition"
            title="Nghe nhân vật này báo cáo trực tiếp bằng giọng nói riêng"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Báo cáo</span>
          </button>

          <button
            type="button"
            onClick={() => rewardAgent(def.id)}
            className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-[9.5px] font-extrabold bg-amber-500/15 hover:bg-amber-400 hover:text-slate-950 text-amber-200 border border-amber-400/30 transition"
          >
            <Award className="w-3.5 h-3.5" />
            <span>Thưởng</span>
          </button>

          <button
            type="button"
            onClick={() => sendCommand(`/lounge ${def.id}`)}
            className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-[9.5px] font-extrabold bg-orange-500/15 hover:bg-orange-400 hover:text-slate-950 text-orange-200 border border-orange-400/30 transition"
          >
            <Coffee className="w-3.5 h-3.5" />
            <span>Pantry</span>
          </button>
        </div>

        {/* Inline 1-Click Role Task Picker */}
        {showQuickAssign && (
          <div className="p-2 rounded-xl bg-slate-950/80 border border-cyan-400/30 space-y-1 animate-hud-in">
            <div className="text-[10px] font-bold text-cyan-300 px-1">
              Chọn 1 chạm giao ngay cho {def.id}:
            </div>
            {presets.map((taskTitle) => (
              <button
                key={taskTitle}
                type="button"
                onClick={() => {
                  assignTaskToAgent(def.id, taskTitle, 'P1');
                  setShowQuickAssign(false);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-cyan-400 hover:text-slate-950 text-[11px] font-medium text-slate-200 transition truncate"
              >
                • {taskTitle}
              </button>
            ))}
          </div>
        )}

        {/* Secondary Compact Row: Follow Cam toggle + Open Dept OS */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => (isFollowing ? setCameraOrbit() : setCameraFollow(def.id))}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-[11px] font-bold border transition ${
              isFollowing
                ? 'bg-sky-400/20 text-sky-200 border-sky-400/40'
                : 'bg-white/[0.05] text-slate-300 border-white/10 hover:bg-white/12'
            }`}
          >
            <Navigation className="w-3 h-3" />
            <span>{isFollowing ? 'Đang bám sát 3D' : 'Bám theo 3D'}</span>
          </button>
          {zoneDef.moduleKey && (
            <button
              type="button"
              onClick={() => openBusinessOS(zoneDef.moduleKey)}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-500/15 hover:bg-emerald-400 hover:text-slate-950 text-emerald-300 border border-emerald-400/30 transition"
            >
              <Building2 className="w-3 h-3" />
              <span>Mở OS phòng</span>
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Middle: Last Actions + Live Monitor + Chat */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-400 uppercase tracking-wider mb-1.5">
            <Activity className="w-3.5 h-3.5" />
            <span>Hoạt động gần nhất</span>
          </div>
          <div className="space-y-1">
            {vital.history.map((h, i) => (
              <div
                key={i}
                className="text-[11px] px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.07] text-slate-200 leading-snug"
              >
                <span className="font-mono text-[10px] text-cyan-400 mr-1.5">[{h.time}]</span>
                {h.text}
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-cyan-400 uppercase tracking-wider mb-1.5">
            <Monitor className="w-3.5 h-3.5" />
            <span>Màn hình làm việc</span>
          </div>
          <div className="rounded-xl bg-slate-950/90 border border-white/10 p-2.5 font-mono text-[11px] space-y-1">
            <div className="text-emerald-400 font-semibold border-b border-white/10 pb-1">
              &gt; {tel.screen_display}
            </div>
            {def.screenDetail.map((line, i) => (
              <div key={i} className="text-slate-300 text-[10px]">
                • {line}
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-1">
          {chat.length === 0 ? (
            <div className="text-[11px] text-slate-500 text-center py-2">
              Nhắn riêng hoặc chỉ đạo trực tiếp {def.id} ở bên dưới.
            </div>
          ) : (
            chat.map((c) => (
              <div
                key={c.id}
                className={`flex flex-col ${c.sender === 'Chairman' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-1.5 text-xs leading-relaxed ${
                    c.sender === 'Chairman'
                      ? 'bg-cyan-500 text-slate-950 font-medium'
                      : 'bg-white/[0.08] text-slate-100 border border-white/10'
                  }`}
                >
                  <div className="font-bold text-[10px] opacity-75 mb-0.5">
                    {c.sender} · {c.time}
                  </div>
                  {c.text}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Direct Chat Input */}
      <form onSubmit={handleSend} className="p-2.5 border-t border-white/10 flex gap-1.5">
        <input
          value={msg}
          onChange={(e) => setMsg(e.target.value)}
          placeholder={`Chỉ đạo trực tiếp ${def.id}...`}
          className="flex-1 bg-slate-950/80 border border-white/12 rounded-full px-3.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
        />
        <button
          type="submit"
          className="px-3 py-1.5 rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 font-bold transition"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
