import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as webpush from "jsr:@negrel/webpush";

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
    // Cron-only endpoint: secret must be configured AND must match.
    const cronSecret = Deno.env.get("PUSH_CRON_SECRET");
    if (!cronSecret) return json(500, { error: "Cron secret not configured" });
    const provided = req.headers.get("x-cron-secret") || "";
    if (provided !== cronSecret) return json(401, { error: "Unauthorized" });

    const contactInformation = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com";
    // Guard against misconfigured subject (logs show invalid value).
    const safeContact =
      contactInformation.startsWith("mailto:") || contactInformation.startsWith("https://")
        ? contactInformation
        : "mailto:admin@example.com";

    const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
    const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
    if (!publicKey || !privateKey) return json(500, { error: "VAPID keys not configured" });

    // Keys are stored as JWK JSON strings in secrets.
    let publicJwk: JsonWebKey;
    let privateJwk: JsonWebKey;
    try {
      publicJwk = JSON.parse(publicKey);
      privateJwk = JSON.parse(privateKey);
    } catch (e) {
      console.error("push-worker: invalid VAPID key format (expected JWK JSON)", e);
      return json(500, { error: "VAPID keys invalid" });
    }

    const appServer = await webpush.ApplicationServer.new({
      contactInformation: safeContact,
      vapidKeys: await webpush.importVapidKeys({ publicKey: publicJwk, privateKey: privateJwk }),
    });

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

    const nowIso = new Date().toISOString();
    const { data: due, error: dueErr } = await supabase
      .from("push_outbox")
      .select(
        "id,user_id,notification_id,attempts,deliver_after,notifications:notification_id(id,title,message,priority,type)",
      )
      .is("delivered_at", null)
      .lte("deliver_after", nowIso)
      .order("deliver_after", { ascending: true })
      .limit(50);

    if (dueErr) {
      console.error("push-worker: fetch due failed", dueErr);
      return json(500, { error: "Failed to load due pushes" });
    }

    let sent = 0;
    let processed = 0;

    for (const item of due ?? []) {
      processed++;

      const { data: subs, error: subsErr } = await supabase
        .from("push_subscriptions")
        .select("id,endpoint,p256dh,auth,enabled")
        .eq("user_id", item.user_id)
        .eq("enabled", true);

      if (subsErr) {
        console.error("push-worker: subscriptions fetch failed", subsErr);
        await supabase
          .from("push_outbox")
          .update({ attempts: (item.attempts ?? 0) + 1, last_error: "subs_fetch_failed" })
          .eq("id", item.id);
        continue;
      }

      const notif = (item as any).notifications;
      const payload = {
        title: notif?.title ?? "Urgent stockout",
        body: notif?.message ?? "Action required.",
        url: "/notifications",
        notificationId: item.notification_id,
      };

      let anySuccess = false;
      let lastError: string | null = null;

      for (const s of subs ?? []) {
        const subscription = {
          endpoint: s.endpoint,
          keys: { p256dh: s.p256dh, auth: s.auth },
        };

        try {
          const subscriber = appServer.subscribe(subscription as any);
          await subscriber.pushTextMessage(JSON.stringify(payload), {});
          anySuccess = true;
          sent++;
        } catch (err) {
          const statusCode = (err as any)?.statusCode ?? (err as any)?.status;
          lastError = String((err as any)?.message || err);
          console.error("push-worker: send failed", { statusCode, lastError, err });

          // 410/404 => remove/disable stale subscription
          if (statusCode === 410 || statusCode === 404) {
            await supabase.from("push_subscriptions").update({ enabled: false }).eq("id", s.id);
          }
        }
      }

      // Mark delivered even if no subs exist (prevents infinite retries)
      await supabase
        .from("push_outbox")
        .update({
          delivered_at: anySuccess ? new Date().toISOString() : new Date().toISOString(),
          attempts: (item.attempts ?? 0) + 1,
          last_error: anySuccess ? null : (lastError ?? "no_subscriptions"),
        })
        .eq("id", item.id);
    }

    return json(200, { ok: true, processed, sent });
  } catch (e) {
    console.error("push-worker: unhandled", e);
    return json(500, { error: e instanceof Error ? e.message : "Unknown error" });
  }
});
