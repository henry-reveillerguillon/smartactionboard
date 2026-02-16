import { useMemo } from "react";
import { useActions } from "@/hooks/useActions";

/** Returns the number of non-completed actions for today. */
export function useTodayActionCount() {
  const { actions, loading } = useActions();

  const todayKey = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const count = useMemo(
    () =>
      actions.filter(
        (a) =>
          (a.day ?? "").slice(0, 10) === todayKey &&
          a.status !== "done" &&
          a.status !== "rejected",
      ).length,
    [actions, todayKey],
  );

  return { count, loading };
}
