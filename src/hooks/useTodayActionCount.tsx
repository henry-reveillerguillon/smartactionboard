import { useMemo } from "react";
import { useActions } from "@/hooks/useActions";

/** Returns the number of non-completed actions for today and whether all are done. */
export function useTodayActionCount() {
  const { actions, loading } = useActions();

  const todayKey = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const { count, allDone } = useMemo(() => {
    const todayActions = actions.filter((a) => (a.day ?? "").slice(0, 10) === todayKey);
    const remaining = todayActions.filter((a) => a.status !== "done" && a.status !== "rejected").length;
    return {
      count: remaining,
      allDone: todayActions.length > 0 && remaining === 0,
    };
  }, [actions, todayKey]);

  return { count, allDone, loading };
}
