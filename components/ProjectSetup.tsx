"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Session } from "@supabase/supabase-js";
import { SetupTopBar } from "@/components/SetupTopBar";
import { PlanBadge, PlanLimitNotice } from "@/components/PlanUI";
import { formatPlanLimit, hasReachedLimit } from "@/lib/pricing";
import { useOrganizationSubscription } from "@/lib/subscription";

interface Project {
  id: string;
  name: string;
  division_id?: string | null;
}

interface Division {
  id: string;
  name: string;
}

interface Organization {
  id: string;
  name: string;
  role: string;
}

interface OrgMember {
  user_id: string;
  email: string;
}

interface ProjectSetupProps {
  session: Session;
  organizationId: string;
  onProjectSelected: (projectId: string) => void;
  /** Organizasyon değiştirildiğinde üst bileşeni bilgilendirir. */
  onOrganizationChange?: (organizationId: string) => void;
  /** Adresteki (#projeler/<orgId>) tercih edilen organizasyon. */
  preferredOrganizationId?: string | null;
}

type Mode = "list" | "create-project" | "create-division";

const FIELD =
  "w-full px-4 py-2.5 text-sm bg-surface-2 rounded-lg border border-line text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none";
const LABEL = "block text-xs font-bold text-ink-muted uppercase tracking-wider mb-2";
const PRIMARY =
  "w-full bg-strong hover:bg-strong-hover disabled:opacity-50 text-on-strong text-sm font-semibold px-4 py-2.5 rounded-lg transition-all";

