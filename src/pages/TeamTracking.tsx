import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { Users, Store as StoreIcon, RefreshCw } from "lucide-react";

import { AppHeader } from "@/components/AppHeader";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { toast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { TeamManagementCard } from "@/components/TeamManagementCard";

type MembershipRow = {
  member_user_id: string;
  store_id: string;
};

type DirectoryUser = {
  user_id: string;
  display_name: string | null;
};

type ActionRow = {
  id: string;
  user_id: string;
  title: string;
  subtitle: string;
  status: string;
  day: string;
  revenue_impact: number | null;
  created_at: string;
};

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

function todayISODate() {
  return new Date().toISOString().slice(0, 10);
}

export default function TeamTracking() {
  const { user, loading: authLoading } = useAuth();
  const { role, loading: roleLoading } = useUserRole();

  const isManager = !roleLoading && role === "manager";

  const [storeId, setStoreId] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const [memberships, setMemberships] = useState<MembershipRow[]>([]);
  const [directoryById, setDirectoryById] = useState<Map<string, DirectoryUser>>(new Map());
  const [actions, setActions] = useState<ActionRow[]>([]);

  const [busyId, setBusyId] = useState<string | null>(null);

  const roleRequestsQuery = useQuery({
    queryKey: ["role-requests", "pending"],
    enabled: isManager,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("role-requests-admin", {
        body: { action: "list", status: "pending" },
      });
      if (error) throw error;
      return (data?.requests ?? []) as RoleRequestRow[];
    },
  });

  const decideRoleRequest = async (requestId: string, decision: "approve" | "reject") => {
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
      await roleRequestsQuery.refetch();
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

  const refresh = async (nextStoreId?: string) => {
    if (!user) return;
    if (!isManager) return;

    const targetStoreId = (nextStoreId ?? storeId).trim();
    if (!targetStoreId) return;

    setLoading(true);
    try {
      const teamRes = await supabase
        .from("store_memberships")
        .select("member_user_id,store_id")
        .eq("manager_user_id", user.id)
        .eq("store_id", targetStoreId)
        .order("created_at", { ascending: false });
      if (teamRes.error) throw teamRes.error;

      const teamRows = (teamRes.data ?? []) as MembershipRow[];
      setMemberships(teamRows);

      const memberIds = Array.from(new Set(teamRows.map((m) => m.member_user_id)));
      if (memberIds.length === 0) {
        setDirectoryById(new Map());
        setActions([]);
        return;
      }

      const [dirRes, actionsRes] = await Promise.all([
        supabase.from("user_directory").select("user_id,display_name").in("user_id", memberIds).limit(500),
        supabase
          .from("actions")
          .select("id,user_id,title,subtitle,status,day,revenue_impact,created_at")
          .eq("scope", "team")
          .eq("manager_user_id", user.id)
          .eq("store_id", targetStoreId)
          .eq("day", todayISODate())
          .order("created_at", { ascending: true }),
      ]);

      if (dirRes.error) throw dirRes.error;
      if (actionsRes.error) throw actionsRes.error;

      const map = new Map<string, DirectoryUser>();
      for (const u of (dirRes.data ?? []) as DirectoryUser[]) map.set(u.user_id, u);
      setDirectoryById(map);

      setActions((actionsRes.data ?? []) as ActionRow[]);
    } catch (e) {
      console.error("team tracking refresh failed", e);
      toast({ title: "Échec", description: "Impossible de charger le suivi équipe." });
    } finally {
      setLoading(false);
    }
  };

  // Fetch the list of stores managed by this manager (derived from memberships).
  const storesQuery = useMemo(() => ({ enabled: isManager && !!user }), [isManager, user]);

  const [storeOptions, setStoreOptions] = useState<Array<{ id: string; label: string }>>([]);
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!storesQuery.enabled || !user) return;
      try {
        const { data, error } = await supabase
          .from("store_memberships")
          .select("store_id")
          .eq("manager_user_id", user.id)
          .limit(1000);
        if (error) throw error;
        const uniq = Array.from(new Set((data ?? []).map((r) => r.store_id))).filter(Boolean);
        // Resolve labels
        const { data: storesData, error: storesError } = await supabase
          .from("stores")
          .select("id,label")
          .in("id", uniq)
          .limit(1000);
        if (storesError) throw storesError;
        const options = (storesData ?? []) as Array<{ id: string; label: string }>;
        if (cancelled) return;
        setStoreOptions(options.sort((a, b) => a.label.localeCompare(b.label)));
        if (!storeId && options[0]?.id) setStoreId(options[0].id);
      } catch (e) {
        console.error("team tracking stores load failed", e);
        toast({ title: "Échec", description: "Impossible de charger la liste des magasins." });
      }
    };
    run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storesQuery.enabled, user?.id]);

  useEffect(() => {
    if (!isManager) return;
    if (!storeId) return;
    void refresh(storeId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isManager, storeId]);

  // IMPORTANT: keep all hooks unconditional (no early returns before hooks)
  const memberList = useMemo(() => {
    const uniq = new Map<string, { user_id: string; display_name: string }>();
    for (const m of memberships) {
      const name = directoryById.get(m.member_user_id)?.display_name || m.member_user_id.slice(0, 8);
      uniq.set(m.member_user_id, { user_id: m.member_user_id, display_name: name });
    }
    return Array.from(uniq.values()).sort((a, b) => a.display_name.localeCompare(b.display_name));
  }, [directoryById, memberships]);

  const actionsByUser = useMemo(() => {
    const map = new Map<string, ActionRow[]>();
    for (const a of actions) {
      const prev = map.get(a.user_id) ?? [];
      prev.push(a);
      map.set(a.user_id, prev);
    }
    return map;
  }, [actions]);

  const kpis = useMemo(() => {
    const total = actions.length;
    const done = actions.filter((a) => a.status === "done").length;
    const pending = actions.filter((a) => a.status === "pending").length;
    const delegated = actions.filter((a) => a.status === "delegated").length;
    const revenue = actions.reduce((sum, a) => sum + (typeof a.revenue_impact === "number" ? a.revenue_impact : 0), 0);
    return { total, done, pending, delegated, revenue };
  }, [actions]);

  const currentStoreLabel = useMemo(() => {
    const found = storeOptions.find((s) => s.id === storeId);
    return found?.label ?? storeId ?? "—";
  }, [storeId, storeOptions]);

  if (!authLoading && !user) return <Navigate to="/auth" replace />;
  if (!roleLoading && role !== "manager") return <Navigate to="/" replace />;

  return (
    <div className="app-container">
      <AppHeader
        title="Équipe"
        subtitle={storeId ? `${currentStoreLabel} • ${todayISODate()}` : "Choisir un magasin"}
        left={<SidebarTrigger className="mt-0.5" />}
        right={
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              await Promise.all([refresh(), roleRequestsQuery.refetch()]);
            }}
            disabled={loading || !storeId || roleRequestsQuery.isFetching}
          >
            <RefreshCw className={"mr-2 h-4 w-4 " + (loading ? "animate-spin" : "")} />
            Actualiser
          </Button>
        }
      />

      <main className="px-5 py-6 space-y-4">
        <Card className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                  <StoreIcon className="w-4 h-4 text-primary" />
                </div>
                <h2 className="font-semibold text-foreground">Magasin</h2>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                KPIs et actions du jour par membre.
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3">
            <Select
              value={storeId}
              onValueChange={(v) => {
                setStoreId(v);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner un magasin" />
              </SelectTrigger>
              <SelectContent>
                {storeOptions.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {storeOptions.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun magasin n’est lié à ton équipe pour l’instant.</p>
            ) : null}
          </div>
        </Card>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Actions</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{kpis.total}</p>
          </Card>
          <Card className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Terminées</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{kpis.done}</p>
          </Card>
          <Card className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">En cours</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{kpis.pending}</p>
          </Card>
          <Card className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Gain potentiel</p>
            <p className="mt-1 text-2xl font-bold text-foreground">+{kpis.revenue}€</p>
          </Card>
        </div>

        <Card className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Users className="w-4 h-4 text-primary" />
            </div>
            <h2 className="font-semibold text-foreground">Membres</h2>
            <span className="text-sm text-muted-foreground">({memberList.length})</span>
          </div>

          {loading ? (
            <p className="mt-4 text-sm text-muted-foreground">Chargement…</p>
          ) : memberList.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">Aucun membre assigné à ce magasin.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {memberList.map((m) => {
                const list = actionsByUser.get(m.user_id) ?? [];
                const done = list.filter((a) => a.status === "done").length;
                return (
                  <div key={m.user_id} className="rounded-xl border border-border p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">{m.display_name}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {list.length} action{list.length > 1 ? "s" : ""} • {done} terminée{done > 1 ? "s" : ""}
                        </p>
                      </div>
                    </div>

                    {list.length === 0 ? (
                      <p className="mt-3 text-sm text-muted-foreground">Aucune action déléguée aujourd’hui.</p>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {list.map((a) => (
                          <li key={a.id} className="rounded-lg bg-secondary px-3 py-2">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-foreground truncate">{a.title}</p>
                                <p className="text-xs text-muted-foreground truncate">{a.subtitle}</p>
                              </div>
                              <span className="text-xs text-muted-foreground shrink-0">
                                {a.status === "done" ? "Fait" : a.status === "delegated" ? "Déléguée" : "À faire"}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="rounded-2xl border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">Demandes manager</h2>
              <p className="mt-1 text-sm text-muted-foreground">Approuver ou refuser les demandes.</p>
            </div>
          </div>

          <div className="mt-4">
            {roleRequestsQuery.isLoading ? (
              <p className="text-sm text-muted-foreground">Chargement…</p>
            ) : roleRequestsQuery.isError ? (
              <p className="text-sm text-destructive">Erreur de chargement.</p>
            ) : (roleRequestsQuery.data ?? []).length === 0 ? (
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
                  {(roleRequestsQuery.data ?? []).map((r) => {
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
                            <Button size="sm" onClick={() => decideRoleRequest(r.id, "approve")} disabled={disabled}>
                              <Check className="mr-2 h-4 w-4" />
                              Approuver
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => decideRoleRequest(r.id, "reject")}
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
      </main>
    </div>
  );
}
