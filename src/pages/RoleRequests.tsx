import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useUserRole } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Check, RefreshCw, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/useAuth";
import { TeamManagementCard } from "@/components/TeamManagementCard";

type RoleRequestRow = {
  id: string;
  user_id: string;
  requested_role: "manager" | "equipe";
  status: string;
  created_at: string;
  updated_at: string;
  // enriched
  display_name: string | null;
  first_name: string | null;
  last_name: string | null;
  store_label: string | null;
};

export default function RoleRequests() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { role, loading: roleLoading } = useUserRole();
  const [busyId, setBusyId] = useState<string | null>(null);

  const canView = !roleLoading && role === "manager";

  const requestsQuery = useQuery({
    queryKey: ["role-requests", "pending"],
    enabled: canView,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("role-requests-admin", {
        body: { action: "list", status: "pending" },
      });
      if (error) throw error;
      return (data?.requests ?? []) as RoleRequestRow[];
    },
  });

  const rows = useMemo(() => requestsQuery.data ?? [], [requestsQuery.data]);

  if (!roleLoading && role !== "manager") {
    return <Navigate to="/" replace />;
  }

  const decide = async (requestId: string, decision: "approve" | "reject") => {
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
      await requestsQuery.refetch();
    } catch {
      toast({
        title: "Échec",
        description: "Impossible de mettre à jour la demande.",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        title="Gestion de rôle"
        subtitle="Demandes manager + gestion de l’équipe"
        left={<SidebarTrigger className="mt-0.5" />}
        right={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => requestsQuery.refetch()}
            disabled={requestsQuery.isFetching}
            className="w-full sm:w-auto"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Actualiser
          </Button>
        }
      />

      <main className="mx-auto w-full max-w-5xl px-5 py-6">
        <div className="space-y-4">
          <Card className="rounded-2xl border-border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">Demandes manager</h2>
                <p className="mt-1 text-sm text-muted-foreground">Approuver ou refuser les demandes.</p>
              </div>
            </div>

            <div className="mt-4">
              {requestsQuery.isLoading ? (
                <p className="text-sm text-muted-foreground">Chargement…</p>
              ) : requestsQuery.isError ? (
                <p className="text-sm text-destructive">Erreur de chargement.</p>
              ) : rows.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aucune demande en attente.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Utilisateur</TableHead>
                      <TableHead>Magasin</TableHead>
                      <TableHead>Demande</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r) => {
                      const name =
                        [r.first_name, r.last_name].filter(Boolean).join(" ") ||
                        r.display_name ||
                        r.user_id.slice(0, 8);
                      const disabled = busyId === r.id;
                      return (
                        <TableRow key={r.id}>
                          <TableCell className="font-medium text-foreground">{name}</TableCell>
                          <TableCell className="text-muted-foreground">{r.store_label ?? "—"}</TableCell>
                          <TableCell className="text-muted-foreground">
                            {r.requested_role === "manager" ? "Manager" : "Équipe"}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-2">
                              <Button size="sm" onClick={() => decide(r.id, "approve")} disabled={disabled}>
                                <Check className="mr-2 h-4 w-4" />
                                Approuver
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => decide(r.id, "reject")}
                                disabled={disabled}
                              >
                                <X className="mr-2 h-4 w-4" />
                                Refuser
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </div>
          </Card>

          {user?.id ? <TeamManagementCard managerUserId={user.id} /> : null}
        </div>
      </main>
    </div>
  );
}
