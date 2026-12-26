import { z } from "zod";
import { lireJson } from "./http";
import { capitalDe, SOURCE, sirenDuRegistre, URL_API, lienAnnonce } from "./bodacc";
import type { Signal, TypeSignal } from "./types";
import { simplifier } from "../mots";
import { euros } from "../budget";
import { filtreZone, zoneValide, type Zone } from "../zone";

const Ligne = z.object({ id: z.string(), dateparution: z.string(), familleavis: z.string(), registre: z.union([z.array(z.string()), z.string()]).nullish(), url_complete: z.string().nullish(), modificationsgenerales: z.unknown().optional(), depot: z.unknown().optional() });
const Reponse = z.object({ results: z.array(z.unknown()) });

/** On lit seulement la nature du changement. Le texte peut citer des personnes : il est jeté aussitôt. */
export function natureModification(brut: unknown): Extract<TypeSignal, "demenagement" | "capital" | "direction"> | null {
  const t = simplifier(typeof brut === "string" ? brut : JSON.stringify(brut ?? ""));
  if (/siege|transfert|adresse/.test(t)) return "demenagement";
  if (/capital/.test(t)) return "capital";
  if (/administration|dirigeant|gerant|president/.test(t)) return "direction";
  return null;
}
export type Evenement = { siren: string; difficulte: boolean; signal: Signal | null };
export function lireEvenement(brut: unknown): Evenement | null {
  const l = Ligne.safeParse(brut); if (!l.success) return null;
  const siren = sirenDuRegistre(l.data.registre); if (!siren) return null;
  if (l.data.familleavis === "collective" || l.data.familleavis === "radiation") return { siren, difficulte: true, signal: null };
  const base = { siren, date: l.data.dateparution.slice(0, 10), source: lienAnnonce(l.data) };
  const type = l.data.familleavis === "creation" ? "creation" as const : l.data.familleavis === "vente" ? "reprise" as const : natureModification(l.data.modificationsgenerales);
  return type ? { siren, difficulte: false, signal: { ...base, type } } : null;
}

const appeler = async (where: string, limit = 100) => Reponse.parse(await lireJson(SOURCE, `${URL_API}?${new URLSearchParams({ where, order_by: "dateparution desc", limit: String(limit) })}`)).results.flatMap((b) => lireEvenement(b) ?? []);
const espaces = (s: string) => s.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3");

/** Ce qui est arrivé à ces entreprises : événements récents, et procédures ou radiations des deux dernières années. */
export async function evenements(sirens: string[], depuis: string, depuisDifficulte: string): Promise<Evenement[]> {
  const sortie: Evenement[] = [];
  const bons = sirens.filter((s) => /^\d{9}$/.test(s));
  await Promise.all(Array.from({ length: Math.ceil(bons.length / 15) }, async (_, i) => {
    const qui = bons.slice(i * 15, i * 15 + 15).flatMap((s) => [`registre="${s}"`, `registre="${espaces(s)}"`]).join(" or ");
    sortie.push(...await appeler(`(${qui}) and ((familleavis in ("modification","vente") and dateparution>=date'${depuis}') or (familleavis in ("collective","radiation") and dateparution>=date'${depuisDifficulte}'))`));
  }));
  return sortie;
}
/** Les derniers changements d'une zone, toutes activités confondues. */
export async function changements(zone: Zone, depuis: string): Promise<Signal[]> {
  if (!zoneValide(zone) || !/^\d{4}-\d\d-\d\d$/.test(depuis)) throw new Error("Filtre invalide");
  return (await appeler([`familleavis="modification"`, `dateparution>=date'${depuis}'`, filtreZone("numerodepartement", zone)].filter(Boolean).join(" and "))).flatMap((e) => e.signal ?? []);
}

const NATURES = { demenagement: "Changement d'adresse", capital: "Modification du capital", direction: "Changement de direction" };
/** Une annonce, dite simplement. On garde la nature et la date, jamais le texte, qui peut citer des personnes. */
export function direAnnonce(brut: unknown): { date: string; texte: string; lien: string } | null {
  const l = Ligne.safeParse(brut); if (!l.success) return null;
  const { familleavis: f, depot } = l.data;
  const annee = JSON.stringify(depot ?? "").match(/dateCloture\W+(\d{4})/i)?.[1] ?? JSON.stringify(depot ?? "").match(/dateCloture[^}]*?\b(20\d{2})\b/i)?.[1];
  const nature = natureModification(l.data.modificationsgenerales);
  const texte = f === "creation" || f === "immatriculation" ? "Immatriculation" : f === "vente" ? "Vente ou reprise de l'activité" : f === "dpc" ? `Dépôt des comptes${annee ? ` ${annee}` : ""}` : f === "radiation" ? "Radiation" : f === "collective" ? "Procédure collective"
    : f === "modification" ? (nature ? NATURES[nature] : "Mise à jour au registre") : null;
  const capital = f === "creation" || f === "immatriculation" || nature === "capital" ? capitalDe((brut as { listepersonnes?: unknown }).listepersonnes) : null;
  return texte ? { date: l.data.dateparution.slice(0, 10), texte: capital ? `${texte}, ${nature === "capital" ? "capital de" : "capital de départ"} ${euros(capital)}` : texte, lien: lienAnnonce(l.data) } : null;
}
export async function historique(siren: string) {
  if (!/^\d{9}$/.test(siren)) throw new Error("SIREN invalide");
  const r = Reponse.parse(await lireJson(SOURCE, `${URL_API}?${new URLSearchParams({ where: `registre="${siren}" or registre="${espaces(siren)}"`, order_by: "dateparution desc", limit: "40" })}`));
  return r.results.flatMap((b) => direAnnonce(b) ?? []);
}
