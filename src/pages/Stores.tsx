import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Store as StoreIcon, Users } from "lucide-react";
import { z } from "zod";

import { AppHeader } from "@/components/AppHeader";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { useStores } from "@/hooks/useStores";
import { useUserRole } from "@/hooks/useUserRole";
import { toast } from "@/hooks/use-toast";
import { cityWeatherOptions } from "@/lib/weatherCities";
import type { CityWeather } from "@/components/WeatherCitySelect";
import { WeatherCitySelect } from "@/components/WeatherCitySelect";
import { supabase } from "@/integrations/supabase/client";

type MembershipRow = {
  member_user_id: string;
  store_id: string;
};

type DirectoryUser = {
  user_id: string;
  display_name: string | null;
};

type ActionRow = {
  id: string;
  user_id: string;
  title: string;
  subtitle: string;
  status: string;
  day: string;
  created_at: string;
};

const storeLabelSchema = z.string().trim().min(1, "Nom requis").max(80, "80 caractères max");
const cityIdSchema = z.string().trim().min(1).max(40);

function todayISODate() {
  return new Date().toISOString().slice(0, 10);
}

export default function Stores() {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading, refreshProfile } = useAuth();
  const { role, loading: roleLoading } = useUserRole();
  const { stores, loading: storesLoading, getStore, updateStore } = useStores();

  const cityOptions: CityWeather[] = useMemo(() => cityWeatherOptions, []);
  const [q, setQ] = useState("");

  const storeId = (profile?.store_id ?? "").trim();
  const store = useMemo(() => (storeId ? getStore(storeId) : null), [getStore, storeId]);

  const [draftLabel, setDraftLabel] = useState("");
  const [draftCityId, setDraftCityId] = useState(cityOptions[0]?.id ?? "");
  const [saving, setSaving] = useState(false);

  const [loadingDetail, setLoadingDetail] = useState(false);
  const [memberships, setMemberships] = useState<MembershipRow[]>([]);
  const [directoryById, setDirectoryById] = useState<Map<string, DirectoryUser>>(new Map());
  const [actions, setActions] = useState<ActionRow[]>([]);

  // Auth gate
  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
  }, [authLoading, navigate, user]);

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
    if (!isManager) return;
    if (!storeId) return;

    const labelParsed = storeLabelSchema.safeParse(draftLabel);
    const cityParsed = cityIdSchema.safeParse(draftCityId);
    if (!labelParsed.success || !cityParsed.success) {
      toast({ title: "Champs invalides", description: "Vérifie le nom et la ville." });
      return;
    }

    setSaving(true);
    try {
      await updateStore(storeId, { label: labelParsed.data, city_id: cityParsed.data });
      // for users relying on profile store-driven weather, keep profile fresh
      await refreshProfile();
      toast({ title: "Magasin mis à jour", description: "Réglages enregistrés." });
    } catch (e) {
      console.error("store settings update failed", e);
      toast({ title: "Échec", description: "Impossible d’enregistrer les réglages." });
    } finally {
      setSaving(false);
    }
  }, [draftCityId, draftLabel, isManager, refreshProfile, storeId, updateStore]);

  const refreshDetail = useCallback(async () => {
    if (!user || !isManager) return;
    if (!storeId) return;

    setLoadingDetail(true);
    try {
      const teamRes = await supabase
        .from("store_memberships")
        .select("member_user_id,store_id")
        .eq("manager_user_id", user.id)
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (teamRes.error) throw teamRes.error;

      const teamRows = (teamRes.data ?? []) as MembershipRow[];
      setMemberships(teamRows);

      const memberIds = Array.from(new Set(teamRows.map((m) => m.member_user_id)));
      if (memberIds.length === 0) {
        setDirectoryById(new Map());
        setActions([]);
        return;
      }

      const [dirRes, actionsRes] = await Promise.all([
        supabase.from("user_directory").select("user_id,display_name").in("user_id", memberIds).limit(500),
        supabase
          .from("actions")
          .select("id,user_id,title,subtitle,status,day,created_at")
          .eq("scope", "team")
          .eq("manager_user_id", user.id)
          .eq("store_id", storeId)
          .eq("day", todayISODate())
          .order("created_at", { ascending: true }),
      ]);

      if (dirRes.error) throw dirRes.error;
      if (actionsRes.error) throw actionsRes.error;

      const map = new Map<string, DirectoryUser>();
      for (const u of (dirRes.data ?? []) as DirectoryUser[]) map.set(u.user_id, u);
      setDirectoryById(map);

      setActions((actionsRes.data ?? []) as ActionRow[]);
    } catch (e) {
      console.error("store detail refresh failed", e);
      toast({ title: "Échec", description: "Impossible de charger le détail du magasin." });
    } finally {
      setLoadingDetail(false);
    }
  }, [isManager, storeId, user]);

  useEffect(() => {
    void refreshDetail();
  }, [refreshDetail]);

  const members = useMemo(() => {
    const uniq = new Map<string, { user_id: string; display_name: string }>();
    for (const m of memberships) {
      const name = directoryById.get(m.member_user_id)?.display_name || m.member_user_id.slice(0, 8);
      uniq.set(m.member_user_id, { user_id: m.member_user_id, display_name: name });
    }
    return Array.from(uniq.values()).sort((a, b) => a.display_name.localeCompare(b.display_name));
  }, [directoryById, memberships]);

  const filteredMembers = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return members;
    return members.filter((m) => m.display_name.toLowerCase().includes(term) || m.user_id.toLowerCase().includes(term));
  }, [members, q]);

  const actionsByUser = useMemo(() => {
    const term = q.trim().toLowerCase();
    const map = new Map<string, ActionRow[]>();
    for (const a of actions) {
      if (term) {
        const hay = `${a.title} ${a.subtitle} ${a.status}`.toLowerCase();
        const userName = directoryById.get(a.user_id)?.display_name ?? "";
        if (!hay.includes(term) && !userName.toLowerCase().includes(term) && !a.user_id.toLowerCase().includes(term)) {
          continue;
        }
      }
      const prev = map.get(a.user_id) ?? [];
      prev.push(a);
      map.set(a.user_id, prev);
    }
    return map;
  }, [actions, directoryById, q]);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader
        title="Gestion magasin"
        subtitle={store ? store.label : storesLoading ? "Chargement…" : "Magasin non défini"}
        left={<SidebarTrigger className="mt-0.5" />}
        right={
          isManager ? (
            <Button size="sm" variant="secondary" onClick={refreshDetail} disabled={loadingDetail}>
              Actualiser
            </Button>
          ) : null
        }
      />

      <main className="px-5 py-6 space-y-4">
        {!roleLoading && !isManager && (
          <section className="bg-card rounded-2xl p-5 border border-border">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center shrink-0">
                <StoreIcon className="w-5 h-5 text-muted-foreground" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Accès restreint</h2>
                <p className="text-sm text-muted-foreground mt-1">Cette page est réservée aux Managers.</p>
              </div>
            </div>
          </section>
        )}

        <Card className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <StoreIcon className="w-4 h-4 text-primary" />
            </div>
            <h2 className="font-semibold text-foreground">Réglages</h2>
          </div>

          {!storeId ? (
            <p className="mt-3 text-sm text-muted-foreground">Aucun magasin n’est associé à ton profil.</p>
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

        <Card className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Users className="w-4 h-4 text-primary" />
            </div>
            <h2 className="font-semibold text-foreground">Détail magasin</h2>
            <span className="ml-auto text-xs text-muted-foreground">Actions du jour: {todayISODate()}</span>
          </div>

          <div className="mt-4 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              className="pl-9"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Rechercher (membre, action, statut)"
              autoComplete="off"
            />
          </div>

          {loadingDetail ? (
            <p className="mt-4 text-sm text-muted-foreground">Chargement…</p>
          ) : filteredMembers.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">Aucun membre.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {filteredMembers.map((m) => {
                const list = actionsByUser.get(m.user_id) ?? [];
                if (q.trim() && list.length === 0) return null;
                return (
                  <div key={m.user_id} className="rounded-xl border border-border p-4">
                    <p className="text-sm font-semibold text-foreground">{m.display_name}</p>
                    {list.length === 0 ? (
                      <p className="mt-2 text-sm text-muted-foreground">Aucune action pour aujourd’hui.</p>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {list.map((a) => (
                          <li key={a.id} className="rounded-lg bg-secondary px-3 py-2">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-foreground truncate">{a.title}</p>
                                <p className="text-xs text-muted-foreground truncate">{a.subtitle}</p>
                              </div>
                              <span className="text-xs text-muted-foreground shrink-0">
                                {a.status === "done" ? "Fait" : "À faire"}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}
