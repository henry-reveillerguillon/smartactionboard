import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

/**
 * Checks for performance anomalies and creates alerts.
 * Can be called manually or via a cron job.
 * 
 * Detects:
 * 1. Low completion rate (< 30% by midday or < 50% by end of day)
 * 2. High-impact actions that are still pending late in the day
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    // Optional: verify caller is authorized (cron secret or authenticated user)
    const authHeader = req.headers.get("Authorization");
    const cronSecret = Deno.env.get("PUSH_CRON_SECRET");
    
    let targetUserId: string | null = null;

    if (authHeader) {
      const token = authHeader.replace("Bearer ", "");
      
      // Check if it's a cron call with secret
      if (cronSecret && token === cronSecret) {
        // Cron call - process all users
        targetUserId = null;
      } else {
        // User call - only check for this user
        const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
        if (error || !user) {
          return new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        targetUserId = user.id;
      }
    }

    const todayKey = new Date().toISOString().slice(0, 10);
    const now = new Date();
    const currentHour = now.getHours();

    // Define thresholds based on time of day
    const isAfternoon = currentHour >= 14;
    const isEvening = currentHour >= 18;
    const completionThreshold = isEvening ? 0.5 : isAfternoon ? 0.3 : 0.2;

    // Build query for today's actions
    let actionsQuery = supabaseAdmin
      .from("actions")
      .select("*")
      .eq("day", todayKey);

    if (targetUserId) {
      actionsQuery = actionsQuery.eq("user_id", targetUserId);
    }

    const { data: actions, error: actionsError } = await actionsQuery;

    if (actionsError) {
      console.error("Failed to fetch actions:", actionsError);
      return new Response(JSON.stringify({ error: actionsError.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!actions || actions.length === 0) {
      console.log("No actions found for today");
      return new Response(JSON.stringify({ success: true, alerts: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Group actions by user
    const actionsByUser = new Map<string, typeof actions>();
    for (const action of actions) {
      const userId = action.user_id;
      if (!actionsByUser.has(userId)) {
        actionsByUser.set(userId, []);
      }
      actionsByUser.get(userId)!.push(action);
    }

    let alertsCreated = 0;

    for (const [userId, userActions] of actionsByUser) {
      const total = userActions.length;
      const completed = userActions.filter((a) => a.status === "done").length;
      const completionRate = total > 0 ? completed / total : 1;

      // Check user's notification preferences
      const { data: userPrefs } = await supabaseAdmin
        .from("user_preferences")
        .select("notify_performance_alerts")
        .eq("user_id", userId)
        .maybeSingle();

      // If user has disabled performance alerts, skip
      if (userPrefs?.notify_performance_alerts === false) {
        console.log(`User ${userId} has disabled performance alerts, skipping`);
        continue;
      }

      // Check for existing alert today to avoid spam
      const { data: existingAlerts } = await supabaseAdmin
        .from("notifications")
        .select("id")
        .eq("user_id", userId)
        .eq("type", "performance_alert")
        .gte("created_at", todayKey)
        .limit(1);

      const hasAlertToday = (existingAlerts?.length ?? 0) > 0;

      // Alert 1: Low completion rate
      if (!hasAlertToday && completionRate < completionThreshold && isAfternoon) {
        const pct = Math.round(completionRate * 100);
        const remaining = total - completed;

        await supabaseAdmin.from("notifications").insert({
          user_id: userId,
          type: "performance_alert",
          title: "⚠️ Progression en retard",
          message: `Seulement ${pct}% de tes actions sont terminées. Il reste ${remaining} tâche${remaining > 1 ? "s" : ""} à compléter.`,
        });
        alertsCreated++;
        console.log(`Performance alert sent to ${userId}: ${pct}% completion`);
      }

      // Alert 2: High-impact pending actions in the evening
      if (isEvening) {
        const highImpactPending = userActions.filter(
          (a) => a.status === "pending" && (a.revenue_impact ?? 0) >= 50
        );

        for (const action of highImpactPending) {
          // Check if we already alerted about this specific action
          const { data: actionAlerts } = await supabaseAdmin
            .from("notifications")
            .select("id")
            .eq("user_id", userId)
            .eq("action_id", action.id)
            .eq("type", "performance_alert")
            .limit(1);

          if ((actionAlerts?.length ?? 0) === 0) {
            await supabaseAdmin.from("notifications").insert({
              user_id: userId,
              type: "performance_alert",
              title: "🔴 Action prioritaire en attente",
              message: `"${action.title}" avec un impact de +${action.revenue_impact}€ n'est pas encore terminée.`,
              action_id: action.id,
            });
            alertsCreated++;
            console.log(`High-impact alert sent to ${userId} for action ${action.id}`);
          }
        }
      }
    }

    console.log(`Performance check complete: ${alertsCreated} alerts created`);

    return new Response(
      JSON.stringify({ success: true, alerts: alertsCreated }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("check-performance-alerts error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
