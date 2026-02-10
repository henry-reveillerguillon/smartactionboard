import { Action } from '@/types/action';

export const initialActions: Omit<Action, 'id'>[] = [
  {
    category: "STOCK",
    priority: "urgent",
    title: "Réapprovisionner les jeans slim T38",
    subtitle: "Plus que 2 unités, top 5 des ventes cette semaine",
    reason: "Ce modèle est notre meilleure vente cette semaine avec 14 pièces vendues. Il ne reste que 2 unités en taille 38, la taille la plus demandée. Sans réassort, on risque de perdre des ventes dès demain.",
    instruction: "1. Vérifier le stock en réserve (allée B, étagère 3).\n2. S'il reste des unités, les sortir et les placer sur la table d'entrée.\n3. Sinon, lancer une demande de transfert depuis le magasin le plus proche via l'outil de gestion.",
    status: "pending",
    estimated_minutes: 10,
    tags: ["Urgent", "Fort impact"],
  },
  {
    category: "CLIENT",
    priority: "opportunity",
    title: "Préparer la commande de Mme Martin",
    subtitle: "Retrait Click & Collect prévu à 10h, cliente fidèle",
    reason: "Mme Martin est une cliente fidèle (12 achats cette année). Son retrait est l'occasion de lui proposer un article complémentaire qui correspond à ses goûts habituels.",
    instruction: "1. Sortir sa commande (réf. CC-2847) et la vérifier.\n2. Préparer l'écharpe en laine réf. 45-X qui s'assortit à sa veste commandée.\n3. L'accueillir par son nom et lui présenter la suggestion.",
    status: "pending",
    estimated_minutes: 15,
    tags: ["Fort impact"],
  },
  {
    category: "MERCH",
    priority: "operational",
    title: "Réorganiser le rayon Bain",
    subtitle: "Ventes en baisse de 15 % par rapport à la semaine dernière",
    reason: "Le rayon Bain a perdu 15 % de chiffre d'affaires en une semaine. En vérifiant sur place, on constate que des étiquettes prix manquent et que la tête de gondole est désordonnée.",
    instruction: "1. Remettre en place toutes les étiquettes prix manquantes.\n2. Réorganiser la tête de gondole avec les 3 produits les plus vendus.\n3. Vérifier que chaque produit est accessible et bien éclairé.",
    status: "pending",
    estimated_minutes: 20,
  },
];
