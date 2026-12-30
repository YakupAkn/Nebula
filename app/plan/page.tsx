"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { AppHeader } from "@/components/AppHeader";
import { PlanBadge, UsageMeter } from "@/components/PlanUI";
import { PLAN_PRICING, getPlanName, type PlanId } from "@/lib/pricing";
import {
  useOrgUsage,
  useOrganizationSubscription,
  type SubscriptionStatus,
} from "@/lib/subscription";
import { readLastOrg, writeLastOrg } from "@/lib/hash-route";

interface Organization {
  id: string;
  name: string;
  created_at?: string | null;
}

const STATUS_LABEL: Record<SubscriptionStatus, string> = {
  active: "Aktif",
  trialing: "Deneme süresi",
  past_due: "Ödeme gecikmiş",
  canceled: "İptal edildi",
  inactive: "Pasif",
};

const STATUS_STYLE: Record<SubscriptionStatus, string> = {
  active: "border-success-line bg-success-soft text-success",
  trialing: "border-brand-line bg-brand-soft text-brand",
  past_due: "border-warn-line bg-warn-soft text-warn",
  canceled: "border-danger-line bg-danger-soft text-danger",
  inactive: "border-line bg-surface-3 text-ink-muted",
};

const PLAN_FEATURE_LIST: Record<PlanId, string[]> = {
  FREE: [
    "3 ekip üyesi",
    "2 proje",
    "100 aktif görev",
    "Kanban ve gerçek zamanlı senkronizasyon",
    "7 günlük aktivite geçmişi",
  ],
  PRO: [
    "10 ekip üyesi",
    "10 proje",
    "Sınırsız görev",
    "Gelişmiş istatistikler ve raporlama",
    "Takvim ve plan görünümü",
    "90 günlük aktivite geçmişi",
  ],
  BUSINESS: [
    "Sınırsız ekip üyesi",
    "Sınırsız proje",
    "Sınırsız görev",
    "Ekip yönetimi ve özel roller",
    "Sınırsız aktivite geçmişi",
    "Öncelikli destek",
  ],
};

function formatDate(value: string | null | undefined, withYear = true): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    year: withYear ? "numeric" : undefined,
  }).format(date);
}

