import { Cloud, CloudRain, Snowflake, Sun } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type WeatherKind = "rain" | "sun" | "cloud" | "snow";

export type CityWeather = {
  id: string;
  city: string;
  latitude: number;
  longitude: number;
  // fallback (mock) values
  tempC: number;
  kind: WeatherKind;
};

const weatherIcon: Record<WeatherKind, typeof CloudRain> = {
  rain: CloudRain,
  sun: Sun,
  cloud: Cloud,
  snow: Snowflake,
};

export function WeatherCitySelect({
  value,
  onChange,
  options,
  label,
  onRefresh,
  refreshing,
  className,
}: {
  value: string;
  onChange: (nextId: string) => void;
  options: CityWeather[];
  label: { city: string; tempC: number; kind: WeatherKind };
  onRefresh: () => void;
  refreshing?: boolean;
  className?: string;
}) {
  const Icon = weatherIcon[label.kind];

  return (
    <div className={cn("flex flex-col items-end gap-2 sm:flex-row sm:items-center", className)}>
      <div className="flex items-center gap-2 rounded-full bg-secondary px-3 py-1.5 max-w-full">
        <Icon className="h-4 w-4 text-info" />
        <span className="text-sm font-medium text-foreground truncate">
          {label.tempC}°C {label.city}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className="h-9 w-[128px] sm:w-[140px] rounded-full bg-secondary">
            <SelectValue placeholder="Ville" />
          </SelectTrigger>
          <SelectContent>
            {options.map((o) => (
              <SelectItem key={o.id} value={o.id}>
                {o.city}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <button
          type="button"
          onClick={onRefresh}
          className="h-9 rounded-full bg-secondary px-3 text-sm font-medium text-foreground hover:bg-secondary/80 disabled:opacity-50"
          disabled={refreshing}
          aria-label="Actualiser la météo"
        >
          {refreshing ? '…' : 'Actualiser'}
        </button>
      </div>
    </div>
  );
}
