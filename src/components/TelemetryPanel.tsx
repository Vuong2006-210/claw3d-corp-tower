import React from 'react';
import { Terminal, X } from 'lucide-react';
import { useOfficeStore } from '../store/officeStore';

export const TelemetryPanel: React.FC = () => {
  const showTelemetry = useOfficeStore((s) => s.showTelemetry);
  const toggleTelemetry = useOfficeStore((s) => s.toggleTelemetry);
  const telemetryLogs = useOfficeStore((s) => s.telemetryLogs);

  if (!showTelemetry) return null;

  return (
    <div className="pointer-events-auto fixed top-16 left-4 bottom-20 w-96 max-w-[calc(100vw-2rem)] bg-slate-950/90 backdrop-blur-xl border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden z-30">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-bold text-white tracking-wide">
            LIVE [3D_TELEMETRY] STREAM
          </span>
        </div>
        <button
          onClick={toggleTelemetry}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 font-mono text-[11px]">
        {telemetryLogs.length === 0 && (
          <div className="text-slate-500 text-center py-6">Đang chờ sự kiện telemetry...</div>
        )}
        {telemetryLogs.map((log, idx) => (
          <pre
            key={idx}
            className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 text-emerald-300 whitespace-pre-wrap leading-relaxed"
          >
            {log}
          </pre>
        ))}
      </div>
    </div>
  );
};
