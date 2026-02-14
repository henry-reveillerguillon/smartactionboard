import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Building2, Users, CheckCircle2, Clock, TrendingUp } from "lucide-react";
import { format, subDays } from "date-fns";
import { fr } from "date-fns/locale";
import { motion } from "framer-motion";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

type StoreRow = { id: string; label: string; city_id: string };
type ProfileRow = { user_id: string; first_name: string | null; last_name: string | null; display_name: string | null; store_id: string | null };
type ActionRow = { id: string; status: string; title: string; store_id: string | null; user_id: string; day: string; completed_at: string | null; revenue_impact: number | null };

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

export default function Siege() {
  const today = format(new Date(), "yyyy-MM-dd");

  const storesQuery = useQuery({
    queryKey: ["siege-stores"],
    queryFn: async () => {
      const { data, error } = await supabase.from("stores").select("id, label, city_id").order("label");
      if (error) throw error;
      return (data ?? []) as StoreRow[];
    },
  });

  const profilesQuery = useQuery({
    queryKey: ["siege-profiles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("user_id, first_name, last_name, display_name, store_id");
      if (error) throw error;
      return (data ?? []) as ProfileRow[];
    },
  });

  const actionsQuery = useQuery({
    queryKey: ["siege-actions", today],
    queryFn: async () => {
      const { data, error } = await supabase.from("actions").select("id, status, title, store_id, user_id, day, completed_at, revenue_impact").eq("day", today);
      if (error) throw error;
      return (data ?? []) as ActionRow[];
    },
  });

  // Fetch last 7 days of actions for charts
  const weekStart = format(subDays(new Date(), 6), "yyyy-MM-dd");
  const weekActionsQuery = useQuery({
    queryKey: ["siege-week-actions", weekStart, today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("actions")
        .select("id, status, store_id, user_id, day, revenue_impact")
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
  const loading = storesQuery.isLoading || profilesQuery.isLoading || actionsQuery.isLoading;

  const totalDone = actions.filter((a) => a.status === "done").length;
  const totalActions = actions.length;
  const totalRevenue = actions.filter((a) => a.status === "done").reduce((sum, a) => sum + (a.revenue_impact ?? 0), 0);

  // Build chart data per store (7-day aggregation)
  const storeChartData = stores.map((store, idx) => {
    const storeProfileIds = profiles.filter((p) => p.store_id === store.id).map((p) => p.user_id);
    const storeWeekActions = weekActions.filter(
      (a) => a.store_id === store.id || storeProfileIds.includes(a.user_id)
    );
    const done = storeWeekActions.filter((a) => a.status === "done").length;
    const total = storeWeekActions.length;
    const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;
    const revenue = storeWeekActions
      .filter((a) => a.status === "done")
      .reduce((s, a) => s + (a.revenue_impact ?? 0), 0);

    return {
      name: store.label.length > 12 ? store.label.slice(0, 12) + "…" : store.label,
      fullName: store.label,
      completionRate,
      revenue,
      done,
      total,
      color: CHART_COLORS[idx % CHART_COLORS.length],
    };
  });

  const profileName = (p: ProfileRow) => {
    if (p.first_name || p.last_name) return `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim();
    return p.display_name ?? "—";
  };

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader
        title="Siège — Vue d'ensemble"
        subtitle={`${format(new Date(), "EEEE d MMMM yyyy", { locale: fr })}`}
      />

      <main className="px-4 sm:px-6 pb-8 space-y-6">
        {/* KPI Summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="p-4 flex flex-col items-center gap-1">
            <Building2 className="w-5 h-5 text-primary" />
            <span className="text-2xl font-bold">{stores.length}</span>
            <span className="text-xs text-muted-foreground">Magasins</span>
          </Card>
          <Card className="p-4 flex flex-col items-center gap-1">
            <Users className="w-5 h-5 text-primary" />
            <span className="text-2xl font-bold">{profiles.length}</span>
            <span className="text-xs text-muted-foreground">Collaborateurs</span>
          </Card>
          <Card className="p-4 flex flex-col items-center gap-1">
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            <span className="text-2xl font-bold">{totalDone}/{totalActions}</span>
            <span className="text-xs text-muted-foreground">Tâches terminées</span>
          </Card>
          <Card className="p-4 flex flex-col items-center gap-1">
            <TrendingUp className="w-5 h-5 text-amber-500" />
            <span className="text-2xl font-bold">+{totalRevenue}€</span>
            <span className="text-xs text-muted-foreground">Impact CA</span>
          </Card>
        </div>

        {/* Comparative Charts */}
        {!loading && stores.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Completion Rate Chart */}
            <Card className="p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Taux de complétion (7 jours)</h3>
                <p className="text-xs text-muted-foreground">% de tâches terminées par magasin</p>
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={storeChartData} margin={{ top: 4, right: 4, bottom: 4, left: -12 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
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
                      formatter={(value: number, _name: string, props: any) => [
                        `${value}% (${props.payload.done}/${props.payload.total})`,
                        "Complétion",
                      ]}
                      labelFormatter={(label: string, payload: any[]) =>
                        payload?.[0]?.payload?.fullName ?? label
                      }
                    />
                    <Bar dataKey="completionRate" radius={[6, 6, 0, 0]} maxBarSize={48}>
                      {storeChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Revenue Chart */}
            <Card className="p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Impact CA (7 jours)</h3>
                <p className="text-xs text-muted-foreground">Chiffre d'affaires généré par les tâches terminées</p>
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={storeChartData} margin={{ top: 4, right: 4, bottom: 4, left: -12 }}>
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
                      formatter={(value: number) => [`+${value}€`, "Impact CA"]}
                      labelFormatter={(label: string, payload: any[]) =>
                        payload?.[0]?.payload?.fullName ?? label
                      }
                    />
                    <Bar dataKey="revenue" radius={[6, 6, 0, 0]} maxBarSize={48}>
                      {storeChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-40 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="space-y-6">
            {stores.map((store, idx) => {
              const storeProfiles = profiles.filter((p) => p.store_id === store.id);
              const storeActions = actions.filter((a) => a.store_id === store.id || storeProfiles.some((p) => p.user_id === a.user_id));
              const done = storeActions.filter((a) => a.status === "done").length;
              const pending = storeActions.filter((a) => a.status === "pending").length;
              const revenue = storeActions.filter((a) => a.status === "done").reduce((s, a) => s + (a.revenue_impact ?? 0), 0);

              return (
                <motion.div
                  key={store.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                >
                  <Card className="p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-5 h-5 text-primary" />
                        <h3 className="font-semibold text-lg">{store.label}</h3>
                      </div>
                      <div className="flex gap-2">
                        <Badge variant="secondary">
                          <Users className="w-3 h-3 mr-1" />
                          {storeProfiles.length}
                        </Badge>
                        <Badge variant={done === storeActions.length && storeActions.length > 0 ? "default" : "outline"}>
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          {done}/{storeActions.length}
                        </Badge>
                        {revenue > 0 && (
                          <Badge variant="secondary" className="text-amber-600">
                            +{revenue}€
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Team members */}
                    {storeProfiles.length > 0 ? (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Équipe</p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {storeProfiles.map((p) => {
                            const memberActions = storeActions.filter((a) => a.user_id === p.user_id);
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
                    ) : (
                      <p className="text-sm text-muted-foreground italic">Aucun membre assigné</p>
                    )}

                    {/* Today's tasks */}
                    {storeActions.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Tâches du jour</p>
                        <div className="space-y-1">
                          {storeActions.map((a) => (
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
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
