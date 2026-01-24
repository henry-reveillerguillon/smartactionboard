import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/useAuth";

export type NotificationRow = Tables<"notifications">;

const notificationsKey = (userId: string | undefined) => ["notifications", userId] as const;
const unreadCountKey = (userId: string | undefined) => ["notifications_unread_count", userId] as const;

export function useNotifications() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id;

  const query = useQuery({
    queryKey: notificationsKey(userId),
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as NotificationRow[];
    },
  });

  // Keep list + badge fresh via realtime.
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications" },
        () => {
          queryClient.invalidateQueries({ queryKey: notificationsKey(userId) });
          queryClient.invalidateQueries({ queryKey: unreadCountKey(userId) });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient, userId]);

  const unreadCount = useMemo(() => {
    const rows = query.data ?? [];
    return rows.reduce((acc, n) => acc + (n.read ? 0 : 1), 0);
  }, [query.data]);

  const markAsRead = async (id: string) => {
    if (!userId) return;
    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("id", id);
    if (error) throw error;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: notificationsKey(userId) }),
      queryClient.invalidateQueries({ queryKey: unreadCountKey(userId) }),
    ]);
  };

  const markAllAsRead = async () => {
    if (!userId) return;
    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("read", false);
    if (error) throw error;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: notificationsKey(userId) }),
      queryClient.invalidateQueries({ queryKey: unreadCountKey(userId) }),
    ]);
  };

  return {
    notifications: query.data ?? [],
    loading: query.isLoading,
    error: query.error,
    unreadCount,
    markAsRead,
    markAllAsRead,
    refetch: query.refetch,
  };
}

export function useUnreadNotificationsCount() {
  const { user } = useAuth();
  const userId = user?.id;
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: unreadCountKey(userId),
    enabled: !!userId,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("read", false);
      if (error) throw error;
      return count ?? 0;
    },
    // Badge should feel live; we also invalidate via realtime.
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`notifications_unread:${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications" },
        () => {
          queryClient.invalidateQueries({ queryKey: unreadCountKey(userId) });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient, userId]);

  return { count: query.data ?? 0, loading: query.isLoading };
}
