 import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
 
 // Helper to send push notification
 async function sendPushNotification(
   supabaseUrl: string,
   serviceRoleKey: string,
   userId: string,
   title: string,
   message: string,
   type: string,
   actionId?: string
 ) {
   try {
     const response = await fetch(`${supabaseUrl}/functions/v1/send-push-notification`, {
       method: "POST",
       headers: {
         "Content-Type": "application/json",
         "Authorization": `Bearer ${serviceRoleKey}`,
       },
       body: JSON.stringify({
         user_id: userId,
         title,
         message,
         type,
         action_id: actionId,
         url: "/notifications",
       }),
     });
     const result = await response.json();
     console.log("Push notification result:", result);
   } catch (err) {
     console.error("Failed to send push notification:", err);
   }
 }

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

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
    const { type, title, message, action_id, target_user_id } = body;

    if (!type || !title || !message) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: type, title, message" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Allow specifying a target user (for manager notifications)
    // Otherwise, default to the authenticated user
    const notificationUserId = target_user_id || user.id;

    // Insert notification using service role (bypasses RLS)
    const { data, error } = await supabaseAdmin.from("notifications").insert({
      user_id: notificationUserId,
      type,
      title,
      message,
      action_id: action_id || null,
    }).select().single();

    if (error) {
      console.error("Failed to insert notification:", error);
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

     console.log(`Notification created: ${type} for user ${notificationUserId}`);
 
     // Also send push notification (fire and forget)
     sendPushNotification(
       supabaseUrl,
       serviceRoleKey,
       notificationUserId,
       title,
       message,
       type,
       action_id
     );

    return new Response(JSON.stringify({ success: true, notification: data }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("create-notification error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
