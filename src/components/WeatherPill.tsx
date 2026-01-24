import { Cloud, CloudRain, Snowflake, Sun, RefreshCw } from "lucide-react";

import { cn } from "@/lib/utils";
import type { WeatherKind } from "@/components/WeatherCitySelect";

const weatherIcon: Record<WeatherKind, typeof CloudRain> = {
  rain: CloudRain,
  sun: Sun,
  cloud: Cloud,
  snow: Snowflake,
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

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-full bg-secondary px-3 py-2 max-w-full",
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
        <span
          className="text-xs font-medium text-muted-foreground max-w-[180px] truncate"
          aria-label={`Magasin : ${storeLabel}.`}
        >
          {storeLabel}
        </span>
      ) : null}

      <Icon className="h-4 w-4 text-info shrink-0" />

      <span className="min-w-0 flex-1">
        <span className="text-sm font-semibold text-foreground truncate block">
          {label.tempC}°C {label.city}
        </span>
        {meta ? <span className="text-[11px] text-muted-foreground truncate block">{meta}</span> : null}
      </span>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRefresh();
        }}
        disabled={refreshing}
        className="shrink-0 rounded-full p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-60"
        aria-label={refreshing ? "Actualisation météo…" : "Actualiser la météo"}
      >
        <RefreshCw className={cn("h-4 w-4", refreshing ? "animate-spin" : "")} />
      </button>
    </div>
  );
}
