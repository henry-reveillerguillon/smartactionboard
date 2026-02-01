// Lovable Cloud backend function: assign a user to a store.
// Security: requires a valid user JWT and checks the caller is a manager.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

type Payload = {
  targetUserId?: string;
  storeId?: string;
};

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: "Server misconfigured" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // User-scoped client (to authenticate the caller)
  const authHeader = req.headers.get("Authorization") ?? "";
  const userClient = createClient(supabaseUrl, serviceRoleKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });

  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData?.user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const callerId = authData.user.id;

  let payload: Payload = {};
  try {
    payload = (await req.json()) as Payload;
  } catch {
    // ignore
  }

  const targetUserId = (payload.targetUserId ?? "").trim();
  const storeId = (payload.storeId ?? "").trim();

  if (!targetUserId) {
    return new Response(JSON.stringify({ error: "targetUserId is required" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (!storeId) {
    return new Response(JSON.stringify({ error: "storeId is required" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Service client (bypass RLS) — we still enforce our own access checks.
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  // Verify caller is manager
  const { data: isManager, error: isManagerError } = await serviceClient
    .rpc("is_manager", { _user_id: callerId });
  if (isManagerError) {
    console.error("is_manager check failed", isManagerError);
    return new Response(JSON.stringify({ error: isManagerError.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  if (!isManager) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Get manager's store_id
  const { data: managerStoreId, error: managerStoreError } = await serviceClient
    .rpc("get_user_store_id", { _user_id: callerId });
  if (managerStoreError) {
    console.error("get_user_store_id failed", managerStoreError);
    return new Response(JSON.stringify({ error: managerStoreError.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Manager can only assign to their own store
  if (managerStoreId !== storeId) {
    return new Response(JSON.stringify({ error: "Forbidden: can only assign to your own store" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Check target user exists and has no store assigned
  const { data: targetProfile, error: targetProfileError } = await serviceClient
    .from("profiles")
    .select("user_id, store_id")
    .eq("user_id", targetUserId)
    .maybeSingle();

  if (targetProfileError) {
    console.error("Failed to fetch target profile", targetProfileError);
    return new Response(JSON.stringify({ error: targetProfileError.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (!targetProfile) {
    return new Response(JSON.stringify({ error: "Target user not found" }), {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Only allow assigning users who have no store
  if (targetProfile.store_id !== null) {
    return new Response(JSON.stringify({ error: "User already assigned to a store" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Perform the assignment
  const { error: updateError } = await serviceClient
    .from("profiles")
    .update({ store_id: storeId })
    .eq("user_id", targetUserId);

  if (updateError) {
    console.error("Failed to assign user to store", updateError);
    return new Response(JSON.stringify({ error: updateError.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  console.log(`User ${targetUserId} assigned to store ${storeId} by manager ${callerId}`);

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
