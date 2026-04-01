import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  ChevronRight,
  Clock,
  RefreshCw,
  Users,
  Info,
  AlertTriangle,
  AlertCircle,
  Minus,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  CalendarClock,
} from "lucide-react";
import { type WeatherKind } from "@/components/WeatherCitySelect";
import { WeatherPill } from "@/components/WeatherPill";
import { getStoredBriefTime } from "@/lib/weatherPrefs";
import { useLocation, useNavigate } from "react-router-dom";
import { cityWeatherOptions } from "@/lib/weatherCities";
import type { UserRole } from "@/lib/briefTone";
import { briefLine, briefIntro } from "@/lib/briefTone";
import { toast } from "@/hooks/use-toast";
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { useStores } from "@/hooks/useStores";
import { useActions } from "@/hooks/useActions";
import { PerformanceWidget } from "@/components/PerformanceWidget";
import { ProgressionChart } from "@/components/ProgressionChart";
import ActionCard from "@/components/ActionCard";
import ActionDetail from "@/components/ActionDetail";
import ActionDetailInline from "@/components/ActionDetailInline";
import { useIsMobile } from "@/hooks/use-mobile";
import { supabase } from "@/integrations/supabase/client";
import { useBriefRole } from "@/hooks/useBriefRole";
import { useDailyPriorityReminder } from "@/hooks/useDailyPriorityReminder";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { useDailyActionGenerator } from "@/hooks/useDailyActionGenerator";
import { SiegeDashboardContent } from "@/components/SiegeDashboardContent";
import { RecentHistoryPanel } from "@/components/RecentHistoryPanel";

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
    postponeAction,
    cancelPostpone,
    refetch: refetchActions,
    completedActions: dbCompleted,
  } = useActions();
  const { flags: featureFlags } = useFeatureFlags();
  const { generate: generateActions, loading: generating } = useDailyActionGenerator({ onGenerated: refetchActions });
  // Trigger daily priority reminder on first connection of the day
  useDailyPriorityReminder();
  const isMobile = useIsMobile();

  const [cityWeatherId, setCityWeatherId] = useState<string>(() => cityWeatherOptions[0].id);
  const [briefTime, setBriefTime] = useState(() => getStoredBriefTime("08:30"));
  const [nowTick, setNowTick] = useState(() => Date.now());

  const firstName = useMemo(() => {
    const v = (profile?.first_name ?? "").trim();
    return v.length ? v : "là";
  }, [profile?.first_name]);

  const greetingLine = useMemo(() => {
    const hour = new Date().getHours();
    const name = firstName === "là" ? "" : `, ${firstName}`;
    if (hour < 12) return `Bonjour${name} ☀️`;
    if (hour < 18) return `Bon après-midi${name}`;
    return `Bonsoir${name}`;
  }, [firstName]);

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
  const [scopeFilter, setScopeFilter] = useState<"all" | "personal" | "delegated">("all");
  

  const allTodaysActions = useMemo(() => {
    const filtered = dbActions
      .filter((a) => (a.day ?? "").slice(0, 10) === todayKey)
      .filter((a) => {
        if (scopeFilter === "all") return true;
        if (scopeFilter === "personal") return a.scope === "self";
        if (scopeFilter === "delegated") return a.scope === "team";
        return true;
      });

    // Sort: non-terminal first, then by priority, then by status detail
    return filtered.sort((a, b) => {
      // 1. Terminal (done/rejected) always at the bottom
      const isTerminal = (s: string) => s === "done" || s === "rejected" ? 1 : 0;
      const termDiff = isTerminal(a.status) - isTerminal(b.status);
      if (termDiff !== 0) return termDiff;

      // 2. Priority: critical > important > normal
      const priorityOrder = (p: string) => {
        if (p === "critical") return 0;
        if (p === "important") return 1;
        return 2;
      };
      const priDiff = priorityOrder(a.priority ?? "normal") - priorityOrder(b.priority ?? "normal");
      if (priDiff !== 0) return priDiff;

      // 3. Status detail: pending > in_progress > delegated > done > rejected
      const statusOrder = (s: string) => {
        if (s === "pending") return 0;
        if (s === "in_progress") return 1;
        if (s === "delegated") return 2;
        if (s === "done") return 3;
        if (s === "rejected") return 4;
        return 5;
      };
      const staDiff = statusOrder(a.status) - statusOrder(b.status);
      if (staDiff !== 0) return staDiff;

      return (b.created_at ?? "").localeCompare(a.created_at ?? "");
    });
  }, [dbActions, todayKey, scopeFilter]);

  const tomorrowKey = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  }, []);

  const postponedActions = useMemo(
    () => dbActions.filter(a => a.day === tomorrowKey && a.tags?.includes('reportée')),
    [dbActions, tomorrowKey]
  );
  const regularActions = useMemo(() => allTodaysActions.filter(a => !a.tags?.includes('reportée')), [allTodaysActions]);
  const todaysActions = allTodaysActions;

  const completedCount = useMemo(() => allTodaysActions.filter((a) => a.status === "done" || a.status === "rejected").length, [allTodaysActions]);
  const remainingMinutes = useMemo(
    () =>
      allTodaysActions
        .filter((a) => a.status !== "done" && a.status !== "rejected")
        .reduce((sum, a) => sum + (a.estimated_minutes ?? 0), 0),
    [allTodaysActions],
  );
  const total = allTodaysActions.length || 3;
  const progressPct = Math.round((completedCount / total) * 100);

  const [activeActionId, setActiveActionId] = useState<string | null>(null);
  const activeAction = useMemo(
    () => todaysActions.find((a) => a.id === activeActionId) ?? null,
    [activeActionId, todaysActions],
  );

  const [autoGenTriggered, setAutoGenTriggered] = useState(false);

  const isManager = !roleLoading && role === "manager";


  const markDone = useCallback(
    async (id: string) => {
      const { error } = await updateActionStatus(id, "done");
      if (!error) {
        const action = dbActions.find((a) => a.id === id);
        toast({
          title: "Action terminée",
          description: featureFlags.feature_progression ? `+${action?.revenue_impact ?? 0}€ de gain estimé` : "Bien joué !",
          variant: "success" as any,
        });
      }
    },
    [updateActionStatus, dbActions, featureFlags.feature_progression],
  );

  const undoDone = useCallback(
    async (id: string) => {
      const action = todaysActions.find(a => a.id === id);
      if (action?.status === 'delegated' || action?.scope === 'team') {
        // Undelegate: reset scope and delegation fields
        const updates: any = { status: 'pending', scope: 'self', manager_user_id: null, store_id: null, completed_at: null };
        const { error } = await supabase.from('actions').update(updates).eq('id', id);
        if (!error) {
          // Refetch to sync state
          refetchActions();
        }
      } else {
        await updateActionStatus(id, "pending");
      }
    },
    [updateActionStatus, todaysActions, refetchActions],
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

  const isSiege = !roleLoading && role === "siege";

  // Auto-generate tasks on first load if none exist for today (managers only)
  useEffect(() => {
    if (actionsLoading || autoGenTriggered || generating) return;
    if (!isManager) return;
    if (allTodaysActions.length === 0 && user) {
      setAutoGenTriggered(true);
      void generateActions();
    }
  }, [actionsLoading, autoGenTriggered, generating, allTodaysActions.length, user, generateActions, isManager]);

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
        title="Mon magasin"
        subtitle={new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
        left={<SidebarTrigger className="mt-0.5 hidden md:flex" />}
        right={
          <div className="flex items-center gap-1.5">
            {featureFlags.feature_weather && (
              <WeatherPill
                storeLabel={activeStoreLabel}
                label={headerWeatherLabel}
                onRefresh={refreshWeather}
                onOpenDetails={openWeatherDetails}
                refreshing={refreshingWeather}
                meta={weatherUpdatedAt ? `MAJ ${formatHHMM(weatherUpdatedAt)}` : undefined}
                className="max-w-[200px] sm:max-w-[320px]"
              />
            )}
            {featureFlags.feature_help_center && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-primary shrink-0"
                onClick={() => navigate("/help")}
                aria-label="Centre d'aide"
              >
                <HelpCircle className="w-4 h-4" />
              </Button>
            )}
          </div>
        }
      />

      <main className="px-4 py-5 sm:px-6">
        <div className="mx-auto w-full max-w-6xl">
          {/* Hero greeting card */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6"
          >
            <Card className="overflow-hidden border-border">
              <div className="px-6 py-4 border-b border-border bg-muted/30">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-4.5 h-4.5 text-muted-foreground" />
                    <div>
                      <h2 className="font-semibold text-foreground">
                        {authLoading ? "Chargement…" : greetingLine}
                      </h2>
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.p
                          key={`${activeStoreLabel}:${headerWeatherLabel.kind}`}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="text-xs text-muted-foreground mt-0.5"
                        >
                          {isSiege ? "Vue d'ensemble de l'activité de vos magasins." : briefIntro(briefRole as UserRole)}
                        </motion.p>
                      </AnimatePresence>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 space-y-4">
                {/* Quick stats */}
                {!isSiege && featureFlags.feature_progression && (
                  <div className="flex items-center gap-4 flex-wrap">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-primary">{progressPct}%</p>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                        Progression
                      </p>
                    </div>
                    {featureFlags.feature_progression && (
                      <>
                        <div className="w-px h-10 bg-border" />
                        <div className="text-center">
                          <p className="text-2xl font-bold text-success">+{performance.todayGain}€</p>
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Gain</p>
                        </div>
                      </>
                    )}
                    {featureFlags.feature_time_estimate && remainingMinutes > 0 && (
                      <>
                        <div className="w-px h-10 bg-border" />
                        <div className="text-center">
                          <p className="text-2xl font-bold text-muted-foreground flex items-center gap-1 justify-center">
                            <Clock className="w-4 h-4" />
                            {remainingMinutes >= 60
                              ? `${Math.floor(remainingMinutes / 60)}h${remainingMinutes % 60 > 0 ? String(remainingMinutes % 60).padStart(2, "0") : ""}`
                              : `${remainingMinutes}min`}
                          </p>
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                            Restant
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Integrated progress bar */}
                {!isSiege && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <p className="text-xs text-muted-foreground font-medium">
                        {completedCount}/{total} tâches réalisées
                      </p>
                      {progressPct === 100 && <span className="text-xs font-semibold text-success">Bravo ! 🎉</span>}
                    </div>
                    <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                      <motion.div
                        className="h-full rounded-full bg-gradient-to-r from-primary to-info"
                        initial={{ width: 0 }}
                        animate={{ width: `${progressPct}%` }}
                        transition={{ duration: 0.6, ease: "easeOut" }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </Card>
          </motion.div>

          {isSiege ? (
            <div className="space-y-6">
              <SiegeDashboardContent />
            </div>
          ) : (
            <>
              {/* Main layout: on md+ with active action, show split view */}
              <div
                className={`grid gap-6 ${!isMobile && activeAction ? "md:grid-cols-2" : "grid-cols-1 lg:grid-cols-12"}`}
              >
                {/* Left column: Brief status + Actions */}
                <div className={`${!isMobile && activeAction ? "" : "lg:col-span-7"} space-y-4`}>
                  {/* Brief status compact */}
                  {featureFlags.feature_brief && (
                    <div
                      className={`flex items-center gap-3 rounded-xl px-4 py-2.5 ${
                        isLate ? "bg-destructive/10" : "bg-success/10"
                      }`}
                    >
                      <Clock className={`h-4 w-4 shrink-0 ${isLate ? "text-destructive" : "text-success"}`} />
                      <p className={`text-sm font-medium ${isLate ? "text-destructive" : "text-success"}`}>
                        Brief à {briefTime} —{" "}
                        <span className="font-semibold">{isLate ? "En retard" : "À l'heure"}</span>
                      </p>
                    </div>
                  )}

                  {/* Info banner for equipe */}
                  {!isManager && !isSiege && !actionsLoading && allTodaysActions.length > 0 && (
                    <div className="flex items-center gap-3 rounded-xl bg-primary/5 border border-primary/20 px-4 py-2.5">
                      <Users className="w-4 h-4 text-primary shrink-0" />
                      <p className="text-sm text-foreground">
                        Ces tâches ont été assignées par votre <span className="font-semibold">manager</span>.
                      </p>
                    </div>
                  )}

                  {/* Actions section */}
                  <section className="space-y-4">
                    {/* Section header */}
                    <Card className="overflow-hidden border-border">
                      <div className="px-6 py-4 border-b border-border bg-muted/30">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <CheckCircle2 className="w-4.5 h-4.5 text-muted-foreground" />
                            <div>
                              <h2 className="font-semibold text-foreground">
                                Actions du jour
                              </h2>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {(() => {
                                  const remaining = allTodaysActions.filter(
                                    (a) => a.status !== "done" && a.status !== "rejected",
                                  ).length;
                                  if (allTodaysActions.length === 0) return "Aucune tâche planifiée";
                                  if (remaining === 0) return "Toutes les tâches sont terminées 🎉";
                                  return (
                                    <>
                                      {remaining} restante{remaining > 1 ? "s" : ""} sur {allTodaysActions.length}
                                    </>
                                  );
                                })()}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <ToggleGroup
                              type="single"
                              value={scopeFilter}
                              onValueChange={(v) => v && setScopeFilter(v as "all" | "personal" | "delegated")}
                              className="bg-secondary/50 p-0.5 rounded-lg"
                            ></ToggleGroup>
                          </div>
                        </div>
                      </div>

                      <div className="px-6 py-3 flex items-center gap-2 border-b border-border/40">
                        <span className="text-[10px] text-muted-foreground/60 uppercase tracking-widest font-semibold mr-0.5">
                          Priorité
                        </span>
                        <Popover>
                          <PopoverTrigger asChild>
                            <button className="inline-flex items-center gap-1 rounded-full border border-priority-critical/15 bg-priority-critical/6 px-2.5 py-1 text-[10px] font-semibold text-priority-critical/90 cursor-pointer hover:bg-priority-critical/12 hover:border-priority-critical/25 transition-all">
                              <AlertTriangle className="w-2.5 h-2.5" /> Critique
                            </button>
                          </PopoverTrigger>
                          <PopoverContent side="bottom" className="text-xs w-auto max-w-[220px] p-2.5 rounded-xl">
                            Fort impact CA, à traiter immédiatement
                          </PopoverContent>
                        </Popover>
                        <Popover>
                          <PopoverTrigger asChild>
                            <button className="inline-flex items-center gap-1 rounded-full border border-priority-important/15 bg-priority-important/6 px-2.5 py-1 text-[10px] font-semibold text-priority-important/90 cursor-pointer hover:bg-priority-important/12 hover:border-priority-important/25 transition-all">
                              <AlertCircle className="w-2.5 h-2.5" /> Important
                            </button>
                          </PopoverTrigger>
                          <PopoverContent side="bottom" className="text-xs w-auto max-w-[220px] p-2.5 rounded-xl">
                            Gain potentiel à saisir dans la journée
                          </PopoverContent>
                        </Popover>
                        <Popover>
                          <PopoverTrigger asChild>
                            <button className="inline-flex items-center gap-1 rounded-full border border-priority-normal/15 bg-priority-normal/6 px-2.5 py-1 text-[10px] font-semibold text-priority-normal/90 cursor-pointer hover:bg-priority-normal/12 hover:border-priority-normal/25 transition-all">
                              <Minus className="w-2.5 h-2.5" /> Normal
                            </button>
                          </PopoverTrigger>
                          <PopoverContent side="bottom" className="text-xs w-auto max-w-[220px] p-2.5 rounded-xl">
                            Tâche courante à intégrer au fil de la journée
                          </PopoverContent>
                        </Popover>
                      </div>
                    </Card>

                    {/* Action cards */}
                    <LayoutGroup>
                    <div className="space-y-3">
                      {actionsLoading ? (
                        <>
                          {[1, 2, 3].map((i) => (
                            <div
                              key={i}
                              className="rounded-2xl border border-border bg-card p-4 space-y-2 animate-pulse"
                            >
                              <div className="h-4 w-24 rounded-full bg-muted" />
                              <div className="h-3.5 w-3/4 rounded-full bg-muted" />
                              <div className="h-3 w-1/2 rounded-full bg-muted" />
                            </div>
                          ))}
                        </>
                      ) : todaysActions.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-8 text-center">
                          <div className="w-10 h-10 mx-auto mb-3 rounded-xl bg-muted flex items-center justify-center">
                            <CheckCircle2 className="w-5 h-5 text-muted-foreground" />
                          </div>
                          <p className="text-sm font-medium text-foreground">Aucune tâche pour aujourd'hui</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {isManager
                              ? 'Clique sur "Actualiser" pour générer ton brief.'
                              : "Ton manager mettra les tâches à disposition."}
                          </p>
                        </div>
                      ) : (
                        <>
                          {/* Regular actions */}
                          <AnimatePresence mode="popLayout">
                          {regularActions.map((action, idx) => (
                            <motion.div
                              key={action.id}
                              layout
                              initial={{ opacity: 0, scale: 0.96 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
                              transition={{
                                layout: { type: "spring", stiffness: 500, damping: 35 },
                                opacity: { duration: 0.2 },
                                scale: { duration: 0.2 },
                              }}
                            >
                              <ActionCard
                                action={action}
                                index={idx}
                                isSelected={activeActionId === action.id}
                                onClick={() => setActiveActionId(action.id)}
                                onUndo={
                                  action.status === "done" || action.status === "rejected" || action.status === "delegated"
                                    ? () => undoDone(action.id)
                                    : undefined
                                }
                                onStatusChange={
                                  action.status === "pending" || action.status === "in_progress"
                                    ? async (status: any, rejectReason?: string) => {
                                        if (status === "delegated") {
                                          const { error } = await delegateAction(action.id);
                                          if (error) {
                                            toast({ title: "Échec", description: "Impossible de déléguer la tâche." });
                                          }
                                        } else if (status === "done") {
                                          await markDone(action.id);
                                        } else {
                                          await updateActionStatus(action.id, status, rejectReason);
                                        }
                                      }
                                    : undefined
                                }
                                onPostpone={
                                  action.status === "pending" || action.status === "in_progress"
                                    ? async () => {
                                        const { error } = await postponeAction(action.id);
                                        if (!error) {
                                          toast({ title: "Reportée", description: "L'action a été reportée à demain." });
                                        }
                                      }
                                    : undefined
                                }
                                canDelegate={isManager && featureFlags.feature_delegation}
                                isManager={isManager}
                                showTimeEstimate={featureFlags.feature_time_estimate}
                                showBusinessImpact={featureFlags.feature_progression}
                              />
                            </motion.div>
                          ))}
                          </AnimatePresence>

                          {/* Postponed actions section */}
                          {postponedActions.length > 0 && (
                            <>
                              <div className="flex items-center gap-2 pt-2">
                                <CalendarClock className="w-4 h-4 text-muted-foreground" />
                                <h3 className="text-sm font-semibold text-muted-foreground">
                                  Reportées ({postponedActions.length})
                                </h3>
                                <div className="flex-1 h-px bg-border" />
                              </div>
                              <AnimatePresence mode="popLayout">
                              {postponedActions.map((action, idx) => (
                                <motion.div
                                  key={action.id}
                                  layout
                                  initial={{ opacity: 0, scale: 0.96 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
                                  transition={{
                                    layout: { type: "spring", stiffness: 500, damping: 35 },
                                    opacity: { duration: 0.2 },
                                    scale: { duration: 0.2 },
                                  }}
                                >
                                  <ActionCard
                                    action={action}
                                    index={idx}
                                    isSelected={activeActionId === action.id}
                                    onClick={() => setActiveActionId(action.id)}
                                    onUndo={
                                      action.status === "done" || action.status === "rejected" || action.status === "delegated"
                                        ? () => undoDone(action.id)
                                        : undefined
                                    }
                                    onStatusChange={
                                      action.status === "pending" || action.status === "in_progress"
                                        ? async (status: any, rejectReason?: string) => {
                                            if (status === "delegated") {
                                              const { error } = await delegateAction(action.id);
                                              if (error) {
                                                toast({ title: "Échec", description: "Impossible de déléguer la tâche." });
                                              }
                                            } else if (status === "done") {
                                              await markDone(action.id);
                                            } else {
                                              await updateActionStatus(action.id, status, rejectReason);
                                            }
                                          }
                                        : undefined
                                    }
                                    onPostpone={
                                      action.status === "pending" || action.status === "in_progress"
                                        ? async () => {
                                            const { error } = await postponeAction(action.id);
                                            if (!error) {
                                              toast({ title: "Reportée", description: "L'action a été reportée à demain." });
                                            }
                                          }
                                        : undefined
                                    }
                                    canDelegate={isManager && featureFlags.feature_delegation}
                                    isManager={isManager}
                                    showTimeEstimate={featureFlags.feature_time_estimate}
                                    showBusinessImpact={featureFlags.feature_progression}
                                  />
                                </motion.div>
                              ))}
                              </AnimatePresence>
                            </>
                          )}
                        </>
                      )}
                    </div>
                    </LayoutGroup>
                    {isManager && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full h-9 text-xs rounded-xl gap-1.5 border-border/60 hover:border-primary/30 hover:bg-primary/5 transition-all"
                        disabled={generating}
                        onClick={() => void generateActions()}
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${generating ? "animate-spin" : ""}`} />
                        {generating ? "Génération…" : "Actualiser"}
                      </Button>
                    )}
                  </section>

                  {/* Bravo celebration — integrated as a subtle banner inside the action list */}
                  <AnimatePresence>
                    {completedCount >= 3 &&
                      completedCount === allTodaysActions.length &&
                      allTodaysActions.length > 0 && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                        >
                          <Card className="overflow-hidden border-border border-success/30 bg-success/5">
                            <div className="px-5 py-4 flex items-center gap-3">
                              <div className="w-9 h-9 rounded-lg bg-success/10 flex items-center justify-center shrink-0">
                                <span className="text-lg">🚀</span>
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-foreground">Bravo {firstName} !</p>
                                <p className="text-xs text-muted-foreground">Toutes les tâches du jour sont terminées.</p>
                              </div>
                            </div>
                          </Card>
                        </motion.div>
                      )}
                  </AnimatePresence>
                </div>

                {/* Right column: Detail panel (tablet+) or Chart + History */}
                {!isMobile && activeAction ? (
                  <ActionDetailInline
                    action={activeAction}
                    onClose={() => setActiveActionId(null)}
                    onStatusChange={async (status, rejectReason) => {
                      if (status === "delegated") {
                        const { error } = await delegateAction(activeAction.id);
                        if (error) {
                          toast({ title: "Échec", description: "Impossible de déléguer la tâche." });
                          return;
                        }
                      } else {
                        const { error } = await updateActionStatus(activeAction.id, status, rejectReason);
                        if (error) {
                          toast({ title: "Échec", description: "Impossible de mettre à jour le statut." });
                          return;
                        }
                        if (status === "done") {
                          toast({
                            title: "Action terminée",
                            description: featureFlags.feature_progression ? `+${activeAction.revenue_impact ?? 0}€ de gain estimé` : "Bien joué !",
                            variant: "success" as any,
                          });
                        }
                      }
                      setActiveActionId(null);
                    }}
                    onPostpone={async () => {
                      const { error } = await postponeAction(activeAction.id);
                      if (!error) {
                        toast({ title: "Reportée", description: "L'action a été reportée à demain." });
                      }
                      setActiveActionId(null);
                    }}
                    canDelegate={isManager && featureFlags.feature_delegation}
                    isManager={isManager}
                  />
                ) : (
                  <div className="lg:col-span-5 space-y-4">
                    {featureFlags.feature_progression && <ProgressionChart series={performance.series} />}

                    <RecentHistoryPanel
                      actions={dbActions}
                      days={7}
                      onDayClick={() => navigate("/stats")}
                      footerLabel="Voir l'historique complet"
                      onFooterClick={() => navigate("/stats")}
                      hideRevenue={!featureFlags.feature_progression}
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </main>

      {isMobile && activeAction && (
        <ActionDetail
          action={activeAction}
          open={!!activeAction}
          onBack={() => setActiveActionId(null)}
            onStatusChange={async (status, rejectReason) => {
            if (status === "delegated") {
              const { error } = await delegateAction(activeAction.id);
              if (error) {
                toast({ title: "Échec", description: "Impossible de déléguer la tâche." });
                return;
              }
            } else {
              const { error } = await updateActionStatus(activeAction.id, status, rejectReason);
              if (error) {
                toast({ title: "Échec", description: "Impossible de mettre à jour le statut." });
                return;
              }
              if (status === "done") {
                toast({
                  title: "Action terminée",
                  description: featureFlags.feature_progression ? `+${activeAction.revenue_impact ?? 0}€ de gain estimé` : "Bien joué !",
                  variant: "success" as any,
                });
              }
            }
            setActiveActionId(null);
          }}
          onPostpone={async () => {
            const { error } = await postponeAction(activeAction.id);
            if (!error) {
              toast({ title: "Reportée", description: "L'action a été reportée à demain." });
            }
            setActiveActionId(null);
          }}
          canDelegate={isManager && featureFlags.feature_delegation}
          isManager={isManager}
        />
      )}

      {featureFlags.feature_weather && (
        <Drawer open={weatherDetailsOpen} onOpenChange={setWeatherDetailsOpen}>
          <DrawerContent className="rounded-t-2xl max-h-[85dvh]">
            <div className="space-y-4 px-4 pb-6 pt-2 overflow-y-auto">
              <DrawerHeader className="px-0 pb-0">
                <DrawerTitle>Détails météo</DrawerTitle>
                <DrawerDescription>
                  {activeStoreLabel} • {headerWeatherLabel.city}
                </DrawerDescription>
              </DrawerHeader>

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
            </div>
          </DrawerContent>
        </Drawer>
      )}
    </div>
  );
};

export default Index;
