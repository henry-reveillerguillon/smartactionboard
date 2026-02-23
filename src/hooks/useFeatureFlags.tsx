import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";

export interface FeatureFlags {
  feature_weather: boolean;
  feature_delegation: boolean;
  feature_brief: boolean;
  feature_business_impact: boolean;
  feature_time_estimate: boolean;
  feature_progression: boolean;
  feature_reject_comment: boolean;
  feature_history: boolean;
  feature_help_center: boolean;
  in_app_notifications_enabled: boolean;
}

const defaultFlags: FeatureFlags = {
  feature_weather: false,
  feature_delegation: false,
  feature_brief: false,
  feature_business_impact: false,
  feature_time_estimate: false,
  feature_progression: false,
  feature_reject_comment: false,
  feature_history: false,
  feature_help_center: false,
  in_app_notifications_enabled: false,
};

export function useFeatureFlags() {
  const { user } = useAuth();
  const [flags, setFlags] = useState<FeatureFlags>(defaultFlags);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchFlags = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("user_preferences")
        .select("feature_weather, feature_delegation, feature_brief, feature_business_impact, feature_time_estimate, feature_progression, feature_reject_comment, feature_history, feature_help_center, in_app_notifications_enabled")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        const progression = data.feature_progression ?? false;
        setFlags({
          feature_weather: data.feature_weather ?? false,
          feature_delegation: data.feature_delegation ?? false,
          feature_brief: data.feature_brief ?? false,
          feature_business_impact: progression,
          feature_time_estimate: data.feature_time_estimate ?? false,
          feature_progression: progression,
          feature_reject_comment: data.feature_reject_comment ?? false,
          feature_history: data.feature_history ?? false,
          feature_help_center: (data as any).feature_help_center ?? false,
          in_app_notifications_enabled: data.in_app_notifications_enabled ?? false,
        });
      }
    } catch (e) {
      console.error("Failed to fetch feature flags", e);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchFlags();
  }, [fetchFlags]);

  const updateFlag = useCallback(
    async (key: keyof FeatureFlags, value: boolean) => {
      if (!user?.id) return;
      setSaving(true);
      const prev = { ...flags };
      setFlags((f) => ({ ...f, [key]: value }));

      try {
        const { error } = await supabase
          .from("user_preferences")
          .upsert({ user_id: user.id, [key]: value }, { onConflict: "user_id" });
        if (error) throw error;
        await fetchFlags();
        toast({ title: value ? "Activé" : "Désactivé", description: "Préférence mise à jour." });
      } catch (e) {
        console.error("Failed to update feature flag", e);
        setFlags(prev);
        toast({ title: "Erreur", description: "Impossible de mettre à jour.", variant: "destructive" });
      } finally {
        setSaving(false);
      }
    },
    [user?.id, flags],
  );

  return { flags, loading, saving, updateFlag };
}
