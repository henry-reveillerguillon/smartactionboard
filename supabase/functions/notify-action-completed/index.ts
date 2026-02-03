import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

/**
 * Called when an action is marked as completed.
 * If the action is delegated (scope = 'team'), notify the manager.
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    // Get the user from the JWT
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const { action_id } = body;

    if (!action_id) {
      return new Response(JSON.stringify({ error: "Missing action_id" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch the action
    const { data: action, error: actionError } = await supabaseAdmin
      .from("actions")
      .select("*")
      .eq("id", action_id)
      .single();

    if (actionError || !action) {
      console.error("Action not found:", actionError);
      return new Response(JSON.stringify({ error: "Action not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Only notify if this is a delegated action (team scope) and has a manager
    if (action.scope !== "team" || !action.manager_user_id) {
      console.log("Not a delegated action, skipping notification");
      return new Response(JSON.stringify({ success: true, skipped: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Don't notify if the manager completed their own action
    if (action.manager_user_id === user.id) {
      console.log("Manager completed their own action, skipping notification");
      return new Response(JSON.stringify({ success: true, skipped: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check manager's notification preferences
    const { data: managerPrefs } = await supabaseAdmin
      .from("user_preferences")
      .select("notify_action_completed")
      .eq("user_id", action.manager_user_id)
      .maybeSingle();

    // If manager has disabled action completion notifications, skip
    if (managerPrefs?.notify_action_completed === false) {
      console.log("Manager has disabled action completion notifications");
      return new Response(JSON.stringify({ success: true, skipped: true, reason: "preference_disabled" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get the user's display name
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("first_name, last_name, display_name")
      .eq("user_id", user.id)
      .single();

    const memberName =
      [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
      profile?.display_name ||
      "Un membre";

    // Create notification for the manager
    const { error: notifError } = await supabaseAdmin.from("notifications").insert({
      user_id: action.manager_user_id,
      type: "action_completed",
      title: "✅ Action terminée",
      message: `${memberName} a terminé : "${action.title}"`,
      action_id: action.id,
    });

    if (notifError) {
      console.error("Failed to create notification:", notifError);
      return new Response(JSON.stringify({ error: notifError.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log(`Manager ${action.manager_user_id} notified about action completion by ${user.id}`);

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("notify-action-completed error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
