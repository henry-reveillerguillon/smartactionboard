import { useState, useEffect, useMemo } from "react";
import { Bell, TrendingDown, CalendarCheck, CheckCircle2, Save } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { useNotificationPreferences, NotificationPreferences } from "@/hooks/useNotificationPreferences";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";

const preferencesMeta = [
  { key: "notify_performance_alerts" as const, icon: TrendingDown, label: "Alertes de performance", description: "Notification en cas de dérive d'un indicateur clé" },
  { key: "notify_daily_priorities" as const, icon: CalendarCheck, label: "Rappels quotidiens", description: "Top 3 des actions prioritaires à la première connexion" },
  { key: "notify_action_completed" as const, icon: CheckCircle2, label: "Validation des actions", description: "Notification quand une action déléguée est terminée" },
];

export function NotificationPreferencesCard() {
  const { preferences: prefs, loading } = useNotificationPreferences();
  const { user } = useAuth();
  const [draft, setDraft] = useState<NotificationPreferences>(prefs);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setDraft(prefs); }, [prefs]);

  const hasChanges = useMemo(
    () => preferencesMeta.some((p) => draft[p.key] !== prefs[p.key]),
    [draft, prefs],
  );

  const handleSave = async () => {
    if (!user?.id) return;
    setSaving(true);
    try {
      const updates: Record<string, boolean> = {};
      for (const p of preferencesMeta) {
        if (draft[p.key] !== prefs[p.key]) updates[p.key] = draft[p.key];
      }
      const { error } = await supabase
        .from("user_preferences")
        .upsert({ user_id: user.id, ...updates }, { onConflict: "user_id" });
      if (error) throw error;
      toast({ title: "Préférences enregistrées" });
      window.location.reload();
    } catch {
      toast({ title: "Erreur", description: "Impossible de sauvegarder.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
    >
      <Card className="overflow-hidden border-border">
        <div className="px-6 py-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-2.5">
            <Bell className="w-4.5 h-4.5 text-muted-foreground" />
            <h3 className="font-semibold text-foreground">Notifications</h3>
          </div>
        </div>

        <div className="p-6 space-y-1">
          {preferencesMeta.map((pref) => {
            const Icon = pref.icon;
            return (
              <div key={pref.key} className="flex items-center justify-between gap-3 py-3 rounded-xl hover:bg-muted/30 px-2 -mx-2 transition-colors">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <Label htmlFor={pref.key} className="font-medium text-foreground cursor-pointer text-sm">
                      {pref.label}
                    </Label>
                    <p className="text-xs text-muted-foreground mt-0.5">{pref.description}</p>
                  </div>
                </div>
                <Switch
                  id={pref.key}
                  checked={draft[pref.key]}
                  onCheckedChange={(v) => setDraft((d) => ({ ...d, [pref.key]: v }))}
                  disabled={loading || saving}
                />
              </div>
            );
          })}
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
                <Button onClick={handleSave} disabled={saving} size="sm" className="flex-1">
                  <Save className="w-4 h-4 mr-2" />
                  {saving ? "Enregistrement…" : "Valider les modifications"}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setDraft(prefs)} disabled={saving}>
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
