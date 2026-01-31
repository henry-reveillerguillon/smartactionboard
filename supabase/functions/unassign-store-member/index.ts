// Lovable Cloud backend function: unassign a member from the manager's store.
// Security: requires a valid user JWT and checks the caller is a manager.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

type Payload = {
  targetUserId?: string;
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
  if (!targetUserId) {
    return new Response(JSON.stringify({ error: "targetUserId is required" }), {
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

  // Get manager store_id
  const { data: managerStoreId, error: managerStoreError } = await serviceClient
    .rpc("get_user_store_id", { _user_id: callerId });
  if (managerStoreError) {
    return new Response(JSON.stringify({ error: managerStoreError.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Read target current store_id
  const { data: targetProfile, error: targetProfileError } = await serviceClient
    .from("profiles")
    .select("user_id,store_id")
    .eq("user_id", targetUserId)
    .maybeSingle();

  if (targetProfileError) {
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

  // Allow unassign if:
  // - target is currently in manager's store
  // - OR target is already unassigned (idempotent)
  const targetStoreId = targetProfile.store_id as string | null;
  const managerStore = (managerStoreId as string | null) ?? null;

  if (targetStoreId !== null && managerStore !== null && targetStoreId !== managerStore) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const { error: updateError } = await serviceClient
    .from("profiles")
    .update({ store_id: null })
    .eq("user_id", targetUserId);

  if (updateError) {
    return new Response(JSON.stringify({ error: updateError.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
