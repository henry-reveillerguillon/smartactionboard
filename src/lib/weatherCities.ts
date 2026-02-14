import type { CityWeather } from "@/components/WeatherCitySelect";

export const cityWeatherOptions: CityWeather[] = [
  { id: "paris", city: "Paris", latitude: 48.8566, longitude: 2.3522, tempC: 14, kind: "cloud" },
  { id: "lyon", city: "Lyon", latitude: 45.764, longitude: 4.8357, tempC: 15, kind: "cloud" },
  { id: "marseille", city: "Marseille", latitude: 43.2965, longitude: 5.3698, tempC: 19, kind: "sun" },
  { id: "lille", city: "Lille", latitude: 50.6292, longitude: 3.0573, tempC: 12, kind: "rain" },
  { id: "nantes", city: "Nantes", latitude: 47.2184, longitude: -1.5536, tempC: 15, kind: "cloud" },
  { id: "bordeaux", city: "Bordeaux", latitude: 44.8378, longitude: -0.5792, tempC: 16, kind: "rain" },
  { id: "toulouse", city: "Toulouse", latitude: 43.6047, longitude: 1.4442, tempC: 18, kind: "sun" },
];
