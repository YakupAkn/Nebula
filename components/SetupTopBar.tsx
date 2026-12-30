"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { ThemeToggle } from "@/components/ThemeToggle";

export async function signOutAndGoHome() {
  await supabase.auth.signOut();
  window.location.href = "/";
}

interface SetupTopBarProps {
  email: string | null | undefined;
}

export function SetupTopBar({ email }: SetupTopBarProps) {
  const [busy, setBusy] = useState(false);

  const handleSignOut = async () => {
    setBusy(true);
    await signOutAndGoHome();
  };

  return (
    <div className="absolute top-0 inset-x-0 flex items-center justify-end gap-2 px-4 py-3 sm:px-6 sm:py-4">
      {email && (
        <span className="hidden sm:block text-xs text-ink-subtle font-medium truncate max-w-[220px] mr-1">
          {email}
        </span>
      )}
      <ThemeToggle />
      <button
        type="button"
        onClick={handleSignOut}
        disabled={busy}
        className="text-xs font-semibold text-danger hover:bg-danger-soft disabled:opacity-50 px-3 py-2 rounded-lg border border-line bg-surface transition-all"
      >
        {busy ? "Çıkılıyor..." : "Çıkış Yap"}
      </button>
    </div>
  );
}
