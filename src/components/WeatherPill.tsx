import { Cloud, CloudRain, Snowflake, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { WeatherKind } from "@/components/WeatherCitySelect";

const weatherIcon: Record<WeatherKind, typeof CloudRain> = {
  rain: CloudRain,
  sun: Sun,
  cloud: Cloud,
  snow: Snowflake,
};

export function WeatherPill({
  label,
  onRefresh,
  refreshing,
  buttonLabel,
  className,
}: {
  label: { city: string; tempC: number; kind: WeatherKind };
  onRefresh: () => void;
  refreshing?: boolean;
  buttonLabel?: string;
  className?: string;
}) {
  const Icon = weatherIcon[label.kind];

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="flex items-center gap-2 rounded-full bg-secondary px-3 py-1.5 max-w-full">
        <Icon className="h-4 w-4 text-info" />
        <span className="text-sm font-medium text-foreground truncate">
          {label.tempC}°C {label.city}
        </span>
      </div>

      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="h-9 rounded-full"
        onClick={onRefresh}
        disabled={refreshing}
      >
        {refreshing ? '…' : (buttonLabel ?? 'Actualiser')}
      </Button>
    </div>
  );
}
