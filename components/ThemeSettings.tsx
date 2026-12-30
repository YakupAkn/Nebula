"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";

type ThemeValue = "system" | "light" | "dark" | "legacy";

interface ThemeOption {
  value: ThemeValue;
  label: string;
  description: string;
  icon: React.ReactNode;
}

const OPTIONS: ThemeOption[] = [
  {
    value: "system",
    label: "Sistem",
    description: "Cihazın görünümünü takip eder.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} className="h-5 w-5" aria-hidden="true">
        <rect x="3" y="4" width="18" height="12" rx="2" />
        <path strokeLinecap="round" d="M8 20h8M12 16v4" />
      </svg>
    ),
  },
  {
    value: "light",
    label: "Aydınlık",
    description: "Her zaman açık renkler.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" className="h-5 w-5" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.75v2M12 19.25v2M4.7 4.7l1.4 1.4M17.9 17.9l1.4 1.4M2.75 12h2M19.25 12h2M4.7 19.3l1.4-1.4M17.9 6.1l1.4-1.4" />
      </svg>
    ),
  },
  {
    value: "dark",
    label: "Karanlık",
    description: "Her zaman koyu renkler.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
        <path d="M20.2 14.9A8.25 8.25 0 0 1 9.1 3.8a8.25 8.25 0 1 0 11.1 11.1Z" />
      </svg>
    ),
  },
  {
    value: "legacy",
    label: "Eski tema",
    description: "Değişiklik öncesi Nebula görünümü.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
        <path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5" />
        <path d="M12 7v5l3 2" />
      </svg>
    ),
  },
];

/**
 * Ayarlar sayfasındaki 4 seçenekli tema seçici.
 * Seçim next-themes üzerinden `nebula-theme` anahtarına yazılır.
 */
export function ThemeSettings() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const current: ThemeValue = mounted
    ? ((theme as ThemeValue) ?? "system")
    : "system";

  return (
    <section
      aria-labelledby="theme-settings-title"
      className="rounded-2xl border border-line bg-surface p-5 shadow-sm"
    >
      <div className="mb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-subtle">Görünüm</p>
        <h2 id="theme-settings-title" className="mt-2 text-lg font-semibold text-ink">
          Tema
        </h2>
        <p className="mt-1 text-sm text-ink-subtle">
          Uygulamanın renklerini seç. Tercih bu cihazda hatırlanır.
        </p>
      </div>

      <div role="radiogroup" aria-labelledby="theme-settings-title" className="grid gap-2 sm:grid-cols-2">
        {OPTIONS.map((option) => {
          const selected = current === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTheme(option.value)}
              className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-all ${
                selected
                  ? "border-brand bg-brand-soft text-ink shadow-sm"
                  : "border-line bg-surface-2 text-ink-muted hover:border-brand-line hover:bg-surface-3"
              }`}
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                  selected ? "border-brand-line bg-surface text-brand" : "border-line bg-surface text-ink-subtle"
                }`}
              >
                {option.icon}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                  {option.label}
                  {selected && (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-brand" aria-hidden="true">
                      <path d="m5 12 4.5 4.5L19 7" />
                    </svg>
                  )}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-ink-subtle">
                  {option.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
