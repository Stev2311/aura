import "server-only";
import { z } from "zod";
import { lire } from "../reglages";
import { cleNom } from "./osm";
import * as annuaire from "./recherche";
import type { Entreprise, Signal } from "./types";
import type { Zone } from "../zone";

/** Offres d'emploi de France Travail : une entreprise qui recrute avance. Gratuit, mais il faut une clé (francetravail.io). */
export const emploiActif = () => Boolean(lire("emploi_id") && lire("emploi_secret"));
const JETON = "https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=%2Fpartenaire";
const URL_API = "https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search";
export async function jeton(id: string, secret: string): Promise<string | null> {
  try {
    const r = await fetch(JETON, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "client_credentials", client_id: id, client_secret: secret, scope: "api_offresdemploiv2 o2dsoffre" }), signal: AbortSignal.timeout(10_000) });
    return r.ok ? ((await r.json()) as { access_token?: string }).access_token ?? null : null;
  } catch { return null; }
}
const Offre = z.object({ dateCreation: z.string(), entreprise: z.object({ nom: z.string().nullish() }).nullish(), id: z.string().regex(/^\w+$/) });

/** L'offre donne un nom, pas de numéro : on ne garde que les entreprises retrouvées à l'identique dans l'annuaire, dans la même zone. */
export async function recruteurs(codes: string[], zone: Zone, max = 25): Promise<{ e: Entreprise; s: Signal }[]> {
  if (!emploiActif()) return [];
  const t = await jeton(lire("emploi_id"), lire("emploi_secret")); if (!t) return [];
  const noms = new Map<string, { nom: string; date: string; id: string }>();
  const groupes = codes.includes("*") ? [null] : Array.from({ length: Math.min(5, Math.ceil(codes.length / 2)) }, (_, i) => codes.slice(i * 2, i * 2 + 2));
  for (const g of groupes) {
    const p = new URLSearchParams({ ...(zone.length ? { departement: zone.slice(0, 5).join(",") } : {}), range: "0-149", sort: "1", ...(g ? { codeNAF: g.join(",") } : {}) });
    try {
      const r = await fetch(`${URL_API}?${p}`, { headers: { Authorization: `Bearer ${t}`, Accept: "application/json" }, signal: AbortSignal.timeout(10_000) });
      if (r.status !== 200 && r.status !== 206) continue;
      for (const b of ((await r.json()) as { resultats?: unknown[] }).resultats ?? []) {
        const o = Offre.safeParse(b), nom = o.success ? o.data.entreprise?.nom?.trim() : null;
        if (o.success && nom && cleNom(nom) && !noms.has(cleNom(nom))) noms.set(cleNom(nom), { nom, date: o.data.dateCreation.slice(0, 10), id: o.data.id });
      }
    } catch { /* une source en plus, jamais bloquante */ }
  }
  const sortie: { e: Entreprise; s: Signal }[] = [];
  await Promise.all([...noms].slice(0, max).map(async ([cle, o]) => {
    const e = await annuaire.parNom(o.nom, zone).catch(() => null);
    if (e && [e.nom, e.enseigne].some((n) => n && cleNom(n) === cle)) sortie.push({ e, s: { siren: e.siren, type: "recrutement", date: o.date, source: `https://candidat.francetravail.fr/offres/recherche/detail/${o.id}` } });
  }));
  return sortie;
}
