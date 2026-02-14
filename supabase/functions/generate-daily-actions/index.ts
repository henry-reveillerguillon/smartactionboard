import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type ActionCategory = "STOCK" | "CLIENT" | "MERCH";
type ActionPriority = "critical" | "important" | "normal";

interface ActionTemplate {
  category: ActionCategory;
  priority: ActionPriority;
  title: string;
  subtitle: string;
  reason: string;
  instruction: string;
  tags?: string[];
  revenue_impact?: number;
  estimated_minutes: number;
}

// ─── Templates prédéfinis ────────────────────────────────────────────

const STOCK_TEMPLATES: ActionTemplate[] = [
  {
    category: "STOCK",
    priority: "critical",
    title: "Réapprovisionner les jeans slim T38",
    subtitle: "Plus que 2 unités, top 5 des ventes cette semaine",
    reason: "Ce modèle est notre meilleure vente cette semaine avec 14 pièces vendues. Il ne reste que 2 unités en taille 38, la taille la plus demandée. Sans réassort, on risque de perdre des ventes dès demain.",
    instruction: "1. Vérifier le stock en réserve (allée B, étagère 3).\n2. S'il reste des unités, les sortir et les placer sur la table d'entrée.\n3. Sinon, lancer une demande de transfert depuis le magasin le plus proche via l'outil de gestion.",
    tags: ["Urgent", "Fort impact"],
    revenue_impact: 420,
    estimated_minutes: 10,
  },
  {
    category: "STOCK",
    priority: "critical",
    title: "Vérifier le stock des chemises blanches",
    subtitle: "Stock critique : il ne reste que 3 unités, vente moyenne de 2/jour",
    reason: "Au rythme actuel, vous serez en rupture dans 1,5 jour. Ce produit représente 1 200€ de CA mensuel.",
    instruction: "1. Vérifier si des unités sont disponibles en réserve.\n2. Passer une commande urgente au fournisseur (délai 24h).\n3. Envisager un produit de substitution si rupture imminente.",
    tags: ["Urgent", "Rupture"],
    revenue_impact: 300,
    estimated_minutes: 10,
  },
  {
    category: "STOCK",
    priority: "important",
    title: "Contrôler le stock accessoires été",
    subtitle: "Saison haute : anticiper les ruptures sur les lunettes de soleil",
    reason: "Les ventes d'accessoires été augmentent de 40% cette période. Les lunettes de soleil ont un taux de rotation élevé et représentent 800€ de CA hebdomadaire.",
    instruction: "1. Faire un inventaire rapide des références lunettes (vitrine + réserve).\n2. Identifier les 3 références les plus vendues avec stock < 5 unités.\n3. Passer commande fournisseur pour réassort sous 48h.",
    tags: ["Anticipation"],
    revenue_impact: 200,
    estimated_minutes: 15,
  },
  {
    category: "STOCK",
    priority: "critical",
    title: "Réassortir les baskets blanches T40-42",
    subtitle: "Rupture imminente sur les tailles les plus demandées",
    reason: "Les tailles 40 à 42 sont en rupture ou stock critique (1 paire restante). Ce modèle génère 650€ de CA hebdomadaire et les clients repartent sans achat faute de taille.",
    instruction: "1. Vérifier le stock réserve et arrière-boutique.\n2. Contacter le dépôt central pour transfert express.\n3. Mettre en avant les tailles disponibles en attendant le réassort.",
    tags: ["Urgent", "Fort impact"],
    revenue_impact: 350,
    estimated_minutes: 10,
  },
];

