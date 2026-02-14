import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Progress } from "@/components/ui/progress";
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
import {
  Building2, Users, CheckCircle2, Clock, TrendingUp,
  AlertTriangle, ChevronDown, ChevronUp, BarChart3,
  UserPlus, UserMinus, UserCheck, RefreshCw, Shield,
} from "lucide-react";
import { format, subDays } from "date-fns";
import { fr } from "date-fns/locale";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { toast } from "@/hooks/use-toast";

type StoreRow = { id: string; label: string; city_id: string };
type ProfileRow = {
  user_id: string;
  first_name: string | null;
  last_name: string | null;
  display_name: string | null;
  store_id: string | null;
};
type ActionRow = {
  id: string;
  status: string;
  title: string;
  store_id: string | null;
  user_id: string;
  day: string;
  completed_at: string | null;
  revenue_impact: number | null;
  priority: string;
};
type AvailableUser = {
  user_id: string;
  display_name: string | null;
};

const profileName = (p: ProfileRow) => {
  if (p.first_name || p.last_name)
    return `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim();
  return p.display_name ?? "—";
};

export default function Siege() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const today = format(new Date(), "yyyy-MM-dd");
  const weekStart = format(subDays(new Date(), 6), "yyyy-MM-dd");

  const [expandedStoreId, setExpandedStoreId] = useState<string | null>(null);
  // Team management state
  const [managingStoreId, setManagingStoreId] = useState<string | null>(null);
  const [availableUsers, setAvailableUsers] = useState<AvailableUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [addingUserId, setAddingUserId] = useState<string | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<{ user_id: string; display_name: string | null } | null>(null);
  const [removingMember, setRemovingMember] = useState(false);

  const firstName = useMemo(() => {
    const v = (profile?.first_name ?? "").trim();
    return v.length ? v : "là";
  }, [profile?.first_name]);

  // ─── Queries ───────────────────────────────────────────
  const storesQuery = useQuery({
    queryKey: ["siege-stores"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stores")
        .select("id, label, city_id")
        .order("label");
      if (error) throw error;
      return (data ?? []) as StoreRow[];
    },
  });

  const profilesQuery = useQuery({
    queryKey: ["siege-profiles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, display_name, store_id");
      if (error) throw error;
      return (data ?? []) as ProfileRow[];
    },
  });

  const actionsQuery = useQuery({
    queryKey: ["siege-actions", today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("actions")
        .select("id, status, title, store_id, user_id, day, completed_at, revenue_impact, priority")
        .eq("day", today);
      if (error) throw error;
      return (data ?? []) as ActionRow[];
    },
  });

  const weekActionsQuery = useQuery({
    queryKey: ["siege-week-actions", weekStart, today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("actions")
        .select("id, status, store_id, user_id, day, revenue_impact, priority")
        .gte("day", weekStart)
        .lte("day", today);
      if (error) throw error;
      return (data ?? []) as ActionRow[];
    },
  });

  const stores = storesQuery.data ?? [];
  const profiles = profilesQuery.data ?? [];
  const actions = actionsQuery.data ?? [];
  const weekActions = weekActionsQuery.data ?? [];
  const loading =
    storesQuery.isLoading ||
    profilesQuery.isLoading ||
    actionsQuery.isLoading ||
    weekActionsQuery.isLoading;

  // ─── Global KPIs ──────────────────────────────────────
  const totalDone = actions.filter((a) => a.status === "done").length;
  const totalActions = actions.length;
  const totalRevenue = actions
    .filter((a) => a.status === "done")
    .reduce((sum, a) => sum + (a.revenue_impact ?? 0), 0);
  const globalCompletionRate =
    totalActions > 0 ? Math.round((totalDone / totalActions) * 100) : 0;
  const weekTotalRevenue = weekActions
    .filter((a) => a.status === "done")
    .reduce((s, a) => s + (a.revenue_impact ?? 0), 0);
  const criticalPending = actions.filter(
    (a) => a.priority === "critical" && a.status !== "done" && a.status !== "rejected",
  ).length;

  // ─── Per-store stats ──────────────────────────────────
  const storeStats = useMemo(() => {
    return stores
      .map((store) => {
        const storeProfileIds = profiles
          .filter((p) => p.store_id === store.id)
          .map((p) => p.user_id);
        const storeProfiles = profiles.filter((p) => p.store_id === store.id);

        const todayActions = actions.filter(
          (a) => a.store_id === store.id || storeProfileIds.includes(a.user_id),
        );
        const done = todayActions.filter((a) => a.status === "done").length;
        const total = todayActions.length;
        const revenue = todayActions
          .filter((a) => a.status === "done")
          .reduce((s, a) => s + (a.revenue_impact ?? 0), 0);
        const pending = todayActions.filter(
          (a) => a.status === "pending" || a.status === "in_progress",
        ).length;
        const critical = todayActions.filter(
          (a) =>
            a.priority === "critical" &&
            a.status !== "done" &&
            a.status !== "rejected",
        ).length;
        const completionRate =
          total > 0 ? Math.round((done / total) * 100) : 0;

        const weekStoreActions = weekActions.filter(
          (a) => a.store_id === store.id || storeProfileIds.includes(a.user_id),
        );
        const weekDone = weekStoreActions.filter((a) => a.status === "done").length;
        const weekTotal = weekStoreActions.length;
        const weekRate = weekTotal > 0 ? Math.round((weekDone / weekTotal) * 100) : 0;
        const weekRevenue = weekStoreActions
          .filter((a) => a.status === "done")
          .reduce((s, a) => s + (a.revenue_impact ?? 0), 0);

        return {
          ...store,
          storeProfiles,
          storeProfileIds,
          todayActions,
          done,
          total,
          revenue,
          pending,
          critical,
          completionRate,
          weekDone,
          weekTotal,
          weekRate,
          weekRevenue,
        };
      })
      .sort((a, b) => b.revenue - a.revenue);
  }, [stores, profiles, actions, weekActions]);

  const alertStores = useMemo(
    () =>
      storeStats.filter(
        (s) => s.critical > 0 || (s.total > 0 && s.completionRate < 30),
      ),
    [storeStats],
  );

  const toggleStore = (id: string) =>
    setExpandedStoreId((prev) => (prev === id ? null : id));

  // ─── Team management functions ─────────────────────────
  const fetchAvailableUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const { data, error } = await supabase.functions.invoke("list-unassigned-users");
      if (error) throw error;
      setAvailableUsers((data?.users ?? []) as AvailableUser[]);
    } catch (e) {
      console.error("Failed to fetch unassigned users", e);
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  const openManageStore = useCallback((storeId: string) => {
    setManagingStoreId(storeId);
    fetchAvailableUsers();
  }, [fetchAvailableUsers]);

  const assignUser = useCallback(async (userId: string) => {
    if (!managingStoreId) return;
    setAddingUserId(userId);
    try {
      const { data, error } = await supabase.functions.invoke("assign-store-member", {
        body: { targetUserId: userId, storeId: managingStoreId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast({ title: "Membre ajouté ✓", description: "Le collaborateur a été assigné au magasin." });
      // Refresh data
      await Promise.all([profilesQuery.refetch(), fetchAvailableUsers()]);
    } catch (e) {
      console.error("assign failed", e);
      toast({ title: "Échec", description: "Impossible d'ajouter ce membre." });
    } finally {
      setAddingUserId(null);
    }
  }, [managingStoreId, profilesQuery, fetchAvailableUsers]);

  const confirmRemoveMember = useCallback(async () => {
    if (!memberToRemove) return;
    setRemovingMember(true);
    try {
      const { error } = await supabase.functions.invoke("unassign-store-member", {
        body: { targetUserId: memberToRemove.user_id },
      });
      if (error) throw error;
      toast({ title: "Membre retiré", description: "Le collaborateur a été retiré du magasin." });
      setMemberToRemove(null);
      await Promise.all([profilesQuery.refetch(), fetchAvailableUsers()]);
    } catch (e) {
      console.error("unassign failed", e);
      toast({ title: "Échec", description: "Impossible de retirer ce membre." });
    } finally {
      setRemovingMember(false);
    }
  }, [memberToRemove, profilesQuery, fetchAvailableUsers]);

  // Members of the store being managed
  const managingStore = useMemo(
    () => (managingStoreId ? storeStats.find((s) => s.id === managingStoreId) : null),
    [managingStoreId, storeStats],
  );

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader
        title="Vue d'ensemble"
        subtitle={format(new Date(), "EEEE d MMMM yyyy", { locale: fr })}
        left={<SidebarTrigger className="mt-0.5" />}
      />

      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 pb-8 space-y-6">
        {/* Welcome */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-1"
        >
          <h1 className="text-lg font-semibold text-foreground">
            Bonjour {firstName}
          </h1>
          <p className="text-sm text-muted-foreground">
            Voici l'état d'avancement du réseau pour aujourd'hui.
          </p>
        </motion.div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
        ) : (
          <>
            {/* ─── KPI Cards ─────────────────────────────── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Card className="p-4 space-y-1">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Building2 className="w-4 h-4" />
                  <span className="text-xs font-medium uppercase tracking-wide">Magasins</span>
                </div>
                <p className="text-2xl font-bold">{stores.length}</p>
                <p className="text-xs text-muted-foreground">
                  {profiles.length} collaborateur{profiles.length !== 1 ? "s" : ""}
                </p>
              </Card>

              <Card className="p-4 space-y-1">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="text-xs font-medium uppercase tracking-wide">Complétion</span>
                </div>
                <p className="text-2xl font-bold">{globalCompletionRate}%</p>
                <Progress value={globalCompletionRate} className="h-1.5 mt-1" />
                <p className="text-xs text-muted-foreground">
                  {totalDone}/{totalActions} tâches terminées
                </p>
              </Card>

              <Card className="p-4 space-y-1">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <TrendingUp className="w-4 h-4" />
                  <span className="text-xs font-medium uppercase tracking-wide">CA du jour</span>
                </div>
                <p className="text-2xl font-bold text-success">+{totalRevenue}€</p>
                <p className="text-xs text-muted-foreground">
                  Semaine : +{weekTotalRevenue}€
                </p>
              </Card>

              <Card className={`p-4 space-y-1 ${criticalPending > 0 ? "border-destructive/50" : ""}`}>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <AlertTriangle className={`w-4 h-4 ${criticalPending > 0 ? "text-destructive" : ""}`} />
                  <span className="text-xs font-medium uppercase tracking-wide">À surveiller</span>
                </div>
                <p className={`text-2xl font-bold ${criticalPending > 0 ? "text-destructive" : ""}`}>
                  {criticalPending}
                </p>
                <p className="text-xs text-muted-foreground">
                  tâche{criticalPending !== 1 ? "s" : ""} critique{criticalPending !== 1 ? "s" : ""} en attente
                </p>
              </Card>
            </div>

            {/* ─── Alerts ────────────────────────────────── */}
            {alertStores.length > 0 && (
              <Card className="p-4 border-amber-500/30 bg-amber-500/5 space-y-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <h3 className="text-sm font-semibold text-foreground">Points d'attention</h3>
                </div>
                <div className="space-y-1">
                  {alertStores.map((s) => (
                    <div key={s.id} className="flex items-center justify-between text-sm">
                      <span className="text-foreground font-medium">{s.label}</span>
                      <div className="flex items-center gap-2">
                        {s.critical > 0 && (
                          <Badge variant="destructive" className="text-[10px]">
                            {s.critical} critique{s.critical !== 1 ? "s" : ""}
                          </Badge>
                        )}
                        {s.total > 0 && s.completionRate < 30 && (
                          <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-500/40">
                            {s.completionRate}% complétion
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* ─── CTA Performance ───────────────────────── */}
            <Button
              variant="outline"
              className="w-full justify-between text-sm"
              onClick={() => navigate("/stats")}
            >
              <span className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-primary" />
                Voir les graphiques et tendances détaillées
              </span>
              <ChevronDown className="w-4 h-4 rotate-[-90deg]" />
            </Button>

            {/* ─── Team Management Section ─────────────── */}
            <Card id="team-management" className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-primary" />
                  <h2 className="font-semibold text-foreground">Gestion des équipes</h2>
                </div>
                <Select
                  value={managingStoreId ?? ""}
                  onValueChange={(v) => openManageStore(v)}
                >
                  <SelectTrigger className="w-[220px]">
                    <SelectValue placeholder="Sélectionner un magasin" />
                  </SelectTrigger>
                  <SelectContent>
                    {stores.map((store) => (
                      <SelectItem key={store.id} value={store.id}>
                        {store.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {!managingStoreId ? (
                <div className="text-center py-6">
                  <Building2 className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">
                    Sélectionnez un magasin pour gérer son équipe
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Current members */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-primary" />
                      <h3 className="text-sm font-semibold text-foreground">
                        Membres du magasin
                      </h3>
                      <Badge variant="secondary" className="text-xs">
                        {managingStore?.storeProfiles.length ?? 0}
                      </Badge>
                    </div>

                    {(managingStore?.storeProfiles.length ?? 0) === 0 ? (
                      <Card className="p-4 text-center border-dashed">
                        <Users className="w-6 h-6 text-muted-foreground/30 mx-auto mb-2" />
                        <p className="text-sm text-muted-foreground">Aucun membre dans ce magasin</p>
                      </Card>
                    ) : (
                      <AnimatePresence mode="popLayout">
                        {managingStore?.storeProfiles.map((p, idx) => (
                          <motion.div
                            key={p.user_id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            transition={{ delay: idx * 0.03 }}
                          >
                            <Card className="p-3 hover:border-primary/30 transition-colors">
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-sm font-medium text-muted-foreground shrink-0">
                                    {(profileName(p) ?? "?")[0].toUpperCase()}
                                  </div>
                                  <span className="text-sm font-medium truncate">
                                    {profileName(p)}
                                  </span>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-8 w-8 shrink-0"
                                  onClick={() =>
                                    setMemberToRemove({
                                      user_id: p.user_id,
                                      display_name: profileName(p),
                                    })
                                  }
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

                  {/* Available users */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <UserPlus className="w-4 h-4 text-success" />
                        <h3 className="text-sm font-semibold text-foreground">
                          Utilisateurs disponibles
                        </h3>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={fetchAvailableUsers}
                        disabled={loadingUsers}
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingUsers ? "animate-spin" : ""}`} />
                      </Button>
                    </div>

                    {loadingUsers ? (
                      <div className="space-y-2">
                        <Skeleton className="h-12 rounded-xl" />
                        <Skeleton className="h-12 rounded-xl" />
                      </div>
                    ) : availableUsers.length === 0 ? (
                      <Card className="p-4 text-center border-dashed">
                        <UserCheck className="w-6 h-6 text-success/30 mx-auto mb-2" />
                        <p className="text-sm text-muted-foreground">Tous les utilisateurs sont assignés</p>
                      </Card>
                    ) : (
                      <AnimatePresence mode="popLayout">
                        {availableUsers.map((user, idx) => (
                          <motion.div
                            key={user.user_id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            transition={{ delay: idx * 0.03 }}
                          >
                            <Card className="p-3 hover:border-success/30 transition-colors">
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-medium text-muted-foreground shrink-0">
                                    {(user.display_name ?? "?")[0].toUpperCase()}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium truncate">
                                      {user.display_name || `Utilisateur ${user.user_id.slice(0, 6)}`}
                                    </p>
                                    <p className="text-xs text-muted-foreground">Non assigné</p>
                                  </div>
                                </div>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="shrink-0 gap-1.5 border-success/30 text-success hover:bg-success/10 hover:text-success"
                                  onClick={() => assignUser(user.user_id)}
                                  disabled={addingUserId === user.user_id}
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
                    )}
                  </div>
                </div>
              )}
            </Card>

            {/* ─── Store Cards ───────────────────────────── */}
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-foreground">
                État par magasin
              </h2>

              <div className="space-y-3">
                {storeStats.map((store, idx) => {
                  const isExpanded = expandedStoreId === store.id;

                  return (
                    <motion.div
                      key={store.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.04 }}
                    >
                      <Card className="overflow-hidden">
                        <button
                          onClick={() => toggleStore(store.id)}
                          className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-muted/30 transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                              <Building2 className="w-4 h-4 text-primary" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-foreground truncate">
                                {store.label}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {store.storeProfiles.length} membre{store.storeProfiles.length !== 1 ? "s" : ""} •{" "}
                                {store.done}/{store.total} tâche{store.total !== 1 ? "s" : ""}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="hidden sm:flex items-center gap-2 w-28">
                              <Progress value={store.completionRate} className="h-1.5 flex-1" />
                              <span className="text-xs font-medium text-muted-foreground w-8 text-right">
                                {store.completionRate}%
                              </span>
                            </div>

                            {store.critical > 0 && (
                              <Badge variant="destructive" className="text-[10px]">
                                {store.critical}
                                <AlertTriangle className="w-3 h-3 ml-0.5" />
                              </Badge>
                            )}

                            <span className={`text-sm font-bold ${store.revenue > 0 ? "text-success" : "text-muted-foreground"}`}>
                              +{store.revenue}€
                            </span>

                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-muted-foreground" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-muted-foreground" />
                            )}
                          </div>
                        </button>

                        <AnimatePresence>
                          {isExpanded && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.2 }}
                              className="overflow-hidden"
                            >
                              <div className="px-4 pb-4 pt-1 border-t border-border space-y-4">
                                <div className="grid grid-cols-3 gap-3">
                                  <div className="rounded-lg bg-muted/50 p-3 text-center">
                                    <p className="text-lg font-bold">{store.weekRate}%</p>
                                    <p className="text-[10px] text-muted-foreground uppercase">Complétion 7j</p>
                                  </div>
                                  <div className="rounded-lg bg-muted/50 p-3 text-center">
                                    <p className="text-lg font-bold text-success">+{store.weekRevenue}€</p>
                                    <p className="text-[10px] text-muted-foreground uppercase">CA 7 jours</p>
                                  </div>
                                  <div className="rounded-lg bg-muted/50 p-3 text-center">
                                    <p className="text-lg font-bold">{store.pending}</p>
                                    <p className="text-[10px] text-muted-foreground uppercase">En attente</p>
                                  </div>
                                </div>

                                {store.storeProfiles.length > 0 && (
                                  <div className="space-y-2">
                                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Équipe</p>
                                    <div className="grid gap-2 sm:grid-cols-2">
                                      {store.storeProfiles.map((p) => {
                                        const memberActions = store.todayActions.filter(
                                          (a) => a.user_id === p.user_id,
                                        );
                                        const memberDone = memberActions.filter((a) => a.status === "done").length;
                                        const memberTotal = memberActions.length;
                                        const memberRate =
                                          memberTotal > 0 ? Math.round((memberDone / memberTotal) * 100) : 0;
                                        return (
                                          <div
                                            key={p.user_id}
                                            className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2"
                                          >
                                            <span className="text-sm font-medium truncate">{profileName(p)}</span>
                                            <div className="flex items-center gap-2 shrink-0">
                                              <Progress value={memberRate} className="h-1 w-12" />
                                              <span className="text-xs text-muted-foreground">
                                                {memberDone}/{memberTotal}
                                              </span>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}

                                {store.todayActions.length > 0 && (
                                  <div className="space-y-2">
                                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Tâches du jour</p>
                                    <div className="space-y-1.5">
                                      {store.todayActions.map((a) => (
                                        <div key={a.id} className="flex items-center gap-2 text-sm">
                                          {a.status === "done" ? (
                                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                          ) : (
                                            <Clock className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                          )}
                                          <span className={a.status === "done" ? "line-through text-muted-foreground" : ""}>
                                            {a.title}
                                          </span>
                                          {a.priority === "critical" && (
                                            <Badge variant="destructive" className="text-[10px] ml-auto">Critique</Badge>
                                          )}
                                          {a.priority === "important" && (
                                            <Badge variant="outline" className="text-[10px] ml-auto border-amber-500/40 text-amber-600">Important</Badge>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {store.todayActions.length === 0 && store.storeProfiles.length === 0 && (
                                  <p className="text-sm text-muted-foreground italic text-center py-2">
                                    Aucune activité pour ce magasin aujourd'hui
                                  </p>
                                )}

                                {/* Quick manage button */}
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="w-full text-xs"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openManageStore(store.id);
                                    // Scroll to management section
                                    document.getElementById("team-management")?.scrollIntoView({ behavior: "smooth" });
                                  }}
                                >
                                  <Users className="w-3.5 h-3.5 mr-1.5" />
                                  Gérer l'équipe de ce magasin
                                </Button>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </Card>
                    </motion.div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </main>

      {/* Remove member confirmation */}
      <AlertDialog open={!!memberToRemove} onOpenChange={(open) => !open && setMemberToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retirer ce collaborateur ?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium text-foreground">
                {memberToRemove?.display_name || `Utilisateur ${memberToRemove?.user_id.slice(0, 6)}`}
              </span>{" "}
              sera retiré du magasin et n'aura plus accès aux tâches déléguées.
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
