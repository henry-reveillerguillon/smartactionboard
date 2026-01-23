import { useCallback, useEffect, useMemo, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { UserRole } from "@/lib/briefTone";

type DbRole = "manager" | "equipe";

function normalizeRole(role: unknown): UserRole {
  return role === "equipe" ? "equipe" : "manager";
}

/**
 * Brief tone role (non-privileged): stored in `user_preferences.brief_role`.
 * This must NOT be used for permission checks.
 */
export function useBriefRole() {
  const { user } = useAuth();
  const [briefRole, setBriefRoleState] = useState<UserRole>("equipe");
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("user_preferences")
        .select("brief_role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        // Create default pref row (least-privileged tone).
        const { error: insertError } = await supabase
          .from("user_preferences")
          .insert({ user_id: user.id, brief_role: "equipe" satisfies DbRole });
        if (insertError) throw insertError;
        setBriefRoleState("equipe");
        return;
      }

      setBriefRoleState(normalizeRole(data.brief_role));
    } catch {
      // keep last known
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const setBriefRole = useCallback(
    async (next: UserRole) => {
      if (!user) return;
      const normalized: DbRole = next === "equipe" ? "equipe" : "manager";

      // optimistic
      setBriefRoleState(next);

      const { error } = await supabase
        .from("user_preferences")
        .upsert({ user_id: user.id, brief_role: normalized }, { onConflict: "user_id" });

      if (error) {
        await refresh();
      }
    },
    [refresh, user],
  );

  const roleLabel = useMemo(
    () => (briefRole === "manager" ? "Manager" : "Équipe"),
    [briefRole],
  );

  return { briefRole, roleLabel, setBriefRole, loading, refresh };
}
