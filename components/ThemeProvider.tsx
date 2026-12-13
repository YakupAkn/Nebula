"use client";

import { useEffect } from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

/**
 * Tema sağlayıcısı. Tercih "nebula-theme" anahtarında saklanır.
 * Eski landing sayfası "theme" anahtarını kullanıyordu; ilk açılışta onu devralırız.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    try {
      const legacy = window.localStorage.getItem("theme");
      if (!window.localStorage.getItem("nebula-theme") && (legacy === "dark" || legacy === "light")) {
        window.localStorage.setItem("nebula-theme", legacy);
        document.documentElement.classList.toggle("dark", legacy === "dark");
      }
      window.localStorage.removeItem("theme");
    } catch {
      /* localStorage kapalı olabilir */
    }
  }, []);

  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      themes={["light", "dark", "legacy"]}
      storageKey="nebula-theme"
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
