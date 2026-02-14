import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, MapPin, Search, Users } from "lucide-react";

import { AppHeader } from "@/components/AppHeader";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserRole } from "@/hooks/useUserRole";
import { useStores, type StoreRow } from "@/hooks/useStores";
import { supabase } from "@/integrations/supabase/client";
import { cityWeatherOptions } from "@/lib/weatherCities";

type MemberCount = { store_id: string; count: number };

export default function SiegeStores() {
  const navigate = useNavigate();
  const { role, loading: roleLoading } = useUserRole();
  const { stores, loading: storesLoading } = useStores();
  const [q, setQ] = useState("");
  const [memberCounts, setMemberCounts] = useState<Map<string, number>>(new Map());
  const [loadingMembers, setLoadingMembers] = useState(true);

  // Gate: siege only
  useEffect(() => {
    if (!roleLoading && role !== "siege") navigate("/", { replace: true });
  }, [roleLoading, role, navigate]);

  // Fetch member counts per store (using profiles.store_id, the current source of truth)
  useEffect(() => {
    async function fetchCounts() {
      setLoadingMembers(true);
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("store_id")
          .not("store_id", "is", null);
        if (error) throw error;

        const map = new Map<string, number>();
        for (const row of data ?? []) {
          if (row.store_id) {
            map.set(row.store_id, (map.get(row.store_id) ?? 0) + 1);
          }
        }
        setMemberCounts(map);
      } catch (e) {
        console.error("Failed to fetch member counts", e);
      } finally {
        setLoadingMembers(false);
      }
    }
    if (!roleLoading && role === "siege") fetchCounts();
  }, [roleLoading, role]);

  const cityById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of cityWeatherOptions) map.set(c.id, c.city);
    return map;
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return stores;
    return stores.filter(
      (s) =>
        s.label.toLowerCase().includes(term) ||
        s.id.toLowerCase().includes(term) ||
        (cityById.get(s.city_id) ?? "").toLowerCase().includes(term),
    );
  }, [stores, q, cityById]);

  const isLoading = storesLoading || roleLoading;

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader
        title="Magasins"
        subtitle={`${stores.length} magasin${stores.length !== 1 ? "s" : ""} du réseau`}
        left={<SidebarTrigger className="mt-0.5" />}
      />

      <main className="mx-auto w-full max-w-4xl px-4 sm:px-6 pt-5 pb-8 space-y-5">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher un magasin…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Store list */}
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="w-10 h-10 rounded-lg" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <Card className="rounded-xl border border-border bg-card p-6 text-center">
            <Building2 className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">
              {q ? "Aucun magasin trouvé." : "Aucun magasin dans le réseau."}
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {filtered.map((store) => {
              const cityName = cityById.get(store.city_id) ?? store.city_id;
              const members = memberCounts.get(store.id) ?? 0;

              return (
                <Card
                  key={store.id}
                  className="rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/30"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5 text-primary" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-foreground truncate">
                        {store.label}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="w-3 h-3" />
                          {cityName}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Users className="w-3 h-3" />
                          {loadingMembers ? "…" : `${members} membre${members !== 1 ? "s" : ""}`}
                        </span>
                      </div>
                    </div>

                    <Badge variant="outline" className="text-[10px] font-mono shrink-0">
                      {store.id}
                    </Badge>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
