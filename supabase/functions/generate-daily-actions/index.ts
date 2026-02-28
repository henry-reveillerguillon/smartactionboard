import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { getCorsHeaders } from "../_shared/cors.ts";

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
  yoy_comparison?: string;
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
    yoy_comparison: "+12 % de ventes jeans vs même semaine N-1",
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
    yoy_comparison: "+18 % de demandes chemises blanches vs même période N-1",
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
    yoy_comparison: "+40 % de ventes accessoires été vs même mois N-1",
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
    yoy_comparison: "+22 % de ventes baskets vs même semaine N-1",
  },
  {
    category: "STOCK",
    priority: "important",
    title: "Inventaire flash rayon pulls",
    subtitle: "Écart de 8 unités entre stock théorique et physique",
    reason: "L'écart détecté représente potentiellement 320€ de perte sèche. Un inventaire rapide permettra d'identifier la source (vol, erreur de saisie, casse).",
    instruction: "1. Imprimer la liste du stock théorique du rayon pulls.\n2. Compter physiquement chaque référence.\n3. Signaler les écarts > 2 unités au responsable régional.",
    tags: ["Contrôle"],
    revenue_impact: 320,
    estimated_minutes: 25,
    yoy_comparison: "-5 % de marge pulls vs même trimestre N-1",
  },
  {
    category: "STOCK",
    priority: "normal",
    title: "Ranger et étiqueter la livraison du jour",
    subtitle: "15 cartons reçus ce matin, non traités",
    reason: "Les cartons non traités bloquent l'accès à la réserve et retardent la mise en rayon. Les nouveautés doivent être visibles rapidement pour capter les ventes.",
    instruction: "1. Ouvrir et vérifier chaque carton avec le bon de livraison.\n2. Signaler les écarts éventuels.\n3. Étiqueter les articles et les répartir par rayon.\n4. Mettre en rayon les références prioritaires.",
    tags: ["Opérationnel"],
    revenue_impact: 150,
    estimated_minutes: 30,
  },
  {
    category: "STOCK",
    priority: "important",
    title: "Retirer les invendus de plus de 90 jours",
    subtitle: "12 références stagnantes occupent de l'espace en rayon",
    reason: "Ces articles immobilisent du linéaire qui pourrait accueillir des produits à forte rotation. Leur déplacement en zone démarque libérera de l'espace pour les nouveautés.",
    instruction: "1. Identifier les 12 références avec 0 vente sur 90 jours.\n2. Retirer du rayon et placer en zone démarque/soldes.\n3. Remonter la liste au siège pour décision (retour fournisseur ou déstockage).",
    tags: ["Optimisation"],
    revenue_impact: 0,
    estimated_minutes: 20,
    yoy_comparison: "-3 % de rotation stock vs même période N-1",
  },
  {
    category: "STOCK",
    priority: "critical",
    title: "Commander les sacs à main best-seller",
    subtitle: "Rupture totale sur la réf. SM-421, 3 demandes clients hier",
    reason: "Cette référence génère 280€ de marge par semaine. Chaque jour sans stock = 40€ de marge perdue et des clients déçus qui iront chez le concurrent.",
    instruction: "1. Vérifier la disponibilité fournisseur sur le portail B2B.\n2. Passer commande express (livraison 24-48h).\n3. Proposer en attendant la réf. SM-419 comme alternative aux clients.",
    tags: ["Urgent", "Rupture"],
    revenue_impact: 280,
    estimated_minutes: 10,
    yoy_comparison: "+25 % de ventes sacs à main vs même mois N-1",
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
    yoy_comparison: "+15 % de commandes Click & Collect vs même mois N-1",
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
    yoy_comparison: "-8 % de clients actifs vs même période N-1",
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
    yoy_comparison: "+30 % de trafic touristique vs même semaine N-1",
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
  {
    category: "CLIENT",
    priority: "important",
    title: "Appeler M. Dupont pour sa commande spéciale",
    subtitle: "Commande personnalisée arrivée, client en attente depuis 10 jours",
    reason: "M. Dupont a passé une commande spéciale de 350€. Le délai annoncé était 7 jours, nous avons 3 jours de retard. Un appel proactif évitera une réclamation.",
    instruction: "1. Vérifier que la commande est complète et conforme.\n2. Appeler le client pour l'informer de la disponibilité.\n3. Proposer un créneau de retrait ou une livraison à domicile.",
    tags: ["Satisfaction"],
    revenue_impact: 350,
    estimated_minutes: 10,
    yoy_comparison: "+10 % de commandes spéciales vs même trimestre N-1",
  },
  {
    category: "CLIENT",
    priority: "normal",
    title: "Répondre aux 5 avis Google récents",
    subtitle: "3 avis positifs et 2 négatifs non répondus depuis 4 jours",
    reason: "Les magasins qui répondent à plus de 80% de leurs avis voient une augmentation de 12% du trafic via Google Maps. Les 2 avis négatifs risquent de décourager les prospects.",
    instruction: "1. Lire chaque avis et préparer une réponse personnalisée.\n2. Remercier les avis positifs en mentionnant un détail spécifique.\n3. Répondre aux avis négatifs avec empathie et proposer une solution concrète.\n4. Inviter les clients satisfaits à revenir.",
    tags: ["E-réputation"],
    revenue_impact: 0,
    estimated_minutes: 15,
  },
  {
    category: "CLIENT",
    priority: "critical",
    title: "Gérer la réclamation urgente de Mme Leblanc",
    subtitle: "Article défectueux reçu hier, cliente mécontente sur les réseaux",
    reason: "Mme Leblanc a posté un avis négatif visible par 2 000 abonnés. Une résolution rapide peut transformer cette situation en témoignage positif.",
    instruction: "1. Appeler la cliente immédiatement pour s'excuser.\n2. Proposer un échange ou remboursement + geste commercial (carte cadeau 20€).\n3. Organiser le retour de l'article défectueux.\n4. Faire un suivi 48h après pour s'assurer de sa satisfaction.",
    tags: ["Urgent", "Satisfaction"],
    revenue_impact: 0,
    estimated_minutes: 15,
    yoy_comparison: "+5 % de réclamations vs même mois N-1",
  },
  {
    category: "CLIENT",
    priority: "important",
    title: "Organiser l'atelier styling de samedi",
    subtitle: "8 inscriptions confirmées, 4 places restantes",
    reason: "Les ateliers génèrent un panier moyen de 145€ par participant et fidélisent la clientèle. C'est aussi l'occasion de présenter la nouvelle collection.",
    instruction: "1. Confirmer les inscriptions par SMS/email.\n2. Préparer les tenues à présenter (5 looks complets).\n3. Installer l'espace atelier (miroirs, portants, assises).\n4. Publier un rappel sur les réseaux sociaux du magasin.",
    tags: ["Événement", "Fort impact"],
    revenue_impact: 580,
    estimated_minutes: 25,
    yoy_comparison: "+20 % de participation ateliers vs même saison N-1",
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
    yoy_comparison: "-15 % de CA rayon Bain vs même semaine N-1",
  },
  {
    category: "MERCH",
    priority: "important",
    title: "Déplacer le polo premium en zone chaude",
    subtitle: "Marge de 62% mais seulement 4 ventes/semaine en zone froide",
    reason: "Ce produit premium est actuellement placé en fond de magasin, une zone à faible visibilité. En le déplaçant vers l'entrée, vous pourriez multiplier les ventes par 3.",
    instruction: "1. Identifier 2-3 produits en zone d'entrée avec une marge < 62%.\n2. Déplacer le polo premium vers la zone d'entrée.\n3. Repositionner les produits moins rentables en zone secondaire.\n4. Observer l'évolution des ventes sur 7 jours.",
    tags: ["Opportunité", "Marge"],
    revenue_impact: 540,
    estimated_minutes: 15,
    yoy_comparison: "+8 % de marge textile vs même mois N-1",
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
    yoy_comparison: "+20 % de trafic entrant vs même période N-1",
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
    yoy_comparison: "+25 % de CA soldes vs même opération N-1",
  },
  {
    category: "MERCH",
    priority: "important",
    title: "Créer un corner cross-selling chaussures + accessoires",
    subtitle: "Les clients qui achètent des chaussures prennent rarement un accessoire",
    reason: "Le taux de vente additionnelle sur les chaussures est de 8% contre 22% en moyenne dans le secteur. Un corner dédié peut tripler ce taux et générer 200€ de CA supplémentaire/semaine.",
    instruction: "1. Sélectionner 5 paires de chaussures best-sellers.\n2. Associer à chaque paire 2 accessoires complémentaires (ceinture, sac, chaussettes).\n3. Installer un petit meuble ou panier à côté du rayon chaussures.\n4. Ajouter un panneau « Complétez votre look ».",
    tags: ["Opportunité", "Cross-sell"],
    revenue_impact: 200,
    estimated_minutes: 20,
    yoy_comparison: "-14 % de ventes additionnelles chaussures vs même trimestre N-1",
  },
  {
    category: "MERCH",
    priority: "normal",
    title: "Vérifier et corriger les prix affichés",
    subtitle: "5 erreurs de prix signalées par l'équipe cette semaine",
    reason: "Les erreurs de prix créent de la méfiance et ralentissent l'encaissement. Elles peuvent aussi entraîner des obligations légales de vente au prix affiché.",
    instruction: "1. Parcourir les rayons avec la liste des prix mise à jour.\n2. Corriger les étiquettes erronées (imprimer si nécessaire).\n3. Vérifier la cohérence avec les prix en caisse.\n4. Signaler les écarts récurrents au service merchandising.",
    tags: ["Contrôle"],
    revenue_impact: 0,
    estimated_minutes: 20,
  },
  {
    category: "MERCH",
    priority: "important",
    title: "Réaliser le facing complet du rayon textile",
    subtitle: "Rayon désordonné après le rush du week-end",
    reason: "Un rayon bien rangé augmente le temps passé par les clients de 30% et le taux de conversion de 15%. Le rayon textile est le plus visité du magasin.",
    instruction: "1. Replier et remettre en pile tous les articles déplacés.\n2. Réaligner les cintres (espacement régulier, face identique).\n3. Combler les trous avec du stock réserve.\n4. Nettoyer les miroirs et la zone cabines.",
    tags: ["Visibilité"],
    revenue_impact: 150,
    estimated_minutes: 25,
    yoy_comparison: "+6 % de conversion rayon textile vs même semaine N-1",
  },
  {
    category: "MERCH",
    priority: "critical",
    title: "Mettre en place l'opération commerciale du siège",
    subtitle: "Opération « 2 achetés = 1 offert » à lancer aujourd'hui",
    reason: "L'opération a été communiquée aux clients par email et SMS. Si le magasin n'est pas prêt à l'ouverture, les clients seront déçus et l'investissement marketing sera perdu.",
    instruction: "1. Imprimer et poser les affiches promotionnelles aux endroits prévus.\n2. Configurer la promotion en caisse selon les instructions du siège.\n3. Briefer l'équipe sur les conditions (articles éligibles, durée).\n4. Disposer les articles concernés en tête de gondole.",
    tags: ["Urgent", "Promo"],
    revenue_impact: 600,
    estimated_minutes: 20,
    yoy_comparison: "+35 % de CA opérations commerciales vs même période N-1",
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

let _corsHeaders: Record<string, string> = {};
function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ..._corsHeaders, "Content-Type": "application/json" },
  });
}

// ─── Handler ─────────────────────────────────────────────────────────

serve(async (req) => {
  _corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: _corsHeaders });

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
      yoy_comparison: t.yoy_comparison ?? null,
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
    return json(500, { error: "Internal server error" });
  }
});
