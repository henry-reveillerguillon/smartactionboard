import { useCallback, useEffect, useState } from "react";
import { Users, Shield, RefreshCw, UserPlus, UserMinus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useStores } from "@/hooks/useStores";
import { z } from "zod";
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

type TeamMember = {
  user_id: string;
  display_name: string | null;
  store_id: string | null;
  role: "manager" | "equipe";
};

type AvailableUser = {
  user_id: string;
  display_name: string | null;
};

const uuidSchema = z.string().uuid();

export function TeamManagementCard({
  managerUserId,
  defaultStoreId,
}: {
  managerUserId: string;
  defaultStoreId?: string | null;
}) {
  const { stores, loading: storesLoading, getStore } = useStores();
  const [loading, setLoading] = useState(false);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [availableUsers, setAvailableUsers] = useState<AvailableUser[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedStoreId, setSelectedStoreId] = useState<string>(defaultStoreId ?? "");
  const [memberToRemove, setMemberToRemove] = useState<TeamMember | null>(null);

  // Fetch team members: users with the same store_id as the manager (excluding manager)
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      // Fetch available users (no store assigned) via edge function to bypass RLS
      const { data: unassignedResponse, error: unassignedError } = await supabase
        .functions.invoke("list-unassigned-users");

      if (unassignedError) {
        console.error("Failed to fetch unassigned users", unassignedError);
      } else {
        setAvailableUsers((unassignedResponse?.users ?? []) as AvailableUser[]);
      }

      // If no store, skip team fetch
      if (!defaultStoreId) {
        setTeamMembers([]);
        setLoading(false);
        return;
      }

      const { data: profiles, error } = await supabase
        .from("profiles")
        .select("user_id,display_name,store_id")
        .eq("store_id", defaultStoreId)
        .neq("user_id", managerUserId)
        .order("display_name", { ascending: true });

      if (error) throw error;

      // Fetch roles for these users
      const userIds = (profiles ?? []).map((p) => p.user_id);
      let roleMap: Record<string, "manager" | "equipe"> = {};
      
      if (userIds.length > 0) {
        const { data: roles } = await supabase
          .from("user_roles")
          .select("user_id,role")
          .in("user_id", userIds);
        
        for (const r of roles ?? []) {
          roleMap[r.user_id] = r.role as "manager" | "equipe";
        }
      }

      const membersWithRoles: TeamMember[] = (profiles ?? []).map((p) => ({
        ...p,
        role: roleMap[p.user_id] ?? "equipe",
      }));

      setTeamMembers(membersWithRoles);
    } catch (e) {
      console.error("team refresh failed", e);
      toast({ title: "Échec", description: "Impossible de charger l'équipe." });
    } finally {
      setLoading(false);
    }
  }, [managerUserId, defaultStoreId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Keep a sensible default store selected
  useEffect(() => {
    if (selectedStoreId) return;
    if (defaultStoreId) {
      setSelectedStoreId(defaultStoreId);
      return;
    }
    if (stores[0]?.id) setSelectedStoreId(stores[0].id);
  }, [defaultStoreId, selectedStoreId, stores]);

  // Assign a user to a store via edge function to bypass RLS
  const assignUserToStore = useCallback(async () => {
    const uid = uuidSchema.safeParse(selectedUserId);
    if (!uid.success) return;

    const storeId = z.string().min(1).max(60).safeParse(selectedStoreId);
    if (!storeId.success) return;

    setLoading(true);
    try {
      // Use edge function to bypass RLS restrictions
      const { data, error } = await supabase.functions.invoke("assign-store-member", {
        body: { targetUserId: selectedUserId, storeId: selectedStoreId },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({ title: "Membre assigné", description: "Le magasin du membre a été mis à jour." });
      setSelectedUserId("");
      await refresh();
    } catch (e) {
      console.error("assign store failed", e);
      toast({ title: "Échec", description: "Impossible d'assigner ce membre." });
    } finally {
      setLoading(false);
    }
  }, [refresh, selectedStoreId, selectedUserId]);

  // Promote a member to manager role
  const promoteToManager = useCallback(async (memberUserId: string) => {
    const parsed = uuidSchema.safeParse(memberUserId);
    if (!parsed.success) return;

    setLoading(true);
    try {
      const { error } = await supabase.functions.invoke("assign-user-role", {
        body: { targetUserId: memberUserId, role: "manager" },
      });
      if (error) throw error;
      toast({ title: "Rôle mis à jour", description: "Le membre est maintenant Manager." });
    } catch (e) {
      console.error("promote failed", e);
      toast({ title: "Échec", description: "Impossible de promouvoir ce membre." });
    } finally {
      setLoading(false);
    }
  }, []);

  // Remove a member from the team by setting store_id to null
  const confirmRemoveMember = useCallback(async () => {
    if (!memberToRemove) return;
    
    const parsed = uuidSchema.safeParse(memberToRemove.user_id);
    if (!parsed.success) return;

    setLoading(true);
    try {
      // Use a backend function to avoid RLS edge cases when managers unassign members.
      const { error } = await supabase.functions.invoke("unassign-store-member", {
        body: { targetUserId: memberToRemove.user_id },
      });
      if (error) throw error;
      toast({ title: "Membre retiré", description: "Le membre a été retiré de l'équipe." });
      setMemberToRemove(null);
      await refresh();
    } catch (e) {
      console.error("remove member failed", e);
      toast({ title: "Échec", description: "Impossible de retirer ce membre." });
    } finally {
      setLoading(false);
    }
  }, [refresh, memberToRemove]);

  const currentStore = getStore(defaultStoreId ?? "");

  return (
    <section className="bg-card rounded-2xl p-5 border border-border">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Users className="w-4 h-4 text-primary" />
            </div>
            <h2 className="font-semibold text-foreground">Gestion équipe</h2>
          </div>
          <p className="text-sm text-muted-foreground mt-2">
            {currentStore ? `Membres du magasin ${currentStore.label}` : "Aucun magasin assigné à votre profil."}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={refresh} disabled={loading}>
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Actualiser
        </Button>
      </div>

      {/* Assignment form - allows manager to assign any user to their store */}
      <div className="mt-4 grid gap-4">
        <div className="grid gap-2">
          <Label className="flex items-center gap-2">
            <UserPlus className="w-4 h-4" />
            Ajouter un membre au magasin
          </Label>
          <Select value={selectedUserId} onValueChange={setSelectedUserId}>
            <SelectTrigger className="h-10 w-full rounded-xl bg-secondary">
              <SelectValue placeholder="Choisir un utilisateur sans magasin" />
            </SelectTrigger>
            <SelectContent className="bg-popover border border-border z-50">
              {availableUsers.length === 0 ? (
                <SelectItem value="_empty" disabled>
                  Aucun utilisateur disponible
                </SelectItem>
              ) : (
                availableUsers.map((u) => (
                  <SelectItem key={u.user_id} value={u.user_id}>
                    {u.display_name || u.user_id.slice(0, 8)}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </div>

        {stores.length > 1 && (
          <div className="grid gap-2">
            <Label>Magasin cible</Label>
            <Select value={selectedStoreId} onValueChange={setSelectedStoreId}>
              <SelectTrigger className="h-10 w-full rounded-xl bg-secondary">
                <SelectValue placeholder="Sélectionner un magasin" />
              </SelectTrigger>
              <SelectContent>
                {stores.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <Button
          onClick={assignUserToStore}
          disabled={loading || storesLoading || !uuidSchema.safeParse(selectedUserId).success || !selectedStoreId}
          className="w-full"
        >
          Assigner au magasin
        </Button>

        {/* Unassigned users list */}
        <div className="rounded-xl border border-border p-4">
          <p className="text-sm font-medium text-foreground">
            Utilisateurs sans magasin ({availableUsers.length})
          </p>
          <div className="mt-3 grid gap-2">
            {availableUsers.length === 0 ? (
              <p className="text-sm text-muted-foreground">Tous les utilisateurs sont assignés à un magasin.</p>
            ) : (
              availableUsers.map((user) => (
                <div
                  key={user.user_id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-secondary px-3 py-2"
                >
                  <p className="text-sm font-medium text-foreground truncate">
                    {user.display_name || user.user_id.slice(0, 8)}
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="h-8 px-3"
                    onClick={() => {
                      setSelectedUserId(user.user_id);
                    }}
                    disabled={loading || selectedUserId === user.user_id}
                  >
                    <UserPlus className="w-4 h-4 mr-1" />
                    Sélectionner
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Team members list */}
        <div className="rounded-xl border border-border p-4">
          <p className="text-sm font-medium text-foreground">
            Équipe actuelle ({teamMembers.length} membre{teamMembers.length !== 1 ? "s" : ""})
          </p>
          <div className="mt-3 grid gap-2">
            {!defaultStoreId ? (
              <p className="text-sm text-muted-foreground">Vous n'êtes pas assigné à un magasin.</p>
            ) : teamMembers.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun membre dans ce magasin pour l'instant.</p>
            ) : (
              teamMembers.map((member) => (
                <div
                  key={member.user_id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-secondary px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {member.display_name || member.user_id.slice(0, 8)}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                        member.role === "manager"
                          ? "bg-primary/15 text-primary"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {member.role === "manager" && <Shield className="w-3 h-3" />}
                      {member.role === "manager" ? "Manager" : "Équipe"}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive hover:bg-destructive/10 h-8 w-8 p-0"
                    onClick={() => setMemberToRemove(member)}
                    disabled={loading}
                    title="Retirer de l'équipe"
                  >
                    <UserMinus className="w-4 h-4" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <AlertDialog open={!!memberToRemove} onOpenChange={(open) => !open && setMemberToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retirer ce membre ?</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir retirer{" "}
              <span className="font-medium text-foreground">
                {memberToRemove?.display_name || memberToRemove?.user_id.slice(0, 8)}
              </span>{" "}
              de l'équipe ? Cette action peut être annulée en réassignant le membre ultérieurement.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmRemoveMember}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Retirer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
