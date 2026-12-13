"use client";

import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";

type ColumnId = "yapilacak" | "devam" | "tamam";

interface DemoTask {
  id: string;
  title: string;
  tag: string;
  priority: "High" | "Medium" | "Low";
  status: ColumnId;
}

const COLUMNS: { id: ColumnId; title: string; dot: string }[] = [
  { id: "yapilacak", title: "Yapılacaklar", dot: "bg-indigo-500" },
  { id: "devam", title: "Devam Edenler", dot: "bg-amber-500" },
  { id: "tamam", title: "Tamamlananlar", dot: "bg-emerald-500" },
];

const INITIAL_TASKS: DemoTask[] = [
  { id: "d1", title: "API endpoint'leri oluştur", tag: "Yazılım", priority: "High", status: "yapilacak" },
  { id: "d2", title: "Login sayfası tasarımı", tag: "Tasarım", priority: "Medium", status: "yapilacak" },
  { id: "d3", title: "Veritabanı şeması", tag: "Backend", priority: "Low", status: "yapilacak" },
  { id: "d4", title: "Authentication sistemi", tag: "Yazılım", priority: "High", status: "devam" },
  { id: "d5", title: "Sürükle-bırak optimizasyonu", tag: "Arayüz", priority: "Medium", status: "devam" },
  { id: "d6", title: "Landing page tasarımı", tag: "Tasarım", priority: "Low", status: "tamam" },
  { id: "d7", title: "Supabase entegrasyonu", tag: "Backend", priority: "Medium", status: "tamam" },
];

const PRIORITY_STYLE: Record<DemoTask["priority"], string> = {
  High: "bg-danger-soft text-danger border-danger-line",
  Medium: "bg-warn-soft text-warn border-warn-line",
  Low: "bg-success-soft text-success border-success-line",
};

/**
 * Klavyeyle sürüklemede ok tuşları kartı bir sonraki/önceki kolonun ortasına taşır.
 * Varsayılan 25px'lik adımlar geniş kolonlarda kullanışsız kalıyordu.
 */
const columnKeyboardCoordinateGetter: KeyboardCoordinateGetter = (event, { context }) => {
  const direction = event.code === "ArrowRight" ? 1 : event.code === "ArrowLeft" ? -1 : 0;
  if (!direction) return undefined;

  const activeRect = context.active?.rect.current.translated;
  if (!activeRect) return undefined;

  event.preventDefault();

  const centerX = activeRect.left + activeRect.width / 2;
  const candidates = COLUMNS.flatMap((column) => {
    const rect = context.droppableRects.get(column.id);
    if (!rect) return [];
    return [
      {
        rect,
        centerX: rect.left + rect.width / 2,
        centerY: rect.top + rect.height / 2,
      },
    ];
  });

  const next = candidates
    .filter((candidate) =>
      direction > 0 ? candidate.centerX > centerX + 10 : candidate.centerX < centerX - 10
    )
    .sort((a, b) => Math.abs(a.centerX - centerX) - Math.abs(b.centerX - centerX))[0];

  if (!next) return undefined;

  return {
    x: next.centerX - activeRect.width / 2,
    y: next.centerY - activeRect.height / 2,
  };
};

function DraggableCard({ task, isDark }: { task: DemoTask; isDark: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id });

  const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      aria-label={`${task.title} görevini sürükleyin`}
      className={`cursor-grab touch-none rounded-xl border p-3.5 text-left transition-shadow active:cursor-grabbing ${
        isDark
          ? "border-zinc-700 bg-zinc-800 hover:border-zinc-600"
          : "border-zinc-200 bg-white shadow-sm hover:border-zinc-300 hover:shadow"
      } ${isDragging ? "opacity-40" : ""}`}
    >
      <CardBody task={task} isDark={isDark} />
    </div>
  );
}

function OverlayCard({ task, isDark }: { task: DemoTask; isDark: boolean }) {
  return (
    <div className="rotate-2 rounded-xl border border-brand-line bg-surface p-3.5 text-left shadow-xl">
      <CardBody task={task} isDark={isDark} />
    </div>
  );
}

