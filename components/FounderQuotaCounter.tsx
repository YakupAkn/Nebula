"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  EMPTY_FOUNDER_QUOTA,
  FOUNDER_PRO_DURATION_LABEL,
  fetchFounderQuota,
  type FounderQuota,
} from "@/lib/founder";

interface FounderQuotaCounterProps {
  isDark: boolean;
}

export function FounderQuotaCounter({ isDark }: FounderQuotaCounterProps) {
  const [quota, setQuota] = useState<FounderQuota | null>(null);

  useEffect(() => {
    let cancelled = false;

    const refresh = async () => {
      const next = await fetchFounderQuota();
      if (!cancelled) setQuota(next);
    };

    refresh();

    const channel = supabase
      .channel("founder-quota-counter")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "founder_quota", filter: "id=eq.1" },
        (payload) => {
          const row = payload.new as { total_slots?: number; claimed_count?: number };
          if (typeof row.total_slots === "number" && typeof row.claimed_count === "number") {
            const total = row.total_slots;
            const claimed = Math.min(Math.max(0, row.claimed_count), total);
            setQuota({
              total,
              claimed,
              remaining: Math.max(0, total - claimed),
              full: claimed >= total,
            });
          }
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") refresh();
      });

    // Realtime bağlantısı kurulamazsa yedek olarak düzenli yenile.
    const timer = window.setInterval(refresh, 30000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, []);

  const current = quota ?? EMPTY_FOUNDER_QUOTA;
  const progress = current.total > 0 ? (current.claimed / current.total) * 100 : 0;

  return (
    <div
      className={`mx-auto mt-8 w-full max-w-md rounded-2xl border px-5 py-4 text-left shadow-sm ${
        isDark
          ? "border-amber-400/25 bg-amber-400/[0.07]"
          : "border-amber-300/70 bg-amber-50"
      }`}
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p
            className={`text-[11px] font-bold uppercase tracking-[0.16em] ${
              isDark ? "text-amber-300" : "text-amber-700"
            }`}
          >
            İlk 50 kurucu üye kontenjanı
          </p>
          {quota === null ? (
            <p className={`mt-1.5 text-sm font-semibold ${isDark ? "text-zinc-300" : "text-zinc-600"}`}>
              Kontenjan yükleniyor…
            </p>
          ) : current.full ? (
            <p className={`mt-1.5 text-lg font-extrabold ${isDark ? "text-white" : "text-zinc-900"}`}>
              Kontenjan doldu
            </p>
          ) : (
            <p className={`mt-1.5 text-lg font-extrabold ${isDark ? "text-white" : "text-zinc-900"}`}>
              {current.remaining} kişilik yer kaldı
            </p>
          )}
          <p className={`mt-1 text-xs ${isDark ? "text-zinc-400" : "text-zinc-600"}`}>
            Kurucu üyelere {FOUNDER_PRO_DURATION_LABEL} ücretsiz Pro + kalıcı kurucu rozetleri.
          </p>
        </div>
        <span
          aria-hidden="true"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-lg ${
            isDark
              ? "border-amber-400/30 bg-amber-400/10 text-amber-300"
              : "border-amber-300 bg-amber-100 text-amber-700"
          }`}
        >
          ★
        </span>
      </div>

      <div
        className={`mt-3 h-1.5 w-full overflow-hidden rounded-full ${
          isDark ? "bg-zinc-800" : "bg-amber-200/70"
        }`}
        role="progressbar"
        aria-label="Kurucu üye kontenjanı doluluk oranı"
        aria-valuemin={0}
        aria-valuemax={current.total}
        aria-valuenow={current.claimed}
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500"
          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
        />
      </div>
      <p className={`mt-2 text-[11px] ${isDark ? "text-zinc-500" : "text-zinc-500"}`}>
        {current.claimed} / {current.total} kurucu üye katıldı
      </p>
    </div>
  );
}
