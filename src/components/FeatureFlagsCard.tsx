import { useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ToggleRight, Cloud, Users, Megaphone, TrendingUp, Clock, BarChart3, MessageSquare, History, Bell, Save, HelpCircle } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { useFeatureFlags, FeatureFlags } from "@/hooks/useFeatureFlags";
import { useUserRole } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";

type RoleKey = "manager" | "equipe" | "siege";

const flagsMeta: Array<{
  key: keyof FeatureFlags;
  label: string;
  description: string;
  icon: typeof Cloud;
  roles: RoleKey[];
}> = [
  { key: "feature_weather", label: "Météo", description: "Afficher la météo du magasin sur le tableau de bord", icon: Cloud, roles: ["manager", "equipe", "siege"] },
  { key: "feature_delegation", label: "Délégation", description: "Permettre la délégation de tâches à l'équipe", icon: Users, roles: ["manager"] },
  { key: "feature_brief", label: "Brief magasin", description: "Afficher le statut du brief quotidien", icon: Megaphone, roles: ["manager", "equipe"] },
  { key: "feature_business_impact", label: "Impact business", description: "Afficher l'impact financier estimé sur les cartes d'action", icon: TrendingUp, roles: ["manager", "equipe"] },
  { key: "feature_time_estimate", label: "Temps estimé", description: "Afficher la durée estimée sur les cartes d'action", icon: Clock, roles: ["manager", "equipe"] },
  { key: "feature_progression", label: "Graphiques", description: "Afficher les graphiques de progression sur le tableau de bord et l'historique", icon: BarChart3, roles: ["manager", "equipe"] },
  { key: "feature_history", label: "Historique", description: "Afficher la page Historique et la section historique récent", icon: History, roles: ["manager", "equipe"] },
  { key: "in_app_notifications_enabled", label: "Notifications", description: "Activer les notifications in-app et push", icon: Bell, roles: ["manager", "equipe", "siege"] },
  { key: "feature_reject_comment", label: "Commentaire de rejet", description: "Permettre d'ajouter un commentaire libre lors du rejet", icon: MessageSquare, roles: ["manager", "equipe"] },
  { key: "feature_help_center", label: "Centre d'aide", description: "Accéder aux tutoriels vidéo et à la FAQ intégrée", icon: HelpCircle, roles: ["manager", "equipe", "siege"] },
];

export function FeatureFlagsCard() {
  const { flags, loading } = useFeatureFlags();
  const { user } = useAuth();
  const { role } = useUserRole();

  const [draft, setDraft] = useState<FeatureFlags>(flags);
  const [saving, setSaving] = useState(false);

  // Sync draft when flags load/change from server
  useEffect(() => {
    setDraft(flags);
  }, [flags]);

  const visibleFlags = useMemo(
    () => flagsMeta.filter((f) => f.roles.includes(role as RoleKey)),
    [role],
  );

  const hasChanges = useMemo(
    () => visibleFlags.some((f) => draft[f.key] !== flags[f.key]),
    [draft, flags, visibleFlags],
  );

  const handleSave = async () => {
    if (!user?.id) return;
    setSaving(true);
    try {
      const updates: Record<string, boolean> = {};
      for (const f of visibleFlags) {
        if (draft[f.key] !== flags[f.key]) {
          updates[f.key] = draft[f.key];
        }
      }
      const { error } = await supabase
        .from("user_preferences")
        .upsert({ user_id: user.id, ...updates }, { onConflict: "user_id" });
      if (error) throw error;
      toast({ title: "Préférences enregistrées" });
      // Soft reload: re-fetch flags without losing scroll position
      setTimeout(() => window.location.reload(), 300);
    } catch {
      toast({ title: "Erreur", description: "Impossible de sauvegarder.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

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
              checked={draft[key]}
              onCheckedChange={(v) => setDraft((d) => ({ ...d, [key]: v }))}
              disabled={loading || saving}
            />
          </div>
        ))}
      </div>

      <AnimatePresence>
        {hasChanges && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="pt-4 flex items-center gap-2">
              <Button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 min-w-0"
              >
                <Save className="w-4 h-4 mr-2 shrink-0" />
                <span className="truncate">{saving ? "Enregistrement…" : "Valider"}</span>
              </Button>
              <Button
                variant="secondary"
                onClick={() => setDraft(flags)}
                disabled={saving}
                className="shrink-0"
              >
                Annuler
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
