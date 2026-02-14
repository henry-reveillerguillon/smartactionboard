import { useCallback, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  Building2,
  UserPlus,
  UserMinus,
  UserCheck,
  RefreshCw,
  Shield,
  Search,
} from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

type StoreRow = { id: string; label: string };
type ProfileRow = {
  user_id: string;
  first_name: string | null;
  last_name: string | null;
  display_name: string | null;
  store_id: string | null;
};
type AvailableUser = {
  user_id: string;
  display_name: string | null;
};
type RoleRow = {
  user_id: string;
  role: "manager" | "equipe" | "siege";
};

const profileName = (p: ProfileRow | { display_name: string | null }) => {
  if ("first_name" in p && (p.first_name || p.last_name))
    return `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim();
  return p.display_name ?? "—";
};

export default function SiegeTeam() {
  const { user, loading: authLoading } = useAuth();
  const { role, loading: roleLoading } = useUserRole();

  const [selectedStoreId, setSelectedStoreId] = useState<string>("__all__");
  const [searchQuery, setSearchQuery] = useState("");
  const [memberToRemove, setMemberToRemove] = useState<{
    user_id: string;
    display_name: string;
    store_label: string;
  } | null>(null);
  const [removingMember, setRemovingMember] = useState(false);
  const [addingUserId, setAddingUserId] = useState<string | null>(null);
  const [assignStoreId, setAssignStoreId] = useState<string>("");

  // ─── Data queries ──────────────────────────────────────
  const storesQuery = useQuery({
    queryKey: ["siege-team-stores"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stores")
        .select("id, label")
        .order("label");
      if (error) throw error;
      return (data ?? []) as StoreRow[];
    },
  });

  const profilesQuery = useQuery({
    queryKey: ["siege-team-profiles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, display_name, store_id");
      if (error) throw error;
      return (data ?? []) as ProfileRow[];
    },
  });

  const rolesQuery = useQuery({
    queryKey: ["siege-team-roles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("user_id, role");
      if (error) throw error;
      return (data ?? []) as RoleRow[];
    },
  });

  const availableUsersQuery = useQuery({
    queryKey: ["siege-team-available"],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("list-unassigned-users");
      if (error) throw error;
      return (data?.users ?? []) as AvailableUser[];
    },
  });

  const stores = storesQuery.data ?? [];
  const profiles = profilesQuery.data ?? [];
  const roles = rolesQuery.data ?? [];
  const availableUsers = availableUsersQuery.data ?? [];
  const loading =
    storesQuery.isLoading || profilesQuery.isLoading || rolesQuery.isLoading;

  const roleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of roles) map.set(r.user_id, r.role);
    return map;
  }, [roles]);

  const storeMap = useMemo(() => {
    const map = new Map<string, StoreRow>();
    for (const s of stores) map.set(s.id, s);
    return map;
  }, [stores]);

  // ─── Filtered members ─────────────────────────────────
  const filteredMembers = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    let filtered = profiles.filter((p) => p.store_id);

    if (selectedStoreId !== "__all__") {
      filtered = filtered.filter((p) => p.store_id === selectedStoreId);
    }

    if (term) {
      filtered = filtered.filter((p) => {
        const name = profileName(p).toLowerCase();
        const storeName = storeMap.get(p.store_id ?? "")?.label.toLowerCase() ?? "";
        const role = roleMap.get(p.user_id) ?? "";
        return (
          name.includes(term) ||
          storeName.includes(term) ||
          role.includes(term)
        );
      });
    }

    return filtered.sort((a, b) => {
      const storeA = storeMap.get(a.store_id ?? "")?.label ?? "";
      const storeB = storeMap.get(b.store_id ?? "")?.label ?? "";
      if (storeA !== storeB) return storeA.localeCompare(storeB);
      return profileName(a).localeCompare(profileName(b));
    });
  }, [profiles, selectedStoreId, searchQuery, storeMap, roleMap]);

  // Group by store
  const membersByStore = useMemo(() => {
    const map = new Map<string, ProfileRow[]>();
    for (const p of filteredMembers) {
      const sid = p.store_id ?? "";
      const prev = map.get(sid) ?? [];
      prev.push(p);
      map.set(sid, prev);
    }
    return map;
  }, [filteredMembers]);

  // Stats
  const totalAssigned = profiles.filter((p) => p.store_id).length;
  const totalUnassigned = availableUsers.length;

  // ─── Actions ───────────────────────────────────────────
  const refetchAll = useCallback(async () => {
    await Promise.all([
      profilesQuery.refetch(),
      availableUsersQuery.refetch(),
      rolesQuery.refetch(),
    ]);
  }, [profilesQuery, availableUsersQuery, rolesQuery]);

  const assignUser = useCallback(
    async (userId: string, storeId: string) => {
      if (!storeId) {
        toast({ title: "Erreur", description: "Sélectionnez un magasin cible." });
        return;
      }
      setAddingUserId(userId);
      try {
        const { data, error } = await supabase.functions.invoke("assign-store-member", {
          body: { targetUserId: userId, storeId },
        });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        toast({
          title: "Membre assigné ✓",
          description: `Collaborateur ajouté à ${storeMap.get(storeId)?.label ?? storeId}.`,
        });
        await refetchAll();
      } catch (e) {
        console.error("assign failed", e);
        toast({ title: "Échec", description: "Impossible d'assigner ce membre." });
      } finally {
        setAddingUserId(null);
      }
    },
    [refetchAll, storeMap],
  );

  const confirmRemoveMember = useCallback(async () => {
    if (!memberToRemove) return;
    setRemovingMember(true);
    try {
      const { error } = await supabase.functions.invoke("unassign-store-member", {
        body: { targetUserId: memberToRemove.user_id },
      });
      if (error) throw error;
      toast({
        title: "Membre retiré",
        description: `${memberToRemove.display_name} a été retiré de ${memberToRemove.store_label}.`,
      });
      setMemberToRemove(null);
      await refetchAll();
    } catch (e) {
      console.error("unassign failed", e);
      toast({ title: "Échec", description: "Impossible de retirer ce membre." });
    } finally {
      setRemovingMember(false);
    }
  }, [memberToRemove, refetchAll]);

  // ─── Guards ────────────────────────────────────────────
  if (authLoading || roleLoading) {
    return (
      <div className="min-h-dvh bg-background flex items-center justify-center">
        <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!roleLoading && role !== "siege") {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader
        title="Gestion des équipes"
        subtitle={`${totalAssigned} assigné${totalAssigned !== 1 ? "s" : ""} · ${totalUnassigned} disponible${totalUnassigned !== 1 ? "s" : ""}`}
        left={<SidebarTrigger className="mt-0.5" />}
        right={
          <Button
            variant="ghost"
            size="sm"
            onClick={refetchAll}
            disabled={loading}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        }
      />

      <main className="px-4 py-6 sm:px-6">
        <div className="mx-auto w-full max-w-4xl space-y-6">
          {/* ─── Filters ──────────────────────────────── */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher un collaborateur…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={selectedStoreId} onValueChange={setSelectedStoreId}>
              <SelectTrigger className="w-full sm:w-[220px]">
                <SelectValue placeholder="Tous les magasins" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Tous les magasins</SelectItem>
                {stores.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              {/* ─── Left: Assigned members (3 cols) ──── */}
              <section className="lg:col-span-3 space-y-4">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-primary" />
                  <h2 className="font-semibold text-foreground">
                    Collaborateurs assignés
                  </h2>
                  <Badge variant="secondary" className="text-xs">
                    {filteredMembers.length}
                  </Badge>
                </div>

                {filteredMembers.length === 0 ? (
                  <Card className="p-6 text-center">
                    <Users className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">
                      {searchQuery || selectedStoreId !== "__all__"
                        ? "Aucun résultat pour cette recherche"
                        : "Aucun collaborateur assigné"}
                    </p>
                  </Card>
                ) : (
                  <div className="space-y-5">
                    {Array.from(membersByStore.entries()).map(
                      ([storeId, members]) => {
                        const storeName =
                          storeMap.get(storeId)?.label ?? storeId;
                        return (
                          <div key={storeId} className="space-y-2">
                            <div className="flex items-center gap-2">
                              <Building2 className="w-3.5 h-3.5 text-muted-foreground" />
                              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                                {storeName}
                              </span>
                              <Badge
                                variant="outline"
                                className="text-[10px]"
                              >
                                {members.length}
                              </Badge>
                            </div>

                            <AnimatePresence mode="popLayout">
                              {members.map((member, idx) => {
                                const memberRole =
                                  roleMap.get(member.user_id) ?? "equipe";
                                return (
                                  <motion.div
                                    key={member.user_id}
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, x: -20 }}
                                    transition={{ delay: idx * 0.02 }}
                                  >
                                    <Card className="p-3 hover:border-primary/30 transition-colors">
                                      <div className="flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-3 min-w-0">
                                          <div
                                            className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-medium shrink-0 ${
                                              memberRole === "manager"
                                                ? "bg-primary/10 text-primary"
                                                : memberRole === "siege"
                                                  ? "bg-amber-500/10 text-amber-600"
                                                  : "bg-secondary text-muted-foreground"
                                            }`}
                                          >
                                            {profileName(member)[0]?.toUpperCase() ??
                                              "?"}
                                          </div>
                                          <div className="min-w-0">
                                            <p className="font-medium text-foreground truncate text-sm">
                                              {profileName(member)}
                                            </p>
                                            <div className="flex items-center gap-1.5 mt-0.5">
                                              {memberRole === "manager" ? (
                                                <Badge
                                                  variant="secondary"
                                                  className="text-[10px] gap-1 bg-primary/10 text-primary border-0"
                                                >
                                                  <Shield className="w-2.5 h-2.5" />
                                                  Manager
                                                </Badge>
                                              ) : memberRole === "siege" ? (
                                                <Badge
                                                  variant="secondary"
                                                  className="text-[10px] gap-1 bg-amber-500/10 text-amber-600 border-0"
                                                >
                                                  <Building2 className="w-2.5 h-2.5" />
                                                  Siège
                                                </Badge>
                                              ) : (
                                                <Badge
                                                  variant="secondary"
                                                  className="text-[10px] border-0"
                                                >
                                                  Équipe
                                                </Badge>
                                              )}
                                            </div>
                                          </div>
                                        </div>
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-8 w-8 shrink-0"
                                          onClick={() =>
                                            setMemberToRemove({
                                              user_id: member.user_id,
                                              display_name:
                                                profileName(member),
                                              store_label: storeName,
                                            })
                                          }
                                        >
                                          <UserMinus className="w-4 h-4" />
                                        </Button>
                                      </div>
                                    </Card>
                                  </motion.div>
                                );
                              })}
                            </AnimatePresence>
                          </div>
                        );
                      },
                    )}
                  </div>
                )}
              </section>

              {/* ─── Right: Available users (2 cols) ──── */}
              <section className="lg:col-span-2 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-success" />
                    <h2 className="font-semibold text-foreground">
                      Disponibles
                    </h2>
                    <Badge variant="secondary" className="text-xs">
                      {availableUsers.length}
                    </Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => availableUsersQuery.refetch()}
                    disabled={availableUsersQuery.isRefetching}
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${availableUsersQuery.isRefetching ? "animate-spin" : ""}`}
                    />
                  </Button>
                </div>

                {availableUsersQuery.isLoading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-16 rounded-xl" />
                    <Skeleton className="h-16 rounded-xl" />
                  </div>
                ) : availableUsers.length === 0 ? (
                  <Card className="p-6 text-center">
                    <UserCheck className="w-8 h-8 text-success/30 mx-auto mb-2" />
                    <p className="font-medium text-foreground text-sm">
                      Tout le monde est assigné
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Aucun utilisateur sans magasin.
                    </p>
                  </Card>
                ) : (
                  <div className="space-y-2">
                    {/* Store selector for assignment */}
                    <Select
                      value={assignStoreId}
                      onValueChange={setAssignStoreId}
                    >
                      <SelectTrigger className="w-full text-sm">
                        <SelectValue placeholder="Magasin cible…" />
                      </SelectTrigger>
                      <SelectContent>
                        {stores.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <AnimatePresence mode="popLayout">
                      {availableUsers.map((u, idx) => (
                        <motion.div
                          key={u.user_id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: 20 }}
                          transition={{ delay: idx * 0.02 }}
                        >
                          <Card className="p-3 hover:border-success/30 transition-colors">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center text-sm font-medium text-muted-foreground shrink-0">
                                  {(u.display_name ?? "?")[0].toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-foreground truncate">
                                    {u.display_name ||
                                      `Utilisateur ${u.user_id.slice(0, 6)}`}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    Non assigné
                                  </p>
                                </div>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                className="shrink-0 gap-1.5 border-success/30 text-success hover:bg-success/10 hover:text-success"
                                onClick={() =>
                                  assignUser(u.user_id, assignStoreId)
                                }
                                disabled={
                                  !assignStoreId ||
                                  addingUserId === u.user_id
                                }
                              >
                                {addingUserId === u.user_id ? (
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <UserPlus className="w-3.5 h-3.5" />
                                )}
                                Ajouter
                              </Button>
                            </div>
                          </Card>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </main>

      {/* Remove member confirmation */}
      <AlertDialog
        open={!!memberToRemove}
        onOpenChange={(open) => !open && setMemberToRemove(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retirer ce collaborateur ?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium text-foreground">
                {memberToRemove?.display_name}
              </span>{" "}
              sera retiré de{" "}
              <span className="font-medium text-foreground">
                {memberToRemove?.store_label}
              </span>{" "}
              et n'aura plus accès aux tâches déléguées de ce magasin.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmRemoveMember}
              disabled={removingMember}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              <UserMinus className="w-4 h-4 mr-2" />
              Retirer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
