import { Action } from '@/types/action';

export const initialActions: Omit<Action, 'id'>[] = [
  {
    category: "STOCK",
    priority: "urgent",
    title: "Risque de rupture",
    subtitle: "Jean slim taille 38 — plus que 2 unités",
    reason: "Top 5 des meilleures ventes cette semaine. Pluie annoncée demain.",
    instruction: "Récupérez les 2 dernières unités en réserve et mettez-les en avant sur la table d'entrée.",
    status: "pending",
    tags: ["Urgent", "Fort impact"]
  },
  {
    category: "CLIENT",
    priority: "opportunity",
    title: "Visite VIP",
    subtitle: "Mme Martin — 10:00",
    reason: "Cliente fidèle venant retirer une commande Click & Collect.",
    instruction: "Préparez sa commande et proposez l'écharpe assortie (Réf. 45-X).",
    status: "pending",
    tags: ["Fort impact"]
  },
  {
    category: "MERCH",
    priority: "operational",
    title: "Zone en baisse",
    subtitle: "Rayon Bain",
    reason: "Les ventes sont en baisse de -15% vs la semaine dernière sur cette zone.",
    instruction: "Vérifiez les étiquettes prix et remettez en ordre la tête de gondole.",
    status: "pending"
  }
];
