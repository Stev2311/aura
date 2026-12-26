import { nomDepartement } from "./departements";

/** Où l'on cherche. Une liste vide veut dire toute la France. */
export type Zone = string[];
/** Au-delà, on lit toute la zone d'un coup au lieu d'un département après l'autre : la durée reste la même. */
export const DETAIL_MAX = 3;
export const vaste = (z: Zone) => z.length === 0 || z.length > DETAIL_MAX;
export const zoneValide = (z: Zone) => z.every((d) => /^\d[\dAB]\d?$/.test(d));
/** Filtre pour les annonces officielles (BODACC, BOAMP). Vide pour toute la France. */
export const filtreZone = (champ: string, z: Zone) => (z.length ? `${champ} in (${z.map((d) => `"${d}"`).join(",")})` : "");
export function nomZone(z: Zone): string {
  if (!z.length) return "Toute la France";
  const n = z.map(nomDepartement);
  return n.length <= 4 ? n.join(", ") : `${n.slice(0, 3).join(", ")} et ${n.length - 3} autres départements`;
}
