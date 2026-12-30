"use client";

import Link from "next/link";
import { PLAN_PRICING, formatPlanLimit, type PlanId } from "@/lib/pricing";

const BADGE_STYLES: Record<PlanId, string> = {
  FREE: "border-line bg-surface-2 text-ink-muted",
  PRO: "border-brand-line bg-brand-soft text-brand",
  BUSINESS: "border-warn-line bg-warn-soft text-warn",
};

export function PlanBadge({ plan, className = "" }: { plan: PlanId; className?: string }) {
  return (
    <Link
      href={plan === "FREE" ? "/pricing" : "/plan"}
      title={plan === "FREE" ? "Planı görüntüle / yükselt" : "Planını yönet"}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide transition hover:brightness-105 ${BADGE_STYLES[plan]} ${className}`}
    >
      {PLAN_PRICING[plan].name}
    </Link>
  );
}

export function PlanLimitNotice({
  title,
  description,
  className = "",
}: {
  title: string;
  description: string;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={`rounded-xl border border-brand-line bg-brand-soft px-4 py-3 text-sm ${className}`}
    >
      <p className="font-semibold text-brand">{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">{description}</p>
      <Link
        href="/pricing"
        className="mt-2 inline-flex items-center gap-1 rounded-lg bg-strong px-3 py-1.5 text-xs font-semibold text-on-strong transition hover:bg-strong-hover"
      >
        Planları gör / yükselt
        <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}

export function UsageMeter({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number | null;
}) {
  const percent = limit === null ? 0 : Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
  const atLimit = limit !== null && used >= limit;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-ink-muted">{label}</span>
        <span className={atLimit ? "font-semibold text-danger" : "text-ink-subtle"}>
          {used} / {formatPlanLimit(limit)}
        </span>
      </div>
      <div
        className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-3"
        role="progressbar"
        aria-label={`${label} kullanımı`}
        aria-valuemin={0}
        aria-valuemax={limit ?? undefined}
        aria-valuenow={limit === null ? undefined : Math.min(used, limit)}
      >
        {limit !== null && (
          <div
            className={`h-full rounded-full transition-all ${atLimit ? "bg-danger" : percent >= 80 ? "bg-warn" : "bg-brand"}`}
            style={{ width: `${percent}%` }}
          />
        )}
      </div>
    </div>
  );
}
