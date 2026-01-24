import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

type RoleRequestRow = {
  id: string;
  user_id: string;
  requested_role: "manager" | "equipe";
  status: string;
  created_at: string;
  updated_at: string;
  display_name: string | null;
  first_name: string | null;
  last_name: string | null;
  store_label: string | null;
};

export function useRoleRequestsAdmin({ enabled }: { enabled: boolean }) {
  const [busyId, setBusyId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["role-requests", "pending"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("role-requests-admin", {
        body: { action: "list", status: "pending" },
      });
      if (error) throw error;
      return (data?.requests ?? []) as RoleRequestRow[];
    },
  });

  const decide = useCallback(
    async (requestId: string, decision: "approve" | "reject") => {
      setBusyId(requestId);
      try {
        const { error } = await supabase.functions.invoke("role-requests-admin", {
          body: { action: "decide", requestId, decision },
        });
        if (error) throw error;

        toast({
          title: decision === "approve" ? "Approuvée" : "Refusée",
          description: "La demande a été mise à jour.",
        });

        await query.refetch();
      } catch {
        toast({
          title: "Échec",
          description: "Impossible de mettre à jour la demande.",
          variant: "destructive",
        });
      } finally {
        setBusyId(null);
      }
    },
    [query],
  );

  return {
    rows: (query.data ?? []) as RoleRequestRow[],
    isLoading: query.isLoading,
    isError: query.isError,
    isFetching: query.isFetching,
    refetch: query.refetch,
    busyId,
    decide,
  };
}
