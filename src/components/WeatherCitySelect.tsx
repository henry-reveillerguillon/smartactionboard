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
  className,
}: {
  value: string;
  onChange: (nextId: string) => void;
  options: CityWeather[];
  className?: string;
}) {
  return (
    <div className={cn("w-full", className)}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-10 w-full rounded-xl bg-secondary">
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
