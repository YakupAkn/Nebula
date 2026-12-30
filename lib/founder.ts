import { supabase } from "@/lib/supabase";

export const FOUNDER_TOTAL_SLOTS = 50;
export const FOUNDER_PRO_DURATION_LABEL = "1 Yıl";

export interface FounderQuota {
  total: number;
  claimed: number;
  remaining: number;
  full: boolean;
}

export interface FounderProfileFields {
  founder_number: number | null;
  founder_since: string | null;
  founder_welcome_seen: boolean;
}

export const EMPTY_FOUNDER_QUOTA: FounderQuota = {
  total: FOUNDER_TOTAL_SLOTS,
  claimed: 0,
  remaining: FOUNDER_TOTAL_SLOTS,
  full: false,
};

function normalizeQuota(value: unknown): FounderQuota {
  if (!value || typeof value !== "object") return EMPTY_FOUNDER_QUOTA;
  const raw = value as Record<string, unknown>;
  const total =
    typeof raw.total === "number" && raw.total > 0 ? raw.total : FOUNDER_TOTAL_SLOTS;
  const claimed =
    typeof raw.claimed === "number" && raw.claimed >= 0
      ? Math.min(raw.claimed, total)
      : 0;
  const remaining =
    typeof raw.remaining === "number"
      ? Math.max(0, raw.remaining)
      : Math.max(0, total - claimed);
  return {
    total,
    claimed,
    remaining,
    full: typeof raw.full === "boolean" ? raw.full : remaining === 0,
  };
}

export async function fetchFounderQuota(): Promise<FounderQuota> {
  const { data, error } = await supabase.rpc("get_founder_quota");
  if (error) {
    // Migration henüz uygulanmadıysa veya ağ hatasında varsayılana düş.
    if (!["42P01", "42883", "PGRST202", "PGRST205"].includes(error.code ?? "")) {
      console.error("Kurucu kontenjanı alınamadı:", error.message);
    }
    return EMPTY_FOUNDER_QUOTA;
  }
  return normalizeQuota(data);
}
