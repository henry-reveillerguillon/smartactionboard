import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import confetti from "canvas-confetti";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { UserRound, ChevronRight, Clock, Sparkles, Users, User } from "lucide-react";
import { type WeatherKind } from "@/components/WeatherCitySelect";
import { WeatherPill } from "@/components/WeatherPill";
import { getStoredBriefTime } from "@/lib/weatherPrefs";
import { useLocation, useNavigate } from "react-router-dom";
import { cityWeatherOptions } from "@/lib/weatherCities";
import type { UserRole } from "@/lib/briefTone";
import { briefLine } from "@/lib/briefTone";
import { toast } from "@/hooks/use-toast";
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { useStores } from "@/hooks/useStores";
import { useActions } from "@/hooks/useActions";
import { PerformanceWidget } from "@/components/PerformanceWidget";
import ActionCard from "@/components/ActionCard";
import ActionDetail from "@/components/ActionDetail";
import { supabase } from "@/integrations/supabase/client";
import { useBriefRole } from "@/hooks/useBriefRole";

const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;

function weatherCacheKey(cityId: string) {
  return `np_weather_cache_${cityId}`;
}

function readWeatherCacheMeta(cityId: string) {
  try {
    const cacheRaw = typeof window !== "undefined" ? window.localStorage.getItem(weatherCacheKey(cityId)) : null;
    if (!cacheRaw) return null;
    const parsed = JSON.parse(cacheRaw) as { fetchedAt?: string };
    const fetchedAtMs = parsed.fetchedAt ? Date.parse(parsed.fetchedAt) : NaN;
    if (!Number.isFinite(fetchedAtMs)) return null;
    return { fetchedAtMs };
  } catch {
    return null;
  }
}

function formatHHMM(date: Date) {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function isAfterBriefTime(briefTime: string, now = new Date()) {
  const match = /^\d{2}:\d{2}$/.test(briefTime);
  if (!match) return false;
  const [hh, mm] = briefTime.split(":").map((n) => Number(n));
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return false;
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const minutesBrief = hh * 60 + mm;
  return minutesNow > minutesBrief;
}

function weatherKindFromCode(code: number): WeatherKind {
  // Open-Meteo weather codes: https://open-meteo.com/en/docs
  if (code === 0) return "sun";
  if (code === 1 || code === 2 || code === 3 || code === 45 || code === 48) return "cloud";
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code)) return "rain";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
  return "cloud";
}

function tokenColor(token: "--success" | "--primary" | "--destructive" | "--info") {
  if (typeof window === "undefined") return "#000000";
  const v = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return `hsl(${v})`;
}

