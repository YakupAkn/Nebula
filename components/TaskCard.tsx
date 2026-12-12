import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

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

interface TaskCardProps {
  task: Task;
  onDelete: (id: string) => void;
  onTaskClick: (task: Task) => void;
}

function formatDate(dateStr: string) {
  const date = new Date(dateStr + "T00:00:00");
  return date.toLocaleDateString("tr-TR", { day: "2-digit", month: "short" });
}

function isOverdue(dateStr: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const date = new Date(dateStr + "T00:00:00");
  return date < today;
}

export function TaskCard({ task, onDelete, onTaskClick }: TaskCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition: transition || "transform 200ms cubic-bezier(0.18, 0.67, 0.6, 1.22)",
    opacity: isDragging ? 0.4 : 1,
    scale: isDragging ? "1.03" : "1",
  };

  const tagColors: Record<string, string> = {
    "Rapor": "bg-warn-soft text-warn border border-warn-line",
    "Donanım": "bg-success-soft text-success border border-success-line",
    "Yazılım": "bg-brand-soft text-brand border border-brand-line",
  };

  const overdue = task.due_date ? isOverdue(task.due_date) : false;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onTaskClick(task)}
      onKeyDown={(event) => {
        // Space ile klavye sürüklemesi (dnd-kit), Enter ile kartı aç.
        listeners?.onKeyDown?.(event);
        if (event.key === "Enter" && !event.defaultPrevented) {
          event.preventDefault();
          onTaskClick(task);
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`${task.title} görevini aç`}
      className="bg-surface p-4 pl-5 rounded-xl border border-line shadow-sm hover:shadow-md hover:border-brand-line transition-all cursor-grab active:cursor-grabbing group relative select-none overflow-hidden"
    >
      <div
        aria-hidden="true"
        className={`absolute left-0 top-0 bottom-0 w-1.5 ${
          task.priority === "High" ? "bg-danger" :
          task.priority === "Low" ? "bg-emerald-400" : "bg-amber-400"
        }`}
      />
      <div className="flex justify-between items-center mb-3">
        <div className="flex gap-1.5 items-center">
          <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md ${tagColors[task.tag] || "bg-surface-3 text-ink-muted"}`}>
            {task.tag}
          </span>
          <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
            task.priority === "High" ? "bg-danger-soft text-danger border border-danger-line" :
            task.priority === "Low" ? "bg-success-soft text-success border border-success-line" :
            "bg-warn-soft text-warn border border-warn-line"
          }`}>
            {task.priority || "Medium"}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (confirm("Bu görevi silmek istediğine emin misin?")) onDelete(task.id);
          }}
          className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-ink-subtle hover:text-danger p-1 rounded-md hover:bg-danger-soft transition-all duration-200"
          title="Görevi Sil"
          aria-label={`${task.title} görevini sil`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
          </svg>
        </button>
      </div>

      <div className="w-full h-full pointer-events-none">
        <h3 className="font-medium text-ink text-[14px] leading-snug tracking-tight">
          {task.title}
        </h3>
        {task.description && (
          <p className="text-ink-subtle text-xs mt-1.5 line-clamp-2 leading-relaxed">
            {task.description}
          </p>
        )}

        {(task.assignee || task.due_date) && (
          <div className="flex items-center justify-between gap-2 mt-3 pt-2 border-t border-line">
            {task.assignee ? (
              <span className="flex items-center gap-1.5 text-xs text-ink-muted font-medium min-w-0">
                <span className="w-5 h-5 shrink-0 rounded-full bg-surface-3 text-ink-muted flex items-center justify-center text-[10px] font-bold">
                  {task.assignee.charAt(0)}
                </span>
                <span className="truncate">{task.assignee}</span>
              </span>
            ) : <span />}

            {task.due_date && (
              <span className={`shrink-0 text-[11px] font-semibold px-1.5 py-0.5 rounded-md ${
                overdue ? "bg-danger-soft text-danger" : "bg-surface-3 text-ink-muted"
              }`}>
                {formatDate(task.due_date)}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