export function ProjectSetup({
  session,
  organizationId,
  onProjectSelected,
  onOrganizationChange,
  preferredOrganizationId,
}: ProjectSetupProps) {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [divisionsSupported, setDivisionsSupported] = useState(true);
  const [orgMembers, setOrgMembers] = useState<OrgMember[]>([]);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([session.user.id]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [mode, setMode] = useState<Mode>("list");
  const [projectName, setProjectName] = useState("");
  const [projectDivisionId, setProjectDivisionId] = useState<string>("");
  const [divisionName, setDivisionName] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [statusText, setStatusText] = useState("");
  const { plan, limits, loading: planLoading } = useOrganizationSubscription(organizationId);
  const projectLimitReached =
    !loading && !loadError && !planLoading && hasReachedLimit(projects.length, limits.maxProjects);

  const fetchOrganizations = useCallback(async () => {
    const { data: memberships } = await supabase
      .from("organization_members")
      .select("organization_id, role")
      .eq("user_id", session.user.id);

    const rows = (memberships ?? []) as { organization_id: string; role: string }[];
    if (rows.length === 0) {
      setOrganizations([]);
      return;
    }

    const { data: orgRows } = await supabase
      .from("organizations")
      .select("id, name")
      .in("id", rows.map((row) => row.organization_id))
      .order("created_at", { ascending: true });

    const roleById = new Map(rows.map((row) => [row.organization_id, row.role]));
    setOrganizations(
      ((orgRows ?? []) as { id: string; name: string }[]).map((org) => ({
        id: org.id,
        name: org.name,
        role: roleById.get(org.id) ?? "member",
      }))
    );
  }, [session.user.id]);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setLoadError(false);

    const { data, error } = await supabase
      .from("projects")
      .select("id, name, division_id")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: true });

    if (error) {
      setLoadError(true);
      setLoading(false);
      return;
    }
    setProjects((data ?? []) as Project[]);
    setLoading(false);
  }, [organizationId]);

  const fetchDivisions = useCallback(async () => {
    const { data, error } = await supabase
      .from("divisions")
      .select("id, name")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: true });

    if (error) {
      // Şema henüz uygulanmadıysa (42P01) bölümleri devre dışı bırak, düz listeye düş.
      if (error.code === "42P01" || error.code === "42703" || error.code === "PGRST204") {
        setDivisionsSupported(false);
        setDivisions([]);
        return;
      }
      setDivisions([]);
      return;
    }
    setDivisionsSupported(true);
    setDivisions((data ?? []) as Division[]);
  }, [organizationId]);

  const fetchOrgMembers = useCallback(async () => {
    const { data: memberRows } = await supabase
      .from("organization_members")
      .select("user_id")
      .eq("organization_id", organizationId);

    if (!memberRows || memberRows.length === 0) {
      setOrgMembers([]);
      return;
    }

    const { data: users, error } = await supabase.rpc("get_users_by_ids", {
      user_ids: memberRows.map((m: any) => m.user_id),
    });

    if (!error && users) {
      setOrgMembers(users.map((u: any) => ({ user_id: u.id, email: u.email })));
    }
  }, [organizationId]);

  const fetchOrgName = useCallback(async () => {
    const { data } = await supabase
      .from("organizations")
      .select("name")
      .eq("id", organizationId)
      .maybeSingle();
    setOrgName(data?.name ?? "");
  }, [organizationId]);

  useEffect(() => {
    fetchOrganizations();
  }, [fetchOrganizations]);

  useEffect(() => {
    if (!preferredOrganizationId || preferredOrganizationId === organizationId) return;
    if (organizations.some((org) => org.id === preferredOrganizationId)) {
      onOrganizationChange?.(preferredOrganizationId);
    }
  }, [preferredOrganizationId, organizationId, organizations, onOrganizationChange]);

  useEffect(() => {
    setSelectedMemberIds([session.user.id]);
    setMode("list");
    setStatus("idle");
    fetchProjects();
    fetchDivisions();
    fetchOrgMembers();
    fetchOrgName();
  }, [organizationId, session.user.id, fetchProjects, fetchDivisions, fetchOrgMembers, fetchOrgName]);

  const toggleMember = (userId: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) return;
    if (projectLimitReached) {
      setStatus("error");
      setStatusText(`Proje limiti doldu (${formatPlanLimit(limits.maxProjects)}). Daha fazla proje için planı yükselt.`);
      return;
    }

    setStatus("loading");
    setStatusText("");

    const payload: Record<string, unknown> = {
      name: projectName.trim(),
      organization_id: organizationId,
      created_by: session.user.id,
    };
    if (divisionsSupported && projectDivisionId) payload.division_id = projectDivisionId;

    const { data: project, error: projError } = await supabase
      .from("projects")
      .insert([payload])
      .select()
      .single();

    if (projError || !project) {
      setStatus("error");
      setStatusText(
        projError?.code === "42501"
          ? "Proje oluşturma yetkin yok. Organizasyon üyeliğini kontrol et."
          : "Proje oluşturulamadı, tekrar dene."
      );
      return;
    }

    const memberIds = Array.from(new Set([...selectedMemberIds, session.user.id]));

    const { error: memberError } = await supabase
      .from("project_members")
      .insert(memberIds.map((userId) => ({ project_id: project.id, user_id: userId })));

    if (memberError) {
      setStatus("error");
      setStatusText("Proje oluşturuldu ama ekip üyeleri eklenemedi.");
      return;
    }

    setProjectName("");
    setProjectDivisionId("");
    setStatus("idle");
    onProjectSelected(project.id);
  };

  const handleCreateDivision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!divisionName.trim()) return;

    setStatus("loading");
    setStatusText("");

    const { error } = await supabase.from("divisions").insert([
      {
        name: divisionName.trim(),
        organization_id: organizationId,
        created_by: session.user.id,
      },
    ]);

    if (error) {
      setStatus("error");
      setStatusText(
        error.code === "42P01"
          ? "Bölümler için veritabanı güncellemesi henüz uygulanmadı."
          : error.code === "23505"
            ? "Bu isimde bir bölüm zaten var."
            : error.code === "42501"
              ? "Bölüm oluşturma yetkin yok."
              : "Bölüm oluşturulamadı, tekrar dene."
      );
      return;
    }

    setDivisionName("");
    setMode("list");
    setStatus("idle");
    fetchDivisions();
  };

  const grouped = useMemo(() => {
    const byDivision = new Map<string, Project[]>();
    for (const division of divisions) byDivision.set(division.id, []);
    const unassigned: Project[] = [];
    for (const project of projects) {
      if (project.division_id && byDivision.has(project.division_id)) {
        byDivision.get(project.division_id)!.push(project);
      } else {
        unassigned.push(project);
      }
    }
    return { byDivision, unassigned };
  }, [divisions, projects]);

  const activeOrg = organizations.find((org) => org.id === organizationId);
  const canCreateDivision = !activeOrg || activeOrg.role === "owner";

  const projectButton = (project: Project) => (
    <li key={project.id}>
      <button
        type="button"
        onClick={() => onProjectSelected(project.id)}
        className="group flex w-full items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-left text-sm font-medium text-ink transition-all hover:border-brand-line hover:bg-brand-soft"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-indigo-500" />
          <span className="truncate">{project.name}</span>
        </span>
        <span aria-hidden="true" className="shrink-0 text-ink-subtle transition group-hover:text-brand">→</span>
      </button>
    </li>
  );

  return (
    <div className="relative min-h-screen bg-canvas p-4 sm:p-6">
      <SetupTopBar email={session.user.email} />
      <div className="mx-auto w-full max-w-2xl pt-12 sm:pt-6">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-ink">Nebula</h1>
            <p className="mt-2 text-sm font-medium text-ink-muted">
              Bir proje seç ya da yeni oluştur.
            </p>
          </div>
          {organizations.length > 1 && (
            <label className="flex flex-col gap-1 text-xs font-semibold text-ink-muted">
              Organizasyon
              <select
                value={organizationId}
                onChange={(e) => onOrganizationChange?.(e.target.value)}
                className="rounded-lg border border-line bg-surface px-3 py-2 text-sm font-medium text-ink focus:border-brand focus:outline-none"
              >
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          {orgName && organizations.length <= 1 && (
            <span className="inline-block rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-ink-muted">
              {orgName}
            </span>
          )}
          <PlanBadge plan={plan} />
          <span className="text-xs font-medium text-ink-subtle">
            {projects.length} / {formatPlanLimit(limits.maxProjects)} proje
          </span>
        </div>

        {projectLimitReached && (
          <PlanLimitNotice
            className="mb-4"
            title="Proje limiti doldu"
            description={`${plan} planında en fazla ${formatPlanLimit(limits.maxProjects)} proje olabilir. Daha fazla proje için Pro veya Business'a yükselt.`}
          />
        )}

        <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
          {mode === "list" && (
            <div className="space-y-4">
              {loading ? (
                <div className="flex justify-center py-6" role="status" aria-busy="true">
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand border-t-transparent" />
                  <span className="sr-only">Projeler yükleniyor</span>
                </div>
              ) : loadError ? (
                <p role="alert" className="rounded-lg border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger">
                  Projeler yüklenemedi.{" "}
                  <button type="button" onClick={fetchProjects} className="font-semibold underline">
                    Tekrar dene
                  </button>
                </p>
              ) : projects.length === 0 && divisions.length === 0 ? (
                <p className="py-2 text-center text-sm leading-relaxed text-ink-muted">
                  Henüz bir proje yok. İlk projeni oluştur, ekibini ekle ve görevleri takip etmeye başla.
                </p>
              ) : (
                <div className="space-y-5">
                  {divisions.map((division) => (
                    <section key={division.id} aria-labelledby={`division-${division.id}`}>
                      <h2
                        id={`division-${division.id}`}
                        className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-muted"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h6l1.5 2.25h9v8.25a1.5 1.5 0 0 1-1.5 1.5H5.25a1.5 1.5 0 0 1-1.5-1.5V6.75Z" />
                        </svg>
                        {division.name}
                        <span className="font-medium normal-case tracking-normal text-ink-subtle">
                          ({(grouped.byDivision.get(division.id) ?? []).length} proje)
                        </span>
                      </h2>
                      {(grouped.byDivision.get(division.id) ?? []).length === 0 ? (
                        <p className="rounded-lg border border-dashed border-line px-4 py-3 text-xs text-ink-subtle">
                          Bu bölümde henüz proje yok.
                        </p>
                      ) : (
                        <ul className="space-y-2">{grouped.byDivision.get(division.id)!.map(projectButton)}</ul>
                      )}
                    </section>
                  ))}

                  {grouped.unassigned.length > 0 && (
                    <section aria-labelledby="division-unassigned">
                      <h2 id="division-unassigned" className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-muted">
                        {divisions.length > 0 ? "Bölümsüz projeler" : "Projeler"}
                      </h2>
                      <ul className="space-y-2">{grouped.unassigned.map(projectButton)}</ul>
                    </section>
                  )}
                </div>
              )}

              {!divisionsSupported && (
                <p className="rounded-lg border border-warn-line bg-warn-soft px-3 py-2 text-[11px] leading-relaxed text-warn">
                  Alt birim (bölüm) özelliği için veritabanı güncellemesi bekleniyor. Projeler şimdilik düz listede gösteriliyor.
                </p>
              )}

              <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setMode("create-project")}
                  disabled={projectLimitReached}
                  title={projectLimitReached ? "Proje limiti doldu. Planı yükselt." : undefined}
                  className={PRIMARY}
                >
                  Yeni Proje Oluştur
                </button>
                {divisionsSupported && (
                  <button
                    type="button"
                    onClick={() => setMode("create-division")}
                    disabled={!canCreateDivision}
                    title={canCreateDivision ? undefined : "Bölüm oluşturmak için organizasyon sahibi olmalısın"}
                    className="w-full rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition-all hover:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Yeni Bölüm Ekle
                  </button>
                )}
              </div>
            </div>
          )}

          {mode === "create-division" && (
            <form onSubmit={handleCreateDivision} className="space-y-3" aria-busy={status === "loading"}>
              <h2 className="text-base font-bold text-ink">Yeni bölüm</h2>
              <p className="text-xs text-ink-subtle">
                Bölümler projeleri gruplar (ör. Mobil, Backend, Donanım).
              </p>
              <div>
                <label htmlFor="division-name" className={LABEL}>
                  Bölüm adı
                </label>
                <input
                  id="division-name"
                  type="text"
                  value={divisionName}
                  onChange={(e) => setDivisionName(e.target.value)}
                  placeholder="ör. Backend"
                  required
                  maxLength={100}
                  autoFocus
                  className={FIELD}
                />
              </div>

              {status === "error" && (
                <p role="alert" className="text-xs font-medium text-danger">
                  {statusText}
                </p>
              )}

              <button type="submit" disabled={status === "loading"} className={PRIMARY}>
                {status === "loading" ? "Oluşturuluyor..." : "Bölümü Oluştur"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("list");
                  setStatus("idle");
                }}
                className="w-full py-2 text-xs font-semibold text-ink-subtle hover:text-ink"
              >
                Geri
              </button>
            </form>
          )}

          {mode === "create-project" && (
            <form onSubmit={handleCreateProject} className="space-y-3" aria-busy={status === "loading"}>
              <h2 className="text-base font-bold text-ink">Yeni proje</h2>
              <div>
                <label htmlFor="project-name" className={LABEL}>
                  Proje Adı
                </label>
                <input
                  id="project-name"
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="ör. TerraGuard"
                  required
                  maxLength={120}
                  autoFocus
                  className={FIELD}
                />
              </div>

              {divisionsSupported && divisions.length > 0 && (
                <div>
                  <label htmlFor="project-division" className={LABEL}>
                    Bölüm
                  </label>
                  <select
                    id="project-division"
                    value={projectDivisionId}
                    onChange={(e) => setProjectDivisionId(e.target.value)}
                    className={FIELD}
                  >
                    <option value="">Bölümsüz</option>
                    {divisions.map((division) => (
                      <option key={division.id} value={division.id}>
                        {division.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <fieldset>
                <legend className={LABEL}>Projeye Dahil Olacaklar</legend>
                <div className="max-h-40 space-y-1.5 overflow-y-auto">
                  {orgMembers.length === 0 ? (
                    <p className="px-3 py-2 text-xs text-ink-subtle">Organizasyonda başka üye yok.</p>
                  ) : (
                    orgMembers.map((member) => (
                      <label
                        key={member.user_id}
                        className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 py-2 text-sm text-ink-muted hover:bg-surface-2"
                      >
                        <input
                          type="checkbox"
                          checked={member.user_id === session.user.id || selectedMemberIds.includes(member.user_id)}
                          onChange={() => toggleMember(member.user_id)}
                          disabled={member.user_id === session.user.id}
                          className="h-4 w-4 accent-indigo-500"
                        />
                        {member.user_id === session.user.id ? "Sen" : member.email}
                      </label>
                    ))
                  )}
                </div>
              </fieldset>

              {status === "error" && (
                <p role="alert" className="text-xs font-medium text-danger">
                  {statusText}
                </p>
              )}

              <button type="submit" disabled={status === "loading"} className={PRIMARY}>
                {status === "loading" ? "Oluşturuluyor..." : "Oluştur"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("list");
                  setStatus("idle");
                }}
                className="w-full py-2 text-xs font-semibold text-ink-subtle hover:text-ink"
              >
                Geri
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
