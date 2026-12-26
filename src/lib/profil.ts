import type { Entreprise, TypeSignal } from "./sources/types";
import { joursDepuis } from "./dates";

/** Le genre d'entreprise que l'on préfère contacter. */
export const PROFILS = {
  toutes: { nom: "Toutes", detail: "Les plus adaptées à votre offre" },
  naissantes: { nom: "Qui viennent de naître", detail: "Moins de deux ans" },
  changent: { nom: "Qui viennent de changer", detail: "Propriétaire, adresse, direction, capital" },
  installees: { nom: "Installées depuis longtemps", detail: "Plus de cinq ans" },
} as const;
export type Profil = keyof typeof PROFILS;
export const estProfil = (v: unknown): v is Profil => typeof v === "string" && v in PROFILS;
const CHANGE: TypeSignal[] = ["reprise", "demenagement", "capital", "direction", "recrutement"];
export function convient(p: Profil, e: Pick<Entreprise, "creation">, s: TypeSignal, ref = new Date()): boolean {
  const j = joursDepuis(e.creation, ref);
  return p === "toutes" || (p === "changent" ? CHANGE.includes(s) : j !== null && (p === "naissantes" ? j <= 730 : j >= 1826));
}
/** Les cinq informations qui comptent avant d'appeler. */
export const INFOS = ["Téléphone", "E-mail", "Site internet", "Ventes", "Salariés"] as const;
export const infosConnues = (x: { tel: unknown; email: unknown; site: string | null | undefined; ca: unknown; effectif: string | null }) =>
  INFOS.filter((_, i) => [Boolean(x.tel), Boolean(x.email), x.site === "trouve" || x.site === "aucun", Boolean(x.ca), Boolean(x.effectif) && x.effectif !== "NN"][i]);
