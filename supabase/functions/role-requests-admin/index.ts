import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const listSchema = z.object({
  action: z.literal("list"),
  status: z.string().trim().min(1).max(30).optional(),
});

const decideSchema = z.object({
  action: z.literal("decide"),
  requestId: z.string().uuid(),
  decision: z.enum(["approve", "reject"]),
});

const bodySchema = z.union([listSchema, decideSchema]);

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) return json(401, { error: "Unauthorized" });

    const raw = await req.json().catch(() => null);
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) return json(400, { error: "Invalid payload" });

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims?.sub) return json(401, { error: "Unauthorized" });
    const requesterId = claimsData.claims.sub as string;

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

    // requester must be a manager
    const { data: requesterRoleRow, error: requesterRoleErr } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", requesterId)
      .maybeSingle();
    if (requesterRoleErr) {
      console.error("role-requests-admin: requester role fetch failed", requesterRoleErr);
      return json(500, { error: "Failed to verify requester" });
    }
    if (requesterRoleRow?.role !== "manager") return json(403, { error: "Forbidden" });

    if (parsed.data.action === "list") {
      const status = parsed.data.status ?? "pending";

      const { data: reqs, error: reqsErr } = await admin
        .from("role_requests")
        .select("id,user_id,requested_role,status,created_at,updated_at")
        .eq("status", status)
        .order("created_at", { ascending: false })
        .limit(200);
      if (reqsErr) {
        console.error("role-requests-admin: list failed", reqsErr);
        return json(500, { error: "Failed to list requests" });
      }

      const userIds = Array.from(new Set((reqs ?? []).map((r) => r.user_id)));

      const { data: profiles } = userIds.length
        ? await admin
            .from("profiles")
            .select("user_id,display_name,first_name,last_name,store_id")
            .in("user_id", userIds)
        : { data: [] as any[] };

      const storeIds = Array.from(
        new Set((profiles ?? []).map((p: any) => p.store_id).filter((v: any) => typeof v === "string" && v.length > 0)),
      ) as string[];

      const { data: stores } = storeIds.length
        ? await admin.from("stores").select("id,label").in("id", storeIds)
        : { data: [] as any[] };

      const profileByUserId = new Map<string, any>();
      for (const p of profiles ?? []) profileByUserId.set(p.user_id, p);
      const storeLabelById = new Map<string, string>();
      for (const s of stores ?? []) storeLabelById.set(s.id, s.label);

      const requests = (reqs ?? []).map((r) => {
        const p = profileByUserId.get(r.user_id);
        const storeLabel = p?.store_id ? storeLabelById.get(p.store_id) ?? null : null;
        return {
          ...r,
          display_name: p?.display_name ?? null,
          first_name: p?.first_name ?? null,
          last_name: p?.last_name ?? null,
          store_label: storeLabel,
        };
      });

      return json(200, { requests });
    }

    // decide
    const { requestId, decision } = parsed.data;

    const { data: reqRow, error: reqErr } = await admin
      .from("role_requests")
      .select("id,user_id,requested_role,status")
      .eq("id", requestId)
      .maybeSingle();
    if (reqErr) {
      console.error("role-requests-admin: fetch request failed", reqErr);
      return json(500, { error: "Failed to load request" });
    }
    if (!reqRow) return json(404, { error: "Not found" });

    if (reqRow.status !== "pending") {
      return json(400, { error: "Request is not pending" });
    }

    const nextStatus = decision === "approve" ? "approved" : "rejected";
    const { error: updErr } = await admin
      .from("role_requests")
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq("id", requestId);
    if (updErr) {
      console.error("role-requests-admin: update status failed", updErr);
      return json(500, { error: "Failed to update request" });
    }

    if (decision === "approve") {
      const { error: roleErr } = await admin
        .from("user_roles")
        .upsert({ user_id: reqRow.user_id, role: reqRow.requested_role }, { onConflict: "user_id" });
      if (roleErr) {
        console.error("role-requests-admin: upsert role failed", roleErr);
        return json(500, { error: "Failed to set role" });
      }
    }

    return json(200, { ok: true });
  } catch (e) {
    console.error("role-requests-admin: unhandled", e);
    return json(500, { error: e instanceof Error ? e.message : "Unknown error" });
  }
});
