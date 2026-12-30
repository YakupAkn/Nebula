"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { PLAN_LIMITS, type BillingCycle, type PlanId, type PlanLimits } from "@/lib/pricing";

export type SubscriptionStatus = "active" | "trialing" | "past_due" | "canceled" | "inactive";

export interface OrganizationSubscription {
  organization_id: string;
  plan: PlanId;
  billing_cycle: BillingCycle | null;
  status: SubscriptionStatus;
  trial_ends_at: string | null;
  current_period_end: string | null;
  created_at: string | null;
  updated_at: string | null;
  provider: string | null;
  provider_ref: string | null;
  cancel_at_period_end: boolean;
  last_payment_at: string | null;
  card_brand: string | null;
  card_last4: string | null;
  billing_name: string | null;
  billing_email: string | null;
  billing_tax_number: string | null;
  billing_address: string | null;
  founder_grant: boolean;
  founder_grant_ends_at: string | null;
}

/** Tablo/şema henüz uygulanmadıysa veya kayıt yoksa organizasyon Free sayılır. */
export function freeSubscription(organizationId: string | null): OrganizationSubscription {
  return {
    organization_id: organizationId ?? "",
    plan: "FREE",
    billing_cycle: null,
    status: "active",
    trial_ends_at: null,
    current_period_end: null,
    created_at: null,
    updated_at: null,
    provider: "iyzico",
    provider_ref: null,
    cancel_at_period_end: false,
    last_payment_at: null,
    card_brand: null,
    card_last4: null,
    billing_name: null,
    billing_email: null,
    billing_tax_number: null,
    billing_address: null,
    founder_grant: false,
    founder_grant_ends_at: null,
  };
}

function normalizeSubscription(
  organizationId: string,
  row: Partial<OrganizationSubscription> | null | undefined
): OrganizationSubscription {
  if (!row) return freeSubscription(organizationId);
  const plan = row.plan === "PRO" || row.plan === "BUSINESS" ? row.plan : "FREE";
  const status = (row.status ?? "active") as SubscriptionStatus;
  const founderGrant = Boolean(row.founder_grant);
  const founderGrantEndsAt = row.founder_grant_ends_at ?? null;
  const founderGrantExpired =
    founderGrant &&
    founderGrantEndsAt !== null &&
    new Date(founderGrantEndsAt).getTime() <= Date.now();
  // Askıya alınmış / iptal edilmiş abonelikte veya kurucu hediyesi süresi dolunca Free limitlerine döner.
  const effectivePlan: PlanId =
    (status === "active" || status === "trialing") && !founderGrantExpired ? plan : "FREE";
  return {
    organization_id: organizationId,
    plan: effectivePlan,
    billing_cycle: row.billing_cycle ?? null,
    status,
    trial_ends_at: row.trial_ends_at ?? null,
    current_period_end: row.current_period_end ?? null,
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
    provider: row.provider ?? "iyzico",
    provider_ref: row.provider_ref ?? null,
    cancel_at_period_end: Boolean(row.cancel_at_period_end),
    last_payment_at: row.last_payment_at ?? null,
    card_brand: row.card_brand ?? null,
    card_last4: row.card_last4 ?? null,
    billing_name: row.billing_name ?? null,
    billing_email: row.billing_email ?? null,
    billing_tax_number: row.billing_tax_number ?? null,
    billing_address: row.billing_address ?? null,
    founder_grant: founderGrant,
    founder_grant_ends_at: founderGrantEndsAt,
  };
}

export function useOrganizationSubscription(organizationId: string | null) {
  const [subscription, setSubscription] = useState<OrganizationSubscription | null>(null);
  const [loading, setLoading] = useState(Boolean(organizationId));
  const [tableReady, setTableReady] = useState(true);

  const refresh = useCallback(async () => {
    if (!organizationId) {
      setSubscription(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    const { data, error } = await supabase
      .from("organization_subscriptions")
      .select("*")
      .eq("organization_id", organizationId)
      .maybeSingle();

    if (error) {
      // Abonelik tablosu henüz uygulanmadıysa sessizce Free plana düş.
      if (!["42P01", "42703", "PGRST204", "PGRST205"].includes(error.code ?? "")) {
        console.error("Abonelik bilgisi alınamadı:", error.message);
      }
      setTableReady(false);
      setSubscription(freeSubscription(organizationId));
      setLoading(false);
      return;
    }

    setTableReady(true);
    setSubscription(normalizeSubscription(organizationId, data as Partial<OrganizationSubscription> | null));
    setLoading(false);
  }, [organizationId]);

  useEffect(() => {
    setSubscription(null);
    refresh();
  }, [refresh]);

  const plan = subscription?.plan ?? "FREE";
  const limits: PlanLimits = PLAN_LIMITS[plan];

  return { subscription, plan, limits, loading, tableReady, refresh };
}

export interface OrgUsage {
  projects: number;
  members: number;
  tasks: number;
}

const EMPTY_USAGE: OrgUsage = { projects: 0, members: 0, tasks: 0 };

/** Organizasyondaki proje, üye ve arşivlenmemiş görev sayılarını getirir. */
export async function countActiveTasks(organizationId: string): Promise<number | null> {
  const { data: projects, error } = await supabase
    .from("projects")
    .select("id")
    .eq("organization_id", organizationId);
  if (error) {
    console.error("Görev sayımı için projeler alınamadı:", error.message);
    return null;
  }
  const ids = (projects ?? []).map((p: { id: string }) => p.id);
  if (ids.length === 0) return 0;

  const { count, error: taskError } = await supabase
    .from("tasks")
    .select("id", { count: "exact", head: true })
    .in("project_id", ids)
    .neq("status", "Arşiv");
  if (taskError) {
    console.error("Görev sayısı alınamadı:", taskError.message);
    return null;
  }
  return count ?? 0;
}

export function useOrgUsage(organizationId: string | null, enabled = true) {
  const [usage, setUsage] = useState<OrgUsage>(EMPTY_USAGE);
  const [loading, setLoading] = useState(Boolean(organizationId && enabled));

  const refresh = useCallback(async () => {
    if (!organizationId || !enabled) {
      setUsage(EMPTY_USAGE);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [projectRes, memberRes] = await Promise.all([
        supabase.from("projects").select("id").eq("organization_id", organizationId),
        supabase
          .from("organization_members")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId),
      ]);
      if (projectRes.error) throw projectRes.error;
      if (memberRes.error) throw memberRes.error;

      const projectIds = (projectRes.data ?? []).map((p: { id: string }) => p.id);
      let taskCount = 0;
      if (projectIds.length > 0) {
        const { count, error } = await supabase
          .from("tasks")
          .select("id", { count: "exact", head: true })
          .in("project_id", projectIds)
          .neq("status", "Arşiv");
        if (error) throw error;
        taskCount = count ?? 0;
      }

      setUsage({
        projects: projectIds.length,
        members: memberRes.count ?? 0,
        tasks: taskCount,
      });
    } catch (err) {
      console.error("Kullanım bilgisi alınamadı:", err instanceof Error ? err.message : err);
    } finally {
      setLoading(false);
    }
  }, [organizationId, enabled]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { usage, loading, refresh };
}
