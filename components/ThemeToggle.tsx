"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";

interface ThemeToggleProps {
  /** Koyu zeminlerde (giriş, landing, koyu paneller) kenarlık/renk uyumu için. */
  tone?: "surface" | "onDark";
  className?: string;
}

/**
 * Karanlık / aydınlık tema anahtarı. Tercih next-themes ile hatırlanır.
 * Hidrasyon uyuşmazlığı olmaması için ilk render'da ikon nötr gösterilir.
 */
export function ThemeToggle({ tone = "surface", className = "" }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === "dark";
  const label = !mounted
    ? "Temayı değiştir"
    : isDark
      ? "Aydınlık temaya geç"
      : "Karanlık temaya geç";

  const base =
    tone === "onDark"
      ? "border-zinc-700 text-zinc-200 hover:bg-zinc-800/70"
      : "border-line text-ink-muted hover:text-ink hover:bg-surface-3";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={label}
      title={label}
      aria-pressed={isDark}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${base} ${className}`}
    >
      {isDark ? (
        /* Güneş: "aydınlığa geç" */
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          className="h-[18px] w-[18px]"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.75v2M12 19.25v2M4.7 4.7l1.4 1.4M17.9 17.9l1.4 1.4M2.75 12h2M19.25 12h2M4.7 19.3l1.4-1.4M17.9 6.1l1.4-1.4" />
        </svg>
      ) : (
        /* Ay: "karanlığa geç" */
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-[18px] w-[18px]"
          aria-hidden="true"
        >
          <path d="M20.2 14.9A8.25 8.25 0 0 1 9.1 3.8a8.25 8.25 0 1 0 11.1 11.1Z" />
        </svg>
      )}
    </button>
  );
}
