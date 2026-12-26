import { z } from "zod";
import { lireJson } from "./http";
import { filtreZone, zoneValide, type Zone } from "../zone";

const URL_API = "https://boamp-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/boamp/records";
export type Marche = { id: string; objet: string; acheteur: string; limite: string; lien: string };
const Avis = z.object({ idweb: z.string().regex(/^[\w-]+$/), objet: z.string(), nomacheteur: z.string().nullish(), datelimitereponse: z.string(), url_avis: z.string().nullish() });
const Reponse = z.object({ results: z.array(z.unknown()) });

export function lireAvis(brut: unknown): Marche | null {
  const l = Avis.safeParse(brut); if (!l.success) return null;
  const a = l.data, lien = `https://www.boamp.fr/pages/avis/?q=idweb:${a.idweb}`;
  return { id: a.idweb, objet: a.objet.trim().slice(0, 300), acheteur: (a.nomacheteur ?? "Acheteur public").slice(0, 120), limite: a.datelimitereponse.slice(0, 10), lien: a.url_avis?.startsWith("https://www.boamp.fr/") ? a.url_avis : lien };
}
/** Des acheteurs publics qui demandent exactement ce que la personne vend, encore ouverts. */
export async function marches(zone: Zone, mots: string[], aujourdhui: string): Promise<Marche[]> {
  const propres = mots.map((m) => m.replace(/["\\]/g, "")).filter(Boolean);
  if (!propres.length || !zoneValide(zone)) return [];
  const where = `nature="APPEL_OFFRE" and ${zone.length ? `${filtreZone("code_departement", zone)} and ` : ""}datelimitereponse>date'${aujourdhui}' and (${propres.map((m) => `search(objet,"${m}")`).join(" or ")})`;
  const { results } = Reponse.parse(await lireJson("Le BOAMP", `${URL_API}?${new URLSearchParams({ where, order_by: "datelimitereponse asc", limit: "20", select: "idweb,objet,nomacheteur,datelimitereponse,url_avis" })}`));
  return results.flatMap((b) => lireAvis(b) ?? []);
}
