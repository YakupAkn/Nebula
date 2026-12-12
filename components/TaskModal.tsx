"use client";

import { Modal } from "@/components/ui/Modal";

interface Task {
  id: string;
  title: string;
  status: string;
  tag: string;
  description: string | null;
  due_date: string | null;
  assignee: string | null;
  priority?: string;
}

interface TaskModalProps {
  task: Task;
  onClose: () => void;
  onUpdate: (id: string, description: string) => void;
  onUpdateMeta: (
    id: string,
    updates: { due_date?: string | null; assignee?: string | null; priority?: string }
  ) => void;
  orgMembers: string[];
}

const FIELD =
  "w-full p-2.5 border border-line rounded-lg text-sm text-ink bg-surface-2 focus:border-brand focus:outline-none";
const LABEL = "block text-xs font-bold text-ink-muted uppercase tracking-wider mb-2";

export function TaskModal({ task, onClose, onUpdate, onUpdateMeta, orgMembers }: TaskModalProps) {
  return (
    <Modal open onClose={onClose} title={task.title} widthClass="max-w-lg">
      <div className="p-6">
        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-surface-3 text-ink-muted border border-line">
          {task.tag}
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 mb-6">
          <div>
            <label htmlFor="task-assignee" className={LABEL}>Atanan Kişi</label>
            <select
              id="task-assignee"
              value={task.assignee || ""}
              onChange={(e) => onUpdateMeta(task.id, { assignee: e.target.value })}
              className={FIELD}
            >
              {orgMembers.length === 0 ? (
                <option value={task.assignee || ""}>{task.assignee || "Atanmadı"}</option>
              ) : (
                <>
                  {task.assignee && !orgMembers.includes(task.assignee) && (
                    <option value={task.assignee}>{task.assignee}</option>
                  )}
                  {orgMembers.map((member) => (
                    <option key={member} value={member}>
                      {member.split("@")[0]}
                    </option>
                  ))}
                </>
              )}
            </select>
          </div>

          <div>
            <label htmlFor="task-due" className={LABEL}>Son Teslim Tarihi</label>
            <input
              id="task-due"
              type="date"
              value={task.due_date || ""}
              onChange={(e) => onUpdateMeta(task.id, { due_date: e.target.value || null })}
              className={FIELD}
            />
          </div>

          <div>
            <label htmlFor="task-priority" className={LABEL}>Öncelik</label>
            <select
              id="task-priority"
              value={task.priority || "Medium"}
              onChange={(e) => onUpdateMeta(task.id, { priority: e.target.value })}
              className={`${FIELD} cursor-pointer`}
            >
              <option value="Low">Low (Düşük)</option>
              <option value="Medium">Medium (Orta)</option>
              <option value="High">High (Yüksek)</option>
            </select>
          </div>
        </div>

        <div className="mb-6">
          <label htmlFor="task-description" className={LABEL}>Görev Açıklaması</label>
          <textarea
            id="task-description"
            defaultValue={task.description || ""}
            placeholder="Bu görev için detaylı bir açıklama yazın..."
            className={`${FIELD} h-32 resize-none`}
            onBlur={(e) => onUpdate(task.id, e.target.value)}
          />
          <p className="mt-1.5 text-[11px] text-ink-subtle">Açıklama, alandan çıkınca otomatik kaydedilir.</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full bg-strong text-on-strong py-2.5 rounded-lg font-semibold hover:bg-strong-hover text-sm transition-all shadow-sm"
        >
          Kapat ve Kaydet
        </button>
      </div>
    </Modal>
  );
}
