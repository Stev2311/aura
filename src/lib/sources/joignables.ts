import "server-only";
import { maintenant, sql, un } from "../db";
import contours from "@/composants/vitrine/departements.json";
import { emailGeneral, ligneFixe } from "./contact";
import type { Zone } from "../zone";

/**
 * Les entreprises qui publient leur téléphone ou leur e-mail, reliées à leur numéro SIREN officiel : aucun rapprochement par le nom, donc aucune erreur de personne.
 * OpenStreetMap (licence ODbL, à citer) pour les commerces, l'ADEME (licence ouverte) pour les artisans certifiés RGE. Relu une fois par mois.
 */
type J = { siren: string; tel: string | null; email: string | null; site: string | null; genre: string; departement: string | null; source: "osm" | "rge"; nom: string | null; reseaux: string | null };
const AGENT = { "User-Agent": "Flair/1.0 (flair-app-e-thunder.vercel.app)" };

/** À quel mot d'OpenStreetMap correspond chaque activité. L'activité exacte est toujours revérifiée dans l'annuaire officiel. */
const GENRES: Record<string, string[]> = {
  "56.10A": ["restaurant"], "56.10C": ["fast_food", "ice_cream"], "56.21Z": ["caterer"], "56.30Z": ["bar", "cafe", "pub"], "10.71C": ["bakery"], "10.71D": ["pastry"], "47.24Z": ["bakery", "confectionery"], "47.22Z": ["butcher"], "10.13A": ["butcher"], "47.76Z": ["florist", "pet", "garden_centre"], "47.71Z": ["clothes", "fashion", "boutique"], "47.59A": ["furniture", "kitchen", "bed"], "47.64Z": ["sports", "bicycle", "outdoor"],
  "47.75Z": ["perfumery", "cosmetics", "beauty"], "47.77Z": ["jewelry"], "47.78A": ["optician"], "96.02A": ["hairdresser"], "96.02B": ["beauty"], "96.04Z": ["massage", "spa", "sauna"], "93.13Z": ["fitness_centre"], "55.10Z": ["hotel"], "55.20Z": ["guest_house", "chalet", "apartment", "hostel"], "55.30Z": ["camp_site", "caravan_site"], "79.11Z": ["travel_agency"], "43.21A": ["electrician"], "43.22A": ["plumber", "hvac"], "43.22B": ["hvac", "plumber"], "43.29A": ["insulation"], "43.31Z": ["plasterer", "insulation"],
  "43.32A": ["carpenter", "window", "joiner"], "43.32B": ["metal_construction", "locksmith", "window"], "43.33Z": ["tiler", "floorer"], "43.34Z": ["painter", "insulation"], "43.91A": ["carpenter", "roofer"], "43.91B": ["roofer"], "43.99C": ["builder", "stonemason", "insulation"], "41.20A": ["builder"], "41.20B": ["builder"], "81.30Z": ["gardener", "garden_centre"], "81.21Z": ["cleaning"], "45.20A": ["car_repair", "tyres"], "45.11Z": ["car"], "45.32Z": ["car_parts"], "45.40Z": ["motorcycle"], "77.11A": ["car_rental"], "49.32Z": ["taxi"], "85.53Z": ["driving_school"], "85.59A": ["training"],
  "68.31Z": ["estate_agent"], "69.10Z": ["lawyer", "notary"], "69.20Z": ["accountant"], "71.11Z": ["architect"], "71.12B": ["engineer"], "62.01Z": ["it"], "62.02A": ["it"], "73.11Z": ["advertising_agency", "graphic_design"], "74.20Z": ["photographer", "photo"], "86.23Z": ["dentist"], "75.00Z": ["veterinary"], "88.91A": ["childcare", "kindergarten"], "47.11B": ["convenience"], "47.11D": ["supermarket"], "47.21Z": ["greengrocer"], "47.23Z": ["seafood"], "47.25Z": ["wine", "alcohol", "beverages"], "47.29Z": ["deli", "cheese", "tea", "coffee", "chocolate", "farm"],
  "47.41Z": ["computer"], "47.52B": ["doityourself", "hardware"], "47.61Z": ["books"], "47.65Z": ["toys"], "47.72A": ["shoes"], "47.73Z": ["pharmacy"], "47.74Z": ["medical_supply", "hearing_aids"], "47.78C": ["gift", "e-cigarette", "houseware", "interior_decoration"], "47.79Z": ["second_hand", "antiques"], "11.05Z": ["brewery"], "11.02B": ["winery"], "18.12Z": ["copyshop", "printer"], "66.22Z": ["insurance"], "95.11Z": ["computer", "electronics_repair"], "96.01B": ["laundry", "dry_cleaning"], "96.03Z": ["funeral_directors"], "93.21Z": ["theme_park"], "93.29Z": ["escape_game", "bowling_alley", "amusement_arcade"], "78.20Z": ["employment_agency"], "78.10Z": ["employment_agency"], "86.90B": ["laboratory"], "86.90E": ["physiotherapist"], "86.21Z": ["doctors"], "86.22C": ["doctors"],
};
const CONNUS = new Set(Object.values(GENRES).flat());

