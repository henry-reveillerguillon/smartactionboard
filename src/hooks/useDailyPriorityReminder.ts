import { useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

const STORAGE_KEY = "np_daily_reminder_last_shown";

/**
 * Shows a daily priority reminder notification on the user's first connection of the day.
 * Checks localStorage to avoid showing multiple times per day.
 * Respects user notification preferences.
 */
export function useDailyPriorityReminder() {
  const { user, loading } = useAuth();
  const triggered = useRef(false);

  useEffect(() => {
    if (loading || !user || triggered.current) return;

    const todayKey = new Date().toISOString().slice(0, 10);
    const lastShown = localStorage.getItem(STORAGE_KEY);

    // Already shown today
    if (lastShown === todayKey) return;

    triggered.current = true;

    // Async: create the reminder notification
    (async () => {
      try {
        // Check user preferences first
        const { data: prefs } = await supabase
          .from("user_preferences")
          .select("notify_daily_priorities")
          .eq("user_id", user.id)
          .maybeSingle();

        // If user has disabled daily priorities, skip
        if (prefs?.notify_daily_priorities === false) {
          localStorage.setItem(STORAGE_KEY, todayKey);
          return;
        }

        // Fetch today's top 3 pending actions
        const { data: actions, error } = await supabase
          .from("actions")
          .select("title, revenue_impact")
          .eq("day", todayKey)
          .in("status", ["pending", "in_progress"])
          .order("revenue_impact", { ascending: false, nullsFirst: false })
          .limit(3);

        if (error) {
          console.error("Failed to fetch daily priorities:", error);
          return;
        }

        if (!actions || actions.length === 0) {
          // No actions today, skip reminder
          localStorage.setItem(STORAGE_KEY, todayKey);
          return;
        }

        // Build message
        const lines = actions.map((a, i) => `${i + 1}. ${a.title}`);
        const message = lines.join("\n");

        // Insert notification via edge function (RLS blocks direct inserts)
        await supabase.functions.invoke("create-notification", {
          body: {
            type: "daily_reminder",
            title: "📋 Tes priorités du jour",
            message,
          },
        });

        localStorage.setItem(STORAGE_KEY, todayKey);
      } catch (err) {
        console.error("Daily reminder error:", err);
      }
    })();
  }, [loading, user]);
}
