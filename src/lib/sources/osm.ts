import "server-only";
import { sql, un, maintenant } from "../db";
import { racines } from "../mots";
import { emailGeneral, ligneFixe } from "./contact";

/** OpenStreetMap : site, téléphone et e-mail que les commerces affichent. Données ouvertes, licence ODbL, à citer. */
const SERVEURS = ["https://overpass.private.coffee/api/interpreter", "https://overpass.openstreetmap.fr/api/interpreter"];
type Lieu = { nom: string; cle: string; lat: number; lon: number; site: string | null; tel: string | null; email: string | null };
const COURANTS = new Set(["sarl", "sas", "sasu", "eurl", "les", "des", "aux", "societe", "maison"]);
export const cleNom = (t: string) => racines(t).filter((m) => !COURANTS.has(m)).sort().join(" ");

export function lireLieu(e: { lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }): Lieu | null {
  const t = e.tags ?? {}, lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon, nom = t.name;
  if (!nom || lat === undefined || lon === undefined) return null;
  const brut = t.website ?? t["contact:website"] ?? t.url; let site: string | null = null;
  try { if (brut) { const u = new URL(/^https?:/.test(brut) ? brut : `https://${brut}`); if (/^https?:$/.test(u.protocol) && !/facebook|instagram|google|tripadvisor|pagesjaunes/.test(u.hostname)) site = u.href; } } catch { /* adresse illisible */ }
  const l = { nom, cle: cleNom(nom), lat, lon, site, tel: ligneFixe(t.phone ?? t["contact:phone"]), email: emailGeneral(t.email ?? t["contact:email"]) };
  return l.cle && (l.site || l.tel || l.email) ? l : null;
}
const AGE_JOURS = 30;
/** Une seule lecture par département et par mois, gardée en base : on reste léger pour ce service bénévole. */
export async function preparerLieux(dep: string, lire: typeof fetch = fetch): Promise<number> {
  if (!/^\d[\dAB]\d?$/.test(dep)) return 0;
  const deja = await un<{ n: number }>("select n from lieux_maj where departement=$1 and maj > $2", [dep, new Date(Date.now() - AGE_JOURS * 864e5).toISOString()]);
  if (deja) return deja.n;
  const q = `[out:json][timeout:50][maxsize:134217728];area["ref:INSEE"="${dep}"]["admin_level"="6"]->.d;nwr["name"][~"^(website|phone|email|contact:website|contact:phone|contact:email)$"~"."][~"^(shop|amenity|craft|office|tourism|leisure|healthcare)$"~"."](area.d);out tags center 15000;`;
  for (const s of SERVEURS) {
    try {
      const r = await lire(s, { method: "POST", body: new URLSearchParams({ data: q }), headers: { "User-Agent": "Flair/1.0 (flair-app-e-thunder.vercel.app)" }, signal: AbortSignal.timeout(55_000) });
      if (!r.ok) { console.warn("OpenStreetMap", new URL(s).hostname, r.status, (await r.text()).replace(/<[^>]+>|\s+/g, " ").slice(0, 300)); continue; }
      const d = (await r.json()) as { elements?: Parameters<typeof lireLieu>[0][] };
      const l = (d.elements ?? []).flatMap((e) => lireLieu(e) ?? []);
      if (!l.length) { console.warn("OpenStreetMap", new URL(s).hostname, "vide", JSON.stringify(d).slice(0, 300)); continue; }
      await sql("delete from lieux where departement=$1", [dep]);
      await sql("insert into lieux(departement,nom,cle,lat,lon,site,tel,email) select $1,* from unnest($2::text[],$3::text[],$4::float8[],$5::float8[],$6::text[],$7::text[],$8::text[])",
        [dep, l.map((x) => x.nom), l.map((x) => x.cle), l.map((x) => x.lat), l.map((x) => x.lon), l.map((x) => x.site), l.map((x) => x.tel), l.map((x) => x.email)]);
      await sql("insert into lieux_maj(departement,n,maj) values($1,$2,$3) on conflict(departement) do update set n=excluded.n, maj=excluded.maj", [dep, l.length, maintenant()]);
      return l.length;
    } catch (e) { console.warn("OpenStreetMap", new URL(s).hostname, e instanceof Error ? `${e.name} ${e.message}` : ""); }
  }
  return 0;
}
/** Même nom, à moins de 300 mètres du siège : sinon on ne rapproche pas. */
export async function trouverLieu(e: { nom: string; enseigne: string | null; departement: string | null; lat: number | null; lon: number | null }) {
  if (!e.departement || e.lat === null || e.lon === null) return null;
  const cles = [e.enseigne, e.nom].flatMap((n) => (n && cleNom(n)) || []);
  if (!cles.length) return null;
  return (await un<{ site: string | null; tel: string | null; email: string | null }>("select site,tel,email from lieux where departement=$1 and cle = any($2) and abs(lat-$3) < 0.0027 and abs(lon-$4) < 0.004 limit 1", [e.departement, cles, e.lat, e.lon])) ?? null;
}
