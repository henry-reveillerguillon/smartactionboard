import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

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

const generatedSchema = z.object({
  actions: z
    .array(
      z.object({
        category: z.enum(["STOCK", "CLIENT", "MERCH"]),
        title: z.string().trim().min(1).max(60),
        subtitle: z.string().trim().min(1).max(100),
        reason: z.string().trim().min(1).max(300),
        instruction: z.string().trim().min(1).max(500),
        tags: z.array(z.string().trim().min(1).max(24)).max(8).optional(),
        revenue_impact: z.number().finite().optional(),
        estimated_minutes: z.number().int().min(5).max(60).optional(),
      }),
    )
    .length(3),
});

function truncateText(input: unknown, max: number) {
  if (typeof input !== "string") return "";
  const t = input.trim();
  return t.length > max ? t.slice(0, max) : t;
}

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
      "Tu es un assistant pour responsables de magasin de prêt-à-porter. Tu génères EXACTEMENT 3 tâches concrètes pour la journée.\n\n" +
      "RÈGLES DE RÉDACTION STRICTES :\n" +
      "- **title** : verbe d'action + objet précis, max 8 mots. Ex : « Réapprovisionner les jeans slim taille 38 »\n" +
      "- **subtitle** : contexte factuel en une phrase courte. Ex : « Plus que 2 unités en stock, top vente cette semaine »\n" +
      "- **reason** (Pourquoi ?) : explication simple du problème ou de l'opportunité en 1-2 phrases. Utilise des données chiffrées si disponibles. Pas de jargon marketing.\n" +
      "- **instruction** (Que faire ?) : étapes numérotées (1, 2, 3…), concrètes et réalisables en moins de 30 min. Précise les quantités, les emplacements, les personnes à contacter si pertinent.\n\n" +
      "LANGUE : français courant, phrases courtes, pas de sigles non expliqués (IV, CA…), pas de termes techniques inutiles.\n" +
      "CATÉGORIES : STOCK, CLIENT, MERCH uniquement.\n" +
      "revenue_impact : estimation réaliste en euros du gain potentiel.\n" +
      "estimated_minutes : durée estimée de la tâche en minutes (entre 5 et 30).";

    const userPrompt =
      "Voici l'historique récent des actions (JSON). Génère 3 nouvelles tâches du jour qui :\n" +
      "- Complètent ce qui a été fait et ciblent les manques\n" +
      "- Ne répètent PAS les mêmes titres ou sujets\n" +
      "- Sont compréhensibles par n'importe quel vendeur sans formation spéciale\n" +
      "- Donnent des instructions pas-à-pas actionnables\n\n" +
      JSON.stringify(
        (recentActions ?? []).map((a: any) => ({
          category: a.category,
          title: truncateText(a.title, 60),
          subtitle: truncateText(a.subtitle, 100),
          status: a.status,
          source: a.source,
          day: a.day,
          completed_at: a.completed_at,
          revenue_impact: typeof a.revenue_impact === "number" ? a.revenue_impact : null,
        })),
      );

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
            description: "Return exactly 3 tasks for today (tâches du jour).",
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
                      title: { type: "string", description: "Verbe d'action + objet précis, max 8 mots" },
                      subtitle: { type: "string", description: "Contexte factuel en une phrase courte" },
                      reason: { type: "string", description: "Pourquoi cette tâche est importante, en 1-2 phrases simples avec des chiffres" },
                      instruction: { type: "string", description: "Étapes numérotées (1, 2, 3…) concrètes et réalisables en moins de 30 min" },
                      tags: { type: "array", items: { type: "string" } },
                      revenue_impact: { type: "number", description: "Gain potentiel estimé en euros" },
                      estimated_minutes: { type: "integer", description: "Durée estimée en minutes (5-30)" },
                    },
                    required: ["category", "title", "subtitle", "reason", "instruction", "estimated_minutes"],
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

    let parsed: unknown;
    try {
      parsed = JSON.parse(argsStr);
    } catch (e) {
      console.error("generate-daily-actions: args JSON parse failed", e, argsStr);
      return json(500, { error: "AI output invalid" });
    }

    const validated = generatedSchema.safeParse(parsed);
    if (!validated.success) {
      console.error("generate-daily-actions: output schema invalid", validated.error);
      return json(500, { error: "AI output invalid" });
    }

    const actions: GeneratedAction[] = validated.data.actions;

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
      title: truncateText(a.title, 60),
      subtitle: truncateText(a.subtitle, 100),
      reason: truncateText(a.reason, 300),
      instruction: truncateText(a.instruction, 500),
      status: "pending",
      tags: (a.tags ?? []).slice(0, 8).map((t) => truncateText(t, 24)),
      revenue_impact: typeof a.revenue_impact === "number" && Number.isFinite(a.revenue_impact) ? a.revenue_impact : null,
      estimated_minutes: typeof a.estimated_minutes === "number" && Number.isFinite(a.estimated_minutes) ? a.estimated_minutes : null,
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
