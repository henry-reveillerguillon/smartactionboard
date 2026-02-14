import { useMemo } from "react";
import { motion } from "framer-motion";
import { ToggleRight, Cloud, Users, Megaphone, TrendingUp, Clock, BarChart3, MessageSquare, History, Bell } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { useUserRole } from "@/hooks/useUserRole";

type RoleKey = "manager" | "equipe" | "siege";

const flagsMeta: Array<{
  key: keyof ReturnType<typeof import("@/hooks/useFeatureFlags").useFeatureFlags>["flags"];
  label: string;
  description: string;
  icon: typeof Cloud;
  roles: RoleKey[]; // roles that can see this flag
}> = [
  {
    key: "feature_weather" as const,
    label: "Météo",
    description: "Afficher la météo du magasin sur le tableau de bord",
    icon: Cloud,
    roles: ["manager", "equipe", "siege"],
  },
  {
    key: "feature_delegation" as const,
    label: "Délégation",
    description: "Permettre la délégation de tâches à l'équipe",
    icon: Users,
    roles: ["manager"],
  },
  {
    key: "feature_brief" as const,
    label: "Brief magasin",
    description: "Afficher le statut du brief quotidien",
    icon: Megaphone,
    roles: ["manager", "equipe"],
  },
  {
    key: "feature_business_impact" as const,
    label: "Impact business",
    description: "Afficher l'impact financier estimé sur les cartes d'action",
    icon: TrendingUp,
    roles: ["manager", "equipe"],
  },
  {
    key: "feature_time_estimate" as const,
    label: "Temps estimé",
    description: "Afficher la durée estimée sur les cartes d'action",
    icon: Clock,
    roles: ["manager", "equipe"],
  },
  {
    key: "feature_progression" as const,
    label: "Graphiques",
    description: "Afficher les graphiques de progression sur le tableau de bord et l'historique",
    icon: BarChart3,
    roles: ["manager", "equipe"],
  },
  {
    key: "feature_history" as const,
    label: "Historique",
    description: "Afficher la page Historique et la section historique récent",
    icon: History,
    roles: ["manager", "equipe"],
  },
  {
    key: "in_app_notifications_enabled" as const,
    label: "Notifications",
    description: "Activer les notifications in-app et push",
    icon: Bell,
    roles: ["manager", "equipe", "siege"],
  },
  {
    key: "feature_reject_comment" as const,
    label: "Commentaire de rejet",
    description: "Permettre d'ajouter un commentaire libre lors du rejet",
    icon: MessageSquare,
    roles: ["manager", "equipe"],
  },
];

export function FeatureFlagsCard() {
  const { flags, loading, saving, updateFlag } = useFeatureFlags();

  const { role } = useUserRole();

  const visibleFlags = useMemo(
    () => flagsMeta.filter((f) => f.roles.includes(role as RoleKey)),
    [role],
  );

  if (visibleFlags.length === 0) return null;

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.18 }}
      className="bg-card rounded-2xl p-5 border border-border"
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
          <ToggleRight className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="font-semibold text-foreground">Fonctionnalités</h2>
          <p className="text-sm text-muted-foreground">Activer ou désactiver les modules</p>
        </div>
      </div>

      <div className="space-y-4">
        {visibleFlags.map(({ key, label, description, icon: Icon }) => (
          <div key={key} className="flex items-center justify-between gap-3 py-2">
            <div className="flex items-start gap-3 min-w-0">
              <Icon className="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{label}</p>
                <p className="text-sm text-muted-foreground">{description}</p>
              </div>
            </div>
            <Switch
              checked={flags[key]}
              onCheckedChange={(v) => updateFlag(key, v)}
              disabled={loading || saving}
            />
          </div>
        ))}
      </div>
    </motion.section>
  );
}
