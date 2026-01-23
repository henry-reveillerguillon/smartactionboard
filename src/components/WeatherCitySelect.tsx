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
  className,
}: {
  value: string;
  onChange: (nextId: string) => void;
  options: CityWeather[];
  className?: string;
}) {
  const selected = options.find((o) => o.id === value) ?? options[0];
  const Icon = weatherIcon[selected.kind];

  return (
    <div className={cn("flex flex-col items-end gap-2 sm:flex-row sm:items-center", className)}>
      <div className="flex items-center gap-2 rounded-full bg-secondary px-3 py-1.5 max-w-full">
        <Icon className="h-4 w-4 text-info" />
        <span className="text-sm font-medium text-foreground truncate">
          {selected.tempC}°C {selected.city}
        </span>
      </div>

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
    </div>
  );
}
