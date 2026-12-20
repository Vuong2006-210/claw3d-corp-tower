import React, { useEffect, useState } from 'react';
import { Map as MapIcon, X } from 'lucide-react';
import { AGENTS, ZONES, ZoneId } from '../shared/officeData';
import { useOfficeStore } from '../store/officeStore';
import { useBusinessStore } from '../store/businessStore';
import { liveVisitorPositions } from './VisitorSystem';

// Map world coordinates (X: -33..33, Z: -21..21) to SVG (236 x 150)
const toMapX = (x: number) => ((x + 33) / 66) * 236;
const toMapY = (z: number) => ((z + 21) / 42) * 150;

const AGENT_FLOOR_MAP: Record<string, 1 | 2 | 3 | 4> = Object.fromEntries(
  AGENTS.map((a) => [a.id, a.floor ?? 1])
);

const FLOOR_LABELS: Record<1 | 2 | 3 | 4, string> = {
  1: 'T1 · 9 Phòng Vận hành',
  2: 'T2 · AI Lab & Học viện',
  3: 'T3 · Cloud NOC & Media',
  4: 'T4 · HĐQT & Sky VIP',
};

export const OfficeMinimap: React.FC = () => {
  const agents = useOfficeStore((s) => s.agents);
  const cameraMode = useOfficeStore((s) => s.cameraMode);
  const chairmanPos = useOfficeStore((s) => s.chairmanPos);
  const focusZone = useOfficeStore((s) => s.focusZone);
  const activeFloor = useOfficeStore((s) => s.activeFloor);
  const setActiveFloor = useOfficeStore((s) => s.setActiveFloor);
  const setFocusZone = useOfficeStore((s) => s.setFocusZone);
  const hideOverlay = useOfficeStore(
    (s) => s.showBusinessOS || s.showKanban || s.showApprovals || s.showDailyReport || s.cleanMode
  );
  const dismissedRoles = useBusinessStore((s) => s.dismissedRoles);

  const [expanded, setExpanded] = useState(false);
  const [mapFloor, setMapFloor] = useState<1 | 2 | 3 | 4>(1);
  const [visitorDots, setVisitorDots] = useState<
    { id: string; x: number; z: number; kind: 'CUSTOMER' | 'SHIPPER'; label: string }[]
  >([]);

  // Auto-sync minimap floor whenever user switches activeFloor on the Elevator Rail
  useEffect(() => {
    if (activeFloor >= 1 && activeFloor <= 4) {
      setMapFloor(activeFloor as 1 | 2 | 3 | 4);
    }
  }, [activeFloor]);

  useEffect(() => {
    if (!expanded) return;
    const id = window.setInterval(() => {
      const next: { id: string; x: number; z: number; kind: 'CUSTOMER' | 'SHIPPER'; label: string }[] = [];
      liveVisitorPositions.forEach((v, k) => next.push({ id: k, ...v }));
      setVisitorDots(next);
    }, 250);
    return () => window.clearInterval(id);
  }, [expanded]);

  if (hideOverlay) return null;

  const allActiveAgents = Object.values(agents).filter((a) => !dismissedRoles.includes(a.agent));
  const floorAgents = allActiveAgents.filter((a) => (AGENT_FLOOR_MAP[a.agent] ?? 1) === mapFloor);
  const floorZones = (Object.keys(ZONES) as ZoneId[]).filter((zId) => (ZONES[zId].floor ?? 1) === mapFloor);

  return (
    <div className="pointer-events-auto fixed bottom-4 right-4 z-20 flex flex-col items-end gap-2">
      {expanded && (
        <div className="animate-hud-in p-2.5 rounded-2xl bg-[#0B1120]/88 backdrop-blur-2xl border border-white/[0.12] shadow-2xl w-[264px]">
          <div className="flex items-center justify-between mb-1.5 px-1">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <MapIcon className="w-3.5 h-3.5 text-cyan-400" />
              Bản đồ 4 Tầng ({allActiveAgents.length} NV)
            </span>
            <button
              onClick={() => setExpanded(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
              title="Thu gọn Minimap"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 4-Floor Switcher */}
          <div className="grid grid-cols-4 gap-1 mb-1.5">
            {([1, 2, 3, 4] as const).map((fl) => {
              const count = allActiveAgents.filter((a) => (AGENT_FLOOR_MAP[a.agent] ?? 1) === fl).length;
              const active = mapFloor === fl;
              return (
                <button
                  key={fl}
                  onClick={() => {
                    setMapFloor(fl);
                    setActiveFloor(fl);
                  }}
                  className={`py-1 rounded-lg text-[10px] font-extrabold transition border ${
                    active
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                      : 'bg-slate-900/90 text-slate-300 border-white/10 hover:border-cyan-400/50 hover:text-white'
                  }`}
                >
                  T{fl} · {count}
                </button>
              );
            })}
          </div>
          <div className="text-[10px] font-semibold text-cyan-300/90 px-1 mb-1 truncate">
            {FLOOR_LABELS[mapFloor]}
          </div>

          <svg
            width={240}
            height={150}
            viewBox="0 0 236 150"
            className="rounded-xl bg-slate-950/95 border border-white/10 block"
          >
            {/* Central Corridor / Upper-floor Elevator Lobby */}
            {mapFloor === 1 ? (
              <rect x={4} y={toMapY(-3.4)} width={228} height={toMapY(3.4) - toMapY(-3.4)} fill="#1e293b" opacity={0.8} />
            ) : (
              <>
                <rect x={toMapX(-3)} y={toMapY(-17.5)} width={toMapX(3) - toMapX(-3)} height={toMapY(17.5) - toMapY(-17.5)} fill="#1e293b" opacity={0.85} />
                <text
                  x={toMapX(0)}
                  y={toMapY(-10)}
                  fill="#94a3b8"
                  fontSize="6.5"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  Sảnh
                </text>
                <text
                  x={toMapX(0)}
                  y={toMapY(0)}
                  fill="#38bdf8"
                  fontSize="6.2"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  Thang
                </text>
              </>
            )}

            {/* Clickable Department Zones for Selected Floor */}
            {floorZones.map((zId) => {
              const z = ZONES[zId];
              const x = toMapX(z.bounds.minX);
              const y = toMapY(z.bounds.minZ);
              const w = toMapX(z.bounds.maxX) - x;
              const h = toMapY(z.bounds.maxZ) - y;
              const isActive = cameraMode === 'ZONE' && focusZone === zId;
              const shortName = z.name
                .replace(/^Tầng \d+ · /, '')
                .replace('Phòng ', '')
                .replace('Trung Tâm ', '')
                .replace('Sân Vườn & ', '')
                .replace('Họp Trung Tâm', 'Phòng Họp')
                .replace('Chủ Tịch & Điều Hành', 'Điều Hành')
                .replace('Bán Hàng & Kho Vận', 'Bán Hàng')
                .replace('Khách Hàng & CSKH', 'CSKH')
                .replace('Marketing & Studio AI', 'Marketing')
                .replace('Tài Chính & Báo Cáo', 'Tài Chính')
                .replace('Nhân Sự & Việc', 'Nhân Sự')
                .replace('Hội Đồng Quản Trị & Đầu Tư', 'HĐQT & Đầu Tư')
                .replace('Sky VIP Lounge & Đối Tác Quốc Tế', 'Sky VIP Lounge')
                .replace('Đào Tạo & Hợp Tác', 'Học Viện')
                .replace('Cloud & NOC 24/7', 'Cloud NOC')
                .replace('Livestream & Media Hub', 'Media Hub');

              return (
                <g
                  key={zId}
                  onClick={() => {
                    setActiveFloor(z.floor ?? 1);
                    setFocusZone(zId);
                  }}
                  className="cursor-pointer transition"
                >
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={4}
                    fill={z.color}
                    fillOpacity={isActive ? 0.48 : 0.24}
                    stroke={isActive ? '#ffffff' : z.color}
                    strokeWidth={isActive ? 1.6 : 1.0}
                  />
                  <text
                    x={x + w / 2}
                    y={y + h / 2 + 2.5}
                    fill="#ffffff"
                    fontSize={mapFloor === 1 ? '7.2' : '8.2'}
                    fontWeight="700"
                    textAnchor="middle"
                    style={{ pointerEvents: 'none', textShadow: '0 1px 2px rgba(0,0,0,0.9)' }}
                  >
                    {shortName}
                  </text>
                </g>
              );
            })}

            {/* Active Agent Dots on Selected Floor */}
            {floorAgents.map((a) => (
              <circle
                key={a.agent}
                cx={toMapX(a.position.x)}
                cy={toMapY(a.position.z)}
                r={mapFloor === 1 ? 2.2 : 2.8}
                fill={a.status === 'BLOCKED' ? '#ef4444' : a.status === 'WALKING' ? '#38bdf8' : '#f8fafc'}
                stroke="#020617"
                strokeWidth={0.6}
              >
                <title>{a.agent}</title>
              </circle>
            ))}

            {/* 3D Visitors (Floor 1 Ground) */}
            {mapFloor === 1 &&
              visitorDots.map((v) => (
                <circle
                  key={v.id}
                  cx={toMapX(v.x)}
                  cy={toMapY(v.z)}
                  r={3.4}
                  fill={v.kind === 'SHIPPER' ? '#f97316' : '#10b981'}
                  stroke="#ffffff"
                  strokeWidth={0.9}
                >
                  <title>{v.label}</title>
                </circle>
              ))}

            {/* Chairman Gold Dot (Floor 1) */}
            {mapFloor === 1 && cameraMode === 'CHAIRMAN' && (
              <circle
                cx={toMapX(chairmanPos.x)}
                cy={toMapY(chairmanPos.z)}
                r={3.8}
                fill="#fbbf24"
                stroke="#ffffff"
                strokeWidth={1.1}
              >
                <title>👑 Chairman</title>
              </circle>
            )}
          </svg>

          <div className="flex items-center justify-between text-[10px] text-slate-300 mt-1.5 px-1">
            <span>⚪ {floorAgents.length} NV (T{mapFloor})</span>
            {mapFloor === 1 ? (
              <>
                <span className="text-amber-300">🟡 Chủ tịch</span>
                <span className="text-emerald-400">🟢 Khách</span>
                <span className="text-orange-400">🟠 Ship</span>
              </>
            ) : (
              <span className="text-cyan-300">Click phòng để bay tới →</span>
            )}
          </div>
        </div>
      )}

      {/* Compact Toggle Button 🗺️ */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold shadow-2xl backdrop-blur-xl border transition ${
          expanded
            ? 'bg-cyan-400 text-slate-950 border-cyan-300'
            : 'bg-[#0B1120]/82 text-slate-100 border-white/[0.12] hover:border-cyan-400/60 hover:bg-slate-900'
        }`}
        title="Bật/tắt Bản đồ 2D 4 Tầng (Minimap)"
      >
        <span className="text-sm leading-none">🗺️</span>
        <span>Minimap T{mapFloor}</span>
      </button>
    </div>
  );
};