function formatDateTime(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function daysUntil(value: string | null | undefined): number | null {
  if (!value) return null;
  const diff = new Date(value).getTime() - Date.now();
  if (Number.isNaN(diff)) return null;
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export default function PlanPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [activeOrganizationId, setActiveOrganizationId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { subscription, plan, limits, loading: planLoading, tableReady } =
    useOrganizationSubscription(activeOrganizationId);
  const { usage, loading: usageLoading } = useOrgUsage(
    activeOrganizationId,
    Boolean(activeOrganizationId)
  );

  useEffect(() => {
    async function load() {
      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();
        if (sessionError || !session) {
          router.push("/");
          return;
        }

        const { data: membershipRows, error: membershipError } = await supabase
          .from("organization_members")
          .select("organization_id")
          .eq("user_id", session.user.id);

        if (membershipError) throw membershipError;

        const ids = Array.from(
          new Set(
            (membershipRows ?? [])
              .map((row: { organization_id: string }) => row.organization_id)
              .filter(Boolean)
          )
        );

        let loaded: Organization[] = [];
        if (ids.length > 0) {
          const { data: orgData, error: orgError } = await supabase
            .from("organizations")
            .select("id, name, created_at")
            .in("id", ids)
            .order("created_at", { ascending: true });
          if (orgError) throw orgError;
          loaded = (orgData ?? []) as Organization[];
        }

        setOrganizations(loaded);
        const lastOrg = readLastOrg();
        const selected =
          (lastOrg && loaded.some((org) => org.id === lastOrg) ? lastOrg : null) ??
          loaded[0]?.id ??
          null;
        setActiveOrganizationId(selected);
      } catch (error) {
        console.error("Plan bilgileri yüklenemedi:", error);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [router]);

  const activeOrganization = useMemo(
    () => organizations.find((org) => org.id === activeOrganizationId) ?? null,
    [organizations, activeOrganizationId]
  );

  const handleOrganizationChange = (nextId: string) => {
    setActiveOrganizationId(nextId);
    writeLastOrg(nextId);
    setNotice(null);
  };

  const pricing = PLAN_PRICING[plan];
  const status: SubscriptionStatus = subscription?.status ?? "active";
  const isPaid = plan !== "FREE";
  const isFounderGrant = Boolean(subscription?.founder_grant && plan === "PRO");
  const startedAt = formatDate(subscription?.created_at);
  const periodEnd = formatDate(subscription?.current_period_end);
  const trialEnd = formatDate(subscription?.trial_ends_at);
  const lastPayment = formatDateTime(subscription?.last_payment_at);
  const remainingDays = daysUntil(
    status === "trialing" ? subscription?.trial_ends_at : subscription?.current_period_end
  );
  const monthlyPrice = pricing.price.monthly;
  const yearlyPrice = pricing.price.yearly;
  const activePrice =
    subscription?.billing_cycle === "yearly" ? yearlyPrice : monthlyPrice;
  const cardBrand = subscription?.card_brand;
  const cardLast4 = subscription?.card_last4;
  const hasCard = Boolean(cardBrand || cardLast4);
  const cycleLabel =
    subscription?.billing_cycle === "yearly"
      ? "Yıllık"
      : subscription?.billing_cycle === "monthly"
        ? "Aylık"
        : "—";

  const showPaymentNotice = (message: string) => setNotice(message);

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas">
        <AppHeader />
        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <p className="text-sm text-ink-subtle" role="status">Plan bilgileri yükleniyor...</p>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas">
      <AppHeader />

      <main id="icerik" className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand">Abonelik</p>
            <h1 className="mt-2 text-2xl font-bold text-ink">Planım</h1>
            <p className="mt-1 text-sm text-ink-subtle">
              Mevcut planınızı, kullanımınızı ve ödeme bilgilerinizi tek yerde yönetin.
            </p>
          </div>

          {organizations.length > 0 && (
            <label className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink-muted shadow-sm">
              <span className="font-medium">Organizasyon</span>
              <select
                value={activeOrganizationId ?? ""}
                onChange={(event) => handleOrganizationChange(event.target.value)}
                className="bg-transparent text-sm font-medium text-ink-muted outline-none"
              >
                {organizations.map((organization) => (
                  <option key={organization.id} value={organization.id}>
                    {organization.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {organizations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-strong bg-surface p-10 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-ink">Henüz bir organizasyona ait değilsiniz.</h2>
            <p className="mt-2 text-sm text-ink-subtle">
              Dashboard üzerinden yeni organizasyon oluşturabilir ya da davet bekleyebilirsiniz.
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-strong px-4 py-2.5 text-sm font-semibold text-on-strong transition hover:bg-strong-hover"
            >
              Dashboard'a dön
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
              {/* Plan özeti */}
              <section className="relative overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-sm">
                <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-soft opacity-70 blur-2xl" aria-hidden="true" />
                <div className="relative flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-subtle">
                      Mevcut plan
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2.5">
                      <h2 className="text-3xl font-black tracking-tight text-ink">
                        {getPlanName(plan)}
                      </h2>
                      <PlanBadge plan={plan} />
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${STATUS_STYLE[status]}`}
                      >
                        {STATUS_LABEL[status]}
                      </span>
                      {isFounderGrant && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/60 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                          Kurucu Üye · 1 Yıl Ücretsiz
                        </span>
                      )}
                    </div>
                    <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-subtle">
                      {pricing.description}
                    </p>
                  </div>

                  <div className="text-right">
                    {isFounderGrant ? (
                      <>
                        <p className="text-3xl font-black tracking-tight text-ink">₺0</p>
                        <p className="text-xs font-medium text-ink-subtle">kurucu hediyesi</p>
                      </>
                    ) : isPaid ? (
                      <>
                        <p className="text-3xl font-black tracking-tight text-ink">
                          ₺{activePrice}
                        </p>
                        <p className="text-xs font-medium text-ink-subtle">
                          / {subscription?.billing_cycle === "yearly" ? "yıl" : "ay"}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-3xl font-black tracking-tight text-ink">₺0</p>
                        <p className="text-xs font-medium text-ink-subtle">ücretsiz</p>
                      </>
                    )}
                  </div>
                </div>

                <dl className="relative mt-6 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl bg-surface-2 p-4">
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-subtle">
                      Başlangıç
                    </dt>
                    <dd className="mt-1.5 text-sm font-semibold text-ink">
                      {isPaid ? (startedAt ?? "—") : (formatDate(activeOrganization?.created_at) ?? startedAt ?? "—")}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-surface-2 p-4">
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-subtle">
                      {status === "trialing" ? "Deneme bitişi" : "Sonraki yenilenme"}
                    </dt>
                    <dd className="mt-1.5 text-sm font-semibold text-ink">
                      {isFounderGrant
                        ? (formatDate(subscription?.founder_grant_ends_at) ?? periodEnd ?? "—")
                        : isPaid
                          ? (status === "trialing" ? (trialEnd ?? "—") : (periodEnd ?? "—"))
                          : "—"}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-surface-2 p-4">
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-subtle">
                      {isPaid ? "Kalan gün" : "Ödeme döngüsü"}
                    </dt>
                    <dd className="mt-1.5 text-sm font-semibold text-ink">
                      {isPaid
                        ? remainingDays !== null
                          ? `${remainingDays} gün`
                          : "—"
                        : "Kart gerekmez"}
                    </dd>
                  </div>
                </dl>

                {isPaid && subscription?.cancel_at_period_end && (
                  <p className="relative mt-4 rounded-xl border border-warn-line bg-warn-soft px-4 py-2.5 text-xs font-medium text-warn">
                    Abonelik dönem sonunda iptal edilecek. {periodEnd ? `${periodEnd} tarihine kadar` : "Dönem sonuna kadar"} mevcut planınız aktif kalır.
                  </p>
                )}

                {isFounderGrant && (
                  <p className="relative mt-4 rounded-xl border border-amber-400/50 bg-amber-500/10 px-4 py-2.5 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
                    Kurucu üye hediyeniz kapsamında sahibi olduğunuz organizasyonlar 1 yıl boyunca ücretsiz Pro
                    avantajlarından yararlanır. Süre sonunda organizasyon otomatik olarak Free plana döner.
                  </p>
                )}

                {!isPaid && (
                  <p className="relative mt-4 rounded-xl border border-line bg-surface-2 px-4 py-2.5 text-xs leading-relaxed text-ink-muted">
                    Free planınız kart bilgisi gerektirmez. Daha fazla üye, proje ve sınırsız görev için Pro veya Business'a yükseltebilirsiniz.
                  </p>
                )}

                <div className="relative mt-5 flex flex-wrap gap-2.5">
                  {plan === "FREE" && (
                    <Link
                      href="/pricing"
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-strong px-4 py-2.5 text-sm font-semibold text-on-strong transition hover:bg-strong-hover"
                    >
                      Planları gör / yükselt
                      <span aria-hidden="true">→</span>
                    </Link>
                  )}
                  {plan === "PRO" && (
                    <Link
                      href="/pricing"
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-strong px-4 py-2.5 text-sm font-semibold text-on-strong transition hover:bg-strong-hover"
                    >
                      Business'a yükselt
                      <span aria-hidden="true">→</span>
                    </Link>
                  )}
                  {isPaid && (
                    <Link
                      href="/pricing"
                      className="inline-flex items-center justify-center rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink-muted transition hover:bg-surface-3 hover:text-ink"
                    >
                      Planları karşılaştır
                    </Link>
                  )}
                </div>
              </section>

              {/* Kullanım */}
              <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-subtle">
                      Kullanım
                    </p>
                    <h2 className="mt-2 text-xl font-semibold text-ink">Bu dönemki kullanımınız</h2>
                  </div>
                </div>

                {usageLoading || planLoading ? (
                  <p className="mt-5 text-xs text-ink-subtle" role="status">Kullanım yükleniyor...</p>
                ) : (
                  <div className="mt-5 space-y-4">
                    <UsageMeter label="Projeler" used={usage.projects} limit={limits.maxProjects} />
                    <UsageMeter label="Üyeler" used={usage.members} limit={limits.maxMembers} />
                    <UsageMeter label="Aktif görevler" used={usage.tasks} limit={limits.maxTasks} />
                  </div>
                )}

                <div className="mt-5 border-t border-line pt-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-subtle">
                    Plana dahil
                  </p>
                  <ul className="mt-3 space-y-2 text-xs text-ink-muted">
                    {PLAN_FEATURE_LIST[plan].map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[10px] font-black text-brand">
                          ✓
                        </span>
                        {feature}
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            </div>

            {/* Ödeme bilgileri */}
            <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-subtle">
                    Ödeme bilgileri
                  </p>
                  <h2 className="mt-2 text-xl font-semibold text-ink">Fatura ve ödeme yöntemi</h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1 text-[11px] font-semibold text-ink-muted">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V7.5a4.5 4.5 0 1 0-9 0v3m-1.5 0h12a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4.5 18v-6A1.5 1.5 0 0 1 6 10.5Z" />
                  </svg>
                  iyzico ile güvenli ödeme
                </span>
              </div>

              {!isPaid ? (
                <div className="mt-5 rounded-xl border border-dashed border-line-strong bg-surface-2 px-5 py-6 text-center">
                  <p className="text-sm font-semibold text-ink">Ödeme yöntemi gerekmiyor</p>
                  <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-ink-subtle">
                    Free planda olduğunuz için kayıtlı kart veya fatura bilgisi bulunmuyor. Pro ya da Business planına geçtiğinizde ödeme ve fatura bilgileriniz burada görünecek.
                  </p>
                </div>
              ) : (
                <div className="mt-5 grid gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-line bg-surface-2 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-subtle">
                          Kayıtlı kart
                        </p>
                        {hasCard ? (
                          <p className="mt-2 flex items-center gap-2 text-base font-semibold text-ink">
                            <span className="rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] font-black uppercase tracking-wide text-ink-muted">
                              {cardBrand ?? "Kart"}
                            </span>
                            •••• {cardLast4 ?? "••••"}
                          </p>
                        ) : (
                          <p className="mt-2 text-sm font-medium text-ink-muted">Henüz kart bilgisi yok</p>
                        )}
                        {subscription?.billing_name && (
                          <p className="mt-1 text-xs text-ink-subtle">{subscription.billing_name}</p>
                        )}
                      </div>
                      <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand">
                        {cycleLabel}
                      </span>
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-subtle">
                          Son ödeme
                        </p>
                        <p className="mt-1 text-sm font-medium text-ink">{lastPayment ?? "Kayıt yok"}</p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-subtle">
                          Sonraki ödeme
                        </p>
                        <p className="mt-1 text-sm font-medium text-ink">
                          {periodEnd ? `${periodEnd}${activePrice ? ` · ₺${activePrice}` : ""}` : "Kayıt yok"}
                        </p>
                      </div>
                    </div>

                    <p className="mt-4 text-[11px] leading-relaxed text-ink-subtle">
                      Ödeme sağlayıcısı: {subscription?.provider ?? "iyzico"} · Kart bilgileriniz iyzico tarafında güvenle saklanır, Nebula kart numarasını görmez.
                    </p>
                  </div>

                  <div className="rounded-xl border border-line bg-surface-2 p-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-subtle">
                      Fatura bilgileri
                    </p>
                    <dl className="mt-3 space-y-2.5 text-sm">
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-subtle">Fatura adı</dt>
                        <dd className="text-right font-medium text-ink">
                          {subscription?.billing_name ?? "Henüz eklenmedi"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-subtle">E-posta</dt>
                        <dd className="text-right font-medium text-ink">
                          {subscription?.billing_email ?? "Henüz eklenmedi"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-subtle">Vergi / TC no</dt>
                        <dd className="text-right font-medium text-ink">
                          {subscription?.billing_tax_number ?? "Henüz eklenmedi"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-subtle">Adres</dt>
                        <dd className="max-w-[60%] text-right font-medium text-ink">
                          {subscription?.billing_address ?? "Henüz eklenmedi"}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              )}

              {isPaid && (
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      showPaymentNotice(
                        "Kart güncelleme iyzico ödeme altyapısı bağlandığında aktif olacak. Şimdilik ödeme bilgilerini yalnızca yönetici SQL ile güncelleyebilirsin."
                      )
                    }
                    className="inline-flex items-center justify-center rounded-lg bg-strong px-4 py-2.5 text-sm font-semibold text-on-strong transition hover:bg-strong-hover"
                  >
                    Kartı güncelle
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      showPaymentNotice(
                        "Fatura bilgilerini düzenleme, iyzico entegrasyonu ile birlikte aktif olacak. Fatura adı, vergi numarası ve adres bilgileri ödeme sayfasında toplanacak."
                      )
                    }
                    className="inline-flex items-center justify-center rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink-muted transition hover:bg-surface-3 hover:text-ink"
                  >
                    Fatura bilgilerini düzenle
                  </button>
                </div>
              )}

              {notice && (
                <div
                  role="status"
                  className="mt-4 rounded-xl border border-brand-line bg-brand-soft px-4 py-3 text-xs leading-relaxed text-brand"
                >
                  {notice}
                </div>
              )}

              {!tableReady && (
                <p className="mt-4 text-[11px] leading-relaxed text-ink-subtle">
                  Abonelik tablosu henüz veritabanına uygulanmadığı için organizasyonlar Free plan olarak görünüyor.
                </p>
              )}
            </section>

            {plan !== "BUSINESS" && (
              <section className="grid gap-3 sm:grid-cols-2">
                {(Object.keys(PLAN_PRICING) as PlanId[])
                  .filter((id) => id !== "FREE" && id !== plan)
                  .map((id) => {
                    const item = PLAN_PRICING[id];
                    return (
                      <div
                        key={id}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm"
                      >
                        <div>
                          <p className="flex items-center gap-2 text-sm font-bold text-ink">
                            {item.name}
                            {item.popular && (
                              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand">
                                En popüler
                              </span>
                            )}
                          </p>
                          <p className="mt-1 text-xs text-ink-subtle">{item.description}</p>
                          <p className="mt-2 text-sm font-semibold text-ink">
                            ₺{item.price.monthly}/ay{" "}
                            <span className="text-xs font-normal text-ink-subtle">
                              veya ₺{item.price.yearly}/yıl
                            </span>
                          </p>
                        </div>
                        <Link
                          href="/pricing"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-strong px-3.5 py-2 text-xs font-semibold text-on-strong transition hover:bg-strong-hover"
                        >
                          {item.cta}
                          <span aria-hidden="true">→</span>
                        </Link>
                      </div>
                    );
                  })}
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