/** Dans quel département tombe ce point. Les contours sont ceux de la carte d'accueil. */
const FORMES = Object.entries(contours as unknown as Record<string, [string, ...number[][]]>).map(([code, [, ...anneaux]]) => { const a = anneaux as number[][], tous = a.flat(), xs = tous.filter((_, i) => i % 2 === 0), ys = tous.filter((_, i) => i % 2); return { code, a, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; });
export function departementDuPoint(lat: number, lon: number): string | null {
  const x = (lon - 2.4) * Math.cos(46.5 * Math.PI / 180) * 200, y = (46.55 - lat) * 200;
  for (const f of FORMES) {
    if (x < f.x0 || x > f.x1 || y < f.y0 || y > f.y1) continue;
    for (const r of f.a) { let dedans = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const yi = r[i + 1]!, yj = r[j + 1]!; if (yi > y !== yj > y && x < (r[j]! - r[i]!) * (y - yi) / (yj - yi) + r[i]!) dedans = !dedans; } if (dedans) return f.code; }
  }
  return null;
}
const depDuCode = (cp: string | null | undefined) => (cp && /^\d{5}$/.test(cp) ? cp.startsWith("20") ? (Number(cp) < 20200 ? "2A" : "2B") : cp.slice(0, /^9[78]/.test(cp) ? 3 : 2) : null);
const lien = (v: string | null | undefined) => { try { if (!v) return null; const u = new URL(/^https?:/.test(v) ? v : `https://${v}`); return /^https?:$/.test(u.protocol) && !/facebook|instagram|google|tripadvisor|pagesjaunes|qualit-enr|qualibat|linktr/.test(u.hostname) ? u.href : null; } catch { return null; } };

type Element = { lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };
export function lireCommerce(e: Element): J | null {
  const t = e.tags ?? {}, siren = (t["ref:FR:SIRET"] ?? "").replace(/\D/g, "").slice(0, 9), lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
  const genre = [t.shop, t.craft, t.amenity, t.tourism, t.leisure, t.office, t.healthcare].find((g) => g && CONNUS.has(g));
  if (siren.length !== 9 || !genre || t.disused || t["disused:shop"]) return null;
  const tel = ligneFixe(t.phone ?? t["contact:phone"]), email = emailGeneral(t.email ?? t["contact:email"]);
  if (!tel && !email) return null;
  const reseaux = [["Facebook", t["contact:facebook"] ?? t.facebook, "facebook.com"], ["Instagram", t["contact:instagram"] ?? t.instagram, "instagram.com"], ["LinkedIn", t["contact:linkedin"], "linkedin.com"]].flatMap(([nom, v, hote]) => { const url = v && (/^https?:/.test(v) ? v : `https://www.${hote}/${v.replace(/^@/, "")}`); try { return url && new URL(url).hostname.endsWith(hote!) ? [{ nom, url }] : []; } catch { return []; } });
  return { siren, tel, email, nom: t.name?.slice(0, 120) ?? null, reseaux: reseaux.length ? JSON.stringify(reseaux) : null, site: lien(t.website ?? t["contact:website"] ?? t.url), genre, departement: (lat !== undefined && lon !== undefined ? departementDuPoint(lat, lon) : null) ?? depDuCode(t["addr:postcode"]), source: "osm" };
}
const METIERS_RGE: [RegExp, string][] = [[/photovolt|electrique/i, "electrician"], [/pompe|chauffe|chaudi|po[eê]le|solaire|ventilation|g[ée]otherm/i, "plumber"], [/fen[eê]tre|porte|volet/i, "window"], [/toiture/i, "roofer"], [/architecte/i, "architect"], [/audit|etude|[ée]tude/i, "engineer"], [/isolation|mur|plancher/i, "insulation"], [/r[ée]novation/i, "builder"]];
type Rge = { siret?: string; telephone?: string; email?: string; site_internet?: string; nom_entreprise?: string; code_postal?: string; domaine?: string };
export function lireArtisan(r: Rge): J | null {
  const siren = (r.siret ?? "").slice(0, 9), tel = ligneFixe(r.telephone), email = emailGeneral(r.email), genre = METIERS_RGE.find(([re]) => re.test(r.domaine ?? ""))?.[1];
  return /^\d{9}$/.test(siren) && genre && (tel || email) ? { siren, tel, email, nom: r.nom_entreprise?.slice(0, 120) ?? null, reseaux: null, site: lien(r.site_internet), genre, departement: depDuCode(r.code_postal), source: "rge" } : null;
}
async function garder(l: J[]) {
  const uniques = [...new Map(l.map((x) => [x.siren, x])).values()];
  for (let i = 0; i < uniques.length; i += 4000) {
    const p = uniques.slice(i, i + 4000), c = (k: keyof J) => p.map((x) => x[k]);
    await sql(`insert into joignables(siren,tel,email,site,genre,departement,source,nom,reseaux,maj) select *,$10 from unnest($1::text[],$2::text[],$3::text[],$4::text[],$5::text[],$6::text[],$7::text[],$8::text[],$9::text[])
      on conflict(siren) do update set tel=coalesce(excluded.tel,joignables.tel), email=coalesce(excluded.email,joignables.email), site=coalesce(excluded.site,joignables.site), nom=coalesce(excluded.nom,joignables.nom), reseaux=coalesce(excluded.reseaux,joignables.reseaux), maj=excluded.maj`, [c("siren"), c("tel"), c("email"), c("site"), c("genre"), c("departement"), c("source"), c("nom"), c("reseaux"), maintenant()]);
  }
  return uniques.length;
}

