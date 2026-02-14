import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Building2, Users, CheckCircle2, TrendingUp, ChevronRight } from "lucide-react";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

type StoreRow = { id: string; label: string };
type ProfileRow = { user_id: string; store_id: string | null };
type ActionRow = { id: string; status: string; store_id: string | null; user_id: string; revenue_impact: number | null };

export function SiegeDashboardPreview() {
  const navigate = useNavigate();
  const today = format(new Date(), "yyyy-MM-dd");

  const storesQuery = useQuery({
    queryKey: ["siege-preview-stores"],
    queryFn: async () => {
      const { data, error } = await supabase.from("stores").select("id, label").order("label");
      if (error) throw error;
      return (data ?? []) as StoreRow[];
    },
  });

  const profilesQuery = useQuery({
    queryKey: ["siege-preview-profiles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("user_id, store_id");
      if (error) throw error;
      return (data ?? []) as ProfileRow[];
    },
  });

  const actionsQuery = useQuery({
    queryKey: ["siege-preview-actions", today],
    queryFn: async () => {
      const { data, error } = await supabase.from("actions").select("id, status, store_id, user_id, revenue_impact").eq("day", today);
      if (error) throw error;
      return (data ?? []) as ActionRow[];
    },
  });

  const stores = storesQuery.data ?? [];
  const profiles = profilesQuery.data ?? [];
  const actions = actionsQuery.data ?? [];
  const loading = storesQuery.isLoading || profilesQuery.isLoading || actionsQuery.isLoading;

  const totalDone = actions.filter((a) => a.status === "done").length;
  const totalActions = actions.length;
  const totalRevenue = actions.filter((a) => a.status === "done").reduce((sum, a) => sum + (a.revenue_impact ?? 0), 0);

  // Top 3 stores by action count
  const storeStats = stores.map((store) => {
    const storeProfileIds = profiles.filter((p) => p.store_id === store.id).map((p) => p.user_id);
    const storeActions = actions.filter((a) => a.store_id === store.id || storeProfileIds.includes(a.user_id));
    const done = storeActions.filter((a) => a.status === "done").length;
    return { ...store, done, total: storeActions.length, members: storeProfileIds.length };
  }).sort((a, b) => b.total - a.total).slice(0, 3);

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
      </div>
    );
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4"
    >
      {/* KPI row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-3 flex flex-col items-center gap-0.5">
          <Building2 className="w-4 h-4 text-primary" />
          <span className="text-xl font-bold">{stores.length}</span>
          <span className="text-[10px] text-muted-foreground uppercase">Magasins</span>
        </Card>
        <Card className="p-3 flex flex-col items-center gap-0.5">
          <Users className="w-4 h-4 text-primary" />
          <span className="text-xl font-bold">{profiles.length}</span>
          <span className="text-[10px] text-muted-foreground uppercase">Collaborateurs</span>
        </Card>
        <Card className="p-3 flex flex-col items-center gap-0.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span className="text-xl font-bold">{totalDone}/{totalActions}</span>
          <span className="text-[10px] text-muted-foreground uppercase">Terminées</span>
        </Card>
        <Card className="p-3 flex flex-col items-center gap-0.5">
          <TrendingUp className="w-4 h-4 text-amber-500" />
          <span className="text-xl font-bold">+{totalRevenue}€</span>
          <span className="text-[10px] text-muted-foreground uppercase">Impact CA</span>
        </Card>
      </div>

      {/* Top stores preview */}
      <div className="space-y-2">
        {storeStats.map((store, idx) => (
          <Card
            key={store.id}
            className="p-3 flex items-center justify-between cursor-pointer hover:border-primary/50 transition-colors"
            onClick={() => navigate("/siege")}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 text-primary shrink-0" />
              <span className="text-sm font-medium truncate">{store.label}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Badge variant="secondary" className="text-xs">
                <Users className="w-3 h-3 mr-0.5" />{store.members}
              </Badge>
              <Badge variant={store.done === store.total && store.total > 0 ? "default" : "outline"} className="text-xs">
                <CheckCircle2 className="w-3 h-3 mr-0.5" />{store.done}/{store.total}
              </Badge>
              <ChevronRight className="w-4 h-4 text-muted-foreground/50" />
            </div>
          </Card>
        ))}
      </div>

      {/* CTA */}
      <Button
        variant="outline"
        size="sm"
        className="w-full text-xs"
        onClick={() => navigate("/siege")}
      >
        Voir la vue d'ensemble complète
        <ChevronRight className="w-4 h-4 ml-1" />
      </Button>
    </motion.section>
  );
}
