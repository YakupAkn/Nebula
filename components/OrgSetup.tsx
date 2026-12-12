"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Session } from "@supabase/supabase-js";
import { SetupTopBar, signOutAndGoHome } from "@/components/SetupTopBar";
import { ThemeToggle } from "@/components/ThemeToggle";

interface OrgSetupProps {
  session: Session;
  onOrgCreated: () => void;
}

export function OrgSetup({ session, onOrgCreated }: OrgSetupProps) {
  const [mode, setMode] = useState<"choice" | "create" | "waiting">("choice");
  const [orgName, setOrgName] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim()) return;

    setStatus("loading");
    setErrorMsg("");

    const { data: orgId, error: orgError } = await supabase.rpc("create_organization", {
      org_name: orgName.trim(),
    });

    if (orgError || !orgId) {
      setStatus("error");
      setErrorMsg("Organizasyon oluşturulamadı, tekrar dene.");
      return;
    }

    onOrgCreated();
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-canvas p-4">
      <SetupTopBar email={session.user.email} />
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-black text-ink tracking-tight">Nebula</h1>
          <p className="text-ink-muted text-sm mt-2 font-medium">{session.user.email}</p>
        </div>

        <div className="bg-surface p-6 rounded-2xl border border-line shadow-sm">
          {mode === "choice" && (
            <div className="space-y-3">
              <p className="text-sm text-ink-muted text-center mb-4">
                Henüz bir organizasyona ait değilsin.
              </p>
              <button
                onClick={() => setMode("create")}
                className="w-full bg-strong hover:bg-strong-hover text-on-strong text-sm font-semibold px-4 py-2.5 rounded-lg transition-all"
              >
                Yeni Organizasyon Oluştur
              </button>
              <button
                onClick={() => setMode("waiting")}
                className="w-full bg-surface-2 hover:bg-surface-3 text-ink text-sm font-semibold px-4 py-2.5 rounded-lg transition-all border border-line"
              >
                Davet Bekliyorum
              </button>
              <div className="pt-3 mt-1 border-t border-line text-center">
                <p className="text-xs text-ink-subtle">Yanlış hesapla mı girdin?</p>
                <button
                  type="button"
                  onClick={signOutAndGoHome}
                  className="text-xs text-danger font-semibold mt-1 hover:underline"
                >
                  Çıkış yap ve hesap değiştir
                </button>
              </div>
            </div>
          )}

          {mode === "create" && (
            <form onSubmit={handleCreateOrg} className="space-y-3" aria-busy={status === "loading"}>
              <div>
                <label htmlFor="org-name" className="block text-xs font-bold text-ink-muted uppercase tracking-wider mb-2">
                  Organizasyon Adı
                </label>
                <input
                  id="org-name"
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="ör. Deneyap Ekibi"
                  required
                  maxLength={100}
                  autoFocus
                  aria-invalid={status === "error" || undefined}
                  aria-describedby={status === "error" ? "org-create-error" : undefined}
                  className="w-full px-4 py-2.5 text-sm bg-surface-2 rounded-lg border border-line text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
                />
              </div>

              {status === "error" && (
                <p id="org-create-error" role="alert" className="text-xs text-danger font-medium">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={status === "loading"}
                className="w-full bg-strong hover:bg-strong-hover disabled:opacity-50 text-on-strong text-sm font-semibold px-4 py-2.5 rounded-lg transition-all"
              >
                {status === "loading" ? "Oluşturuluyor..." : "Oluştur"}
              </button>
              <button
                type="button"
                onClick={() => setMode("choice")}
                className="w-full text-xs text-ink-subtle font-semibold hover:text-ink py-2"
              >
                Geri
              </button>
            </form>
          )}

          {mode === "waiting" && (
            <div className="text-center py-4">
              <div className="w-12 h-12 bg-brand-soft rounded-full flex items-center justify-center mx-auto mb-4">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6 text-brand" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                </svg>
              </div>
              <p className="text-sm font-semibold text-ink">Davet bekleniyor</p>
              <p className="text-xs text-ink-muted mt-1.5 leading-relaxed">
                Organizasyon sahibinin seni <span className="font-medium text-ink">{session.user.email}</span> adresinle eklemesini bekle. Eklendiğinde sayfayı yenile.
              </p>
              <button
                onClick={() => setMode("choice")}
                className="text-xs text-brand font-semibold mt-4 hover:underline"
              >
                Geri
              </button>
            </div>
          )}
        </div>

        <div className="mt-4 flex justify-center">
          <ThemeToggle />
        </div>
      </div>
    </div>
  );
}
