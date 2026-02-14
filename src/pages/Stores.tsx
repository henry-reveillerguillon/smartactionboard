import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Store as StoreIcon,
  Users,
  UserPlus,
  UserMinus,
  UserCheck,
  RefreshCw,
  Shield,
  AlertCircle,
} from "lucide-react";
import { z } from "zod";
import { motion, AnimatePresence } from "framer-motion";

import { AppHeader } from "@/components/AppHeader";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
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
import { useStores } from "@/hooks/useStores";
import { useUserRole } from "@/hooks/useUserRole";
import { toast } from "@/hooks/use-toast";
import { cityWeatherOptions } from "@/lib/weatherCities";
import type { CityWeather } from "@/components/WeatherCitySelect";
import { WeatherCitySelect } from "@/components/WeatherCitySelect";
import { supabase } from "@/integrations/supabase/client";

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

const storeLabelSchema = z.string().trim().min(1, "Nom requis").max(80, "80 caractères max");
const cityIdSchema = z.string().trim().min(1).max(40);
const uuidSchema = z.string().uuid();

export default function Stores() {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading, refreshProfile } = useAuth();
  const { role, loading: roleLoading } = useUserRole();
  const { stores, loading: storesLoading, getStore, updateStore } = useStores();

  const cityOptions: CityWeather[] = useMemo(() => cityWeatherOptions, []);

  const storeId = (profile?.store_id ?? "").trim();
  const store = useMemo(() => (storeId ? getStore(storeId) : null), [getStore, storeId]);

  // ─── Store settings state ─────────────────────────────
  const [draftLabel, setDraftLabel] = useState("");
  const [draftCityId, setDraftCityId] = useState(cityOptions[0]?.id ?? "");
  const [saving, setSaving] = useState(false);

  // ─── Team management state ────────────────────────────
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [availableUsers, setAvailableUsers] = useState<AvailableUser[]>([]);
  const [memberToRemove, setMemberToRemove] = useState<TeamMember | null>(null);
  const [addingUserId, setAddingUserId] = useState<string | null>(null);

  // Auth gate
  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
  }, [authLoading, navigate, user]);

  // Siege users should use their dedicated store list
  useEffect(() => {
    if (!roleLoading && role === "siege") navigate("/", { replace: true });
  }, [roleLoading, role, navigate]);

  const isManager = role === "manager";

  // Hydrate drafts from current store
  useEffect(() => {
    if (!store) return;
    setDraftLabel(store.label);
    setDraftCityId(store.city_id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store?.id]);

  const isDirty = useMemo(() => {
    if (!store) return false;
    return store.label !== draftLabel.trim() || store.city_id !== draftCityId.trim();
  }, [draftCityId, draftLabel, store]);

  const saveStore = useCallback(async () => {
    if (!isManager || !storeId) return;

    const labelParsed = storeLabelSchema.safeParse(draftLabel);
    const cityParsed = cityIdSchema.safeParse(draftCityId);
    if (!labelParsed.success || !cityParsed.success) {
      toast({ title: "Champs invalides", description: "Vérifie le nom et la ville." });
      return;
    }

    setSaving(true);
    try {
      await updateStore(storeId, { label: labelParsed.data, city_id: cityParsed.data });
      await refreshProfile();
      toast({ title: "Magasin mis à jour", description: "Réglages enregistrés." });
    } catch (e) {
      console.error("store settings update failed", e);
      toast({ title: "Échec", description: "Impossible d'enregistrer les réglages." });
    } finally {
      setSaving(false);
    }
  }, [draftCityId, draftLabel, isManager, refreshProfile, storeId, updateStore]);

  // ─── Team refresh ─────────────────────────────────────
  const refreshTeam = useCallback(async () => {
    if (!user?.id) return;

    setTeamLoading(true);
    try {
      // Fetch available users
      const { data: unassignedResponse, error: unassignedError } = await supabase
        .functions.invoke("list-unassigned-users");
      if (unassignedError) console.error("Failed to fetch unassigned users", unassignedError);
      else setAvailableUsers((unassignedResponse?.users ?? []) as AvailableUser[]);

      if (!storeId) {
        setTeamMembers([]);
        return;
      }

      const { data: profiles, error } = await supabase
        .from("profiles")
        .select("user_id,display_name,store_id")
        .eq("store_id", storeId)
        .neq("user_id", user.id)
        .order("display_name", { ascending: true });
      if (error) throw error;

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

      setTeamMembers(
        (profiles ?? []).map((p) => ({
          ...p,
          role: roleMap[p.user_id] ?? "equipe",
        })),
      );
    } catch (e) {
      console.error("team refresh failed", e);
      toast({ title: "Échec", description: "Impossible de charger l'équipe." });
    } finally {
      setTeamLoading(false);
    }
  }, [user?.id, storeId]);

  useEffect(() => {
    refreshTeam();
  }, [refreshTeam]);

  const assignUserToStore = useCallback(
    async (userId: string) => {
      const uid = uuidSchema.safeParse(userId);
      if (!uid.success || !storeId) return;

      setAddingUserId(userId);
      try {
        const { data, error } = await supabase.functions.invoke("assign-store-member", {
          body: { targetUserId: userId, storeId },
        });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);

        toast({ title: "Membre ajouté ✓", description: "Le collaborateur a rejoint votre équipe." });
        await refreshTeam();
      } catch (e) {
        console.error("assign store failed", e);
        toast({ title: "Échec", description: "Impossible d'ajouter ce membre." });
      } finally {
        setAddingUserId(null);
      }
    },
    [refreshTeam, storeId],
  );

  const confirmRemoveMember = useCallback(async () => {
    if (!memberToRemove) return;
    const parsed = uuidSchema.safeParse(memberToRemove.user_id);
    if (!parsed.success) return;

    setTeamLoading(true);
    try {
      const { error } = await supabase.functions.invoke("unassign-store-member", {
        body: { targetUserId: memberToRemove.user_id },
      });
      if (error) throw error;
      toast({ title: "Membre retiré", description: "Le collaborateur a quitté l'équipe." });
      setMemberToRemove(null);
      await refreshTeam();
    } catch (e) {
      console.error("remove member failed", e);
      toast({ title: "Échec", description: "Impossible de retirer ce membre." });
    } finally {
      setTeamLoading(false);
    }
  }, [refreshTeam, memberToRemove]);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader
        title="Gestion magasin"
        subtitle={store ? store.label : storesLoading ? "Chargement…" : "Magasin non défini"}
        left={<SidebarTrigger className="mt-0.5" />}
        right={
          isManager ? (
            <Button size="sm" variant="ghost" onClick={refreshTeam} disabled={teamLoading}>
              <RefreshCw className={`w-4 h-4 ${teamLoading ? "animate-spin" : ""}`} />
            </Button>
          ) : null
        }
      />

      <main className="px-4 py-6 sm:px-6">
        <div className="mx-auto w-full max-w-3xl space-y-6">
          {/* Restricted access banner */}
          {!roleLoading && !isManager && (
            <Card className="p-5 border-border">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center shrink-0">
                  <StoreIcon className="w-5 h-5 text-muted-foreground" />
                </div>
                <div>
                  <h2 className="font-semibold text-foreground">Accès restreint</h2>
                  <p className="text-sm text-muted-foreground mt-1">Cette page est réservée aux Managers.</p>
                </div>
              </div>
            </Card>
          )}

          {/* ─── Store Settings Card ─────────────────── */}
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <StoreIcon className="w-4 h-4 text-primary" />
              </div>
              <h2 className="font-semibold text-foreground">Réglages du magasin</h2>
            </div>

            {!storeId ? (
              <p className="mt-3 text-sm text-muted-foreground">Aucun magasin n'est associé à ton profil.</p>
            ) : storesLoading ? (
              <p className="mt-3 text-sm text-muted-foreground">Chargement…</p>
            ) : !store ? (
              <p className="mt-3 text-sm text-muted-foreground">Magasin introuvable (id: {storeId}).</p>
            ) : (
              <div className="mt-4 grid gap-4">
                <div className="grid gap-2">
                  <Label>Nom du magasin</Label>
                  <Input
                    value={draftLabel}
                    onChange={(e) => setDraftLabel(e.target.value)}
                    disabled={!isManager || saving}
                  />
                </div>

                <div className="grid gap-2">
                  <Label>Ville (météo)</Label>
                  <div className={!isManager ? "opacity-60 pointer-events-none" : undefined}>
                    <WeatherCitySelect value={draftCityId} options={cityOptions} onChange={setDraftCityId} />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <Button
                    variant="secondary"
                    disabled={!isDirty || saving || !isManager}
                    onClick={() => {
                      setDraftLabel(store.label);
                      setDraftCityId(store.city_id);
                    }}
                  >
                    Annuler
                  </Button>
                  <Button disabled={!isDirty || saving || !isManager} onClick={saveStore}>
                    Enregistrer
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {/* ─── Team Management Section ─────────────── */}
          {isManager && (
            <>
              <Separator />

              {!storeId ? (
                <Card className="border-amber-500/30 bg-amber-500/5 p-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-foreground">Aucun magasin assigné</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Configure d'abord ton magasin ci-dessus pour gérer ton équipe.
                      </p>
                    </div>
                  </div>
                </Card>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Left: Current team */}
                  <section className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-primary" />
                      <h2 className="font-semibold text-foreground">Équipe actuelle</h2>
                      <Badge variant="secondary" className="text-xs">
                        {teamMembers.length}
                      </Badge>
                    </div>

                    <div className="space-y-2">
                      {teamMembers.length === 0 ? (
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
                                    <div
                                      className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-medium ${
                                        member.role === "manager"
                                          ? "bg-primary/10 text-primary"
                                          : "bg-secondary text-muted-foreground"
                                      }`}
                                    >
                                      {(member.display_name ?? "?")[0].toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="font-medium text-foreground truncate">
                                        {member.display_name ||
                                          `Utilisateur ${member.user_id.slice(0, 6)}`}
                                      </p>
                                      <div className="flex items-center gap-1.5 mt-0.5">
                                        {member.role === "manager" ? (
                                          <Badge
                                            variant="secondary"
                                            className="text-xs gap-1 bg-primary/10 text-primary border-0"
                                          >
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
                                    disabled={teamLoading}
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

                  {/* Right: Available users */}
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
                            {availableUsers.length} utilisateur
                            {availableUsers.length !== 1 ? "s" : ""} sans magasin
                          </p>
                          <AnimatePresence mode="popLayout">
                            {availableUsers.map((u, idx) => (
                              <motion.div
                                key={u.user_id}
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, x: 20 }}
                                transition={{ delay: idx * 0.03 }}
                              >
                                <Card className="p-3 hover:border-success/30 transition-colors">
                                  <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center text-sm font-medium text-muted-foreground">
                                        {(u.display_name ?? "?")[0].toUpperCase()}
                                      </div>
                                      <div className="min-w-0">
                                        <p className="font-medium text-foreground truncate">
                                          {u.display_name ||
                                            `Utilisateur ${u.user_id.slice(0, 6)}`}
                                        </p>
                                        <p className="text-xs text-muted-foreground">Non assigné</p>
                                      </div>
                                    </div>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="shrink-0 gap-1.5 border-success/30 text-success hover:bg-success/10 hover:text-success"
                                      onClick={() => assignUserToStore(u.user_id)}
                                      disabled={teamLoading || addingUserId === u.user_id}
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
                        </>
                      )}
                    </div>
                  </section>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Remove member confirmation */}
      <AlertDialog open={!!memberToRemove} onOpenChange={(open) => !open && setMemberToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retirer ce collaborateur ?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium text-foreground">
                {memberToRemove?.display_name ||
                  `Utilisateur ${memberToRemove?.user_id.slice(0, 6)}`}
              </span>{" "}
              sera retiré de l'équipe et n'aura plus accès aux tâches déléguées.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmRemoveMember}
              disabled={teamLoading}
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