function CardBody({ task, isDark }: { task: DemoTask; isDark: boolean }) {
  return (
    <>
      <div className="mb-2 flex items-center gap-1.5">
        <span
          className={`rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${PRIORITY_STYLE[task.priority]}`}
        >
          {task.priority}
        </span>
        <span className={`text-[10px] font-medium ${isDark ? "text-zinc-500" : "text-zinc-400"}`}>
          {task.tag}
        </span>
      </div>
      <p className="text-sm font-medium leading-snug">{task.title}</p>
    </>
  );
}

function DemoColumn({
  column,
  tasks,
  isDark,
}: {
  column: (typeof COLUMNS)[number];
  tasks: DemoTask[];
  isDark: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });

  return (
    <div
      ref={setNodeRef}
      aria-label={`${column.title} (${tasks.length} görev)`}
      className={`flex flex-col rounded-2xl border p-4 transition-colors sm:p-5 ${
        isDark ? "border-zinc-800 bg-zinc-900" : "border-zinc-200 bg-zinc-100"
      } ${isOver ? (isDark ? "ring-2 ring-indigo-500/50" : "ring-2 ring-indigo-400/60") : ""}`}
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className={`h-3 w-3 rounded-full ${column.dot}`} />
          <span className="text-sm font-semibold">{column.title}</span>
        </div>
        <span
          className={`rounded-md px-2 py-1 text-xs ${
            isDark ? "bg-zinc-800 text-zinc-400" : "bg-white text-zinc-500"
          }`}
        >
          {tasks.length}
        </span>
      </div>

      <div className="min-h-[130px] space-y-2.5">
        {tasks.length === 0 ? (
          <div
            className={`flex h-[130px] items-center justify-center rounded-xl border-2 border-dashed p-3 text-center text-xs ${
              isDark ? "border-zinc-700 text-zinc-500" : "border-zinc-300 text-zinc-400"
            }`}
          >
            Kartları buraya sürükleyin
          </div>
        ) : (
          tasks.map((task) => <DraggableCard key={task.id} task={task} isDark={isDark} />)
        )}
      </div>
    </div>
  );
}

/**
 * Landing sayfasındaki "Nasıl görünüyor?" bölümü için gerçek, sürüklenebilir kanban.
 * Yalnızca önizlemedir; veri kaydetmez.
 */
export function LandingKanban({ isDark }: { isDark: boolean }) {
  const [tasks, setTasks] = useState<DemoTask[]>(INITIAL_TASKS);
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: columnKeyboardCoordinateGetter })
  );

  const activeTask = useMemo(
    () => tasks.find((task) => task.id === activeId) ?? null,
    [activeId, tasks]
  );

  const handleDragStart = (event: DragStartEvent) => setActiveId(String(event.active.id));

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;

    const taskId = String(active.id);
    const overId = String(over.id);
    if (taskId === overId) return;

    const target = COLUMNS.find((column) => column.id === overId);
    const targetStatus = target?.id ?? tasks.find((task) => task.id === overId)?.status;
    if (!targetStatus) return;

    setTasks((prev) =>
      prev.map((task) => (task.id === taskId ? { ...task, status: targetStatus } : task))
    );
  };

  return (
    <div>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragCancel={() => setActiveId(null)}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-3">
          {COLUMNS.map((column) => (
            <DemoColumn
              key={column.id}
              column={column}
              isDark={isDark}
              tasks={tasks.filter((task) => task.status === column.id)}
            />
          ))}
        </div>

        <DragOverlay dropAnimation={null}>
          {activeTask ? <OverlayCard task={activeTask} isDark={isDark} /> : null}
        </DragOverlay>
      </DndContext>

      <div className="mt-4 flex flex-col items-center justify-between gap-2 sm:flex-row">
        <p className={`text-center text-xs sm:text-left ${isDark ? "text-zinc-500" : "text-zinc-500"}`}>
          Kartları sürükleyerek deneyin · Değişiklikler yalnızca bu önizlemede kalır
        </p>
        <button
          type="button"
          onClick={() => setTasks(INITIAL_TASKS)}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
            isDark
              ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800"
              : "border-zinc-300 text-zinc-600 hover:bg-zinc-100"
          }`}
        >
          Demoyu sıfırla
        </button>
      </div>
    </div>
  );
}
