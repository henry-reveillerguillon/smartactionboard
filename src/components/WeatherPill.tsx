import { Cloud, CloudRain, Snowflake, Sun, RefreshCw } from "lucide-react";

import { cn } from "@/lib/utils";
import type { WeatherKind } from "@/components/WeatherCitySelect";

const weatherIcon: Record<WeatherKind, typeof CloudRain> = {
  rain: CloudRain,
  sun: Sun,
  cloud: Cloud,
  snow: Snowflake,
};

const weatherGradient: Record<WeatherKind, string> = {
  sun: "from-amber-500/10 to-orange-500/5",
  cloud: "from-slate-400/10 to-slate-300/5",
  rain: "from-blue-500/10 to-cyan-400/5",
  snow: "from-sky-200/15 to-indigo-200/5",
};

export function WeatherPill({
  storeLabel,
  label,
  onRefresh,
  onOpenDetails,
  refreshing,
  meta,
  className,
}: {
  storeLabel?: string;
  label: { city: string; tempC: number; kind: WeatherKind };
  onRefresh: () => void;
  onOpenDetails?: () => void;
  refreshing?: boolean;
  meta?: string;
  className?: string;
}) {
  const Icon = weatherIcon[label.kind];
  const gradient = weatherGradient[label.kind];

  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-xl border border-border/50 bg-gradient-to-r px-3.5 py-2 max-w-full transition-all duration-200",
        gradient,
        onOpenDetails && "cursor-pointer hover:shadow-sm hover:border-border active:scale-[0.98]",
        className,
      )}
      role={onOpenDetails ? "button" : undefined}
      tabIndex={onOpenDetails ? 0 : undefined}
      onClick={onOpenDetails}
      onKeyDown={(e) => {
        if (!onOpenDetails) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpenDetails();
        }
      }}
      aria-label={
        onOpenDetails
          ? `${storeLabel ? `Magasin ${storeLabel}. ` : ""}${label.tempC} degrés à ${label.city}. Ouvrir les détails météo.`
          : undefined
      }
    >
      {storeLabel ? (
        <span className="text-[11px] font-medium text-muted-foreground max-w-[140px] truncate hidden sm:inline">
          {storeLabel}
        </span>
      ) : null}

      {storeLabel ? <span className="w-px h-4 bg-border/60 hidden sm:block" /> : null}

      <Icon className="h-4 w-4 text-info shrink-0" />

      <span className="min-w-0 flex-1">
        <span className="text-sm font-semibold text-foreground truncate block">
          {label.tempC}°C · {label.city}
        </span>
        {meta ? (
          <span className="text-[10px] text-muted-foreground/70 truncate block">{meta}</span>
        ) : null}
      </span>
    </div>
  );
}
