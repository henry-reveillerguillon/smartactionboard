import type { CityWeather } from "@/components/WeatherCitySelect";

export const cityWeatherOptions: CityWeather[] = [
  {
    id: "paris",
    city: "Paris",
    latitude: 48.8566,
    longitude: 2.3522,
    tempC: 14,
    kind: "cloud",
  },
  {
    id: "bordeaux",
    city: "Bordeaux",
    latitude: 44.8378,
    longitude: -0.5792,
    tempC: 16,
    kind: "rain",
  },
  {
    id: "toulouse",
    city: "Toulouse",
    latitude: 43.6047,
    longitude: 1.4442,
    tempC: 18,
    kind: "sun",
  },
];
