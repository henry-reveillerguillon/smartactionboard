import { Cloud, CloudRain, RefreshCw, Snowflake, Sun } from "lucide-react";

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
  className,
}: {
  storeLabel?: string;
  label: { city: string; tempC: number; kind: WeatherKind };
  onRefresh: () => void;
  onOpenDetails?: () => void;
  refreshing?: boolean;
  className?: string;
}) {
  const Icon = weatherIcon[label.kind];

  return (
    <div
      className={cn(
        "flex items-center rounded-full bg-secondary px-3 py-2 max-w-full",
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

      {storeLabel ? (
        <span className="mx-2 text-xs text-muted-foreground" aria-hidden>
          •
        </span>
      ) : null}

      <Icon className="h-4 w-4 text-info shrink-0" />
      <span className="text-sm font-semibold text-foreground truncate">
        {label.tempC}°C {label.city}
      </span>

      <span className="mx-2 h-4 w-px bg-border" aria-hidden />

      <button
        type="button"
        aria-label={refreshing ? "Actualisation météo en cours" : "Actualiser la météo"}
        onClick={(e) => {
          e.stopPropagation();
          onRefresh();
        }}
        disabled={refreshing}
        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:text-foreground disabled:opacity-60"
      >
        <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
      </button>
    </div>
  );
}
