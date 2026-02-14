import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";

export interface NotificationPreferences {
  notify_performance_alerts: boolean;
  notify_daily_priorities: boolean;
  notify_action_completed: boolean;
}

const defaultPrefs: NotificationPreferences = {
  notify_performance_alerts: true,
  notify_daily_priorities: true,
  notify_action_completed: true,
};

export function useNotificationPreferences() {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<NotificationPreferences>(defaultPrefs);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchPreferences = useCallback(async () => {
    if (!user?.id) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("user_preferences")
        .select("notify_performance_alerts, notify_daily_priorities, notify_action_completed")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setPreferences({
          notify_performance_alerts: data.notify_performance_alerts ?? true,
          notify_daily_priorities: data.notify_daily_priorities ?? true,
          notify_action_completed: data.notify_action_completed ?? true,
        });
      }
    } catch (e) {
      console.error("Failed to fetch notification preferences", e);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchPreferences();
  }, [fetchPreferences]);

  const updatePreference = useCallback(
    async (key: keyof NotificationPreferences, value: boolean) => {
      if (!user?.id) return;

      setSaving(true);
      const optimisticPrev = { ...preferences };
      setPreferences((prev) => ({ ...prev, [key]: value }));

      try {
        const { error } = await supabase
          .from("user_preferences")
          .upsert(
            { user_id: user.id, [key]: value },
            { onConflict: "user_id" }
          );

        if (error) throw error;
        await fetchPreferences();
        toast({ title: value ? "Activé" : "Désactivé", description: "Préférence mise à jour." });
      } catch (e) {
        console.error("Failed to update notification preference", e);
        setPreferences(optimisticPrev);
        toast({ title: "Erreur", description: "Impossible de mettre à jour.", variant: "destructive" });
      } finally {
        setSaving(false);
      }
    },
    [user?.id, preferences]
  );

  return { preferences, loading, saving, updatePreference, refetch: fetchPreferences };
}