const CLIENT_TEMPLATES: ActionTemplate[] = [
  {
    category: "CLIENT",
    priority: "important",
    title: "Préparer la commande de Mme Martin",
    subtitle: "Retrait Click & Collect prévu à 10h, cliente fidèle",
    reason: "Mme Martin est une cliente fidèle (12 achats cette année). Son retrait est l'occasion de lui proposer un article complémentaire qui correspond à ses goûts habituels.",
    instruction: "1. Sortir sa commande (réf. CC-2847) et la vérifier.\n2. Préparer l'écharpe en laine réf. 45-X qui s'assortit à sa veste commandée.\n3. L'accueillir par son nom et lui présenter la suggestion.",
    tags: ["Fort impact"],
    revenue_impact: 85,
    estimated_minutes: 15,
  },
  {
    category: "CLIENT",
    priority: "important",
    title: "Relancer les clients inactifs depuis 30 jours",
    subtitle: "12 clients fidèles n'ont pas acheté depuis 1 mois",
    reason: "Ces 12 clients représentaient un panier moyen de 95€. Les relancer maintenant augmente de 35% les chances de retour en magasin.",
    instruction: "1. Consulter la liste des clients inactifs dans l'outil CRM.\n2. Sélectionner les 5 clients au plus fort historique d'achat.\n3. Leur envoyer un SMS personnalisé avec une offre de bienvenue.",
    tags: ["Fidélisation"],
    revenue_impact: 475,
    estimated_minutes: 20,
  },
  {
    category: "CLIENT",
    priority: "critical",
    title: "Accueillir le groupe de touristes prévu à 14h",
    subtitle: "Groupe de 8 personnes signalé par le guide partenaire",
    reason: "Les groupes touristiques dépensent en moyenne 120€/personne. Un accueil soigné génère des avis positifs et du bouche-à-oreille.",
    instruction: "1. Préparer la zone d'accueil et vérifier la disponibilité de l'équipe.\n2. Briefer l'équipe sur les produits phares et promotions en cours.\n3. Prévoir des sacs cadeaux et cartes de visite du magasin.",
    tags: ["Opportunité"],
    revenue_impact: 960,
    estimated_minutes: 15,
  },
  {
    category: "CLIENT",
    priority: "normal",
    title: "Traiter les 3 retours en attente",
    subtitle: "Retours non traités depuis 2 jours, risque d'insatisfaction",
    reason: "Les retours non traités dégradent l'expérience client et bloquent du stock qui pourrait être remis en rayon. 2 clients ont déjà relancé.",
    instruction: "1. Récupérer les 3 colis retour en réserve.\n2. Vérifier l'état des articles et procéder aux remboursements.\n3. Remettre en rayon les articles en bon état.",
    tags: ["Urgent"],
    revenue_impact: 0,
    estimated_minutes: 20,
  },
];

const MERCH_TEMPLATES: ActionTemplate[] = [
  {
    category: "MERCH",
    priority: "normal",
    title: "Réorganiser le rayon Bain",
    subtitle: "Ventes en baisse de 15% par rapport à la semaine dernière",
    reason: "Le rayon Bain a perdu 15% de chiffre d'affaires en une semaine. En vérifiant sur place, on constate que des étiquettes prix manquent et que la tête de gondole est désordonnée.",
    instruction: "1. Remettre en place toutes les étiquettes prix manquantes.\n2. Réorganiser la tête de gondole avec les 3 produits les plus vendus.\n3. Vérifier que chaque produit est accessible et bien éclairé.",
    tags: ["Visibilité"],
    revenue_impact: 180,
    estimated_minutes: 20,
  },
  {
    category: "MERCH",
    priority: "important",
    title: "Déplacer le polo premium en zone chaude",
    subtitle: "Marge de 62% mais seulement 4 ventes/semaine en zone froide",
    reason: "Ce produit premium est actuellement placé en fond de magasin, une zone à faible visibilité. En le déplaçant vers l'entrée, vous pourriez multiplier les ventes par 3 et générer 540€ de CA supplémentaire/mois. Impact marge : +335€/mois.",
    instruction: "1. Identifier 2-3 produits en zone d'entrée avec une marge < 62%.\n2. Déplacer le polo premium vers la zone d'entrée (prévoir 10 min).\n3. Repositionner les produits moins rentables en zone secondaire.\n4. Observer l'évolution des ventes sur 7 jours.",
    tags: ["Opportunité", "Marge"],
    revenue_impact: 540,
    estimated_minutes: 15,
  },
  {
    category: "MERCH",
    priority: "normal",
    title: "Mettre à jour la vitrine avec la nouvelle collection",
    subtitle: "La vitrine actuelle date de 3 semaines, les nouveautés ne sont pas visibles",
    reason: "La vitrine est le premier point de contact. Les magasins qui renouvellent leur vitrine toutes les 2 semaines voient une augmentation de 20% du trafic entrant.",
    instruction: "1. Sélectionner 3 pièces fortes de la nouvelle collection.\n2. Retirer les mannequins actuels et habiller avec les nouvelles tenues.\n3. Ajouter les étiquettes prix et le panneau collection.\n4. Prendre une photo pour le compte Instagram du magasin.",
    tags: ["Visibilité"],
    revenue_impact: 300,
    estimated_minutes: 30,
  },
  {
    category: "MERCH",
    priority: "critical",
    title: "Installer le présentoir promo soldes",
    subtitle: "Soldes J-2, le présentoir n'est pas encore en place",
    reason: "Le présentoir promotionnel en entrée de magasin augmente les ventes soldées de 25% en moyenne. Il doit être prêt avant l'ouverture du jour J.",
    instruction: "1. Récupérer le mobilier promotionnel en réserve.\n2. Installer le présentoir à droite de l'entrée principale.\n3. Disposer les 10 articles les plus remisés avec étiquettes visibles.\n4. Poser l'affichage « Jusqu'à -50% » fourni par le siège.",
    tags: ["Urgent", "Promo"],
    revenue_impact: 400,
    estimated_minutes: 25,
  },
];

