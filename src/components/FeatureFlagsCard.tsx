import { useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ToggleRight, Cloud, Users, Megaphone, Clock, BarChart3, MessageSquare, History as HistoryIcon, Bell, Save, HelpCircle } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
  { key: "feature_time_estimate", label: "Estimation de temps", description: "Afficher la durée estimée sur chaque action", icon: Clock, roles: ["manager", "equipe", "siege"] },
  { key: "feature_progression", label: "Performance", description: "Afficher les graphiques, gains et impact business", icon: BarChart3, roles: ["manager", "equipe"] },
  { key: "feature_reject_comment", label: "Commentaire de rejet", description: "Permettre d'ajouter un commentaire libre lors du rejet", icon: MessageSquare, roles: ["manager", "equipe"] },
  { key: "feature_history", label: "Historique", description: "Afficher l'historique des actions passées", icon: HistoryIcon, roles: ["manager", "equipe", "siege"] },
  { key: "feature_help_center", label: "Centre d'aide", description: "Accéder aux tutoriels vidéo et à la FAQ intégrée", icon: HelpCircle, roles: ["manager", "equipe", "siege"] },
  { key: "in_app_notifications_enabled", label: "Notifications", description: "Activer les notifications in-app et push", icon: Bell, roles: ["manager", "equipe", "siege"] },
];

export function FeatureFlagsCard() {
  const { flags, loading } = useFeatureFlags();
  const { user } = useAuth();
  const { role } = useUserRole();

  const [draft, setDraft] = useState<FeatureFlags>(flags);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setDraft(flags); }, [flags]);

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
        if (draft[f.key] !== flags[f.key]) updates[f.key] = draft[f.key];
      }
      const { error } = await supabase
        .from("user_preferences")
        .upsert({ user_id: user.id, ...updates }, { onConflict: "user_id" });
      if (error) throw error;
      toast({ title: "Préférences enregistrées" });
      setTimeout(() => window.location.reload(), 300);
    } catch {
      toast({ title: "Erreur", description: "Impossible de sauvegarder.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (visibleFlags.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 }}
    >
      <Card className="overflow-hidden border-border">
        <div className="px-6 py-4 border-b border-border bg-muted/30 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ToggleRight className="w-4.5 h-4.5 text-muted-foreground" />
            <h3 className="font-semibold text-foreground">Fonctionnalités</h3>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-xs h-7 px-2.5 text-muted-foreground"
            disabled={loading || saving}
            onClick={() => {
              const allOn = visibleFlags.every((f) => draft[f.key]);
              setDraft((d) => {
                const next = { ...d };
                for (const f of visibleFlags) next[f.key] = !allOn;
                return next;
              });
            }}
          >
            {visibleFlags.every((f) => draft[f.key]) ? "Tout désactiver" : "Tout activer"}
          </Button>
        </div>

        <div className="p-6 space-y-1">
          {visibleFlags.map(({ key, label, description, icon: Icon }) => (
            <div key={key} className="flex items-center justify-between gap-3 py-3 rounded-xl hover:bg-muted/30 px-2 -mx-2 transition-colors">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4 text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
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
              <div className="px-6 pb-5 flex items-center gap-2">
                <Button onClick={handleSave} disabled={saving} size="sm" className="flex-1 min-w-0">
                  <Save className="w-4 h-4 mr-2 shrink-0" />
                  <span className="truncate">{saving ? "Enregistrement…" : "Valider"}</span>
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setDraft(flags)} disabled={saving} className="shrink-0">
                  Annuler
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </motion.div>
  );
}