const Index = () => {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading } = useAuth();
  const { role, loading: roleLoading } = useUserRole();
  const { briefRole } = useBriefRole();
  const { stores, getStore } = useStores();
  const {
    actions: dbActions,
    loading: actionsLoading,
    updateActionStatus,
    delegateAction,
    refetch: refetchActions,
    completedActions: dbCompleted,
  } = useActions();

  const [cityWeatherId, setCityWeatherId] = useState<string>(() => cityWeatherOptions[0].id);
  const [briefTime, setBriefTime] = useState(() => getStoredBriefTime("08:30"));
  const [nowTick, setNowTick] = useState(() => Date.now());

  const firstName = useMemo(() => {
    const v = (profile?.first_name ?? "").trim();
    return v.length ? v : "là";
  }, [profile?.first_name]);

  const store = useMemo(() => {
    const storeId = (profile?.store_id ?? "").trim();
    if (!storeId) return null;
    return getStore(storeId);
  }, [getStore, profile?.store_id]);

  const activeStoreLabel = store?.label ?? "—";
  const selectedCity = useMemo(
    () => cityWeatherOptions.find((c) => c.id === cityWeatherId) ?? cityWeatherOptions[0],
    [cityWeatherId],
  );

  const [liveWeather, setLiveWeather] = useState<{ tempC: number; kind: WeatherKind } | null>(null);
  const [refreshingWeather, setRefreshingWeather] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherUpdatedAt, setWeatherUpdatedAt] = useState<Date | null>(null);

  const [weatherDetailsOpen, setWeatherDetailsOpen] = useState(false);
  const [weatherDetailsLoading, setWeatherDetailsLoading] = useState(false);
  const [weatherDetailsError, setWeatherDetailsError] = useState<string | null>(null);
  const [weatherDetails, setWeatherDetails] = useState<null | {
    apparentC: number;
    nextHours: Array<{ time: Date; tempC: number; apparentC: number }>;
  }>(null);

  const headerWeatherLabel = useMemo(
    () => ({
      city: selectedCity.city,
      tempC: liveWeather?.tempC ?? selectedCity.tempC,
      kind: liveWeather?.kind ?? selectedCity.kind,
    }),
    [selectedCity.city, selectedCity.kind, selectedCity.tempC, liveWeather],
  );

  const todayKey = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // Filter: 'all' | 'personal' | 'delegated'
  const [scopeFilter, setScopeFilter] = useState<'all' | 'personal' | 'delegated'>('all');

  const todaysActions = useMemo(() => {
    const filtered = dbActions
      .filter((a) => (a.day ?? "").slice(0, 10) === todayKey)
      .filter((a) => {
        if (scopeFilter === 'all') return true;
        if (scopeFilter === 'personal') return a.scope === 'self';
        if (scopeFilter === 'delegated') return a.scope === 'team';
        return true;
      });

    // Sort: pending first, then done at the bottom
    return filtered.sort((a, b) => {
      const statusOrder = (s: string) => (s === 'done' ? 1 : 0);
      const diff = statusOrder(a.status) - statusOrder(b.status);
      if (diff !== 0) return diff;
      return (a.created_at ?? "").localeCompare(b.created_at ?? "");
    });
  }, [dbActions, todayKey, scopeFilter]);

  const completedCount = useMemo(() => todaysActions.filter((a) => a.status === "done").length, [todaysActions]);
  const total = todaysActions.length || 3;
  const progressPct = Math.round((completedCount / total) * 100);

  const [activeActionId, setActiveActionId] = useState<string | null>(null);
  const activeAction = useMemo(
    () => todaysActions.find((a) => a.id === activeActionId) ?? null,
    [activeActionId, todaysActions],
  );

  const [generating, setGenerating] = useState(false);

  const isManager = !roleLoading && role === "manager";

  const triggerConfetti = useCallback(() => {
    const defaults = { origin: { y: 0.72 }, zIndex: 1000 };
    const colors = [tokenColor("--success"), tokenColor("--info"), tokenColor("--primary")];

    confetti({
      ...defaults,
      particleCount: 55,
      spread: 70,
      startVelocity: 28,
      decay: 0.92,
      scalar: 0.9,
      colors,
    });
  }, []);

  const markDone = useCallback(
    async (id: string) => {
      const { error } = await updateActionStatus(id, "done");
      if (!error) triggerConfetti();
    },
    [triggerConfetti, updateActionStatus],
  );

  const undoDone = useCallback(
    async (id: string) => {
      await updateActionStatus(id, "pending");
    },
    [updateActionStatus],
  );

  const refreshWeather = useCallback(
    async (opts?: { force?: boolean }) => {
      if (refreshingWeather) return;
      const force = opts?.force === true;
      setRefreshingWeather(true);
      setWeatherError(null);
      try {
        if (!force) {
          // 1) Use cache if still fresh (10 min)
          const cacheRaw =
            typeof window !== "undefined" ? window.localStorage.getItem(weatherCacheKey(selectedCity.id)) : null;
          if (cacheRaw) {
            const parsed = JSON.parse(cacheRaw) as {
              tempC?: number;
              kind?: WeatherKind;
              fetchedAt?: string;
            };
            const fetchedAtMs = parsed.fetchedAt ? Date.parse(parsed.fetchedAt) : NaN;
            const fresh = Number.isFinite(fetchedAtMs) && Date.now() - fetchedAtMs < WEATHER_CACHE_TTL_MS;
            if (fresh && typeof parsed.tempC === "number" && typeof parsed.kind === "string") {
              setLiveWeather({ tempC: parsed.tempC, kind: parsed.kind });
              setWeatherUpdatedAt(new Date(fetchedAtMs));
              return;
            }
          }
        }

        // 2) Fetch live
        const url = new URL("https://api.open-meteo.com/v1/forecast");
        url.searchParams.set("latitude", String(selectedCity.latitude));
        url.searchParams.set("longitude", String(selectedCity.longitude));
        url.searchParams.set("current", "temperature_2m,weather_code");
        url.searchParams.set("timezone", "auto");

        const res = await fetch(url.toString());
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as {
          current?: { temperature_2m?: number; weather_code?: number };
        };

        const temp = json.current?.temperature_2m;
        const code = json.current?.weather_code;
        if (typeof temp !== "number" || typeof code !== "number") throw new Error("Réponse météo invalide");

        const next = { tempC: Math.round(temp), kind: weatherKindFromCode(code) };
        const fetchedAt = new Date();
        setLiveWeather(next);
        setWeatherUpdatedAt(fetchedAt);

        // 3) Save cache
        if (typeof window !== "undefined") {
          window.localStorage.setItem(
            weatherCacheKey(selectedCity.id),
            JSON.stringify({ ...next, fetchedAt: fetchedAt.toISOString() }),
          );
        }
      } catch (e) {
        setWeatherError(e instanceof Error ? e.message : "Erreur météo");
        setLiveWeather(null); // fallback to mock
        setWeatherUpdatedAt(null);
      } finally {
        setRefreshingWeather(false);
      }
    },
    [refreshingWeather, selectedCity.id, selectedCity.latitude, selectedCity.longitude],
  );

  const location = useLocation();

  // Refresh weather on every page load / route change
  useEffect(() => {
    void refreshWeather({ force: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, selectedCity.id]);

  // Auto-refresh weather when the user returns to the app (only if cache expired)
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      const meta = readWeatherCacheMeta(selectedCity.id);
      const fresh = meta ? Date.now() - meta.fetchedAtMs < WEATHER_CACHE_TTL_MS : false;
      if (!fresh) {
        void refreshWeather();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [refreshWeather, selectedCity.id]);

  const openWeatherDetails = useCallback(async () => {
    setWeatherDetailsOpen(true);
    setWeatherDetailsError(null);
    setWeatherDetailsLoading(true);
    try {
      const url = new URL("https://api.open-meteo.com/v1/forecast");
      url.searchParams.set("latitude", String(selectedCity.latitude));
      url.searchParams.set("longitude", String(selectedCity.longitude));
      url.searchParams.set("current", "temperature_2m,apparent_temperature,weather_code");
      url.searchParams.set("hourly", "temperature_2m,apparent_temperature");
      url.searchParams.set("forecast_hours", "4");
      url.searchParams.set("timezone", "auto");

      const res = await fetch(url.toString());
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const json = (await res.json()) as {
        current?: { apparent_temperature?: number };
        hourly?: { time?: string[]; temperature_2m?: number[]; apparent_temperature?: number[] };
      };

      const apparent = json.current?.apparent_temperature;
      if (typeof apparent !== "number") throw new Error("Réponse météo invalide (ressenti)");

      const times = json.hourly?.time ?? [];
      const temps = json.hourly?.temperature_2m ?? [];
      const appTemps = json.hourly?.apparent_temperature ?? [];
      const nextHours: Array<{ time: Date; tempC: number; apparentC: number }> = [];
      for (let i = 0; i < Math.min(3, times.length, temps.length, appTemps.length); i++) {
        const t = new Date(times[i]);
        nextHours.push({ time: t, tempC: Math.round(temps[i]), apparentC: Math.round(appTemps[i]) });
      }

      setWeatherDetails({ apparentC: Math.round(apparent), nextHours });
    } catch (e) {
      setWeatherDetails(null);
      setWeatherDetailsError(e instanceof Error ? e.message : "Erreur météo");
    } finally {
      setWeatherDetailsLoading(false);
    }
  }, [selectedCity.latitude, selectedCity.longitude]);

  // City is driven by store assignment (backend).
  useEffect(() => {
    if (!store?.city_id) return;
    setCityWeatherId(store.city_id);
  }, [store?.city_id]);

  // Auth gate
  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
  }, [authLoading, navigate, user]);

  // (multi-magasins supprimé) : plus de verrouillage par store_memberships

  // Reset live weather when switching cities; user refreshes manually (per UX choice)
  useEffect(() => {
    setLiveWeather(null);
    setWeatherError(null);
    setWeatherUpdatedAt(null);
  }, [cityWeatherId]);

  // (profile no longer edits city directly)

  // (multi-magasins supprimé) : plus d'événements de changement de magasin

  // role is loaded from backend (useUserRole)

  // React to name/time changes made from /profile
  useEffect(() => {
    const onBriefTimeChanged = (e: Event) => {
      const evt = e as CustomEvent<{ briefTime: string }>;
      if (evt?.detail?.briefTime) setBriefTime(evt.detail.briefTime);
    };
    window.addEventListener("np:brief-time-changed", onBriefTimeChanged as EventListener);
    return () => {
      window.removeEventListener("np:brief-time-changed", onBriefTimeChanged as EventListener);
    };
  }, []);

  // minute tick to update "en retard" state
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const isLate = useMemo(() => isAfterBriefTime(briefTime, new Date(nowTick)), [briefTime, nowTick]);

  const performance = useMemo(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    const todayKey = `${yyyy}-${mm}-${dd}`;

    const doneByDay = new Map<string, number>();
    for (const a of dbCompleted) {
      const day = (a.day ?? "").slice(0, 10);
      if (!day) continue;
      const v = typeof a.revenue_impact === "number" ? a.revenue_impact : 0;
      doneByDay.set(day, (doneByDay.get(day) ?? 0) + v);
    }

    const todayGain = doneByDay.get(todayKey) ?? 0;

    // last 7 days including today
    const days: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const da = String(d.getDate()).padStart(2, "0");
      days.push(`${y}-${m}-${da}`);
    }

    const series = days.map((key) => ({
      label: key.slice(5),
      value: doneByDay.get(key) ?? 0,
    }));

    return { todayGain, series };
  }, [dbCompleted]);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Header */}
      <AppHeader
        title="NovaRetail - Smart Action Board"
        subtitle="Magasin"
        left={<SidebarTrigger className="mt-0.5" />}
        right={
          <WeatherPill
            storeLabel={activeStoreLabel}
            label={headerWeatherLabel}
            onRefresh={refreshWeather}
            onOpenDetails={openWeatherDetails}
            refreshing={refreshingWeather}
            meta={weatherUpdatedAt ? `MAJ ${formatHHMM(weatherUpdatedAt)}` : undefined}
            className="w-full sm:w-[320px]"
          />
        }
      />

      <main className="px-5 py-6">
        <div className="mx-auto w-full max-w-5xl space-y-5">
          <div className="space-y-5 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
            {/* Gamification */}
            <motion.section
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-3 lg:col-span-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-base font-semibold text-foreground">
                    {authLoading ? (
                      <span className="inline-block h-5 w-40 rounded bg-secondary animate-pulse" />
                    ) : (
                      <>Bonjour {firstName}</>
                    )}
                  </p>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={`${activeStoreLabel}:${cityWeatherId}:${headerWeatherLabel.kind}`}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18, ease: "easeOut" }}
                    >
                      <p className="text-sm text-muted-foreground">
                        {briefLine(briefRole as UserRole, headerWeatherLabel.kind)}
                      </p>
                      {weatherError && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Météo indisponible (fallback). Appuie sur “Actualiser” pour réessayer.
                        </p>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-semibold text-foreground">
                    {completedCount}/{Math.max(3, todaysActions.length || 3)}
                  </p>
                  <p className="text-xs text-muted-foreground">réalisées</p>
                </div>
              </div>

              <Card className="rounded-2xl p-5 border border-border bg-card">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">Progression</p>
                    <p className="text-xs text-muted-foreground">Objectif : terminer avant midi</p>
                  </div>
                  <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
                    <span className="text-lg font-bold text-primary">{progressPct}%</span>
                  </div>
                </div>
                <div className="mt-4 progress-container">
                  <motion.div
                    className="progress-bar"
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPct}%` }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                  />
                </div>
              </Card>

              <PerformanceWidget todayGain={performance.todayGain} series={performance.series} />

              <Card
                className={"rounded-2xl p-5 border border-border " + (isLate ? "bg-destructive/10" : "bg-success/10")}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className={"text-sm font-semibold " + (isLate ? "text-destructive" : "text-success")}>
                        Brief
                      </h3>
                      <span
                        className={
                          "text-xs font-medium px-2 py-0.5 rounded-full bg-background/60 border border-border " +
                          (isLate ? "text-destructive" : "text-success")
                        }
                      >
                        {isLate ? "En retard" : "À l’heure"}
                      </span>
                    </div>
                    <p className={"mt-1 text-sm " + (isLate ? "text-destructive" : "text-success")}>
                      {isLate
                        ? `Brief prévu à ${briefTime} — démarre maintenant.`
                        : `Brief prévu à ${briefTime} — tu es dans le timing.`}
                    </p>
                  </div>

                  <div
                    className={
                      "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 " +
                      (isLate ? "bg-destructive/15" : "bg-success/15")
                    }
                  >
                    <Clock className={"h-5 w-5 " + (isLate ? "text-destructive" : "text-success")} />
                  </div>
                </div>
              </Card>
            </motion.section>

            {/* Tâches du jour */}
            <section className="space-y-3 lg:col-span-7">
              <Card className="rounded-2xl p-5 border border-border bg-card">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <h2 className="text-lg font-semibold text-foreground">Actions du jour</h2>
                  <div className="flex items-center gap-2 flex-wrap">
                    <ToggleGroup
                      type="single"
                      value={scopeFilter}
                      onValueChange={(v) => v && setScopeFilter(v as 'all' | 'personal' | 'delegated')}
                      className="bg-secondary/50 p-1 rounded-lg"
                    >
                      <ToggleGroupItem value="all" size="sm" className="text-xs px-3">
                        Toutes
                      </ToggleGroupItem>
                      <ToggleGroupItem value="personal" size="sm" className="text-xs px-3 gap-1">
                        <User className="w-3 h-3" />
                        Perso
                      </ToggleGroupItem>
                      <ToggleGroupItem value="delegated" size="sm" className="text-xs px-3 gap-1">
                        <Users className="w-3 h-3" />
                        Déléguées
                      </ToggleGroupItem>
                    </ToggleGroup>
                    {isManager ? (
                      <Button
                        type="button"
                        size="sm"
                        onClick={async () => {
                          if (generating) return;
                          setGenerating(true);
                          try {
                            const { error } = await supabase.functions.invoke("generate-daily-actions", { body: {} });
                            if (error) throw error;
                            await refetchActions();
                            toast({ title: "Brief généré", description: "3 tâches du jour ont été mises à jour." });
                          } catch (e) {
                            console.error("generate daily actions failed", e);
                            toast({
                              title: "Erreur",
                              description: "Impossible de générer les tâches.",
                              variant: "destructive",
                            });
                          } finally {
                            setGenerating(false);
                          }
                        }}
                      >
                        <Sparkles className="w-4 h-4 mr-2" />
                        {generating ? "Génération…" : "Générer (IA)"}
                      </Button>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  {actionsLoading ? (
                    <div>
                      <div className="h-5 w-40 rounded bg-secondary animate-pulse" />
                      <div className="mt-3 h-4 w-full rounded bg-secondary animate-pulse" />
                      <div className="mt-2 h-4 w-2/3 rounded bg-secondary animate-pulse" />
                    </div>
                  ) : todaysActions.length === 0 ? (
                    <div>
                      <p className="text-sm font-semibold text-foreground">Aucune tâche pour aujourd’hui</p>
                      {isManager ? (
                        <p className="mt-1 text-sm text-muted-foreground">
                          Clique sur “Générer (IA)” pour créer ton brief.
                        </p>
                      ) : (
                        <p className="mt-1 text-sm text-muted-foreground">
                          Ton manager mettra à disposition les tâches.
                        </p>
                      )}
                    </div>
                  ) : (
                    todaysActions.map((action, idx) => (
                      <motion.div
                        key={action.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.05 }}
                      >
                        <ActionCard
                          action={action}
                          index={idx}
                          onClick={() => setActiveActionId(action.id)}
                          onUndo={action.status === "done" ? () => undoDone(action.id) : undefined}
                          onComplete={action.status === "pending" ? () => void markDone(action.id) : undefined}
                          onDelegate={
                            isManager && action.status === "pending"
                              ? async () => {
                                  const { error } = await delegateAction(action.id);
                                  if (error) {
                                    toast({ title: "Échec", description: "Impossible de déléguer la tâche." });
                                  }
                                }
                              : undefined
                          }
                          canDelegate={isManager}
                        />
                      </motion.div>
                    ))
                  )}
                </div>
              </Card>
            </section>
          </div>

          {/* Bravo */}
          <AnimatePresence>
            {completedCount === 3 && (
              <motion.section
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="text-center py-8"
              >
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-success/10 flex items-center justify-center">
                  <span className="text-3xl">🚀</span>
                </div>
                <h3 className="text-xl font-semibold text-foreground">Bravo {firstName} !</h3>
                <p className="text-muted-foreground mt-1">Journée sécurisée.</p>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </main>

      {activeAction && (
        <ActionDetail
          action={activeAction}
          open={!!activeAction}
          onBack={() => setActiveActionId(null)}
          onComplete={async () => {
            await markDone(activeAction.id);
            setActiveActionId(null);
          }}
          canDelegate={isManager}
          onDelegate={
            isManager
              ? async () => {
                  const { error } = await delegateAction(activeAction.id);
                  if (error) {
                    toast({ title: "Échec", description: "Impossible de déléguer la tâche." });
                    return;
                  }
                  setActiveActionId(null);
                }
              : undefined
          }
        />
      )}

      {/* Drawer Détails météo */}
      <Sheet open={weatherDetailsOpen} onOpenChange={setWeatherDetailsOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl">
          <div className="space-y-4">
            <SheetHeader>
              <SheetTitle>Détails météo</SheetTitle>
              <SheetDescription>
                {activeStoreLabel} • {headerWeatherLabel.city}
              </SheetDescription>
            </SheetHeader>

            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">Maintenant</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Température : <span className="font-medium text-foreground">{headerWeatherLabel.tempC}°C</span>
                    {weatherDetails?.apparentC != null ? (
                      <>
                        {" "}
                        • Ressenti : <span className="font-medium text-foreground">{weatherDetails.apparentC}°C</span>
                      </>
                    ) : null}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Dernière mise à jour : {weatherUpdatedAt ? formatHHMM(weatherUpdatedAt) : "—"}
                  </p>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="rounded-full"
                  onClick={() => void refreshWeather({ force: true })}
                >
                  Actualiser
                </Button>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-sm font-semibold text-foreground">Prochaines 3h</p>
              {weatherDetailsLoading ? (
                <p className="mt-2 text-sm text-muted-foreground">Chargement…</p>
              ) : weatherDetailsError ? (
                <p className="mt-2 text-sm text-muted-foreground">{weatherDetailsError}</p>
              ) : weatherDetails?.nextHours?.length ? (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {weatherDetails.nextHours.map((h) => (
                    <div key={h.time.toISOString()} className="rounded-xl bg-secondary px-3 py-2">
                      <p className="text-xs font-medium text-muted-foreground">{formatHHMM(h.time)}</p>
                      <p className="mt-1 text-sm font-semibold text-foreground">{h.tempC}°C</p>
                      <p className="text-xs text-muted-foreground">Ress. {h.apparentC}°C</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">Aucune donnée.</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2">
              <Button
                type="button"
                variant="secondary"
                className="btn-thumb"
                onClick={() => setWeatherDetailsOpen(false)}
              >
                Fermer
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default Index;
