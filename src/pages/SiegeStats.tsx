import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  Building2, Users, CheckCircle2, TrendingUp, ChevronRight, Clock,
} from "lucide-react";
import { format, subDays } from "date-fns";
import { fr } from "date-fns/locale";
import { motion } from "framer-motion";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, LineChart, Line,
} from "recharts";

type StoreRow = { id: string; label: string };
type ProfileRow = { user_id: string; first_name: string | null; last_name: string | null; display_name: string | null; store_id: string | null };
type ActionRow = { id: string; status: string; title: string; store_id: string | null; user_id: string; day: string; revenue_impact: number | null };

const CHART_COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
  "hsl(142 76% 36%)",
  "hsl(38 92% 50%)",
  "hsl(280 65% 60%)",
];

export default function SiegeStats() {
  const today = format(new Date(), "yyyy-MM-dd");
  const weekStart = format(subDays(new Date(), 13), "yyyy-MM-dd");

  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);

  const storesQuery = useQuery({
    queryKey: ["siege-stats-stores"],
    queryFn: async () => {
      const { data, error } = await supabase.from("stores").select("id, label").order("label");
      if (error) throw error;
      return (data ?? []) as StoreRow[];
    },
  });

  const profilesQuery = useQuery({
    queryKey: ["siege-stats-profiles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("user_id, first_name, last_name, display_name, store_id");
      if (error) throw error;
      return (data ?? []) as ProfileRow[];
    },
  });

  const actionsQuery = useQuery({
    queryKey: ["siege-stats-actions", weekStart, today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("actions")
        .select("id, status, title, store_id, user_id, day, revenue_impact")
        .gte("day", weekStart)
        .lte("day", today);
      if (error) throw error;
      return (data ?? []) as ActionRow[];
    },
  });

  const stores = storesQuery.data ?? [];
  const profiles = profilesQuery.data ?? [];
  const allActions = actionsQuery.data ?? [];
  const loading = storesQuery.isLoading || profilesQuery.isLoading || actionsQuery.isLoading;

  // Today's KPIs
  const todayActions = useMemo(() => allActions.filter((a) => a.day === today), [allActions, today]);
  const totalDone = todayActions.filter((a) => a.status === "done").length;
  const totalActions = todayActions.length;
  const totalRevenue = todayActions.filter((a) => a.status === "done").reduce((sum, a) => sum + (a.revenue_impact ?? 0), 0);
  const completionRate = totalActions > 0 ? Math.round((totalDone / totalActions) * 100) : 0;

  // Daily trend (14 days)
  const dailyTrend = useMemo(() => {
    const days: string[] = [];
    for (let i = 13; i >= 0; i--) {
      days.push(format(subDays(new Date(), i), "yyyy-MM-dd"));
    }
    return days.map((day) => {
      const dayActions = allActions.filter((a) => a.day === day);
      const done = dayActions.filter((a) => a.status === "done").length;
      const total = dayActions.length;
      const revenue = dayActions.filter((a) => a.status === "done").reduce((s, a) => s + (a.revenue_impact ?? 0), 0);
      return {
        label: day.slice(5),
        fullDate: day,
        done,
        total,
        revenue,
        rate: total > 0 ? Math.round((done / total) * 100) : 0,
      };
    });
  }, [allActions]);

  // Per-store stats
  const storeStats = useMemo(() => {
    return stores.map((store, idx) => {
      const storeProfileIds = profiles.filter((p) => p.store_id === store.id).map((p) => p.user_id);
      const storeActions = allActions.filter(
        (a) => a.store_id === store.id || storeProfileIds.includes(a.user_id),
      );
      const todayStoreActions = storeActions.filter((a) => a.day === today);
      const done = todayStoreActions.filter((a) => a.status === "done").length;
      const total = todayStoreActions.length;
      const revenue = todayStoreActions.filter((a) => a.status === "done").reduce((s, a) => s + (a.revenue_impact ?? 0), 0);

      // 14-day revenue
      const weekRevenue = storeActions.filter((a) => a.status === "done").reduce((s, a) => s + (a.revenue_impact ?? 0), 0);
      const weekDone = storeActions.filter((a) => a.status === "done").length;
      const weekTotal = storeActions.length;

      return {
        ...store,
        members: storeProfileIds.length,
        todayDone: done,
        todayTotal: total,
        todayRevenue: revenue,
        weekRevenue,
        weekDone,
        weekTotal,
        weekRate: weekTotal > 0 ? Math.round((weekDone / weekTotal) * 100) : 0,
        color: CHART_COLORS[idx % CHART_COLORS.length],
        storeProfileIds,
      };
    }).sort((a, b) => b.weekRevenue - a.weekRevenue);
  }, [stores, profiles, allActions, today]);

  // Selected store detail
  const selectedStore = useMemo(
    () => (selectedStoreId ? storeStats.find((s) => s.id === selectedStoreId) : null),
    [selectedStoreId, storeStats],
  );

  const selectedStoreMembers = useMemo(() => {
    if (!selectedStore) return [];
    return profiles.filter((p) => p.store_id === selectedStore.id);
  }, [selectedStore, profiles]);

  const selectedStoreActions = useMemo(() => {
    if (!selectedStore) return [];
    return allActions
      .filter((a) => a.store_id === selectedStore.id || selectedStore.storeProfileIds.includes(a.user_id))
      .filter((a) => a.day === today);
  }, [selectedStore, allActions, today]);

  const profileName = (p: ProfileRow) => {
    if (p.first_name || p.last_name) return `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim();
    return p.display_name ?? "—";
  };

  // Chart data for bar chart
  const barData = useMemo(
    () => storeStats.map((s) => ({
      name: s.label.length > 10 ? s.label.slice(0, 10) + "…" : s.label,
      fullName: s.label,
      rate: s.weekRate,
      revenue: s.weekRevenue,
      done: s.weekDone,
      total: s.weekTotal,
      color: s.color,
    })),
    [storeStats],
  );

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader
        eyebrow="Siège"
        title="Performance réseau"
        subtitle={format(new Date(), "EEEE d MMMM yyyy", { locale: fr })}
        left={<SidebarTrigger className="mt-0.5" />}
      />

      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-6 space-y-6">
        {/* KPI Summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="p-4 flex flex-col items-center gap-1">
            <Building2 className="w-5 h-5 text-primary" />
            <span className="text-2xl font-bold">{stores.length}</span>
            <span className="text-xs text-muted-foreground">Magasins</span>
          </Card>
          <Card className="p-4 flex flex-col items-center gap-1">
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            <span className="text-2xl font-bold">{completionRate}%</span>
            <span className="text-xs text-muted-foreground">Complétion aujourd'hui</span>
          </Card>
          <Card className="p-4 flex flex-col items-center gap-1">
            <TrendingUp className="w-5 h-5 text-amber-500" />
            <span className="text-2xl font-bold">+{totalRevenue}€</span>
            <span className="text-xs text-muted-foreground">CA du jour</span>
          </Card>
          <Card className="p-4 flex flex-col items-center gap-1">
            <Users className="w-5 h-5 text-primary" />
            <span className="text-2xl font-bold">{totalDone}/{totalActions}</span>
            <span className="text-xs text-muted-foreground">Tâches terminées</span>
          </Card>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-48 rounded-xl" />
            ))}
          </div>
        ) : (
          <>
            {/* Trend charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Revenue trend */}
              <Card className="p-5 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Évolution CA (14 jours)</h3>
                  <p className="text-xs text-muted-foreground">Impact CA cumulé par jour</p>
                </div>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={dailyTrend} margin={{ top: 4, right: 4, bottom: 4, left: -12 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                        axisLine={{ stroke: "hsl(var(--border))" }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `${v}€`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                        formatter={(value: number) => [`+${value}€`, "CA"]}
                      />
                      <Line
                        type="monotone"
                        dataKey="revenue"
                        stroke="hsl(var(--primary))"
                        strokeWidth={2}
                        dot={{ r: 3, fill: "hsl(var(--primary))" }}
                        activeDot={{ r: 5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* Completion rate trend */}
              <Card className="p-5 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Taux de complétion (14 jours)</h3>
                  <p className="text-xs text-muted-foreground">% de tâches terminées par jour</p>
                </div>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={dailyTrend} margin={{ top: 4, right: 4, bottom: 4, left: -12 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                        axisLine={{ stroke: "hsl(var(--border))" }}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                        formatter={(value: number, _: string, props: any) => [
                          `${value}% (${props.payload.done}/${props.payload.total})`,
                          "Complétion",
                        ]}
                      />
                      <Line
                        type="monotone"
                        dataKey="rate"
                        stroke="hsl(142 76% 36%)"
                        strokeWidth={2}
                        dot={{ r: 3, fill: "hsl(142 76% 36%)" }}
                        activeDot={{ r: 5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>

            {/* Per-store comparison */}
            <Card className="p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Comparatif magasins (14 jours)</h3>
                <p className="text-xs text-muted-foreground">Cliquez sur un magasin pour voir le détail</p>
              </div>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} margin={{ top: 4, right: 4, bottom: 4, left: -12 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      axisLine={{ stroke: "hsl(var(--border))" }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `${v}€`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                      formatter={(value: number, _: string, props: any) => [
                        `+${value}€ (${props.payload.done}/${props.payload.total} tâches)`,
                        props.payload.fullName,
                      ]}
                    />
                    <Bar dataKey="revenue" radius={[6, 6, 0, 0]} maxBarSize={48}>
                      {barData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Store list with detail */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Store list */}
              <div className="lg:col-span-5 space-y-3">
                <h2 className="text-base font-semibold text-foreground">Détail par magasin</h2>
                <div className="space-y-2 lg:max-h-[calc(100vh-200px)] lg:overflow-y-auto lg:pr-2">
                  {storeStats.map((store) => (
                    <Card
                      key={store.id}
                      onClick={() => setSelectedStoreId(store.id)}
                      className={`rounded-xl border p-3 transition-all cursor-pointer hover:border-primary/50 ${
                        selectedStoreId === store.id
                          ? "border-primary ring-1 ring-primary/20 bg-primary/5"
                          : "border-border bg-card"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground">{store.label}</p>
                          <p className="text-xs text-muted-foreground">
                            {store.members} membre{store.members !== 1 ? "s" : ""} • {store.todayDone}/{store.todayTotal} aujourd'hui
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-xs">
                            {store.weekRate}%
                          </Badge>
                          <p className={`text-sm font-bold ${store.todayRevenue > 0 ? "text-success" : "text-muted-foreground"}`}>
                            +{store.todayRevenue}€
                          </p>
                          <ChevronRight className={`w-4 h-4 ${selectedStoreId === store.id ? "text-primary" : "text-muted-foreground/50"}`} />
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Selected store detail */}
              <div className="lg:col-span-7">
                {selectedStore ? (
                  <motion.div
                    key={selectedStore.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <Card className="p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-5 h-5 text-primary" />
                          <h3 className="font-semibold text-lg">{selectedStore.label}</h3>
                        </div>
                        <div className="flex gap-2">
                          <Badge variant="secondary">
                            <Users className="w-3 h-3 mr-1" />{selectedStore.members}
                          </Badge>
                          <Badge variant={selectedStore.todayDone === selectedStore.todayTotal && selectedStore.todayTotal > 0 ? "default" : "outline"}>
                            <CheckCircle2 className="w-3 h-3 mr-1" />{selectedStore.todayDone}/{selectedStore.todayTotal}
                          </Badge>
                          {selectedStore.todayRevenue > 0 && (
                            <Badge variant="secondary" className="text-amber-600">
                              +{selectedStore.todayRevenue}€
                            </Badge>
                          )}
                        </div>
                      </div>

                      {/* Members */}
                      {selectedStoreMembers.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Équipe</p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {selectedStoreMembers.map((p) => {
                              const memberActions = selectedStoreActions.filter((a) => a.user_id === p.user_id);
                              const memberDone = memberActions.filter((a) => a.status === "done").length;
                              return (
                                <div key={p.user_id} className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                                  <span className="text-sm font-medium">{profileName(p)}</span>
                                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <CheckCircle2 className="w-3 h-3" />
                                    {memberDone}/{memberActions.length}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Today's tasks */}
                      {selectedStoreActions.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Tâches du jour</p>
                          <div className="space-y-1">
                            {selectedStoreActions.map((a) => (
                              <div key={a.id} className="flex items-center gap-2 text-sm">
                                {a.status === "done" ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                ) : (
                                  <Clock className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                )}
                                <span className={a.status === "done" ? "line-through text-muted-foreground" : ""}>
                                  {a.title}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </Card>
                  </motion.div>
                ) : (
                  <Card className="p-8 text-center border-dashed">
                    <Building2 className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
                    <p className="text-sm text-muted-foreground">
                      Sélectionnez un magasin pour voir le détail
                    </p>
                  </Card>
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
