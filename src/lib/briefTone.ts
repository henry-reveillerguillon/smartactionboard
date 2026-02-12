import type { WeatherKind } from "@/components/WeatherCitySelect";

export type UserRole = "manager" | "equipe" | "siege";

export function briefSubtitle(kind: WeatherKind) {
  if (kind === "rain") return "Pluie prévue : parfait pour activer les essentiels météo.";
  if (kind === "sun") return "Grand soleil : mise en avant des pièces légères et accessoires.";
  if (kind === "snow") return "Froid marqué : pousse les couches chaudes et les essentiels hiver.";
  return "Ciel couvert : optimise les zones clés et garde le rythme.";
}

export function briefIntro(role: UserRole) {
  if (role === "equipe") return "Voici les 3 missions du moment pour faire décoller la matinée.";
  if (role === "siege") return "Vue d'ensemble de l'activité de vos magasins.";
  return "Voici tes 3 priorités pour booster ta matinée.";
}

export function briefLine(role: UserRole, kind: WeatherKind) {
  return `${briefIntro(role)} ${briefSubtitle(kind)}`;
}
