import { motion } from "framer-motion";
import { ToggleRight, Cloud, Users, Megaphone, TrendingUp, Clock, BarChart3 } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";

const flagsMeta = [
  {
    key: "feature_weather" as const,
    label: "Météo",
    description: "Afficher la météo du magasin sur le tableau de bord",
    icon: Cloud,
  },
  {
    key: "feature_delegation" as const,
    label: "Délégation",
    description: "Permettre la délégation de tâches à l'équipe",
    icon: Users,
  },
  {
    key: "feature_brief" as const,
    label: "Brief magasin",
    description: "Afficher le statut du brief quotidien",
    icon: Megaphone,
  },
  {
    key: "feature_business_impact" as const,
    label: "Impact business",
    description: "Afficher l'impact financier estimé sur les cartes d'action",
    icon: TrendingUp,
  },
  {
    key: "feature_time_estimate" as const,
    label: "Temps estimé",
    description: "Afficher la durée estimée sur les cartes d'action",
    icon: Clock,
  },
  {
    key: "feature_progression" as const,
    label: "Historique progression",
    description: "Afficher le graphique et l'historique de progression",
    icon: BarChart3,
  },
];

export function FeatureFlagsCard() {
  const { flags, loading, saving, updateFlag } = useFeatureFlags();

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.18 }}
      className="bg-card rounded-2xl p-5 border border-border"
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          <ToggleRight className="w-4 h-4 text-primary" />
        </div>
        <h2 className="font-semibold text-foreground">Fonctionnalités</h2>
      </div>

      <div className="space-y-4">
        {flagsMeta.map(({ key, label, description, icon: Icon }) => (
          <div key={key} className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Icon className="w-4 h-4 text-muted-foreground shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{label}</p>
                <p className="text-xs text-muted-foreground">{description}</p>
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
