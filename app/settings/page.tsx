"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { AppHeader } from "@/components/AppHeader";
import { SettingsSkeleton } from "@/components/ui/Skeleton";
import { ThemeSettings } from "@/components/ThemeSettings";
import { PlanBadge, UsageMeter } from "@/components/PlanUI";
import { getPlanName } from "@/lib/pricing";
import { useOrgUsage, useOrganizationSubscription } from "@/lib/subscription";
import { readLastOrg } from "@/lib/hash-route";

interface Organization {
  id: string;
  name: string;
}

interface Project {
  id: string;
  name: string;
  organization_id: string;
}

interface TeamMember {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  role: string;
}

interface OrganizationMemberRow {
  id: string;
  user_id: string;
  role: string;
  full_name: string | null;
  avatar_url: string | null;
  email: string | null;
}

export default function SettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [activeOrganizationId, setActiveOrganizationId] = useState<string | null>(null);
  const { subscription, plan, limits } = useOrganizationSubscription(activeOrganizationId);
  const { usage, loading: usageLoading } = useOrgUsage(activeOrganizationId, Boolean(activeOrganizationId));

  const loadMembers = useCallback(async (organizationId: string) => {
    const { data, error } = await supabase.rpc("get_org_members", { org_id: organizationId });
    if (error) throw error;

    return ((data ?? []) as OrganizationMemberRow[]).map((member) => ({
      id: member.user_id,
      full_name: member.full_name || member.email || "Kullanıcı",
      email: member.email || "E-posta bilgisi yok",
      avatar_url: member.avatar_url,
      role: member.role,
    }));
  }, []);

  useEffect(() => {
    async function loadSettings() {
      try {
        setLoading(true);

        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !session) {
          router.push("/");
          return;
        }

        const { data: membershipRows, error: membershipError } = await supabase
          .from("organization_members")
          .select("organization_id, role")
          .eq("user_id", session.user.id);

        if (membershipError) {
          throw membershipError;
        }

        const organizationIds = Array.from(
          new Set((membershipRows ?? []).map((item) => item.organization_id).filter(Boolean))
        );

        let loadedOrganizations: Organization[] = [];

        if (organizationIds.length > 0) {
          const { data: organizationData, error: organizationsError } = await supabase
            .from("organizations")
            .select("id, name")
            .in("id", organizationIds)
            .order("created_at", { ascending: true });

          if (organizationsError) {
            throw organizationsError;
          }

          loadedOrganizations = (organizationData ?? []) as Organization[];
        }

        setOrganizations(loadedOrganizations);

        // Son kullanılan organizasyonu (varsa) önce seç
        const lastOrg = readLastOrg();
        const selectedOrganizationId =
          (lastOrg && loadedOrganizations.some((org) => org.id === lastOrg) ? lastOrg : null) ??
          loadedOrganizations[0]?.id ??
          null;
        setActiveOrganizationId(selectedOrganizationId);

        if (!selectedOrganizationId) {
          setProjects([]);
          setMembers([]);
          return;
        }

        const [projectResult, memberProfiles] = await Promise.all([
          supabase
            .from("projects")
            .select("id, name, organization_id")
            .eq("organization_id", selectedOrganizationId)
            .order("created_at", { ascending: false }),
          loadMembers(selectedOrganizationId),
        ]);

        if (projectResult.error) {
          throw projectResult.error;
        }

        setProjects((projectResult.data ?? []) as Project[]);
        setMembers(memberProfiles);
      } catch (error) {
        console.error("Ayarlar yüklenirken hata oluştu:", error);
      } finally {
        setLoading(false);
      }
    }

    loadSettings();
  }, [loadMembers, router]);

  useEffect(() => {
    if (!activeOrganizationId || organizations.length === 0) {
      return;
    }

    const loadOrganizationDetails = async () => {
      try {
        const [projectResult, memberProfiles] = await Promise.all([
          supabase
            .from("projects")
            .select("id, name, organization_id")
            .eq("organization_id", activeOrganizationId)
            .order("created_at", { ascending: false }),
          loadMembers(activeOrganizationId),
        ]);

        if (projectResult.error) throw projectResult.error;
        setProjects((projectResult.data ?? []) as Project[]);
        setMembers(memberProfiles);
      } catch (error) {
        console.error("Organizasyon detayları yüklenirken hata oluştu:", error);
      }
    };

    loadOrganizationDetails();
  }, [activeOrganizationId, loadMembers, organizations]);

  const activeOrganization = useMemo(
    () => organizations.find((organization) => organization.id === activeOrganizationId) ?? null,
    [organizations, activeOrganizationId]
  );

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  if (loading) {
    return <SettingsSkeleton />;
  }

  return (
    <div className="min-h-screen bg-canvas">
      <AppHeader />

      <main id="icerik" className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand">Ayarlar</p>
            <h1 className="text-2xl font-bold text-ink mt-2">Organizasyon ve ekip yönetimi</h1>
          </div>

          {organizations.length > 0 && (
            <label className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink-muted shadow-sm">
              <span className="font-medium">Organizasyon</span>
              <select
                value={activeOrganizationId ?? ""}
                onChange={(event) => setActiveOrganizationId(event.target.value)}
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

        <div className="mb-6">
          <ThemeSettings />
        </div>

        {organizations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-strong bg-surface p-10 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-ink">Henüz bir organizasyona ait değilsiniz.</h2>
            <p className="mt-2 text-sm text-ink-subtle">Dashboard üzerinden yeni organizasyon oluşturabilir ya da davet bekleyebilirsiniz.</p>
          </div>
        ) : (
          <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
            <div className="space-y-6">
              <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-subtle">Genel</p>
                    <h2 className="mt-2 text-xl font-semibold text-ink">{activeOrganization?.name ?? "Organizasyon"}</h2>
                  </div>
                  <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">
                    Aktif
                  </span>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl bg-surface-2 p-4">
                    <p className="text-xs uppercase tracking-[0.2em] text-ink-subtle">Projeler</p>
                    <p className="mt-2 text-2xl font-bold text-ink">{projects.length}</p>
                  </div>
                  <div className="rounded-xl bg-surface-2 p-4">
                    <p className="text-xs uppercase tracking-[0.2em] text-ink-subtle">Üyeler</p>
                    <p className="mt-2 text-2xl font-bold text-ink">{members.length}</p>
                  </div>
                  <div className="rounded-xl bg-surface-2 p-4">
                    <p className="text-xs uppercase tracking-[0.2em] text-ink-subtle">Durum</p>
                    <p className="mt-2 text-base font-semibold text-success">Aktif</p>
                  </div>
                </div>
              </section>

              <section aria-labelledby="subscription-title" className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-subtle">Abonelik</p>
                    <h2 id="subscription-title" className="mt-2 text-xl font-semibold text-ink">
                      {getPlanName(plan)} planı
                    </h2>
                  </div>
                  <PlanBadge plan={plan} />
                </div>

                {plan !== "FREE" && subscription && (
                  <p className="mt-2 text-xs text-ink-subtle">
                    {subscription.status === "trialing" && subscription.trial_ends_at
                      ? `Deneme süresi: ${new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long" }).format(new Date(subscription.trial_ends_at))} tarihine kadar`
                      : subscription.current_period_end
                        ? `${subscription.billing_cycle === "yearly" ? "Yıllık" : "Aylık"} • Yenilenme: ${new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(subscription.current_period_end))}`
                        : "Abonelik aktif"}
                  </p>
                )}
                {subscription && subscription.status !== "active" && subscription.status !== "trialing" && (
                  <p className="mt-2 text-xs font-semibold text-warn" role="status">
                    Abonelik durumu: {subscription.status}. Free limitleri uygulanıyor.
                  </p>
                )}

                {usageLoading ? (
                  <p className="mt-4 text-xs text-ink-subtle" role="status">Kullanım yükleniyor...</p>
                ) : (
                  <div className="mt-5 space-y-3.5">
                    <UsageMeter label="Projeler" used={usage.projects} limit={limits.maxProjects} />
                    <UsageMeter label="Üyeler" used={usage.members} limit={limits.maxMembers} />
                    <UsageMeter label="Aktif görevler" used={usage.tasks} limit={limits.maxTasks} />
                  </div>
                )}

                <p className="mt-4 text-xs leading-relaxed text-ink-subtle">
                  {plan === "FREE"
                    ? `Free plan: ${limits.maxProjects} proje, ${limits.maxMembers} üye, ${limits.maxTasks} aktif görev ve son ${limits.historyDays} günlük aktivite geçmişi.`
                    : plan === "PRO"
                      ? `Pro plan: ${limits.maxProjects} proje, ${limits.maxMembers} üye, sınırsız görev ve ${limits.historyDays} günlük aktivite geçmişi.`
                      : "Business plan: sınırsız proje, sınırsız üye, sınırsız görev ve sınırsız aktivite geçmişi."}
                </p>

                <Link
                  href={plan === "FREE" ? "/pricing" : "/plan"}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-strong px-4 py-2.5 text-sm font-semibold text-on-strong transition hover:bg-strong-hover"
                >
                  {plan === "FREE" ? "Planları gör / yükselt" : "Planı yönet"}
                  <span aria-hidden="true">→</span>
                </Link>
              </section>

              <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-subtle">Projeler</p>
                    <h3 className="mt-2 text-lg font-semibold text-ink">Tüm projeler</h3>
                  </div>
                  <span className="rounded-full bg-surface-3 px-2.5 py-1 text-xs font-medium text-ink-muted">
                    {projects.length} adet
                  </span>
                </div>

                <div className="space-y-2">
                  {projects.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-line bg-surface-2 px-4 py-3 text-sm text-ink-subtle">
                      Bu organizasyonda hiç proje bulunmuyor.
                    </p>
                  ) : (
                    projects.map((project) => (
                      <div key={project.id} className="flex items-center justify-between rounded-xl border border-line bg-surface-2 px-4 py-3">
                        <div>
                          <p className="text-sm font-semibold text-ink">{project.name}</p>
                          <p className="text-xs text-ink-subtle">{activeOrganization?.name}</p>
                        </div>
                        <span className="rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">
                          Aktif
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>

            <div className="space-y-6">
              <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-subtle">Üyeler</p>
                    <h3 className="mt-2 text-lg font-semibold text-ink">Ekip</h3>
                  </div>
                  <span className="rounded-full bg-surface-3 px-2.5 py-1 text-xs font-medium text-ink-muted">
                    {members.length} kişi
                  </span>
                </div>

                <div className="space-y-2">
                  {members.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-line bg-surface-2 px-4 py-3 text-sm text-ink-subtle">
                      Bu organizasyonda üye yok.
                    </p>
                  ) : (
                    members.map((member) => (
                      <div key={member.id} className="flex items-center justify-between rounded-xl border border-line bg-surface-2 px-3 py-2.5">
                        <div className="flex items-center gap-3">
                          {member.avatar_url ? (
                            <img
                              src={member.avatar_url}
                              alt={`${member.full_name} profil fotoğrafı`}
                              className="h-9 w-9 rounded-full border border-line object-cover"
                            />
                          ) : (
                            <div aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                              {member.full_name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <p className="text-sm font-semibold text-ink">{member.full_name}</p>
                            <p className="text-xs text-ink-subtle">{member.email}</p>
                          </div>
                        </div>
                        <span className="rounded-full bg-surface-3 px-2 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          {member.role}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
                <div className="mb-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-subtle">Hesap</p>
                  <h3 className="mt-2 text-lg font-semibold text-ink">Oturum</h3>
                </div>

                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full rounded-xl border border-danger-line bg-danger-soft px-4 py-3 text-sm font-semibold text-danger transition hover:bg-danger-soft"
                  >
                    Oturumu Kapat
                  </button>
                </div>
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
