export const CITY_WEATHER_STORAGE_KEY = "np_city_weather_id";
export const DISPLAY_NAME_STORAGE_KEY = "np_display_name";
export const STORE_NAME_STORAGE_KEY = "np_store_name";
export const ROLE_STORAGE_KEY = "np_role";
export const FIRST_NAME_STORAGE_KEY = "np_first_name";
export const BRIEF_TIME_STORAGE_KEY = "np_brief_time";
export const STORE_PRESET_STORAGE_KEY = "np_store_preset";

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

export function getStoredRole(fallback: "manager" | "equipe" = "manager") {
  const v = getStoredString(ROLE_STORAGE_KEY, fallback);
  // backward compat: old value "adjoint" becomes "equipe"
  if (v === "adjoint") return "equipe";
  return v === "equipe" ? "equipe" : "manager";
}

export function setStoredRole(next: "manager" | "equipe") {
  setStoredString(ROLE_STORAGE_KEY, next);
  window.dispatchEvent(new CustomEvent("np:role-changed", { detail: { role: next } }));
}

export function getStoredFirstName(fallback = "Julie") {
  return getStoredString(FIRST_NAME_STORAGE_KEY, fallback);
}

export function setStoredFirstName(next: string) {
  setStoredString(FIRST_NAME_STORAGE_KEY, next);
  window.dispatchEvent(new CustomEvent("np:first-name-changed", { detail: { firstName: next } }));
}

export function getStoredBriefTime(fallback = "08:30") {
  return getStoredString(BRIEF_TIME_STORAGE_KEY, fallback);
}

export function setStoredBriefTime(next: string) {
  setStoredString(BRIEF_TIME_STORAGE_KEY, next);
  window.dispatchEvent(new CustomEvent("np:brief-time-changed", { detail: { briefTime: next } }));
}

export function getStoredStorePresetId(fallback: string) {
  return getStoredString(STORE_PRESET_STORAGE_KEY, fallback);
}

export function setStoredStorePresetId(next: string) {
  setStoredString(STORE_PRESET_STORAGE_KEY, next);
  window.dispatchEvent(new CustomEvent("np:store-preset-changed", { detail: { id: next } }));
}
