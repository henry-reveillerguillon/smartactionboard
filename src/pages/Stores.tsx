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
  MapPin,
  Settings2,
  Clock,
} from "lucide-react";
import { z } from "zod";
import { motion, AnimatePresence } from "framer-motion";

import { RefreshButton } from "@/components/RefreshButton";
import { AppHeader } from "@/components/AppHeader";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { useStores } from "@/hooks/useStores";
import { useUserRole } from "@/hooks/useUserRole";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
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

// Avatar colors based on name hash
const avatarColors = [
  "bg-primary/15 text-primary",
  "bg-success/15 text-success",
  "bg-info/15 text-info",
  "bg-warning/15 text-warning",
  "bg-destructive/15 text-destructive",
];

function getAvatarColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return avatarColors[Math.abs(hash) % avatarColors.length];
}

export default function Stores() {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading, refreshProfile } = useAuth();
  const { role, loading: roleLoading } = useUserRole();
  const { stores, loading: storesLoading, getStore, updateStore } = useStores();
  const { flags: featureFlags } = useFeatureFlags();

  const cityOptions: CityWeather[] = useMemo(() => cityWeatherOptions, []);

  const storeId = (profile?.store_id ?? "").trim();
  const store = useMemo(() => (storeId ? getStore(storeId) : null), [getStore, storeId]);

  // ─── Store settings state
  const [draftLabel, setDraftLabel] = useState("");
  const [draftCityId, setDraftCityId] = useState(cityOptions[0]?.id ?? "");
  const [draftBriefTime, setDraftBriefTime] = useState("08:30");
  const [saving, setSaving] = useState(false);

  // ─── Team management state
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [availableUsers, setAvailableUsers] = useState<AvailableUser[]>([]);
  const [memberToRemove, setMemberToRemove] = useState<TeamMember | null>(null);
  const [addingUserId, setAddingUserId] = useState<string | null>(null);

  // Auth gate
  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
  }, [authLoading, navigate, user]);

  useEffect(() => {
    if (!roleLoading && role === "siege") navigate("/", { replace: true });
  }, [roleLoading, role, navigate]);

  const isManager = role === "manager";

  useEffect(() => {
    if (!store) return;
    setDraftLabel(store.label);
    setDraftCityId(store.city_id);
    setDraftBriefTime(store.brief_time ?? "08:30");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store?.id]);

  const isDirty = useMemo(() => {
    if (!store) return false;
    return store.label !== draftLabel.trim() || store.city_id !== draftCityId.trim() || (featureFlags.feature_brief && (store.brief_time ?? "08:30") !== draftBriefTime);
  }, [draftCityId, draftLabel, draftBriefTime, store, featureFlags.feature_brief]);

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
      await updateStore(storeId, { label: labelParsed.data, city_id: cityParsed.data, brief_time: draftBriefTime });
      await refreshProfile();
      toast({ title: "Magasin mis à jour", description: "Réglages enregistrés." });
    } catch (e) {
      console.error("store settings update failed", e);
      toast({ title: "Échec", description: "Impossible d'enregistrer les réglages." });
    } finally {
      setSaving(false);
    }
  }, [draftCityId, draftLabel, draftBriefTime, isManager, refreshProfile, storeId, updateStore]);

  // ─── Team refresh
  const refreshTeam = useCallback(async () => {
    if (!user?.id) return;
    setTeamLoading(true);
    try {
      const { data: unassignedResponse, error: unassignedError } = await supabase
        .functions.invoke("list-unassigned-users");
      if (unassignedError) console.error("Failed to fetch unassigned users", unassignedError);
      else setAvailableUsers((unassignedResponse?.users ?? []) as AvailableUser[]);

      if (!storeId) { setTeamMembers([]); return; }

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
        (profiles ?? []).map((p) => ({ ...p, role: roleMap[p.user_id] ?? "equipe" })),
      );
    } catch (e) {
      console.error("team refresh failed", e);
      toast({ title: "Échec", description: "Impossible de charger l'équipe." });
    } finally {
      setTeamLoading(false);
    }
  }, [user?.id, storeId]);

  useEffect(() => { refreshTeam(); }, [refreshTeam]);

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
        toast({ title: "Membre ajouté", description: "Le collaborateur a rejoint votre équipe." });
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

  const cityLabel = useMemo(() => {
    return cityOptions.find((c) => c.id === (store?.city_id ?? draftCityId))?.city ?? "";
  }, [cityOptions, store?.city_id, draftCityId]);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader
        title="Gestion magasin"
        subtitle={store ? store.label : storesLoading ? "Chargement…" : "Magasin non défini"}
        left={<SidebarTrigger className="mt-0.5 hidden md:flex" />}
        right={isManager ? <RefreshButton onClick={refreshTeam} loading={teamLoading} /> : null}
      />

      <main className="px-4 py-6 sm:px-6">
        <div className="mx-auto w-full max-w-3xl space-y-8">
          {/* Restricted access */}
          {!roleLoading && !isManager && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="p-6 border-border">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center shrink-0">
                    <StoreIcon className="w-6 h-6 text-muted-foreground" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-foreground text-lg">Accès restreint</h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      Cette page est réservée aux Managers.
                    </p>
                  </div>
                </div>
              </Card>
            </motion.div>
          )}

          {/* ─── Store Hero Card ─────────────────── */}
          {isManager && store && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="relative overflow-hidden border-border">
                {/* Gradient accent */}
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary/60 to-info" />
                <div className="p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
                        <StoreIcon className="w-7 h-7 text-primary" />
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-foreground">{store.label}</h2>
                        <div className="flex items-center gap-3 mt-1.5">
                          <span className="flex items-center gap-1 text-sm text-muted-foreground">
                            <MapPin className="w-3.5 h-3.5" />
                            {cityLabel}
                          </span>
                          <span className="text-border">·</span>
                          <span className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Users className="w-3.5 h-3.5" />
                            {teamMembers.length} membre{teamMembers.length !== 1 ? "s" : ""}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            </motion.div>
          )}

          {/* ─── Store Settings ─────────────────── */}
          {isManager && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
              <Card className="overflow-hidden border-border">
                <div className="px-6 py-4 border-b border-border bg-muted/30">
                  <div className="flex items-center gap-2.5">
                    <Settings2 className="w-4.5 h-4.5 text-muted-foreground" />
                    <h3 className="font-semibold text-foreground">Réglages</h3>
                  </div>
                </div>

                {!storeId ? (
                  <div className="p-6">
                    <p className="text-sm text-muted-foreground">Aucun magasin n'est associé à ton profil.</p>
                  </div>
                ) : storesLoading ? (
                  <div className="p-6">
                    <p className="text-sm text-muted-foreground">Chargement…</p>
                  </div>
                ) : !store ? (
                  <div className="p-6">
                    <p className="text-sm text-muted-foreground">Magasin introuvable.</p>
                  </div>
                ) : (
                  <div className="p-6 space-y-5">
                    <div className={`grid gap-5 ${featureFlags.feature_brief ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
                      <div className="space-y-2">
                        <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                          Nom du magasin
                        </Label>
                        <Input
                          value={draftLabel}
                          onChange={(e) => setDraftLabel(e.target.value)}
                          disabled={!isManager || saving}
                          className="h-11"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                          Ville (météo)
                        </Label>
                        <div className={!isManager ? "opacity-60 pointer-events-none" : undefined}>
                          <WeatherCitySelect value={draftCityId} options={cityOptions} onChange={setDraftCityId} />
                        </div>
                      </div>
                      {featureFlags.feature_brief && (
                        <div className="space-y-2">
                          <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                            <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />Heure du brief</span>
                          </Label>
                          <Input
                            type="time"
                            value={draftBriefTime}
                            onChange={(e) => setDraftBriefTime(e.target.value)}
                            disabled={!isManager || saving}
                            className="h-11"
                          />
                        </div>
                      )}
                    </div>

                    <AnimatePresence>
                      {isDirty && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="flex items-center justify-end gap-2 overflow-hidden"
                        >
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={saving}
                            onClick={() => {
                              setDraftLabel(store.label);
                              setDraftCityId(store.city_id);
                              setDraftBriefTime(store.brief_time ?? "08:30");
                            }}
                          >
                            Annuler
                          </Button>
                          <Button size="sm" disabled={saving} onClick={saveStore}>
                            {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" /> : null}
                            Enregistrer
                          </Button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </Card>
            </motion.div>
          )}

          {/* ─── Team Management ─────────────────── */}
          {isManager && (
            <>
              {!storeId ? (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                  <Card className="border-warning/30 bg-warning/5 p-5">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-warning shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium text-foreground">Aucun magasin assigné</p>
                        <p className="text-sm text-muted-foreground mt-1">
                          Configure d'abord ton magasin ci-dessus pour gérer ton équipe.
                        </p>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Left: Current team */}
                  <motion.section
                    className="space-y-3"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                  >
                    <Card className="overflow-hidden border-border">
                      <div className="px-5 py-3.5 border-b border-border bg-muted/30 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-primary" />
                          <h3 className="font-semibold text-foreground text-sm">Équipe actuelle</h3>
                        </div>
                        <Badge variant="secondary" className="text-xs font-semibold tabular-nums">
                          {teamMembers.length}
                        </Badge>
                      </div>

                      <div className="p-3 space-y-1.5">
                        {teamMembers.length === 0 ? (
                          <div className="py-8 text-center">
                            <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-muted flex items-center justify-center">
                              <Users className="w-7 h-7 text-muted-foreground" />
                            </div>
                            <p className="font-medium text-foreground">Équipe vide</p>
                            <p className="text-sm text-muted-foreground mt-1">
                              Ajoutez des collaborateurs depuis la liste ci-contre.
                            </p>
                          </div>
                        ) : (
                          <AnimatePresence mode="popLayout">
                            {teamMembers.map((member, idx) => {
                              const name = member.display_name || `Utilisateur ${member.user_id.slice(0, 6)}`;
                              const colorClass = getAvatarColor(name);
                              return (
                                <motion.div
                                  key={member.user_id}
                                  initial={{ opacity: 0, y: 8 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, x: -20 }}
                                  transition={{ delay: idx * 0.03 }}
                                  className="group"
                                >
                                  <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-muted/50 transition-colors">
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div
                                        className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${colorClass}`}
                                      >
                                        {name[0].toUpperCase()}
                                      </div>
                                      <div className="min-w-0">
                                        <p className="font-medium text-foreground truncate text-sm">
                                          {name}
                                        </p>
                                        {member.role === "manager" ? (
                                          <span className="inline-flex items-center gap-1 text-xs text-primary font-medium mt-0.5">
                                            <Shield className="w-3 h-3" />
                                            Manager
                                          </span>
                                        ) : (
                                          <span className="text-xs text-muted-foreground mt-0.5">
                                            Équipier
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                                      onClick={() => setMemberToRemove(member)}
                                      disabled={teamLoading}
                                    >
                                      <UserMinus className="w-4 h-4" />
                                    </Button>
                                  </div>
                                </motion.div>
                              );
                            })}
                          </AnimatePresence>
                        )}
                      </div>
                    </Card>
                  </motion.section>

                  {/* Right: Available users */}
                  <motion.section
                    className="space-y-3"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                  >
                    <Card className="overflow-hidden border-border">
                      <div className="px-5 py-3.5 border-b border-border bg-muted/30 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <UserPlus className="w-4 h-4 text-success" />
                          <h3 className="font-semibold text-foreground text-sm">Disponibles</h3>
                        </div>
                        {availableUsers.length > 0 && (
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {availableUsers.length} utilisateur{availableUsers.length !== 1 ? "s" : ""}
                          </span>
                        )}
                      </div>

                      <div className="p-3 space-y-1.5">
                        {availableUsers.length === 0 ? (
                          <div className="py-8 text-center">
                            <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-success/10 flex items-center justify-center">
                              <UserCheck className="w-7 h-7 text-success" />
                            </div>
                            <p className="font-medium text-foreground">Tout le monde est assigné</p>
                            <p className="text-sm text-muted-foreground mt-1">
                              Tous les utilisateurs ont déjà un magasin.
                            </p>
                          </div>
                        ) : (
                          <AnimatePresence mode="popLayout">
                            {availableUsers.map((u, idx) => {
                              const name = u.display_name || `Utilisateur ${u.user_id.slice(0, 6)}`;
                              const colorClass = getAvatarColor(name);
                              return (
                                <motion.div
                                  key={u.user_id}
                                  initial={{ opacity: 0, y: 8 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, x: 20 }}
                                  transition={{ delay: idx * 0.03 }}
                                  className="group"
                                >
                                  <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-muted/50 transition-colors">
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div
                                        className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${colorClass}`}
                                      >
                                        {name[0].toUpperCase()}
                                      </div>
                                      <div className="min-w-0">
                                        <p className="font-medium text-foreground truncate text-sm">
                                          {name}
                                        </p>
                                        <span className="text-xs text-muted-foreground">Non assigné</span>
                                      </div>
                                    </div>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="shrink-0 gap-1.5 border-success/30 text-success hover:bg-success/10 hover:text-success rounded-xl h-8 text-xs"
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
                                </motion.div>
                              );
                            })}
                          </AnimatePresence>
                        )}
                      </div>
                    </Card>
                  </motion.section>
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
