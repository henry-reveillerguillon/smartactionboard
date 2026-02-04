import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Users, 
  Shield, 
  RefreshCw, 
  UserPlus, 
  UserMinus, 
  Store, 
  UserCheck,
  AlertCircle,
  ChevronRight
} from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { useStores } from "@/hooks/useStores";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { z } from "zod";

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

export default function TeamTracking() {
  const { user, profile, loading: authLoading } = useAuth();
  const { role, loading: roleLoading } = useUserRole();
  const { stores, loading: storesLoading, getStore } = useStores();
  
  const [loading, setLoading] = useState(false);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [availableUsers, setAvailableUsers] = useState<AvailableUser[]>([]);
  const [memberToRemove, setMemberToRemove] = useState<TeamMember | null>(null);
  const [addingUserId, setAddingUserId] = useState<string | null>(null);

  const isManager = !roleLoading && role === "manager";
  const defaultStoreId = profile?.store_id ?? null;
  const currentStore = getStore(defaultStoreId ?? "");
  const managerUserId = user?.id ?? "";

  // Fetch team members and available users
  const refresh = useCallback(async () => {
    if (!managerUserId) return;
    
    setLoading(true);
    try {
      // Fetch available users (no store assigned) via edge function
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

  // Assign a user to the store
  const assignUserToStore = useCallback(async (userId: string) => {
    const uid = uuidSchema.safeParse(userId);
    if (!uid.success || !defaultStoreId) return;

    setAddingUserId(userId);
    try {
      const { data, error } = await supabase.functions.invoke("assign-store-member", {
        body: { targetUserId: userId, storeId: defaultStoreId },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({ title: "Membre ajouté ✓", description: "Le collaborateur a rejoint votre équipe." });
      await refresh();
    } catch (e) {
      console.error("assign store failed", e);
      toast({ title: "Échec", description: "Impossible d'ajouter ce membre." });
    } finally {
      setAddingUserId(null);
    }
  }, [refresh, defaultStoreId]);

  // Remove a member from the team
  const confirmRemoveMember = useCallback(async () => {
    if (!memberToRemove) return;
    
    const parsed = uuidSchema.safeParse(memberToRemove.user_id);
    if (!parsed.success) return;

    setLoading(true);
    try {
      const { error } = await supabase.functions.invoke("unassign-store-member", {
        body: { targetUserId: memberToRemove.user_id },
      });
      if (error) throw error;
      toast({ title: "Membre retiré", description: "Le collaborateur a quitté l'équipe." });
      setMemberToRemove(null);
      await refresh();
    } catch (e) {
      console.error("remove member failed", e);
      toast({ title: "Échec", description: "Impossible de retirer ce membre." });
    } finally {
      setLoading(false);
    }
  }, [refresh, memberToRemove]);

  if (authLoading || roleLoading) {
    return (
      <div className="min-h-dvh bg-background flex items-center justify-center">
        <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!roleLoading && !isManager) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader
        title="Mon équipe"
        subtitle={currentStore ? currentStore.label : "Gestion des collaborateurs"}
        left={<SidebarTrigger className="mt-0.5" />}
        right={
          <Button variant="ghost" size="sm" onClick={refresh} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        }
      />

      <main className="px-4 py-6 sm:px-6">
        <div className="mx-auto w-full max-w-3xl space-y-6">
          
          {/* Store context banner */}
          {!defaultStoreId ? (
            <Card className="border-warning/50 bg-warning/5 p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-warning shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">Aucun magasin assigné</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Configurez d'abord votre magasin dans les paramètres pour gérer votre équipe.
                  </p>
                </div>
              </div>
            </Card>
          ) : (
            <Card className="border-primary/20 bg-primary/5 p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Store className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-foreground">{currentStore?.label}</p>
                  <p className="text-sm text-muted-foreground">
                    {teamMembers.length} collaborateur{teamMembers.length !== 1 ? "s" : ""} dans l'équipe
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* Two-column layout on larger screens */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Left: Current team */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-primary" />
                <h2 className="font-semibold text-foreground">Équipe actuelle</h2>
              </div>
              
              <div className="space-y-2">
                {!defaultStoreId ? (
                  <Card className="p-4 text-center">
                    <p className="text-sm text-muted-foreground">
                      Assignez-vous à un magasin pour voir votre équipe.
                    </p>
                  </Card>
                ) : teamMembers.length === 0 ? (
                  <Card className="p-6 text-center">
                    <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-muted flex items-center justify-center">
                      <Users className="w-6 h-6 text-muted-foreground" />
                    </div>
                    <p className="font-medium text-foreground">Équipe vide</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Ajoutez des collaborateurs depuis la liste ci-contre.
                    </p>
                  </Card>
                ) : (
                  <AnimatePresence mode="popLayout">
                    {teamMembers.map((member, idx) => (
                      <motion.div
                        key={member.user_id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ delay: idx * 0.03 }}
                      >
                        <Card className="p-3 hover:border-primary/30 transition-colors">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-medium ${
                                member.role === "manager" 
                                  ? "bg-primary/10 text-primary" 
                                  : "bg-secondary text-muted-foreground"
                              }`}>
                                {(member.display_name ?? "?")[0].toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-foreground truncate">
                                  {member.display_name || `Utilisateur ${member.user_id.slice(0, 6)}`}
                                </p>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  {member.role === "manager" ? (
                                    <Badge variant="secondary" className="text-xs gap-1 bg-primary/10 text-primary border-0">
                                      <Shield className="w-3 h-3" />
                                      Manager
                                    </Badge>
                                  ) : (
                                    <Badge variant="secondary" className="text-xs border-0">
                                      Équipe
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-8 w-8"
                              onClick={() => setMemberToRemove(member)}
                              disabled={loading}
                            >
                              <UserMinus className="w-4 h-4" />
                            </Button>
                          </div>
                        </Card>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}
              </div>
            </section>

            {/* Right: Available users to add */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-success" />
                <h2 className="font-semibold text-foreground">Utilisateurs disponibles</h2>
              </div>
              
              <div className="space-y-2">
                {availableUsers.length === 0 ? (
                  <Card className="p-6 text-center">
                    <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-success/10 flex items-center justify-center">
                      <UserCheck className="w-6 h-6 text-success" />
                    </div>
                    <p className="font-medium text-foreground">Tout le monde est assigné</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Tous les utilisateurs ont déjà un magasin.
                    </p>
                  </Card>
                ) : (
                  <>
                    <p className="text-xs text-muted-foreground">
                      {availableUsers.length} utilisateur{availableUsers.length !== 1 ? "s" : ""} sans magasin
                    </p>
                    <AnimatePresence mode="popLayout">
                      {availableUsers.map((user, idx) => (
                        <motion.div
                          key={user.user_id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: 20 }}
                          transition={{ delay: idx * 0.03 }}
                        >
                          <Card className="p-3 hover:border-success/30 transition-colors">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center text-sm font-medium text-muted-foreground">
                                  {(user.display_name ?? "?")[0].toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-medium text-foreground truncate">
                                    {user.display_name || `Utilisateur ${user.user_id.slice(0, 6)}`}
                                  </p>
                                  <p className="text-xs text-muted-foreground">Non assigné</p>
                                </div>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                className="shrink-0 gap-1.5 border-success/30 text-success hover:bg-success/10 hover:text-success"
                                onClick={() => assignUserToStore(user.user_id)}
                                disabled={loading || addingUserId === user.user_id || !defaultStoreId}
                              >
                                {addingUserId === user.user_id ? (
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
                  </>
                )}
              </div>
            </section>
          </div>
        </div>
      </main>

      {/* Confirmation Dialog */}
      <AlertDialog open={!!memberToRemove} onOpenChange={(open) => !open && setMemberToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retirer ce collaborateur ?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium text-foreground">
                {memberToRemove?.display_name || `Utilisateur ${memberToRemove?.user_id.slice(0, 6)}`}
              </span>{" "}
              sera retiré de l'équipe et n'aura plus accès aux tâches déléguées.
              <br /><br />
              Vous pourrez le réassigner ultérieurement si nécessaire.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmRemoveMember}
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
