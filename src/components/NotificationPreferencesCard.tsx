import { Bell, TrendingDown, CalendarCheck, CheckCircle2 } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useNotificationPreferences } from "@/hooks/useNotificationPreferences";
import { motion } from "framer-motion";

const preferences = [
  {
    key: "notify_performance_alerts" as const,
    icon: TrendingDown,
    label: "Alertes de performance",
    description: "Notification en cas de dérive d'un indicateur clé",
  },
  {
    key: "notify_daily_priorities" as const,
    icon: CalendarCheck,
    label: "Rappels quotidiens",
    description: "Top 3 des actions prioritaires à la première connexion",
  },
  {
    key: "notify_action_completed" as const,
    icon: CheckCircle2,
    label: "Validation des actions",
    description: "Notification quand une action déléguée est terminée",
  },
];

export function NotificationPreferencesCard() {
  const { preferences: prefs, loading, saving, updatePreference } = useNotificationPreferences();

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.18 }}
      className="bg-card rounded-2xl p-5 border border-border"
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
          <Bell className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="font-semibold text-foreground">Notifications</h2>
          <p className="text-sm text-muted-foreground">Gérer vos alertes</p>
        </div>
      </div>

      <div className="space-y-4">
        {preferences.map((pref) => {
          const Icon = pref.icon;
          const isEnabled = prefs[pref.key];

          return (
            <div
              key={pref.key}
              className="flex items-center justify-between gap-3 py-2"
            >
              <div className="flex items-start gap-3 min-w-0">
                <Icon className="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <Label htmlFor={pref.key} className="font-medium text-foreground cursor-pointer">
                    {pref.label}
                  </Label>
                  <p className="text-sm text-muted-foreground">{pref.description}</p>
                </div>
              </div>
              <Switch
                id={pref.key}
                checked={isEnabled}
                onCheckedChange={(checked) => updatePreference(pref.key, checked)}
                disabled={loading || saving}
              />
            </div>
          );
        })}
      </div>
    </motion.section>
  );
}
