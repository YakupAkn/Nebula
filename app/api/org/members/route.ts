import { NextResponse } from "next/server";
import { getServiceClient, errorResponse } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function jsonError(message: string, status: number, code?: string) {
  return NextResponse.json({ error: message, ...(code ? { code } : {}) }, { status });
}

/**
 * Organizasyondan üye çıkarma. Yalnızca organizasyon sahibi (owner) çağırabilir.
 * Yetki ve silme işlemi tamamen sunucuda yapılır; service_role anahtarı istemciye gitmez.
 *
 * DELETE /api/org/members?org=<uuid>&member=<uuid>
 *   Authorization: Bearer <access_token>
 */
export async function DELETE(request: Request) {
  try {
    const authHeader = request.headers.get("authorization") ?? "";
    const token = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) return jsonError("Giriş gerekli.", 401, "unauthenticated");

    const url = new URL(request.url);
    const orgId = url.searchParams.get("org") ?? "";
    const memberRowId = url.searchParams.get("member") ?? "";

    if (!UUID.test(orgId) || !UUID.test(memberRowId)) {
      return jsonError("Geçersiz istek.", 400, "invalid_request");
    }

    const db = getServiceClient();

    // Jetonu doğrula (service_role istemcisi yalnızca sunucuda)
    const { data: userData, error: userError } = await db.auth.getUser(token);
    const caller = userData?.user;
    if (userError || !caller) return jsonError("Oturum geçersiz.", 401, "unauthenticated");

    // Çağıran gerçekten bu organizasyonun sahibi mi?
    const { data: callerMembership, error: callerError } = await db
      .from("organization_members")
      .select("id, role")
      .eq("organization_id", orgId)
      .eq("user_id", caller.id)
      .maybeSingle();

    if (callerError) throw callerError;
    if (!callerMembership) return jsonError("Bu organizasyona erişimin yok.", 403, "forbidden");
    if (callerMembership.role !== "owner") {
      return jsonError("Üye çıkarmak için organizasyon sahibi olmalısın.", 403, "forbidden");
    }

    const { data: target, error: targetError } = await db
      .from("organization_members")
      .select("id, user_id, role, organization_id")
      .eq("id", memberRowId)
      .maybeSingle();

    if (targetError) throw targetError;
    if (!target || target.organization_id !== orgId) {
      return jsonError("Üye bulunamadı.", 404, "not_found");
    }

    if (target.user_id === caller.id) {
      return jsonError("Kendi üyeliğini çıkaramazsın. Hesabını silmek için profil sayfasını kullan.", 409, "cannot_remove_self");
    }

    if (target.role === "owner") {
      const { count, error: countError } = await db
        .from("organization_members")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", orgId)
        .eq("role", "owner");
      if (countError) throw countError;
      if ((count ?? 0) <= 1) {
        return jsonError("Organizasyonun son sahibi çıkarılamaz.", 409, "last_owner");
      }
    }

    // Bu organizasyondaki projelerden de düşür
    const { data: orgProjects, error: projectError } = await db
      .from("projects")
      .select("id")
      .eq("organization_id", orgId);
    if (projectError) throw projectError;

    const projectIds = (orgProjects ?? []).map((project) => project.id);
    if (projectIds.length > 0) {
      const { error: memberDeleteError } = await db
        .from("project_members")
        .delete()
        .eq("user_id", target.user_id)
        .in("project_id", projectIds);
      if (memberDeleteError) throw memberDeleteError;
    }

    const { error: deleteError } = await db
      .from("organization_members")
      .delete()
      .eq("id", memberRowId)
      .eq("organization_id", orgId);
    if (deleteError) throw deleteError;

    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