const ALL_TEMPLATES: Record<ActionCategory, ActionTemplate[]> = {
  STOCK: STOCK_TEMPLATES,
  CLIENT: CLIENT_TEMPLATES,
  MERCH: MERCH_TEMPLATES,
};

// ─── Helpers ─────────────────────────────────────────────────────────

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickTemplates(
  recentTitles: Set<string>,
): ActionTemplate[] {
  // Pick 1 from each category, avoiding recent titles
  const picked: ActionTemplate[] = [];
  const categories: ActionCategory[] = shuffleArray(["STOCK", "CLIENT", "MERCH"] as ActionCategory[]);

  for (const cat of categories) {
    const pool = ALL_TEMPLATES[cat];
    // Prefer templates not recently used
    const fresh = pool.filter((t) => !recentTitles.has(t.title));
    const source = fresh.length > 0 ? fresh : pool;
    const idx = Math.floor(Math.random() * source.length);
    picked.push(source[idx]);
  }

  return picked;
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// ─── Handler ─────────────────────────────────────────────────────────

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) {
      return json(401, { error: "Unauthorized" });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");

    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      console.error("generate-daily-actions: missing env");
      return json(500, { error: "Backend misconfigured" });
    }

    // Auth client to verify user identity
    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    // Admin client to bypass RLS for system-generated inserts
    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims?.sub) {
      console.error("generate-daily-actions: invalid claims", claimsError);
      return json(401, { error: "Unauthorized" });
    }
    const userId = claimsData.claims.sub as string;

    // Fetch recent titles to avoid repetition
    const { data: recentActions } = await supabase
      .from("actions")
      .select("title")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20);

    const recentTitles = new Set((recentActions ?? []).map((a: any) => a.title));

    // Pick 3 templates (1 per category)
    const templates = pickTemplates(recentTitles);

    const today = new Date().toISOString().slice(0, 10);

    // Delete today's pending actions
    const { error: deleteError } = await supabase
      .from("actions")
      .delete()
      .eq("user_id", userId)
      .eq("day", today)
      .eq("status", "pending");

    if (deleteError) {
      console.error("generate-daily-actions: delete existing failed", deleteError);
      return json(500, { error: "Failed to replace today's actions" });
    }

    const toInsert = templates.map((t) => ({
      user_id: userId,
      day: today,
      source: "template",
      category: t.category,
      priority: t.priority,
      title: t.title,
      subtitle: t.subtitle,
      reason: t.reason,
      instruction: t.instruction,
      status: "pending",
      tags: t.tags ?? [],
      revenue_impact: t.revenue_impact ?? null,
      estimated_minutes: t.estimated_minutes,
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
