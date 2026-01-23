import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type ActionCategory = "STOCK" | "CLIENT" | "MERCH";

type GeneratedAction = {
  category: ActionCategory;
  title: string;
  subtitle: string;
  reason: string;
  instruction: string;
  tags?: string[];
  revenue_impact?: number;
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
    if (!authHeader.startsWith("Bearer ")) {
      return json(401, { error: "Unauthorized" });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    // In Lovable Cloud runtime, the anon key is exposed as SUPABASE_ANON_KEY.
    // Keep a fallback for older configs.
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");

    if (!supabaseUrl || !anonKey) {
      console.error("generate-daily-actions: missing env", {
        hasUrl: Boolean(supabaseUrl),
        hasAnonKey: Boolean(anonKey),
      });
      return json(500, { error: "Backend misconfigured" });
    }

    const supabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims?.sub) {
      console.error("generate-daily-actions: invalid claims", claimsError);
      return json(401, { error: "Unauthorized" });
    }
    const userId = claimsData.claims.sub as string;

    // Pull recent history to personalize
    const { data: recentActions, error: recentError } = await supabase
      .from("actions")
      .select("category,title,subtitle,reason,instruction,status,tags,revenue_impact,completed_at,created_at,day,source")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (recentError) {
      console.error("generate-daily-actions: fetch recent actions failed", recentError);
      return json(500, { error: "Failed to load action history" });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return json(500, { error: "AI is not configured" });
    }

    const system =
      "Vous générez EXACTEMENT 3 actions concrètes pour un responsable de magasin, pour aujourd'hui. " +
      "N'utilisez que ces catégories: STOCK, CLIENT, MERCH. " +
      "Écrivez en français, ton professionnel. Titres courts, consignes claires et spécifiques. " +
      "Incluez une estimation réaliste de revenue_impact en euros.";

    const userPrompt =
      "À partir de cet historique récent (JSON), générez un nouveau 'Top 3' pour aujourd'hui qui complète ce qui a été fait et cible les manques. " +
      "Évitez de répéter les mêmes titres. Privilégiez des actions urgentes et à fort levier.\n\n" +
      JSON.stringify(recentActions ?? []);

    const body: any = {
      model: "google/gemini-3-flash-preview",
      messages: [
        { role: "system", content: system },
        { role: "user", content: userPrompt },
      ],
      tools: [
        {
          type: "function",
          function: {
            name: "create_daily_actions",
            description: "Return exactly 3 actions for today's Daily 3.",
            parameters: {
              type: "object",
              properties: {
                actions: {
                  type: "array",
                  minItems: 3,
                  maxItems: 3,
                  items: {
                    type: "object",
                    properties: {
                      category: { type: "string", enum: ["STOCK", "CLIENT", "MERCH"] },
                      title: { type: "string" },
                      subtitle: { type: "string" },
                      reason: { type: "string" },
                      instruction: { type: "string" },
                      tags: { type: "array", items: { type: "string" } },
                      revenue_impact: { type: "number" },
                    },
                    required: ["category", "title", "subtitle", "reason", "instruction"],
                    additionalProperties: false,
                  },
                },
              },
              required: ["actions"],
              additionalProperties: false,
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "create_daily_actions" } },
      temperature: 0.4,
    };

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!aiResp.ok) {
      const t = await aiResp.text();
      console.error("generate-daily-actions: AI error", aiResp.status, t);
      if (aiResp.status === 429) return json(429, { error: "AI rate limit exceeded" });
      if (aiResp.status === 402) return json(402, { error: "AI credits required" });
      return json(500, { error: "AI generation failed" });
    }

    const aiJson = await aiResp.json();
    const toolCall = aiJson?.choices?.[0]?.message?.tool_calls?.[0];
    const argsStr = toolCall?.function?.arguments as string | undefined;
    if (!argsStr) {
      console.error("generate-daily-actions: missing tool args", aiJson);
      return json(500, { error: "AI output invalid" });
    }

    let parsed: { actions: GeneratedAction[] };
    try {
      parsed = JSON.parse(argsStr);
    } catch (e) {
      console.error("generate-daily-actions: args JSON parse failed", e, argsStr);
      return json(500, { error: "AI output invalid" });
    }

    const actions = (parsed.actions ?? []).slice(0, 3);
    if (actions.length !== 3) {
      return json(500, { error: "AI did not return exactly 3 actions" });
    }

    // Replace today's pending actions
    const { error: deleteError } = await supabase
      .from("actions")
      .delete()
      .eq("user_id", userId)
      .eq("day", new Date().toISOString().slice(0, 10))
      .eq("status", "pending");

    if (deleteError) {
      console.error("generate-daily-actions: delete existing failed", deleteError);
      return json(500, { error: "Failed to replace today's actions" });
    }

    const toInsert = actions.map((a) => ({
      user_id: userId,
      day: new Date().toISOString().slice(0, 10),
      source: "ai",
      category: a.category,
      title: a.title,
      subtitle: a.subtitle,
      reason: a.reason,
      instruction: a.instruction,
      status: "pending",
      tags: a.tags ?? [],
      revenue_impact: a.revenue_impact ?? null,
    }));

    const { data: inserted, error: insertError } = await supabase
      .from("actions")
      .insert(toInsert)
      .select();

    if (insertError) {
      console.error("generate-daily-actions: insert failed", insertError);
      return json(500, { error: "Failed to save generated actions" });
    }

    return json(200, { actions: inserted });
  } catch (e) {
    console.error("generate-daily-actions: unhandled", e);
    return json(500, { error: e instanceof Error ? e.message : "Unknown error" });
  }
});
