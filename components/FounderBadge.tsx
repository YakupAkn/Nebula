"use client";

import { FOUNDER_PRO_DURATION_LABEL } from "@/lib/founder";

interface FounderBadgesProps {
  number: number | null | undefined;
  compact?: boolean;
  className?: string;
}

/**
 * Kurucu üyelere verilen iki rozet:
 *   1) "Kurucu Üye" rozeti
 *   2) "#N Kurucu Üye" numaralı rozet
 */
export function FounderBadges({ number, compact = false, className = "" }: FounderBadgesProps) {
  if (!number || number < 1) return null;

  const sizeClass = compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs";
  const iconClass = compact ? "h-3 w-3" : "h-3.5 w-3.5";

  return (
    <span
      className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}
      aria-label={`Kurucu üye rozetleri: Kurucu Üye ve ${number} numaralı Kurucu Üye`}
    >
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-gradient-to-r from-amber-100 via-yellow-100 to-amber-200 font-bold uppercase tracking-wide text-amber-900 shadow-sm dark:border-amber-500/50 dark:from-amber-500/20 dark:via-yellow-500/15 dark:to-amber-500/20 dark:text-amber-200 ${sizeClass}`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="currentColor"
          className={iconClass}
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M12 2.25l2.6 5.27 5.82.85-4.21 4.1.99 5.79L12 15.52l-5.2 2.74.99-5.79-4.21-4.1 5.82-.85L12 2.25z"
            clipRule="evenodd"
          />
        </svg>
        Kurucu Üye
      </span>

      <span
        className={`inline-flex items-center gap-1 rounded-full border border-indigo-400/70 bg-gradient-to-r from-indigo-500 to-violet-500 font-bold text-white shadow-sm dark:border-indigo-300/40 ${sizeClass}`}
      >
        <span aria-hidden="true">#</span>
        {number} Kurucu Üye
      </span>
    </span>
  );
}

interface FounderPerkNoteProps {
  number: number;
  className?: string;
}

export function FounderPerkNote({ number, className = "" }: FounderPerkNoteProps) {
  return (
    <p className={`text-xs leading-relaxed text-ink-muted ${className}`}>
      <span className="font-semibold text-ink">#{number} numaralı Kurucu Üye</span> olarak{" "}
      <span className="font-semibold text-ink">{FOUNDER_PRO_DURATION_LABEL} Pro</span> üyelik
      kazandın. Rozetlerin kalıcıdır.
    </p>
  );
}
