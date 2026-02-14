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

const bodySchema = z.object({
  targetUserId: z.string().uuid(),
  role: z.enum(["manager", "equipe"]),
});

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

    const { targetUserId, role } = parsed.data;
    if (targetUserId === requesterId) {
      // No self role changes through this endpoint.
      return json(400, { error: "Self role change not allowed" });
    }

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

    // 1) requester must already be a manager
    const { data: requesterRoleRow, error: requesterRoleErr } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", requesterId)
      .maybeSingle();
    if (requesterRoleErr) {
      console.error("assign-user-role: requester role fetch failed", requesterRoleErr);
      return json(500, { error: "Failed to verify requester" });
    }
    if (requesterRoleRow?.role !== "manager") {
      return json(403, { error: "Forbidden" });
    }

    // 2) requester can only manage roles for users in their own store (via profiles.store_id)
    const [requesterProfile, targetProfile] = await Promise.all([
      admin.from("profiles").select("store_id").eq("user_id", requesterId).maybeSingle(),
      admin.from("profiles").select("store_id").eq("user_id", targetUserId).maybeSingle(),
    ]);
    if (requesterProfile.error || targetProfile.error) {
      console.error("assign-user-role: profile fetch failed", requesterProfile.error, targetProfile.error);
      return json(500, { error: "Failed to verify team membership" });
    }
    const requesterStoreId = requesterProfile.data?.store_id;
    const targetStoreId = targetProfile.data?.store_id;
    if (!requesterStoreId || !targetStoreId || requesterStoreId !== targetStoreId) {
      return json(403, { error: "Forbidden" });
    }

    // 3) apply role
    const { error: upsertErr } = await admin
      .from("user_roles")
      .upsert({ user_id: targetUserId, role }, { onConflict: "user_id" });
    if (upsertErr) {
      console.error("assign-user-role: upsert failed", upsertErr);
      return json(500, { error: "Failed to set role" });
    }

    return json(200, { ok: true });
  } catch (e) {
    console.error("assign-user-role: unhandled", e);
    return json(500, { error: e instanceof Error ? e.message : "Unknown error" });
  }
});
