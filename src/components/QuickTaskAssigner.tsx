import React, { useEffect, useMemo, useState } from 'react';
import { AGENTS, AgentRole, KanbanTask } from '../shared/officeData';
import { useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';
import { CUSTOM_TASK_OPTION, getTaskPresetsForRole } from '../utils/taskPresets';

interface QuickTaskAssignerProps {
  title?: string;
  onAssigned?: () => void;
}

export const QuickTaskAssigner: React.FC<QuickTaskAssignerProps> = ({
  title = 'Giao Việc Nhanh Vào Kanban & 3D',
  onAssigned,
}) => {
  const staff = useBusinessStore((s) => s.staff);
  const kanban = useOfficeStore((s) => s.kanban);
  const assignTaskToAgent = useOfficeStore((s) => s.assignTaskToAgent);

  const people = useMemo(
    () =>
      staff.map((st) => ({
        role: st.role as AgentRole,
        title: st.title || AGENTS.find((a) => a.id === st.role)?.title || 'Nhân sự',
      })),
    [staff]
  );

  const [role, setRole] = useState<AgentRole>(people[0]?.role ?? ('@Sales' as AgentRole));
  const [presetChoice, setPresetChoice] = useState<string>('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<KanbanTask['priority']>('P1');
  const [flash, setFlash] = useState('');

  const presets = useMemo(() => getTaskPresetsForRole(role), [role]);

  // If selected role disappears (fired), fall back to first available person.
  useEffect(() => {
    if (people.length > 0 && !people.some((p) => p.role === role)) {
      setRole(people[0].role);
    }
  }, [people, role]);

  // Auto-update task list + description whenever the assignee changes.
  useEffect(() => {
    const first = presets[0] ?? '';
    setPresetChoice(first);
    setDescription(first);
  }, [role, presets]);

  const busyCount = (r: string) =>
    kanban.filter((t) => t.assignee === r && (t.status === 'IN_PROGRESS' || t.status === 'REVIEW')).length;

  const handlePresetChange = (value: string) => {
    setPresetChoice(value);
    if (value === CUSTOM_TASK_OPTION) {
      setDescription('');
    } else {
      setDescription(value);
    }
  };

  const handleAssign = () => {
    const text = description.trim();
    if (!text) return;
    assignTaskToAgent(role, text, priority);
    setFlash(`✅ Đã giao "${text}" cho ${role}`);
    window.setTimeout(() => setFlash(''), 3500);
    onAssigned?.();
  };

  return (
    <div className="bg-slate-950/60 border border-violet-500/30 rounded-2xl p-4 space-y-2.5">
      <h3 className="text-sm font-bold text-cyan-400">{title}</h3>

      <div>
        <label className="text-[10px] text-slate-400 block mb-1">1. Chọn nhân viên</label>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as AgentRole)}
          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"
        >
          {people.map((p) => {
            const busy = busyCount(p.role);
            return (
              <option key={p.role} value={p.role}>
                {p.role} — {p.title} ({busy === 0 ? '🟢 Rảnh' : `🟡 Đang bận ${busy} việc`})
              </option>
            );
          })}
        </select>
      </div>

      <div>
        <label className="text-[10px] text-slate-400 block mb-1">2. Chọn công việc chuyên môn của {role}</label>
        <select
          value={presetChoice}
          onChange={(e) => handlePresetChange(e.target.value)}
          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"
        >
          {presets.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
          <option value={CUSTOM_TASK_OPTION}>✏️ Tự nhập công việc khác...</option>
        </select>
      </div>

      <div>
        <label className="text-[10px] text-slate-400 block mb-1">Mô tả công việc (có thể sửa thêm)</label>
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Nội dung công việc..."
          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
        />
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            ['P0', 'P0 Khẩn cấp', 'bg-red-500 text-white'],
            ['P1', 'P1 Cao', 'bg-amber-400 text-slate-950'],
            ['P2', 'P2 Bình thường', 'bg-slate-600 text-white'],
          ] as [KanbanTask['priority'], string, string][]
        ).map(([key, label, activeCls]) => (
          <button
            key={key}
            onClick={() => setPriority(key)}
            className={`py-1.5 rounded-lg text-[10px] font-bold transition ${
              priority === key ? activeCls : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <button
        onClick={handleAssign}
        disabled={!description.trim()}
        className="w-full py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 text-xs font-bold"
      >
        Giao Việc & Cập Nhật Màn Hình 3D
      </button>

      {flash && <div className="text-[11px] text-emerald-300 font-semibold">{flash}</div>}
    </div>
  );
};
