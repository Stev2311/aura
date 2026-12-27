import { z } from "zod";
import { lireJson } from "./http";
import type { Signal } from "./types";
import { debuts } from "../mots";
import { filtreZone, vaste, zoneValide, type Zone } from "../zone";
import { motsPublics, parleDe, type Precis } from "../viser";

export const URL_API = "https://bodacc-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/annonces-commerciales/records";
export const SOURCE = "Le BODACC";

const Annonce = z.object({
  id: z.string(),
  dateparution: z.string(),
  registre: z.union([z.array(z.string()), z.string()]).nullish(),
  url_complete: z.string().nullish(),
});
const Reponse = z.object({ results: z.array(z.unknown()) });

/** Le numéro figure dans « registre », écrit avec ou sans espaces. */
export function sirenDuRegistre(registre: string[] | string | null | undefined): string | null {
  for (const v of [registre ?? []].flat()) {
    const chiffres = v.replace(/\D/g, "");
    if (chiffres.length >= 9) return chiffres.slice(0, 9);
  }
  return null;
}

/** Le capital déclaré, en euros. C'est la seule chose qu'on lit ici avec le type : le reste de la fiche peut citer des personnes. */
export function capitalDe(listepersonnes: unknown): number | null {
  const t = typeof listepersonnes === "string" ? listepersonnes : JSON.stringify(listepersonnes ?? ""), m = t.match(/"montantCapital"\s*:\s*"?([\d\s.,]+)"?/), d = t.match(/"devise"\s*:\s*"([^"]+)"/)?.[1];
  const n = m ? Math.round(Number(m[1]!.replace(/\s/g, "").replace(",", "."))) : NaN;
  return Number.isFinite(n) && n > 0 && n < 1e12 && (!d || /^eur/i.test(d)) ? n : null;
}

export function lienAnnonce(a: { id: string; url_complete?: string | null }) {
  const lien = a.url_complete ?? "";
  return /^https:\/\/(www\.)?bodacc\.fr\//.test(lien) ? lien : `https://www.bodacc.fr/pages/annonces-commerciales-detail/?q.id=id:${encodeURIComponent(a.id)}`;
}

/** On ne garde que le numéro, la date et le lien : les annonces contiennent aussi des noms de personnes. */
export function versSignal(brut: unknown, type: "creation" | "reprise"): Signal | null {
  const lu = Annonce.safeParse(brut);
  if (!lu.success) return null;
  const siren = sirenDuRegistre(lu.data.registre);
  if (!siren) return null;
  const capital = type === "creation" ? capitalDe((brut as { listepersonnes?: unknown }).listepersonnes) : null;
  return { siren, type, date: lu.data.dateparution.slice(0, 10), source: lienAnnonce(lu.data), ...(capital ? { capital } : {}) };
}

/** L'annonce décrit l'activité en toutes lettres : utile pour n'enrichir que les bonnes. */
export function correspond(brut: unknown, vises: Set<string>): boolean {
  const etab = (brut as { listeetablissements?: unknown } | null)?.listeetablissements;
  if (!etab) return false;
  const texte = typeof etab === "string" ? etab : JSON.stringify(etab);
  for (const d of debuts(texte)) if (vises.has(d)) return true;
  return false;
}

/** Personnes physiques et sociétés civiles : jamais proposées, autant ne pas les chercher dans l'annuaire. On ne lit que le type. */
export function horsSujet(brut: unknown): boolean {
  const v = (brut as { listepersonnes?: unknown } | null)?.listepersonnes;
  const t = typeof v === "string" ? v : JSON.stringify(v ?? "");
  return /"typePersonne"\s*:\s*"pp"/i.test(t) || /soci[ée]t[ée] civile/i.test(t);
}

export async function annonces(type: "creation" | "reprise", zone: Zone, depuis: string, max: number, mots: string): Promise<Signal[]> {
  if (!zoneValide(zone) || !/^\d{4}-\d\d-\d\d$/.test(depuis)) throw new Error("Filtre invalide");
  const famille = type === "creation" ? "creation" : "vente";
  const vises = debuts(mots);
  // Sur une grande zone il y a des milliers d'annonces : on demande directement celles qui parlent des activités visées
  const parle = vaste(zone) && vises.size ? `(${[...vises].slice(0, 14).map((m) => `search(listeetablissements,"${m}")`).join(" or ")})` : "";
  const where = [`familleavis="${famille}"`, `dateparution>=date'${depuis}'`, filtreZone("numerodepartement", zone), parle].filter(Boolean).join(" and ");
  const vus = new Map<string, { s: Signal; bon: boolean }>();
  for (let debut = 0; debut < 1000; debut += 100) {
    const params = new URLSearchParams({
      where, order_by: "dateparution desc", limit: "100", offset: String(debut),
    });
    const { results } = Reponse.parse(await lireJson(SOURCE, `${URL_API}?${params}`));
    for (const b of results) {
      const s = versSignal(b, type);
      if (s && !vus.has(s.siren) && !horsSujet(b)) vus.set(s.siren, { s, bon: correspond(b, vises) });
    }
    if (results.length < 100) break;
  }
  // Les annonces dont l'activité correspond d'abord, puis les plus récentes
  return [...vus.values()].sort((a, b) => Number(b.bon) - Number(a.bon)).slice(0, max).map((x) => x.s);
}

/** L'activité et l'enseigne écrites dans l'annonce, sans l'adresse ni les personnes. */
export function activiteDite(brut: unknown): string {
  const etab = (brut as { listeetablissements?: unknown } | null)?.listeetablissements, t = typeof etab === "string" ? etab : JSON.stringify(etab ?? "");
  return [...t.matchAll(/"(?:activite|enseigne|nomCommercial)"\s*:\s*"((?:[^"\\]|\\.)*)"/gi)].map((m) => m[1]!.replace(/\\u([0-9a-f]{4})/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16)))).join(" . ");
}
/** Les annonces dont l'activité écrite parle de ce métier. C'est la meilleure preuve : l'entreprise l'a déclaré elle-même. */
export async function annoncesDe(p: Precis, type: "creation" | "reprise", zone: Zone, depuis: string, max: number): Promise<{ s: Signal; dit: string }[]> {
  if (!zoneValide(zone) || !/^\d{4}-\d\d-\d\d$/.test(depuis)) throw new Error("Filtre invalide");
  const mots = motsPublics(p).map((m) => m.replace(/[^a-z0-9 ]/g, "")).filter(Boolean).slice(0, 8); if (!mots.length) return [];
  const where = [`familleavis="${type === "creation" ? "creation" : "vente"}"`, `dateparution>=date'${depuis}'`, filtreZone("numerodepartement", zone), `(${mots.map((m) => `search(listeetablissements,"${m}")`).join(p.ensemble ? " and " : " or ")})`].filter(Boolean).join(" and ");
  const vus = new Map<string, { s: Signal; dit: string }>();
  for (let debut = 0; debut < 800 && vus.size < max; debut += 100) {
    const { results } = Reponse.parse(await lireJson(SOURCE, `${URL_API}?${new URLSearchParams({ where, order_by: "dateparution desc", limit: "100", offset: String(debut) })}`));
    for (const b of results) { const s = versSignal(b, type), dit = activiteDite(b); if (s && !vus.has(s.siren) && !horsSujet(b) && parleDe(dit, p)) vus.set(s.siren, { s, dit }); }
    if (results.length < 100) break;
  }
  return [...vus.values()].slice(0, max);
}
