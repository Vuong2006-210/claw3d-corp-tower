import React, { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  GitBranch,
  HardDrive,
  Radio,
  Rocket,
  Send,
  Server,
  Terminal,
  Trash2,
} from 'lucide-react';
import { AgentRole } from '../shared/officeData';
import { TechTicket, useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';
import { autonomousEngine } from '../engine/AutonomousEngine';
import { resolveOpsIncident, sendTelegramBriefNow } from '../services/opsSocket';

interface SparklineProps {
  title: string;
  value: string;
  subtext?: string;
  color: string;
  data: number[];
  max: number;
}

const SparklineCard: React.FC<SparklineProps> = ({ title, value, subtext, color, data, max }) => {
  const w = 160;
  const h = 44;
  const safeData = data.length > 1 ? data : [0, 0];
  const pts = safeData
    .map((v, i) => {
      const x = (i / Math.max(1, safeData.length - 1)) * w;
      const y = h - Math.min(1, Math.max(0, v) / Math.max(1, max)) * (h - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const areaPts = `0,${h} ${pts} ${w},${h}`;

  return (
    <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400 font-semibold truncate">{title}</span>
        <span className="text-sm font-black font-mono shrink-0" style={{ color }}>
          {value}
        </span>
      </div>
      {subtext && <div className="text-[10px] text-slate-500 font-mono truncate">{subtext}</div>}
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-11 overflow-visible">
        <polygon points={areaPts} fill={color} fillOpacity="0.16" />
        <polyline fill="none" stroke={color} strokeWidth="2.2" points={pts} strokeLinejoin="round" />
      </svg>
    </div>
  );
};

const PIPELINE_STEPS = [
  { stage: 1, label: 'Code', owner: '@Dev', desc: 'Commit & Build' },
  { stage: 2, label: 'PR Review', owner: '@CTO', desc: 'Architecture Audit' },
  { stage: 3, label: 'Auto Test', owner: '@QA', desc: 'E2E & WebGL Suite' },
  { stage: 4, label: 'Deploy Prod', owner: '@DevOps', desc: 'Zero-Downtime Edge' },
];

const fmtSigned = (v: number, unit: string) => `${v > 0 ? '+' : ''}${v}${unit}`;

export const TechCommandCenter: React.FC = () => {
  const {
    techTickets,
    techLogs,
    ciCdStage,
    opsLive,
    addTechTicket,
    addTechLog,
    advanceTechTicket,
    deleteTechTicket,
  } = useBusinessStore(
    useShallow((s) => ({
      techTickets: s.techTickets,
      techLogs: s.techLogs,
      ciCdStage: s.ciCdStage,
      opsLive: s.opsLive,
      addTechTicket: s.addTechTicket,
      addTechLog: s.addTechLog,
      advanceTechTicket: s.advanceTechTicket,
      deleteTechTicket: s.deleteTechTicket,
    }))
  );
  const crisisActive = useOfficeStore((s) => s.crisisActive);
  const sendCommand = useOfficeStore((s) => s.sendCommand);
  const addNotification = useOfficeStore((s) => s.addNotification);
  const closeBusinessOS = useOfficeStore((s) => s.closeBusinessOS);

  const [techTitle, setTechTitle] = useState('');
  const [techAssignee, setTechAssignee] = useState<AgentRole>('@Dev');
  const [techSeverity, setTechSeverity] = useState<TechTicket['severity']>('P1');
  const [ticketFilter, setTicketFilter] = useState<'ALL' | 'ACTIVE' | 'REVIEW' | 'DONE'>('ALL');
  const [sendingBrief, setSendingBrief] = useState(false);
  const [briefPreview, setBriefPreview] = useState<string | null>(null);
  const [briefNotice, setBriefNotice] = useState<string | null>(null);

  // Fallback simulated streaming server metrics when LabOps backend (:4000) is offline
  const [simCpuHist, setSimCpuHist] = useState<number[]>([22, 26, 24, 29, 25, 28, 31, 27, 24, 26]);
  const [simRamHist, setSimRamHist] = useState<number[]>([2.1, 2.2, 2.3, 2.2, 2.4, 2.3, 2.5, 2.4, 2.3, 2.4]);
  const [simReqHist, setSimReqHist] = useState<number[]>([140, 165, 190, 175, 210, 235, 220, 248, 230, 260]);
  const [simLatHist, setSimLatHist] = useState<number[]>([12, 11, 13, 12, 10, 11, 12, 11, 10, 11]);

  useEffect(() => {
    if (opsLive.connected) return;
    const id = window.setInterval(() => {
      const spike = crisisActive ? 55 : 0;
      setSimCpuHist((prev) => [
        ...prev.slice(1),
        Math.min(98, Math.max(12, Math.round(24 + spike + (Math.random() * 14 - 5)))),
      ]);
      setSimRamHist((prev) => [
        ...prev.slice(1),
        Number((2.2 + (crisisActive ? 2.4 : 0) + Math.random() * 0.6).toFixed(1)),
      ]);
      setSimReqHist((prev) => [
        ...prev.slice(1),
        Math.round(210 + (crisisActive ? 420 : 0) + Math.random() * 90),
      ]);
      setSimLatHist((prev) => [
        ...prev.slice(1),
        Math.round(10 + (crisisActive ? 45 : 0) + Math.random() * 6),
      ]);
    }, 1500);
    return () => window.clearInterval(id);
  }, [crisisActive, opsLive.connected]);

  const wsNode = opsLive.nodes.find((n) => n.role === 'WORKSTATION') || opsLive.nodes[0];
  const openOpsIncidents = opsLive.incidents.filter((i) => i.status === 'OPEN');

  const handleSendTelegramBrief = async () => {
    setSendingBrief(true);
    setBriefNotice(null);
    const res = await sendTelegramBriefNow();
    setSendingBrief(false);

    if (res.brief) {
      setBriefPreview(res.brief);
    }

    if (res.sent) {
      setBriefNotice('✅ Đã gửi Executive Brief lên Telegram thành công!');
      addNotification('success', '📨 Đã gửi báo cáo LabOps Executive Brief tới Telegram!');
      addTechLog('PASS', '📨 @DevOps: Đã gửi Daily Executive Brief lên Telegram Bot.');
    } else {
      setBriefNotice(`⚠️ ${res.reason}`);
      addNotification('info', `📨 Báo cáo đã tạo (${res.reason})`);
      addTechLog('INFO', `📨 LabOps Brief Preview: ${res.reason}`);
    }
  };

  const filteredTickets = techTickets.filter((t) => {
    if (ticketFilter === 'ALL') return true;
    if (ticketFilter === 'ACTIVE') return t.status === 'Mở' || t.status === 'Đang xử lý';
    if (ticketFilter === 'REVIEW') return t.status === 'Chờ Review';
    return t.status === 'Hoàn thành';
  });

  const latestSimCpu = simCpuHist[simCpuHist.length - 1];
  const latestSimRam = simRamHist[simRamHist.length - 1];
  const latestSimReq = simReqHist[simReqHist.length - 1];
  const latestSimLat = simLatHist[simLatHist.length - 1];

  return (
    <div className="space-y-4">
      {/* 0. LabOps Live Hardware Monitoring Status Bar + Telegram Brief Trigger */}
      <div className="p-3.5 rounded-2xl bg-slate-950/85 border border-cyan-500/35 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {opsLive.connected ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-extrabold">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              🟢 Live Real Server
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs font-bold">
              🟡 Chế độ giả lập (Chạy `npm run dev:all` để bật máy thật)
            </span>
          )}

          {opsLive.connected && wsNode && (
            <div className="text-xs text-slate-300 flex flex-wrap items-center gap-2">
              <span className="font-mono font-bold text-white">{wsNode.name}</span>
              <span className="text-slate-500">·</span>
              <span className="text-cyan-300 font-semibold">
                {opsLive.onlineCount}/{opsLive.totalNodes} Nodes Online
              </span>
              <span className="text-slate-500">·</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  opsLive.verdict === 'CRITICAL'
                    ? 'bg-red-500/25 text-red-300 border border-red-500/50'
                    : opsLive.verdict === 'WARNING'
                    ? 'bg-amber-500/25 text-amber-300 border border-amber-500/50'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                }`}
              >
                {opsLive.verdict === 'OK' ? 'ỔN ĐỊNH (OK)' : opsLive.verdict}
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                Cập nhật: {opsLive.updatedAt}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleSendTelegramBrief}
            disabled={sendingBrief}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 hover:brightness-110 disabled:opacity-60 text-white text-xs font-extrabold shadow-lg shadow-sky-500/20 transition"
          >
            <Send className="w-3.5 h-3.5" />
            {sendingBrief ? 'Đang gửi...' : '📨 Gửi Báo Cáo Telegram Ngay'}
          </button>
        </div>
      </div>

      {/* Optional Telegram Brief Feedback & Preview Box */}
      {(briefNotice || briefPreview) && (
        <div className="p-3.5 rounded-2xl bg-slate-950/90 border border-sky-500/40 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-sky-300">{briefNotice || 'Bản tin Executive Brief'}</span>
            <button
              onClick={() => {
                setBriefNotice(null);
                setBriefPreview(null);
              }}
              className="text-[11px] text-slate-400 hover:text-white px-2 py-0.5 rounded bg-slate-800"
            >
              Đóng
            </button>
          </div>
          {briefPreview && (
            <pre className="p-3 rounded-xl bg-black/70 border border-slate-800 text-[11px] text-slate-200 font-mono whitespace-pre-wrap max-h-52 overflow-y-auto">
              {briefPreview}
            </pre>
          )}
        </div>
      )}

      {/* 1. 4 Live Server Metric Sparklines (100% Real Hardware when LabOps connected, Simulated fallback when offline) */}
      {opsLive.connected && wsNode ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <SparklineCard
            title="CPU Load (Thật)"
            value={`${wsNode.cpuPct ?? 0}%`}
            subtext={`${wsNode.cpuCores ?? '?'} cores · ${wsNode.activeJobs ?? 0} jobs nặng`}
            color={(wsNode.cpuPct ?? 0) > 85 ? '#ef4444' : '#38bdf8'}
            data={opsLive.cpuHist}
            max={100}
          />
          <SparklineCard
            title="RAM Usage (Thật)"
            value={`${wsNode.ramUsedGB ?? 0}/${wsNode.ramTotalGB ?? 0} GB`}
            subtext={`${wsNode.ramPct ?? 0}% đang sử dụng`}
            color={(wsNode.ramPct ?? 0) > 88 ? '#ef4444' : '#a855f7'}
            data={opsLive.ramHist}
            max={Math.max(4, wsNode.ramTotalGB || 16)}
          />
          <SparklineCard
            title="GPU Load & Temp (Thật)"
            value={
              wsNode.gpuLoadPct !== null || wsNode.gpuTempC !== null
                ? `${wsNode.gpuLoadPct ?? 'N/A'}% · ${wsNode.gpuTempC ?? 'N/A'}°C`
                : 'N/A'
            }
            subtext={wsNode.gpuName || 'No discrete GPU'}
            color={(wsNode.gpuTempC ?? 0) > 85 ? '#ef4444' : '#10b981'}
            data={opsLive.gpuHist}
            max={100}
          />
          <SparklineCard
            title="Disk Usage (Thật)"
            value={`${wsNode.diskUsedTB ?? 0}/${wsNode.diskTotalTB ?? 0} TB`}
            subtext={`${wsNode.diskUsedGB ?? 0}/${wsNode.diskTotalGB ?? 0} GB (${wsNode.diskPct ?? 0}%)`}
            color={(wsNode.diskPct ?? 0) > 90 ? '#f59e0b' : '#22d3ee'}
            data={opsLive.diskHist}
            max={100}
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <SparklineCard
            title="CPU Load"
            value={`${latestSimCpu}%`}
            color={latestSimCpu > 75 ? '#ef4444' : '#38bdf8'}
            data={simCpuHist}
            max={100}
          />
          <SparklineCard title="RAM Usage" value={`${latestSimRam} GB`} color="#a855f7" data={simRamHist} max={8} />
          <SparklineCard title="API Requests/s" value={`${latestSimReq} req/s`} color="#10b981" data={simReqHist} max={800} />
          <SparklineCard
            title="WS Latency"
            value={`${latestSimLat} ms`}
            color={latestSimLat > 30 ? '#f59e0b' : '#22d3ee'}
            data={simLatHist}
            max={80}
          />
        </div>
      )}

      {/* 1B. Live LabOps Nodes, 24h Delta, Top 5 Jobs & Real P0/P1 Incidents (when connected) */}
      {opsLive.connected && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Cluster Nodes + 24h Delta */}
          <div className="lg:col-span-7 p-3.5 rounded-2xl bg-slate-950/75 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-cyan-300">
                <Server className="w-4 h-4" /> CỤM MÁY CHỦ THẬT & BIẾN ĐỘNG 24H
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-300">
                <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                  Samples: <b>{opsLive.delta24h.samples}</b>
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                  CPU TB: <b>{fmtSigned(opsLive.delta24h.cpuDeltaPct, '%')}</b>
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                  RAM TB: <b>{fmtSigned(opsLive.delta24h.ramDeltaGiB, ' GiB')}</b>
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                  Disk: <b>{fmtSigned(opsLive.delta24h.diskDeltaGB, ' GB')}</b>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {opsLive.nodes.map((node) => (
                <div
                  key={node.id}
                  className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                    node.status === 'OFFLINE'
                      ? 'bg-red-950/40 border-red-500/60'
                      : 'bg-slate-900/80 border-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white flex items-center gap-1.5 truncate">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          node.status === 'ONLINE'
                            ? 'bg-emerald-400'
                            : node.status === 'OFFLINE'
                            ? 'bg-red-500 animate-pulse'
                            : 'bg-amber-400'
                        }`}
                      />
                      <span className="truncate">{node.name}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-cyan-300 font-mono">
                        {node.role}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono mt-0.5 truncate">
                      {node.role === 'WORKSTATION'
                        ? `CPU ${node.cpuPct}% · RAM ${node.ramUsedGB}/${node.ramTotalGB}GB · Uptime ${node.uptimeHours}h`
                        : `Host: ${node.host} · Ping: ${node.latencyMs !== null ? `${node.latencyMs}ms` : 'Timeout'}`}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-lg shrink-0 ${
                      node.status === 'ONLINE'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-red-500/25 text-red-300'
                    }`}
                  >
                    {node.status}
                  </span>
                </div>
              ))}
            </div>

            {openOpsIncidents.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-slate-800">
                <div className="text-[11px] font-bold text-rose-400">
                  🚨 Sự cố Phần cứng P0/P1 đang mở ({openOpsIncidents.length})
                </div>
                {openOpsIncidents.map((inc) => (
                  <div
                    key={inc.id}
                    className="p-2 rounded-xl bg-red-950/50 border border-red-500/40 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-rose-300 font-bold mr-1.5">[{inc.severity}] {inc.id}</span>
                      <span className="text-white font-semibold">{inc.title}</span>
                      <div className="text-[10px] text-rose-200/80">{inc.detail}</div>
                    </div>
                    <button
                      onClick={() => resolveOpsIncident(inc.id)}
                      className="px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500 hover:text-slate-950 font-bold text-[10px] shrink-0"
                    >
                      Đóng sự cố
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Top 5 Heavy Processes / Active Jobs */}
          <div className="lg:col-span-5 p-3.5 rounded-2xl bg-slate-950/75 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-emerald-300 flex items-center gap-1.5">
                <HardDrive className="w-4 h-4" /> TOP 5 TIẾN TRÌNH ĐANG CHẠY
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                {wsNode?.totalProcesses ?? 0} tổng
              </span>
            </div>
            <div className="space-y-1.5">
              {opsLive.topProcesses.map((p) => (
                <div
                  key={`${p.pid}-${p.name}`}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-900/80 border border-slate-800/90 flex items-center justify-between gap-2 text-[11px] font-mono"
                >
                  <span className="text-slate-200 truncate">
                    {p.name} <span className="text-slate-500">#{p.pid}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="text-cyan-300 font-bold">{p.cpuPct}% CPU</span>
                    <span className="text-slate-600 mx-1">|</span>
                    <span className="text-purple-300">{p.memMB} MB</span>
                  </span>
                </div>
              ))}
              {opsLive.topProcesses.length === 0 && (
                <div className="text-[11px] text-slate-500 py-4 text-center">Đang đọc tiến trình...</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. CI/CD Deployment Pipeline Visualizer */}
      <div className="bg-slate-950/75 border border-cyan-500/35 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-extrabold text-white">CI/CD Deployment Pipeline</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => autonomousEngine.runCiCdPipeline('CLAW3D v6.0 Edge Release')}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition"
            >
              <Rocket className="w-3.5 h-3.5" /> Deploy Production (4 Bước)
            </button>
            <button
              onClick={() => {
                closeBusinessOS();
                sendCommand('/crisis P0: Server Database Latency Spike!');
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition"
            >
              <AlertTriangle className="w-3.5 h-3.5" /> Diễn tập P0
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          {PIPELINE_STEPS.map((st) => {
            const done = ciCdStage >= st.stage;
            const active = ciCdStage === st.stage;
            return (
              <div
                key={st.stage}
                className={`p-3 rounded-xl border transition ${
                  done
                    ? 'bg-emerald-950/50 border-emerald-500/60 text-white'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>
                    {st.stage}. {st.label}
                  </span>
                  <span className={done ? 'text-emerald-400' : 'text-slate-600'}>
                    {done ? '✓' : '○'}
                  </span>
                </div>
                <div className="text-[11px] text-cyan-300 font-semibold mt-1">{st.owner}</div>
                <div className="text-[10px] opacity-75">{st.desc}</div>
                {active && (
                  <div className="mt-1.5 h-1 rounded-full bg-emerald-400 animate-pulse" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Smart Ticket Manager + 4. Live System Terminal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-slate-950/70 border border-slate-700/60 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-cyan-400 flex items-center gap-1.5">
              <Cpu className="w-4 h-4" /> Quản Lý Ticket & Code Review
            </h3>
            <div className="flex gap-1">
              {(
                [
                  ['ALL', 'Tất cả'],
                  ['ACTIVE', 'Đang làm'],
                  ['REVIEW', 'Chờ Review'],
                  ['DONE', 'Đã xong'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  onClick={() => setTicketFilter(k)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                    ticketFilter === k ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2 flex-wrap sm:flex-nowrap">
            <input
              value={techTitle}
              onChange={(e) => setTechTitle(e.target.value)}
              placeholder="Mô tả task code / fix bug / review PR..."
              className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
            />
            <select
              value={techAssignee}
              onChange={(e) => setTechAssignee(e.target.value as AgentRole)}
              className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"
            >
              <option value="@Dev">@Dev</option>
              <option value="@CTO">@CTO</option>
              <option value="@QA">@QA</option>
              <option value="@DevOps">@DevOps</option>
              <option value="@Frontend">@Frontend</option>
              <option value="@Backend">@Backend</option>
              <option value="@AI_Eng">@AI_Eng</option>
              <option value="@SecOps">@SecOps</option>
            </select>
            <select
              value={techSeverity}
              onChange={(e) => setTechSeverity(e.target.value as TechTicket['severity'])}
              className="bg-slate-900 border border-slate-700 rounded-xl px-2 py-1.5 text-xs text-white"
            >
              <option value="P0">P0</option>
              <option value="P1">P1</option>
              <option value="P2">P2</option>
            </select>
            <button
              onClick={() => {
                if (!techTitle.trim()) return;
                addTechTicket(techTitle, techAssignee, techSeverity);
                sendCommand(`${techAssignee} xử lý ticket ${techSeverity}: ${techTitle}`);
                setTechTitle('');
              }}
              className="px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold shrink-0"
            >
              + Giao
            </button>
          </div>

          <div className="max-h-56 overflow-y-auto space-y-2">
            {filteredTickets.map((t) => (
              <div
                key={t.id}
                className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs flex items-center justify-between gap-2"
              >
                <div>
                  <span className="font-mono text-cyan-400 mr-1.5">{t.id}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold mr-1.5 ${
                      t.severity === 'P0' ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {t.severity}
                  </span>
                  <span className="text-white font-medium">{t.title}</span>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {t.assignee} · Trạng thái: <b className="text-sky-300">{t.status}</b> · {t.createdAt}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {t.status !== 'Hoàn thành' ? (
                    <button
                      onClick={() => advanceTechTicket(t.id)}
                      className="px-2 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500 hover:text-slate-950 text-[10px] font-bold"
                    >
                      {t.status === 'Mở' ? 'Code' : t.status === 'Đang xử lý' ? 'Review' : 'Done'}
                    </button>
                  ) : (
                    <span className="text-emerald-400 text-[10px] font-bold flex items-center gap-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Xong
                    </span>
                  )}
                  <button
                    onClick={() => deleteTechTicket(t.id)}
                    className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800"
                    title="Xóa ticket"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live System Terminal Console */}
        <div className="lg:col-span-5 bg-black/90 border border-emerald-500/35 rounded-2xl p-4 flex flex-col h-[340px]">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 font-mono">
              <Terminal className="w-4 h-4" /> LIVE SYSTEM TERMINAL
            </div>
            <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-mono">
              <Activity className="w-3 h-3 animate-pulse" /> {opsLive.connected ? 'LABOPS LIVE' : 'ONLINE'}
            </span>
          </div>
          <div className="flex-1 overflow-y-auto pt-2.5 space-y-1.5 font-mono text-[11px]">
            {techLogs.map((l) => (
              <div key={l.id} className="leading-relaxed">
                <span className="text-slate-500 mr-1.5">[{l.time}]</span>
                <span
                  className={`font-bold mr-1.5 ${
                    l.level === 'DEPLOY'
                      ? 'text-cyan-400'
                      : l.level === 'PASS'
                      ? 'text-emerald-400'
                      : l.level === 'WARN'
                      ? 'text-amber-400'
                      : 'text-sky-300'
                  }`}
                >
                  [{l.level}]
                </span>
                <span className="text-slate-200">{l.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
