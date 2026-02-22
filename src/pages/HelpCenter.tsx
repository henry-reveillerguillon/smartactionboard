import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AppHeader } from "@/components/AppHeader";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  PlayCircle,
  ChevronDown,
  HelpCircle,
  BookOpen,
  Zap,
  Users,
  BarChart3,
  Bell,
  Settings,
  Search,
} from "lucide-react";
import { Input } from "@/components/ui/input";

/* ── Video tutorials ── */
const tutorials = [
  {
    id: "onboarding",
    title: "Premiers pas avec NovaRetail",
    description: "Découvre l'interface et configure ton profil en 2 minutes.",
    duration: "2 min",
    icon: Zap,
    category: "Démarrage",
  },
  {
    id: "actions",
    title: "Gérer tes actions du jour",
    description: "Comment consulter, valider ou reporter tes tâches quotidiennes.",
    duration: "3 min",
    icon: BookOpen,
    category: "Actions",
  },
  {
    id: "delegation",
    title: "Déléguer une tâche à ton équipe",
    description: "Attribue des actions à tes collaborateurs en quelques clics.",
    duration: "2 min",
    icon: Users,
    category: "Manager",
  },
  {
    id: "stats",
    title: "Lire tes statistiques",
    description: "Comprendre les graphiques de performance et l'historique.",
    duration: "3 min",
    icon: BarChart3,
    category: "Statistiques",
  },
  {
    id: "notifications",
    title: "Configurer les notifications",
    description: "Active ou désactive les alertes selon tes préférences.",
    duration: "1 min",
    icon: Bell,
    category: "Paramètres",
  },
  {
    id: "settings",
    title: "Personnaliser l'application",
    description: "Active les feature flags pour adapter NovaRetail à ton usage.",
    duration: "2 min",
    icon: Settings,
    category: "Paramètres",
  },
];

/* ── FAQ ── */
const faqItems = [
  {
    q: "Comment changer mon magasin de référence ?",
    a: "Rends-toi dans ton Profil, puis contacte ton manager pour qu'il te réassigne au bon magasin. Le changement sera instantané.",
  },
  {
    q: "Pourquoi je ne vois pas certaines fonctionnalités ?",
    a: "Certaines fonctionnalités sont contrôlées par des feature flags. Va dans Profil → section 'Fonctionnalités' pour les activer ou les désactiver.",
  },
  {
    q: "Comment supprimer mon compte ?",
    a: "Dans la page Profil, clique sur le bouton 'Supprimer' dans la section Compte. Cette action est irréversible et supprime toutes tes données.",
  },
  {
    q: "Mes actions ne se mettent pas à jour, que faire ?",
    a: "Vérifie ta connexion internet. Tu peux aussi tirer la page vers le bas pour rafraîchir, ou utiliser le bouton de rafraîchissement en haut de la page.",
  },
  {
    q: "Comment devenir manager ?",
    a: "Le rôle manager est attribué lors de l'onboarding ou par un administrateur siège. Contacte ton responsable si tu penses devoir changer de rôle.",
  },
  {
    q: "Comment activer le mode sombre ?",
    a: "Va dans Profil → section 'Apparence' et active le toggle pour passer en mode sombre.",
  },
  {
    q: "Comment envoyer un feedback ou signaler un bug ?",
    a: "Utilise le bouton 'Donner mon avis' dans le menu latéral. Tu peux noter l'application et écrire un message libre.",
  },
  {
    q: "Comment voir les performances de mon équipe ?",
    a: "Si tu es manager, la page 'Gestion magasin' te donne accès aux statistiques de ton équipe. Les managers siège ont accès aux performances réseau.",
  },
];

function FAQItem({ item }: { item: (typeof faqItems)[0] }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setOpen(!open)}
      className="w-full text-left"
    >
      <div className="flex items-start gap-3 py-3.5 border-b border-border/60 last:border-0">
        <HelpCircle className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-foreground">{item.q}</p>
            <ChevronDown
              className={`w-4 h-4 shrink-0 text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            />
          </div>
          <AnimatePresence>
            {open && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                  {item.a}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </button>
  );
}

export default function HelpCenter() {
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"tutorials" | "faq">("tutorials");

  const q = search.toLowerCase().trim();

  const filteredTutorials = tutorials.filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q),
  );

  const filteredFaq = faqItems.filter(
    (f) => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q),
  );

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader
        title="Centre d'aide"
        subtitle="Tutoriels & FAQ"
        left={<SidebarTrigger className="mt-0.5 hidden md:flex" />}
      />

      <main className="mx-auto w-full max-w-3xl px-4 sm:px-6 pt-5 pb-8 space-y-5">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher un sujet…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-11"
          />
        </div>

        {/* Tabs */}
        <div className="flex gap-2">
          <Button
            variant={tab === "tutorials" ? "default" : "outline"}
            size="sm"
            onClick={() => setTab("tutorials")}
            className="gap-1.5"
          >
            <PlayCircle className="w-4 h-4" />
            Tutoriels
          </Button>
          <Button
            variant={tab === "faq" ? "default" : "outline"}
            size="sm"
            onClick={() => setTab("faq")}
            className="gap-1.5"
          >
            <HelpCircle className="w-4 h-4" />
            FAQ
          </Button>
        </div>

        {/* Tutorials tab */}
        {tab === "tutorials" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid gap-3 sm:grid-cols-2"
          >
            {filteredTutorials.length === 0 ? (
              <p className="text-sm text-muted-foreground col-span-full text-center py-8">
                Aucun tutoriel trouvé.
              </p>
            ) : (
              filteredTutorials.map((t) => (
                <Card
                  key={t.id}
                  className="p-4 flex gap-3 items-start hover:shadow-md transition-shadow cursor-pointer group"
                >
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/15 transition-colors">
                    <t.icon className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <h3 className="text-sm font-semibold text-foreground truncate">
                        {t.title}
                      </h3>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {t.description}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="secondary" className="text-[10px]">
                        {t.category}
                      </Badge>
                      <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                        <PlayCircle className="w-3 h-3" />
                        {t.duration}
                      </span>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </motion.div>
        )}

        {/* FAQ tab */}
        {tab === "faq" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Card className="p-4 sm:p-5">
              {filteredFaq.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Aucune question trouvée.
                </p>
              ) : (
                filteredFaq.map((f, i) => <FAQItem key={i} item={f} />)
              )}
            </Card>
          </motion.div>
        )}
      </main>
    </div>
  );
}
