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
  ChevronLeft,
  HelpCircle,
  BookOpen,
  Zap,
  Users,
  BarChart3,
  Bell,
  Settings,
  Search,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { useNavigate } from "react-router-dom";

/* ── Tutorial type ── */
type Tutorial = {
  id: string;
  title: string;
  description: string;
  duration: string;
  icon: typeof Zap;
  category: string;
  steps: { title: string; detail: string }[];
  tip?: string;
  linkLabel?: string;
  linkTo?: string;
};

/* ── Video tutorials with step-by-step guides ── */
const tutorials: Tutorial[] = [
  {
    id: "onboarding",
    title: "Premiers pas avec NovaRetail",
    description: "Découvre l'interface et configure ton profil en 2 minutes.",
    duration: "2 min",
    icon: Zap,
    category: "Démarrage",
    steps: [
      { title: "Crée ton compte", detail: "Inscris-toi avec ton adresse email professionnelle. Un email de confirmation te sera envoyé." },
      { title: "Choisis ton rôle", detail: "Sélectionne Équipe, Manager ou Siège selon ta fonction. Cela adapte l'interface à tes besoins." },
      { title: "Renseigne ton identité", detail: "Entre ton prénom et nom pour personnaliser l'expérience." },
      { title: "Sélectionne ton magasin", detail: "Choisis le magasin auquel tu es rattaché (sauf si tu es Siège)." },
    ],
    tip: "Tu peux modifier ton profil à tout moment depuis la page Profil.",
    linkLabel: "Aller au profil",
    linkTo: "/profile",
  },
  {
    id: "actions",
    title: "Gérer tes actions du jour",
    description: "Comment consulter, valider ou reporter tes tâches quotidiennes.",
    duration: "3 min",
    icon: BookOpen,
    category: "Actions",
    steps: [
      { title: "Consulte ton tableau de bord", detail: "Dès la page d'accueil, tu vois toutes tes actions du jour classées par priorité." },
      { title: "Ouvre une action", detail: "Clique sur une carte pour voir les détails : instruction, raison, impact estimé." },
      { title: "Change le statut", detail: "Utilise les boutons pour marquer une action comme terminée, reportée ou refusée." },
      { title: "Suis ta progression", detail: "La barre de progression en haut du dashboard se met à jour en temps réel." },
    ],
    tip: "Les actions marquées 'urgent' apparaissent en rouge pour les repérer facilement.",
    linkLabel: "Aller au tableau de bord",
    linkTo: "/",
  },
  {
    id: "delegation",
    title: "Déléguer une tâche à ton équipe",
    description: "Attribue des actions à tes collaborateurs en quelques clics.",
    duration: "2 min",
    icon: Users,
    category: "Manager",
    steps: [
      { title: "Active la délégation", detail: "Dans Profil → Fonctionnalités, active le flag 'Délégation' pour débloquer cette option." },
      { title: "Crée ou sélectionne une action", detail: "Depuis le tableau de bord, choisis une action existante ou crée-en une nouvelle." },
      { title: "Délègue à un membre", detail: "Clique sur le bouton de délégation et choisis le collaborateur dans la liste de ton magasin." },
      { title: "Suis l'avancement", detail: "Les actions déléguées apparaissent avec un badge 'Équipe' et tu peux suivre leur statut." },
    ],
    tip: "Seuls les managers peuvent déléguer des tâches. Les membres équipe voient les tâches qui leur sont assignées.",
  },
  {
    id: "stats",
    title: "Lire tes statistiques",
    description: "Comprendre les graphiques de performance et l'historique.",
    duration: "3 min",
    icon: BarChart3,
    category: "Statistiques",
    steps: [
      { title: "Accède à l'historique", detail: "Clique sur 'Historique' dans le menu pour voir tes performances passées." },
      { title: "Navigue entre les jours", detail: "Utilise les flèches ou le calendrier pour consulter un jour précis." },
      { title: "Lis les graphiques", detail: "Le graphique de progression montre l'évolution de tes gains quotidiens sur 14 jours." },
      { title: "Analyse les détails", detail: "Chaque jour affiche le nombre d'actions terminées et le gain cumulé." },
    ],
    tip: "Active le flag 'Graphiques' dans les fonctionnalités pour afficher les graphiques de progression.",
    linkLabel: "Aller à l'historique",
    linkTo: "/stats",
  },
  {
    id: "notifications",
    title: "Configurer les notifications",
    description: "Active ou désactive les alertes selon tes préférences.",
    duration: "1 min",
    icon: Bell,
    category: "Paramètres",
    steps: [
      { title: "Active les notifications", detail: "Dans Profil → Fonctionnalités, active 'Notifications' pour recevoir les alertes in-app." },
      { title: "Personnalise les préférences", detail: "Dans Profil → Notifications, choisis quels types d'alertes tu souhaites recevoir." },
      { title: "Consulte tes notifications", detail: "Le badge sur l'icône cloche dans la navigation indique le nombre de notifications non lues." },
      { title: "Marque comme lu", detail: "Ouvre une notification pour la marquer automatiquement comme lue." },
    ],
    tip: "Les alertes de performance te préviennent quand un magasin nécessite ton attention.",
    linkLabel: "Voir les notifications",
    linkTo: "/notifications",
  },
  {
    id: "settings",
    title: "Personnaliser l'application",
    description: "Active les feature flags pour adapter NovaRetail à ton usage.",
    duration: "2 min",
    icon: Settings,
    category: "Paramètres",
    steps: [
      { title: "Ouvre ton profil", detail: "Clique sur 'Profil' dans la navigation pour accéder à tes réglages." },
      { title: "Section Fonctionnalités", detail: "Trouve la carte 'Fonctionnalités' qui liste tous les modules activables." },
      { title: "Active/désactive les flags", detail: "Chaque toggle active un module : météo, délégation, brief, impact business, etc." },
      { title: "Sauvegarde", detail: "Clique sur 'Valider les modifications' pour appliquer tes changements. La page se recharge automatiquement." },
    ],
    tip: "Les flags disponibles dépendent de ton rôle. Un manager voit plus d'options qu'un membre équipe.",
    linkLabel: "Aller au profil",
    linkTo: "/profile",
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

/* ── FAQ Item component ── */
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

/* ── Tutorial Detail view ── */
function TutorialDetail({ tutorial, onBack }: { tutorial: Tutorial; onBack: () => void }) {
  const navigate = useNavigate();
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const Icon = tutorial.icon;

  const toggleStep = (idx: number) => {
    setCompletedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const allDone = completedSteps.size === tutorial.steps.length;

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.2 }}
      className="space-y-5"
    >
      {/* Back button + header */}
      <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5 -ml-2 text-muted-foreground">
        <ChevronLeft className="w-4 h-4" />
        Retour aux tutoriels
      </Button>

      <Card className="p-5 sm:p-6">
        <div className="flex items-start gap-4 mb-5">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <Icon className="w-6 h-6 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold text-foreground">{tutorial.title}</h2>
            <p className="text-sm text-muted-foreground mt-0.5">{tutorial.description}</p>
            <div className="flex items-center gap-2 mt-2">
              <Badge variant="secondary" className="text-[10px]">{tutorial.category}</Badge>
              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                <PlayCircle className="w-3 h-3" />
                {tutorial.duration} de lecture
              </span>
            </div>
          </div>
        </div>

        {/* Progress */}
        <div className="mb-5">
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-xs text-muted-foreground font-medium">
              {completedSteps.size}/{tutorial.steps.length} étapes complétées
            </p>
            {allDone && <span className="text-xs font-semibold text-success">Terminé ! 🎉</span>}
          </div>
          <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-primary rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${(completedSteps.size / tutorial.steps.length) * 100}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
        </div>

        {/* Steps */}
        <div className="space-y-3">
          {tutorial.steps.map((step, idx) => {
            const done = completedSteps.has(idx);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => toggleStep(idx)}
                className={`w-full text-left rounded-xl border-2 p-4 transition-all duration-200 ${
                  done
                    ? "border-success/30 bg-success/5"
                    : "border-border bg-card hover:border-primary/30"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold transition-colors ${
                      done
                        ? "bg-success text-success-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {done ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-semibold ${done ? "text-success line-through" : "text-foreground"}`}>
                      {step.title}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                      {step.detail}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Tip */}
        {tutorial.tip && (
          <div className="mt-5 rounded-xl bg-info/10 border border-info/20 p-4">
            <p className="text-sm text-foreground">
              <span className="font-semibold">💡 Astuce : </span>
              {tutorial.tip}
            </p>
          </div>
        )}

        {/* Action link */}
        {tutorial.linkTo && (
          <div className="mt-5 pt-4 border-t border-border">
            <Button
              variant="outline"
              onClick={() => navigate(tutorial.linkTo!)}
              className="gap-2"
            >
              {tutorial.linkLabel}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        )}
      </Card>
    </motion.div>
  );
}

/* ── Main page ── */
export default function HelpCenter() {
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"tutorials" | "faq">("tutorials");
  const [selectedTutorial, setSelectedTutorial] = useState<Tutorial | null>(null);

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
        <AnimatePresence mode="wait">
          {selectedTutorial ? (
            <TutorialDetail
              key="detail"
              tutorial={selectedTutorial}
              onBack={() => setSelectedTutorial(null)}
            />
          ) : (
            <motion.div
              key="list"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-5"
            >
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
                  <Badge variant="secondary" className="ml-1 text-[10px] h-4 px-1.5">
                    {filteredTutorials.length}
                  </Badge>
                </Button>
                <Button
                  variant={tab === "faq" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setTab("faq")}
                  className="gap-1.5"
                >
                  <HelpCircle className="w-4 h-4" />
                  FAQ
                  <Badge variant="secondary" className="ml-1 text-[10px] h-4 px-1.5">
                    {filteredFaq.length}
                  </Badge>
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
                        onClick={() => setSelectedTutorial(t)}
                        className="p-4 flex gap-3 items-start hover:shadow-md hover:border-primary/30 transition-all cursor-pointer group"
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
                          <div className="flex items-center justify-between gap-2 mt-2">
                            <div className="flex items-center gap-2">
                              <Badge variant="secondary" className="text-[10px]">
                                {t.category}
                              </Badge>
                              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                                <PlayCircle className="w-3 h-3" />
                                {t.duration}
                              </span>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-muted-foreground/50 group-hover:text-primary transition-colors" />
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
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
