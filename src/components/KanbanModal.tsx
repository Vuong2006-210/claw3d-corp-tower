import React from 'react';
import { X, Columns3 } from 'lucide-react';
import { KanbanTask } from '../shared/officeData';
import { useOfficeStore } from '../store/officeStore';
import { QuickTaskAssigner } from './QuickTaskAssigner';

const COLUMNS: { key: KanbanTask['status']; label: string; color: string }[] = [
  { key: 'BACKLOG', label: 'Backlog', color: 'border-slate-600' },
  { key: 'IN_PROGRESS', label: 'In Progress', color: 'border-cyan-500' },
  { key: 'REVIEW', label: 'Review / QA', color: 'border-amber-500' },
  { key: 'DONE', label: 'Done', color: 'border-emerald-500' },
];

export const KanbanModal: React.FC = () => {
  const showKanban = useOfficeStore((s) => s.showKanban);
  const toggleKanban = useOfficeStore((s) => s.toggleKanban);
  const kanban = useOfficeStore((s) => s.kanban);
  const moveKanbanTask = useOfficeStore((s) => s.moveKanbanTask);
  const selectAgent = useOfficeStore((s) => s.selectAgent);

  if (!showKanban) return null;

  return (
    <div className="pointer-events-auto fixed inset-0 bg-slate-950/60 backdrop-blur-md z-[60] flex items-center justify-center p-4">
      <div className="animate-modal-pop w-full max-w-5xl bg-slate-900/92 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Columns3 className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold text-white">Master Sprint Kanban Board</h2>
          </div>
          <button
            onClick={toggleKanban}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 pt-4">
          <QuickTaskAssigner title="⚡ Giao việc 1-click (Chọn nhân viên → Chọn việc)" />
        </div>

        <div className="p-4 grid grid-cols-1 md:grid-cols-4 gap-3 overflow-y-auto">
          {COLUMNS.map((col) => {
            const items = kanban.filter((t) => t.status === col.key);
            return (
              <div
                key={col.key}
                className={`bg-slate-950/70 rounded-xl border-t-2 ${col.color} p-3 flex flex-col gap-2.5 min-h-[260px]`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">{col.label}</span>
                  <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                    {items.length}
                  </span>
                </div>

                {items.map((task) => (
                  <div
                    key={task.id}
                    className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-600 transition space-y-2"
                  >
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-mono text-slate-400">{task.id}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded font-bold ${
                          task.priority === 'P0'
                            ? 'bg-red-500/20 text-red-400'
                            : task.priority === 'P1'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {task.priority}
                      </span>
                    </div>
                    <p className="text-xs text-slate-100 font-medium leading-snug">{task.title}</p>
                    <div className="flex items-center justify-between pt-1">
                      <button
                        onClick={() => {
                          toggleKanban();
                          selectAgent(task.assignee);
                        }}
                        className="text-[11px] font-semibold text-cyan-400 hover:underline"
                      >
                        {task.assignee}
                      </button>
                      <select
                        value={task.status}
                        onChange={(e) =>
                          moveKanbanTask(task.id, e.target.value as KanbanTask['status'])
                        }
                        className="bg-slate-800 text-[10px] text-slate-200 rounded px-1.5 py-0.5 border border-slate-700"
                      >
                        {COLUMNS.map((c) => (
                          <option key={c.key} value={c.key}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
