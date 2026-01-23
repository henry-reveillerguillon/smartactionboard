export const CITY_WEATHER_STORAGE_KEY = "np_city_weather_id";
export const DISPLAY_NAME_STORAGE_KEY = "np_display_name";
export const STORE_NAME_STORAGE_KEY = "np_store_name";
export const ROLE_STORAGE_KEY = "np_role";

export function getStoredString(key: string, fallback: string) {
  if (typeof window === "undefined") return fallback;
  const v = window.localStorage.getItem(key);
  return v && v.trim().length ? v : fallback;
}

export function setStoredString(key: string, value: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, value);
}

export function getStoredCityWeatherId(fallbackId: string) {
  return getStoredString(CITY_WEATHER_STORAGE_KEY, fallbackId);
}

export function setStoredCityWeatherId(nextId: string) {
  setStoredString(CITY_WEATHER_STORAGE_KEY, nextId);
  // cross-page update in same tab
  window.dispatchEvent(new CustomEvent("np:city-weather-changed", { detail: { id: nextId } }));
}

export function getStoredRole(fallback: "manager" | "adjoint" = "manager") {
  const v = getStoredString(ROLE_STORAGE_KEY, fallback);
  return v === "adjoint" ? "adjoint" : "manager";
}

export function setStoredRole(next: "manager" | "adjoint") {
  setStoredString(ROLE_STORAGE_KEY, next);
  window.dispatchEvent(new CustomEvent("np:role-changed", { detail: { role: next } }));
}
