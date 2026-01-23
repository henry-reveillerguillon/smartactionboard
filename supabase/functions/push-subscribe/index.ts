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

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(2048),
  keys: z.object({
    // Web Push keys are base64url in practice; accept common variants.
    p256dh: z.string().min(20).max(512),
    auth: z.string().min(5).max(256),
  }),
});

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) return json(401, { error: "Unauthorized" });

    const rawBody = await req.json().catch(() => null);
    const parsedBody = subscriptionSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return json(400, { error: "Invalid subscription payload" });
    }

    const { endpoint, keys } = parsedBody.data;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // 1) Verify user token (no DB access needed)
    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims?.sub) return json(401, { error: "Unauthorized" });
    const userId = claimsData.claims.sub as string;

    // 2) Write subscription with service role so credentials are server-only
    const adminClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const { error } = await adminClient
      .from("push_subscriptions")
      .upsert(
        {
          user_id: userId,
          endpoint,
          p256dh: keys.p256dh,
          auth: keys.auth,
          enabled: true,
        },
        { onConflict: "user_id,endpoint" },
      );

    if (error) {
      console.error("push-subscribe: upsert failed", error);
      return json(500, { error: "Failed to save subscription" });
    }

    return json(200, { ok: true });
  } catch (e) {
    console.error("push-subscribe: unhandled", e);
    return json(500, { error: e instanceof Error ? e.message : "Unknown error" });
  }
});
