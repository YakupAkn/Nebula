"use client";

import { useEffect, useState } from "react";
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
    updates: { due_date?: string | null; assignee?: string | null; priority?: string; status?: string }
  ) => void;
  orgMembers: string[];
}

const FIELD =
  "w-full p-2.5 border border-line rounded-lg text-sm text-ink bg-surface-2 focus:border-brand focus:outline-none";
const LABEL = "block text-xs font-bold text-ink-muted uppercase tracking-wider mb-2";
const STATUSES = ["Yapılacaklar", "Devam Edenler", "Tamamlananlar"];

export function TaskModal({ task, onClose, onUpdate, onUpdateMeta, orgMembers }: TaskModalProps) {
  const [description, setDescription] = useState(task.description ?? "");
  const [savedHint, setSavedHint] = useState(false);

  useEffect(() => {
    setDescription(task.description ?? "");
  }, [task.id, task.description]);

  useEffect(() => {
    if (!savedHint) return;
    const timer = setTimeout(() => setSavedHint(false), 2000);
    return () => clearTimeout(timer);
  }, [savedHint]);

  const saveDescription = () => {
    if (description === (task.description ?? "")) return;
    onUpdate(task.id, description);
    setSavedHint(true);
  };

  return (
    <Modal open onClose={onClose} title={task.title} widthClass="max-w-lg">
      <div className="p-6">
        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-surface-3 text-ink-muted border border-line">
          {task.tag}
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5">
          <div className="sm:col-span-2">
            <label htmlFor="task-status" className={LABEL}>Durum</label>
            <select
              id="task-status"
              value={task.status}
              onChange={(e) => onUpdateMeta(task.id, { status: e.target.value })}
              className={FIELD}
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-ink-subtle">
              Kartı sürüklemek yerine buradan da taşıyabilirsiniz.
            </p>
          </div>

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

          <div className="sm:col-span-2">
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

        <div className="mt-6 mb-6">
          <label htmlFor="task-description" className={LABEL}>Görev Açıklaması</label>
          <textarea
            id="task-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={saveDescription}
            placeholder="Bu görev için detaylı bir açıklama yazın..."
            className={`${FIELD} h-32 resize-none`}
          />
          <p className="mt-1.5 text-[11px] text-ink-subtle" role="status">
            {savedHint ? "Açıklama kaydedildi." : "Açıklama, alandan çıkınca otomatik kaydedilir."}
          </p>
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
