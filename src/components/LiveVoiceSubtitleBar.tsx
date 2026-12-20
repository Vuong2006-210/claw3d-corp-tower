import React from 'react';
import { MapPin, Pause, Play, SkipForward, Square, Volume2 } from 'lucide-react';
import { AgentRole, ZONES } from '../shared/officeData';
import { SpeechSpeed } from '../engine/AudioManager';
import { useOfficeStore } from '../store/officeStore';

const SPEEDS: SpeechSpeed[] = [0.9, 1, 1.15];

/**
 * Floating Glassmorphic Live Voice Subtitle Bar (Single-Speaker Turn-by-Turn)
 * Shows active speaker, live audio progress bar, next speaker in queue, Pause/Resume, Speed & Skip/Stop.
 */
export const LiveVoiceSubtitleBar: React.FC = () => {
  const activeSpeaker = useOfficeStore((s) => s.activeSpeaker);
  const showBusinessOS = useOfficeStore((s) => s.showBusinessOS);
  const skipSpeech = useOfficeStore((s) => s.skipSpeech);
  const togglePauseSpeech = useOfficeStore((s) => s.togglePauseSpeech);
  const stopAllSpeech = useOfficeStore((s) => s.stopAllSpeech);
  const setSpeechSpeed = useOfficeStore((s) => s.setSpeechSpeed);
  const setCameraFollow = useOfficeStore((s) => s.setCameraFollow);
  const selectAgent = useOfficeStore((s) => s.selectAgent);
  const agents = useOfficeStore((s) => s.agents);

  if (!activeSpeaker || showBusinessOS) return null;

  const isKnownAgent = Boolean(agents[activeSpeaker.role as AgentRole]);
  const agentZone = isKnownAgent ? agents[activeSpeaker.role as AgentRole]?.zone : undefined;
  const accent = (agentZone && ZONES[agentZone]?.color) || '#22d3ee';
  const pct = Math.max(4, Math.min(100, Math.round((activeSpeaker.progress || 0) * 100)));

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(activeSpeaker.speed);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    setSpeechSpeed(next);
  };

  return (
    <div className="pointer-events-auto fixed bottom-16 left-1/2 -translate-x-1/2 z-30 w-[min(670px,94vw)] animate-hud-in">
      <div className="rounded-2xl bg-[#0B1120]/92 backdrop-blur-2xl border border-cyan-400/40 shadow-[0_14px_45px_rgba(0,0,0,0.75)] overflow-hidden">
        <div className="px-3.5 py-2.5 flex items-start gap-3">
          {/* Live Audio Wave Indicator */}
          <div
            className="w-9 h-9 rounded-xl flex flex-col items-center justify-center shrink-0 border border-white/15"
            style={{ backgroundColor: `${accent}25` }}
          >
            <Volume2
              className={`w-4 h-4 ${activeSpeaker.paused ? 'opacity-50' : 'animate-pulse'}`}
              style={{ color: accent }}
            />
            {!activeSpeaker.paused && (
              <div className="flex items-end gap-0.5 mt-0.5 h-2">
                <span className="w-0.5 h-2 rounded-full bg-cyan-300 animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-0.5 h-1.5 rounded-full bg-emerald-300 animate-bounce" style={{ animationDelay: '120ms' }} />
                <span className="w-0.5 h-2 rounded-full bg-cyan-300 animate-bounce" style={{ animationDelay: '240ms' }} />
              </div>
            )}
          </div>

          {/* Speaker Identity + Subtitle Text + Next Turn Preview */}
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="px-1.5 py-0.5 rounded-md text-[10px] font-black text-slate-950 leading-none"
                style={{ backgroundColor: accent }}
              >
                {activeSpeaker.role}
              </span>
              <span className="text-xs font-extrabold text-white truncate">{activeSpeaker.displayName}</span>
              <span className="text-[10px] text-slate-400 hidden sm:inline truncate">
                · {activeSpeaker.title}
              </span>
              <span className="px-1.5 py-0.5 rounded-full bg-white/10 text-[9.5px] font-semibold text-cyan-200">
                {activeSpeaker.gender === 'male' ? '🎙️ Nam' : '🎙️ Nữ'} ·{' '}
                {activeSpeaker.paused
                  ? 'Đang tạm dừng'
                  : activeSpeaker.priority === 'MEETING'
                  ? 'Đang phát biểu'
                  : activeSpeaker.priority === 'URGENT'
                  ? 'Giao việc / Lệnh'
                  : 'Trao đổi'}
              </span>
            </div>

            <p className="text-[12.5px] text-slate-100 leading-snug font-medium">{activeSpeaker.text}</p>

            {activeSpeaker.nextSpeaker && (
              <div className="text-[10px] text-amber-300/90 font-semibold flex items-center gap-1">
                <span>⏳ Đợi nói xong → Tiếp theo:</span>
                <span className="text-white font-bold">
                  {activeSpeaker.nextSpeaker.role} ({activeSpeaker.nextSpeaker.displayName})
                </span>
                {activeSpeaker.queueLength > 1 && (
                  <span className="text-slate-400 font-mono">+{activeSpeaker.queueLength - 1} lượt</span>
                )}
              </div>
            )}
          </div>

          {/* Interactive Controls: Speed, Pause/Resume, Focus Cam, Skip, Stop */}
          <div className="flex items-center gap-1 shrink-0 pt-0.5">
            <button
              type="button"
              onClick={cycleSpeed}
              className="px-1.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-cyan-200 font-mono text-[10px] font-extrabold transition"
              title="Đổi tốc độ đọc (0.9x · 1x · 1.15x)"
            >
              {activeSpeaker.speed}x
            </button>
            <button
              type="button"
              onClick={togglePauseSpeech}
              className={`p-1.5 rounded-xl border transition ${
                activeSpeaker.paused
                  ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                  : 'bg-white/10 hover:bg-white/20 text-white border-white/10'
              }`}
              title={activeSpeaker.paused ? 'Tiếp tục nói' : 'Tạm dừng'}
            >
              {activeSpeaker.paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
            {isKnownAgent && (
              <button
                type="button"
                onClick={() => {
                  const role = activeSpeaker.role as AgentRole;
                  selectAgent(role);
                  setCameraFollow(role);
                }}
                className="p-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-400 text-cyan-200 hover:text-slate-950 border border-cyan-400/35 transition"
                title="Bay camera 3D tới nhân vật đang nói"
              >
                <MapPin className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={skipSpeech}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 transition"
              title="Bỏ qua lượt này — sang người kế tiếp"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={stopAllSpeech}
              className="p-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500 text-rose-200 hover:text-white transition"
              title="Dừng toàn bộ hàng đợi nói"
            >
              <Square className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Smooth Speaking Turn Progress Bar */}
        <div className="h-1 w-full bg-slate-900/90">
          <div
            className="h-full transition-all duration-150"
            style={{
              width: `${pct}%`,
              background: `linear-gradient(90deg, ${accent}, #34d399)`,
            }}
          />
        </div>
      </div>
    </div>
  );
};
