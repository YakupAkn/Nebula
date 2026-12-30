"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { AppHeader } from "@/components/AppHeader";
import { MembersSkeleton } from "@/components/ui/Skeleton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PlanBadge, PlanLimitNotice } from "@/components/PlanUI";
import { formatPlanLimit, hasReachedLimit } from "@/lib/pricing";
import { useOrganizationSubscription } from "@/lib/subscription";

const ROLE_LABEL: Record<string, string> = { owner: "Sahip", admin: "Yönetici", member: "Üye", viewer: "İzleyici" };

interface MemberRow {
  id: string;
  user_id: string;
  role: string;
  email?: string | null;
  profiles?: {
    full_name: string | null;
    avatar_url: string | null;
  } | null;
}

export default function MembersPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState("member");
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [status, setStatus] = useState<{ type: "idle" | "success" | "error" | "not_found" | "limit"; text: string }>({
    type: "idle",
    text: "",
  });
  const { plan, limits, loading: planLoading } = useOrganizationSubscription(organizationId);
  const memberLimitReached =
    !loading && !planLoading && hasReachedLimit(members.length, limits.maxMembers);

  const fetchMembers = async (orgId: string) => {
    const { data, error } = await supabase.rpc("get_org_members", { org_id: orgId });

    if (error) {
      console.error("Üyeler yüklenirken hata oluştu:", error);
      setMembers([]);
      return;
    }

    const rows = (data ?? []) as Array<{
      id: string;
      user_id: string;
      role: string;
      full_name: string | null;
      avatar_url: string | null;
      email: string | null;
    }>;

    setMembers(
      rows.map((row) => ({
        id: row.id,
        user_id: row.user_id,
        role: row.role,
        email: row.email,
        profiles: { full_name: row.full_name, avatar_url: row.avatar_url },
      }))
    );
  };

  useEffect(() => {
    async function initialize() {
      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();

        if (sessionError || !session) {
          router.push("/");
          return;
        }

        setSessionUserId(session.user.id);

        const { data, error } = await supabase
          .from("organization_members")
          .select("organization_id")
          .eq("user_id", session.user.id)
          .limit(1)
          .maybeSingle();

        if (error) {
          console.error(error);
        }

        const orgId = data?.organization_id ?? null;
        setOrganizationId(orgId);

        if (orgId) {
          await fetchMembers(orgId);
        }
      } catch (error) {
        console.error("Üyeler başlatılırken hata oluştu:", error);
        setMembers([]);
      } finally {
        setLoading(false);
      }
    }

    initialize();
  }, [router]);

  useEffect(() => {
    if (!organizationId) return;
    fetchMembers(organizationId);
  }, [organizationId]);

  const handleAddMember = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!organizationId || !newEmail.trim()) {
      setStatus({ type: "error", text: "Lütfen geçerli bir e-posta adresi girin." });
      return;
    }
    if (memberLimitReached) {
      setStatus({ type: "limit", text: `Üye limiti doldu (${formatPlanLimit(limits.maxMembers)} üye). Daha fazla üye için planı yükseltin.` });
      return;
    }

    const { data, error: rpcError } = await supabase.rpc("add_org_member_by_email", {
      org_id: organizationId,
      member_email: newEmail.trim(),
      member_role: newRole === "owner" ? "owner" : "member",
    });

    if (rpcError || !data) {
      setStatus({ type: "error", text: "Üye eklenirken bir hata oluştu." });
      console.error(rpcError);
      return;
    }

    const addResult = (data as { status: string }).status;
    if (addResult === "not_found") {
      setStatus({ type: "not_found", text: "Bu e-posta ile kayıtlı bir kullanıcı bulunamadı." });
      return;
    }
    if (addResult === "already_member") {
      setStatus({ type: "error", text: "Bu kullanıcı zaten organizasyon üyeliğinde." });
      return;
    }
    if (addResult === "forbidden") {
      setStatus({ type: "error", text: "Üye eklemek için organizasyon sahibi olmalısınız." });
      return;
    }
    if (addResult === "limit_reached") {
      setStatus({ type: "limit", text: `Üye limiti doldu (${formatPlanLimit(limits.maxMembers)} üye). Daha fazla üye için planı yükseltin.` });
      return;
    }
    if (addResult !== "added") {
      setStatus({ type: "error", text: "Üye eklenirken bir hata oluştu." });
      return;
    }

    setNewEmail("");
    setNewRole("member");
    setStatus({ type: "success", text: "Üye başarıyla eklendi." });
    fetchMembers(organizationId);
  };

  const [removeTarget, setRemoveTarget] = useState<MemberRow | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);

  const handleRemoveMember = async () => {
    if (!removeTarget || !organizationId) return;
    setRemoveBusy(true);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Oturum bulunamadı.");

      const response = await fetch(
        `/api/org/members?org=${encodeURIComponent(organizationId)}&member=${encodeURIComponent(removeTarget.id)}`,
        { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }
      );
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(body?.error ?? "Üye çıkarılamadı.");

      setMembers((prev) => prev.filter((member) => member.id !== removeTarget.id));
      setStatus({ type: "success", text: "Üye organizasyondan çıkarıldı." });
      setRemoveTarget(null);
    } catch (err) {
      setStatus({
        type: "error",
        text: err instanceof Error ? err.message : "Üye çıkarılamadı.",
      });
      setRemoveTarget(null);
    } finally {
      setRemoveBusy(false);
    }
  };

  const getInitials = (fullName: string | null) => {
    if (!fullName || !fullName.trim()) return "U";
    return fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
  };

  const roleStyles: Record<string, string> = {
    owner: "bg-brand-soft text-brand",
    admin: "bg-brand-soft text-brand",
    member: "bg-surface-3 text-ink-muted",
    viewer: "bg-warn-soft text-warn",
  };

  const isOwner = members.some((member) => member.user_id === sessionUserId && member.role === "owner");

  if (loading) {
    return <MembersSkeleton />;
  }

  return (
    <div className="min-h-screen bg-canvas">
      <AppHeader />

      <main id="icerik" className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand">Takım</p>
            <h1 className="text-2xl font-bold text-ink mt-2">Üyeler</h1>
            <p className="text-sm text-ink-subtle mt-1">Organizasyon üyelerini görüntüleyin ve yeni ekip arkadaşları ekleyin.</p>
          </div>
          <div className="flex items-center gap-2">
            <PlanBadge plan={plan} />
            <span className="text-xs font-medium text-ink-subtle">
              {members.length} / {formatPlanLimit(limits.maxMembers)} üye
            </span>
          </div>
        </div>

        {memberLimitReached && (
          <PlanLimitNotice
            className="mb-6"
            title="Üye limiti doldu"
            description={`${plan} planında en fazla ${formatPlanLimit(limits.maxMembers)} üye olabilir. Daha büyük ekip için Pro veya Business'a yükseltin.`}
          />
        )}

        {status.type !== "idle" && (
          <div
            className={`mb-6 rounded-xl border px-4 py-3 text-sm font-medium ${
              status.type === "success"
                ? "border-success-line bg-success-soft text-success"
                : status.type === "not_found" || status.type === "limit"
                  ? "border-warn-line bg-warn-soft text-warn"
                  : "border-danger-line bg-danger-soft text-danger"
            }`}
          >
            {status.text}
          </div>
        )}

        {!organizationId ? (
          <div className="rounded-2xl border border-dashed border-line-strong bg-surface p-10 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-ink">Henüz bir organizasyona ait değilsiniz.</h2>
            <p className="mt-2 text-sm text-ink-subtle">Dashboard üzerinden ilk organizasyonunuzu oluşturup sonra üyeleri yönetebilirsiniz.</p>
          </div>
        ) : (
          <div className="grid gap-6 xl:grid-cols-[1fr_1.15fr]">
            <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
              <div className="mb-4">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-subtle">Yeni üye</p>
                <h2 className="mt-2 text-xl font-semibold text-ink">Ekip ekle</h2>
              </div>

              <form onSubmit={handleAddMember} className="space-y-4">
                <div>
                  <label htmlFor="member-email" className="mb-2 block text-sm font-medium text-ink-muted">
                    E-posta adresi
                  </label>
                  <input
                    id="member-email"
                    type="email"
                    value={newEmail}
                    onChange={(event) => setNewEmail(event.target.value)}
                    placeholder="ekip@firma.com"
                    className="w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-ink-subtle outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/25"
                  />
                </div>

                <div>
                  <label htmlFor="member-role" className="mb-2 block text-sm font-medium text-ink-muted">
                    Rol
                  </label>
                  <select
                    id="member-role"
                    value={newRole}
                    onChange={(event) => setNewRole(event.target.value)}
                    className="w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-ink-subtle outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/25"
                  >
                    <option value="member">Member</option>
                    <option value="owner">Owner</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={memberLimitReached}
                  className="w-full rounded-xl bg-strong px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-strong-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Üye Ekle
                </button>
              </form>
            </section>

            <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-subtle">Ekip</p>
                  <h2 className="mt-2 text-xl font-semibold text-ink">Mevcut üyeler</h2>
                </div>
                <span className="rounded-full bg-surface-3 px-2.5 py-1 text-xs font-medium text-ink-muted">
                  {members.length} kişi
                </span>
              </div>

              {members.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line bg-surface-2 px-4 py-10 text-center text-sm text-ink-subtle">
                  Bu organizasyonda henüz üye yok.
                </div>
              ) : (
                <div className="space-y-3">
                  {members.map((member) => (
                    <div key={member.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 px-3 py-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {member.profiles?.avatar_url ? (
                          <img
                            src={member.profiles.avatar_url}
                            alt={member.profiles?.full_name || "Üye"}
                            className="h-10 w-10 rounded-full object-cover border border-line"
                          />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                            {getInitials(member.profiles?.full_name || member.email || null)}
                          </div>
                        )}

                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">
                            {member.profiles?.full_name || member.email || "İsimsiz kullanıcı"}
                          </p>
                          <p className="truncate text-xs text-ink-subtle">{member.email ?? member.role}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${roleStyles[member.role] ?? "bg-surface-3 text-ink-muted"}`}>
                          {member.role}
                        </span>
                        {isOwner && member.user_id !== sessionUserId && (
                          <button
                            type="button"
                            onClick={() => setRemoveTarget(member)}
                            className="rounded-lg border border-danger-line bg-danger-soft px-2.5 py-1.5 text-xs font-semibold text-danger transition hover:bg-danger-soft"
                            aria-label={`${member.profiles?.full_name || member.email || "Kullanıcı"} üyesini çıkar`}
                          >
                            Çıkar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Üyeyi çıkar"
        description={
          removeTarget
            ? `${removeTarget.profiles?.full_name || removeTarget.email || "Bu kullanıcı"} organizasyondan ve organizasyon projelerinden çıkarılacak. Bu işlem geri alınamaz.`
            : undefined
        }
        confirmLabel="Üyeyi çıkar"
        busy={removeBusy}
        onCancel={() => {
          if (removeBusy) return;
          setRemoveTarget(null);
        }}
        onConfirm={handleRemoveMember}
      />
    </div>
  );
}