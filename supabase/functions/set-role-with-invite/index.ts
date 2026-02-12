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
  role: z.enum(["manager", "equipe", "siege"]),
  inviteCode: z.string().trim().min(1).max(80).optional(),
});

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) return json(401, { error: "Unauthorized" });

    const raw = await req.json().catch(() => null);
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) return json(400, { error: "Invalid payload" });

    const { role, inviteCode } = parsed.data;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const managerInvite = (Deno.env.get("MANAGER_INVITE_CODE") ?? "").trim();

    // Validate JWT and get user id.
    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims?.sub) return json(401, { error: "Unauthorized" });
    const userId = claimsData.claims.sub as string;

    if (role === "manager" || role === "siege") {
      if (!managerInvite) {
        console.error("set-role-with-invite: MANAGER_INVITE_CODE missing");
        return json(500, { error: "Server not configured" });
      }
      const normalized = (inviteCode ?? "").trim();
      if (!normalized || normalized !== managerInvite) {
        return json(403, { error: "Invalid invite code" });
      }
    }

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const { error: upsertErr } = await admin
      .from("user_roles")
      .upsert({ user_id: userId, role }, { onConflict: "user_id" });
    if (upsertErr) {
      console.error("set-role-with-invite: upsert failed", upsertErr);
      return json(500, { error: "Failed to set role" });
    }

    return json(200, { ok: true, role });
  } catch (e) {
    console.error("set-role-with-invite: unhandled", e);
    return json(500, { error: e instanceof Error ? e.message : "Unknown error" });
  }
});