/** La France en carreaux, pour ne jamais demander trop d'un coup à un service bénévole. */
const CARREAUX = [41.2, 43.6, 44.6, 45.6, 46.8, 48, 48.75, 49.4].flatMap((s, i, l) => [-5.3, 0, 2.2, 2.6, 5].map((o, j, m) => [s, o, l[i + 1] ?? 51.2, m[j + 1] ?? 9.7] as const));
const SERVEURS = ["https://overpass.openstreetmap.fr/api/interpreter", "https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
async function lireCarreau(k: number): Promise<number> {
  const b = CARREAUX[k]!.join(","), q = `[out:json][timeout:55];(nwr["ref:FR:SIRET"]["phone"](${b});nwr["ref:FR:SIRET"]["contact:phone"](${b}););out tags center;`;
  const raisons: string[] = [];
  for (const s of SERVEURS) {
    try {
      const r = await fetch(s, { method: "POST", body: new URLSearchParams({ data: q }), headers: AGENT, signal: AbortSignal.timeout(60_000) });
      if (!r.ok) { raisons.push(`${new URL(s).hostname} ${r.status}`); continue; }
      const d = await r.json() as { elements?: Element[]; remark?: string }; if (d.remark) { raisons.push(d.remark.slice(0, 80)); continue; }
      return await garder((d.elements ?? []).flatMap((e) => lireCommerce(e) ?? []));
    } catch (e) { raisons.push(`${new URL(s).hostname} ${e instanceof Error ? e.name : ""}`); }
  }
  throw new Error(raisons.join(", "));
}
const URL_RGE = "https://data.ademe.fr/data-fair/api/v1/datasets/liste-des-entreprises-rge-2/lines?size=10000&select=siret,telephone,email,site_internet,nom_entreprise,code_postal,domaine";
async function lireRge(suite: string | null): Promise<{ n: number; suite: string | null }> {
  const url = suite ?? URL_RGE; if (!url.startsWith("https://data.ademe.fr/")) throw new Error("Adresse inattendue");
  const r = await fetch(url, { headers: AGENT, signal: AbortSignal.timeout(60_000) }); if (!r.ok) throw new Error(`ADEME ${r.status}`);
  const d = await r.json() as { results: Rge[]; next?: string };
  return { n: await garder(d.results.flatMap((x) => lireArtisan(x) ?? [])), suite: d.results.length ? d.next ?? null : null };
}

export type Avancee = { reste: number[]; rge: "a_faire" | "fini"; suite: string | null; ratees: Record<string, string>; essais: Record<string, number>; debut: string; fini: string | null };
const NEUVE = (): Avancee => ({ reste: CARREAUX.map((_, i) => i), rge: "a_faire", suite: null, ratees: {}, essais: {}, debut: maintenant(), fini: null });
export async function etatAnnuaire(): Promise<Avancee | null> { const l = await un<{ valeur: string }>("select valeur from travaux where cle='annuaire'"); if (!l) return null; const a = JSON.parse(l.valeur) as Avancee; return Array.isArray(a.reste) ? a : { ...NEUVE(), rge: a.rge, suite: a.suite, debut: a.debut }; }
/** Reprend la lecture là où elle s'est arrêtée, pendant quatre minutes au plus. Un morceau raté repasse à la fin, cinq fois au plus. Repart de zéro après un mois. */
export async function avancerAnnuaire(): Promise<void> {
  let a = await etatAnnuaire(); const fin = Date.now() + 200_000;
  if (!a || (a.fini && Date.now() - Date.parse(a.fini) > 30 * 864e5)) a = NEUVE();
  if (a.fini) return;
  const verrou = await un("insert into travaux(cle,valeur,maj) values('annuaire-verrou','',$1) on conflict(cle) do update set maj=excluded.maj where travaux.maj < $2 returning cle", [maintenant(), new Date(Date.now() - 290_000).toISOString()]);
  if (!verrou) return; // une seule lecture à la fois
  const noter = () => sql("insert into travaux(cle,valeur,maj) values('annuaire',$1,$2) on conflict(cle) do update set valeur=excluded.valeur, maj=excluded.maj", [JSON.stringify(a), maintenant()]);
  while (Date.now() < fin && a.rge !== "fini") {
    try { const r = await lireRge(a.suite); a.suite = r.suite; if (!r.suite) a.rge = "fini"; } catch (e) { a.ratees.rge = e instanceof Error ? e.message : ""; a.rge = "fini"; }
    await noter();
  }
  while (Date.now() < fin && a.reste.length) {
    const k = a.reste.shift()!;
    try { await lireCarreau(k); delete a.ratees[k]; } catch (e) { a.ratees[k] = e instanceof Error ? e.message : ""; a.essais[k] = (a.essais[k] ?? 0) + 1; if (a.essais[k]! < 5) a.reste.push(k); await new Promise((r) => setTimeout(r, 6000)); }
    await noter(); await new Promise((r) => setTimeout(r, 1500));
  }
  if (a.rge === "fini" && !a.reste.length) { a.fini = maintenant(); await noter(); await sql("delete from joignables where maj < $1", [new Date(Date.parse(a.debut) - 30 * 864e5).toISOString()]); }
  await sql("update travaux set maj='2000' where cle='annuaire-verrou'");
}

/** Des entreprises joignables, prises au hasard parmi les activités visées. Quand on vend des sites, celles sans site passent devant. */
export async function graines(codes: string[], zone: Zone, n: number, sansSite: boolean): Promise<string[]> {
  const genres = codes.includes("*") ? [...CONNUS] : [...new Set(codes.flatMap((c) => GENRES[c] ?? []))]; if (!genres.length) return [];
  return (await sql<{ siren: string }>(`select j.siren from joignables j where genre = any($1) ${zone.length ? "and departement = any($4)" : ""} and not exists(select 1 from ecartees e where e.siren=j.siren) and not exists(select 1 from oppositions o where o.siren=j.siren)
    order by random() * (case when $3 and site is null then .3 else 1 end) limit $2`, zone.length ? [genres, n, sansSite, zone] : [genres, n, sansSite])).map((x) => x.siren);
}
/** Les entreprises joignables dont le nom contient l'un de ces mots. */
export async function grainesParMots(mots: string[], zone: Zone, n: number): Promise<string[]> {
  if (!mots.length) return [];
  return (await sql<{ siren: string }>(`select siren from joignables where nom ilike any($1) ${zone.length ? "and departement = any($3)" : ""} order by random() limit $2`, [mots.map((m) => `%${m.replace(/[%_\\]/g, "")}%`), n, ...(zone.length ? [zone] : [])])).map((x) => x.siren);
}
export type Contact = { tel: string | null; email: string | null; site: string | null; source: string };
export async function contactsDe(sirens: string[]): Promise<Map<string, Contact>> { return new Map((await sql<Contact & { siren: string }>("select siren,tel,email,site,source from joignables where siren = any($1)", [sirens])).map((x) => [x.siren, x])); }
/** Complète ce qui manque, sans jamais remplacer un contact lu sur le site de l'entreprise. */
export async function completerContacts(sirens: string[]) {
  await sql(`update entreprises e set contact_source=case when e.tel is null and e.email is null then j.source else e.contact_source end, tel=coalesce(e.tel,j.tel), email=coalesce(e.email,j.email)
    from joignables j where j.siren=e.siren and e.siren = any($1) and (e.tel is null or e.email is null)`, [sirens]);
}
