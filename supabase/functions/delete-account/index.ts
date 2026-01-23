import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) return json(401, { error: "Unauthorized" });

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims?.sub) {
      console.error("delete-account: invalid token", claimsError);
      return json(401, { error: "Unauthorized" });
    }

    const userId = claimsData.claims.sub as string;
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

    console.log("delete-account: start", { userId });

    // Best-effort cleanup (tables without foreign keys).
    const deletions: Array<Promise<any>> = [
      (async () => await admin.from("actions").delete().eq("user_id", userId))(),
      (async () => await admin.from("notifications").delete().eq("user_id", userId))(),
      (async () => await admin.from("push_outbox").delete().eq("user_id", userId))(),
      (async () => await admin.from("push_subscriptions").delete().eq("user_id", userId))(),
      (async () => await admin.from("role_requests").delete().eq("user_id", userId))(),
      (async () =>
        await admin
          .from("store_memberships")
          .delete()
          .or(`member_user_id.eq.${userId},manager_user_id.eq.${userId}`))(),
      (async () => await admin.from("user_roles").delete().eq("user_id", userId))(),
      (async () => await admin.from("user_preferences").delete().eq("user_id", userId))(),
      (async () => await admin.from("user_directory").delete().eq("user_id", userId))(),
      (async () => await admin.from("profiles").delete().eq("user_id", userId))(),
    ];

    const results = await Promise.allSettled(deletions);
    for (const r of results) {
      if (r.status === "rejected") {
        console.error("delete-account: data deletion failed", r.reason);
      } else if ((r.value as any)?.error) {
        console.error("delete-account: data deletion error", (r.value as any).error);
      }
    }

    const { error: delUserError } = await admin.auth.admin.deleteUser(userId);
    if (delUserError) {
      console.error("delete-account: delete user failed", delUserError);
      return json(500, { error: "Failed to delete user" });
    }

    console.log("delete-account: success", { userId });
    return json(200, { ok: true });
  } catch (e) {
    console.error("delete-account: unexpected error", e);
    return json(500, { error: "Unexpected error" });
  }
});
