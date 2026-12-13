"use client";

import { useDroppable } from "@dnd-kit/core";

export const ARCHIVE_ZONE_ID = "__nebula_arsiv__";
export const TRASH_ZONE_ID = "__nebula_cop__";

interface ZoneProps {
  id: string;
  side: "left" | "right";
  label: string;
  hint: string;
  tone: "brand" | "danger";
  icon: React.ReactNode;
}

function ActionZone({ id, side, label, hint, tone, icon }: ZoneProps) {
  const { setNodeRef, isOver } = useDroppable({ id });

  const toneIdle =
    tone === "brand"
      ? "border-brand-line bg-surface text-brand"
      : "border-danger-line bg-surface text-danger";
  const toneActive =
    tone === "brand"
      ? "border-brand bg-brand-soft text-brand shadow-lg"
      : "border-danger bg-danger-soft text-danger shadow-lg";

  return (
    <div
      className={`fixed top-1/2 z-40 -translate-y-1/2 transition-all duration-200 ${
        side === "left" ? "left-2 sm:left-5" : "right-2 sm:right-5"
      }`}
      style={{
        transform: `translateY(-50%) translateX(${
          isOver ? (side === "left" ? 10 : -10) : 0
        }px)`,
      }}
    >
      <div
        ref={setNodeRef}
        aria-label={`${label}: ${hint}`}
        className={`flex w-[76px] flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed px-2 py-4 text-center transition-all duration-200 sm:w-24 sm:py-5 ${
          isOver ? `${toneActive} scale-110` : `${toneIdle} opacity-90`
        }`}
      >
        <span className="flex h-8 w-8 items-center justify-center sm:h-9 sm:w-9" aria-hidden="true">
          {icon}
        </span>
        <span className="text-[11px] font-bold leading-tight sm:text-xs">{label}</span>
        <span className="hidden text-[10px] leading-tight opacity-70 sm:block">{hint}</span>
      </div>
    </div>
  );
}

/**
 * Görev sürüklenirken ekranın solunda ve sağında beliren arşiv/çöp hedefleri.
 * Kart üzerine gelince hedef hafifçe içe doğru kayar ve büyür.
 */
export function TaskActionZones() {
  return (
    <>
      <ActionZone
        id={ARCHIVE_ZONE_ID}
        side="left"
        label="Arşivle"
        hint="Buraya bırak"
        tone="brand"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-full w-full">
            <path d="M4 7h16v4H4z" />
            <path d="M5 11v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8" />
            <path d="M9.5 15h5" />
          </svg>
        }
      />
      <ActionZone
        id={TRASH_ZONE_ID}
        side="right"
        label="Sil"
        hint="Buraya bırak"
        tone="danger"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-full w-full">
            <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13h10l1-13" />
            <path d="M10 11v5M14 11v5" />
          </svg>
        }
      />
    </>
  );
}
