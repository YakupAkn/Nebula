import Link from "next/link";
import type { ReactNode } from "react";
import { LEGAL } from "@/lib/legal";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas px-4 py-10">
      <div className="mx-auto w-full max-w-3xl">
        <Link href="/" className="text-xs font-semibold text-ink-muted hover:text-ink">
          ← Nebula&apos;ya dön
        </Link>
        <article className="mt-4 rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-10">
          <h1 className="text-2xl font-black tracking-tight text-ink">{title}</h1>
          <p className="mt-1 text-xs text-ink-subtle">Son güncelleme: {LEGAL.lastUpdated}</p>
          <div className="mt-6 space-y-6 text-sm leading-relaxed text-ink-muted">{children}</div>
        </article>
        <p className="mt-4 text-center text-xs text-ink-subtle">
          <Link href="/kullanim-sartlari" className="underline hover:text-ink">Kullanım Şartları</Link>
          {" · "}
          <Link href="/kvkk" className="underline hover:text-ink">KVKK Aydınlatma Metni</Link>
        </p>
      </div>
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-base font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}
