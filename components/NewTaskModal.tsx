"use client";
import { useEffect, useRef } from "react";
import { Modal } from "@/components/ui/Modal";

interface NewTaskModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  title: string;
  onTitleChange: (v: string) => void;
  description: string;
  onDescriptionChange: (v: string) => void;
  tag: string;
  onTagChange: (v: string) => void;
  assignee: string;
  onAssigneeChange: (v: string) => void;
  priority: string;
  onPriorityChange: (v: string) => void;
  dueDate: string;
  onDueDateChange: (v: string) => void;
  orgMembers: string[];
  currentUserEmail: string | null;
}

const FIELD =
  "w-full px-3 py-2.5 text-sm bg-surface-2 border border-line rounded-lg text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none transition-colors";
const LABEL = "block text-xs font-bold text-ink-muted uppercase tracking-wider mb-2";

export function NewTaskModal({
  open,
  onClose,
  onSubmit,
  title,
  onTitleChange,
  description,
  onDescriptionChange,
  tag,
  onTagChange,
  assignee,
  onAssigneeChange,
  priority,
  onPriorityChange,
  dueDate,
  onDueDateChange,
  orgMembers,
  currentUserEmail,
}: NewTaskModalProps) {
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => titleInputRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [open]);

  return (
    <Modal open={open} onClose={onClose} title="Yeni Görev" widthClass="max-w-[560px]">
      <form onSubmit={onSubmit} className="px-6 py-5 space-y-4">
        <div>
          <label htmlFor="new-task-title" className={LABEL}>
            Görev adı <span className="text-danger" aria-hidden="true">*</span>
          </label>
          <input
            id="new-task-title"
            ref={titleInputRef}
            type="text"
            required
            maxLength={200}
            placeholder="Görevin adını yazın..."
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            className={FIELD}
          />
        </div>

        <div>
          <label htmlFor="new-task-description" className={LABEL}>
            Açıklama
          </label>
          <textarea
            id="new-task-description"
            placeholder="Görev hakkında kısa açıklama..."
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            rows={3}
            className={`${FIELD} resize-none`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="new-task-tag" className={LABEL}>
              Tür
            </label>
            <select id="new-task-tag" value={tag} onChange={(e) => onTagChange(e.target.value)} className={`${FIELD} font-medium`}>
              <option value="Yazılım">Yazılım</option>
              <option value="Donanım">Donanım</option>
              <option value="Rapor">Rapor</option>
            </select>
          </div>

          <div>
            <label htmlFor="new-task-assignee" className={LABEL}>
              Atanan kişi
            </label>
            <select
              id="new-task-assignee"
              value={assignee || currentUserEmail || ""}
              onChange={(e) => onAssigneeChange(e.target.value)}
              className={`${FIELD} font-medium`}
            >
              {orgMembers.length === 0 ? (
                <option value={currentUserEmail ?? ""}>{currentUserEmail ?? "Ben"}</option>
              ) : (
                orgMembers.map((email) => (
                  <option key={email} value={email}>
                    {email.split("@")[0]}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="new-task-priority" className={LABEL}>
              Öncelik
            </label>
            <select id="new-task-priority" value={priority} onChange={(e) => onPriorityChange(e.target.value)} className={`${FIELD} font-medium`}>
              <option value="Low">Düşük (Low)</option>
              <option value="Medium">Orta (Medium)</option>
              <option value="High">Yüksek (High)</option>
            </select>
          </div>

          <div>
            <label htmlFor="new-task-due" className={LABEL}>
              Son tarih
            </label>
            <input
              id="new-task-due"
              type="date"
              value={dueDate}
              onChange={(e) => onDueDateChange(e.target.value)}
              className={`${FIELD} font-medium`}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-lg text-sm font-semibold text-ink-muted hover:bg-surface-3 transition-all"
          >
            İptal
          </button>
          <button
            type="submit"
            className="bg-strong hover:bg-strong-hover text-on-strong text-sm font-semibold px-5 py-2.5 rounded-lg transition-all"
          >
            Görevi Oluştur
          </button>
        </div>
      </form>
    </Modal>
  );
}
