import { Resolver } from "node:dns/promises";
import { simplifier } from "../mots";
import type { Constat, Site } from "../besoin";
import { contactDePage } from "./contact";
import { plusDePage } from "./outils";

/**
 * Cherche le site d'une entreprise à partir de son nom, sans aucun service payant.
 * On ouvre seulement la page d'accueil, comme un visiteur. On n'en garde que des constats, la boîte générale et la ligne fixe.
 */
const FORMES = /\b(sarl|sasu|sas|eurl|sci|snc|scop|selarl|sa|holding|societe|ste|ets|etablissements?|entreprise)\b/g;
const VIDES = new Set(["le", "la", "les", "l", "de", "du", "des", "d", "et", "a", "au", "aux", "en", "chez"]);
const mots = (t: string) => simplifier(t).replace(/&/g, " et ").replace(/\(.*?\)/g, " ").replace(FORMES, " ").split(/[^a-z0-9]+/).filter(Boolean);

export type Cible = { siren: string; nom: string; enseigne: string | null; ville: string | null; codePostal: string | null; indice?: string | null };
/** Adresses probables, de la plus précise à la plus vague. Vide si le nom est trop court pour être fiable. */
export function adresses(c: Cible): string[] {
  const ville = mots(c.ville ?? "").filter((m) => !/^\d+$|^cedex$/.test(m)).join("");
  const sortie: string[] = [];
  for (const nom of [c.enseigne, c.nom]) {
    if (!nom) continue;
    const m = mots(nom); if (m.join("").length < 4 || m.length > 7) continue;
    const forts = m.filter((x) => !VIDES.has(x));
    const bases = [m.join(""), m.join("-"), forts.join(""), forts.join("-")];
    if (ville) bases.push(`${forts.join("-")}-${ville}`, `${m.join("")}${ville}`);
    for (const b of bases) if (b.length >= 4 && b.length <= 60) sortie.push(`${b}.fr`, `${b}.com`);
  }
  return [...new Set(sortie)].slice(0, 16);
}

export const prive = (ip: string) => /^(0|10|127)\.|^169\.254\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|^(22[4-9]|2[3-5]\d)\./.test(ip) || /^(::|f[cde]|ff)/i.test(ip);
type Page = { url: string; html: string };
export class Bloque extends Error {}
type Outils = { existe: (hote: string) => Promise<boolean | null>; ouvrir: (url: string) => Promise<Page | null> };

const dns = new Resolver({ timeout: 1500, tries: 2 });
const secours = new Resolver({ timeout: 2000, tries: 1 }); secours.setServers(["1.1.1.1", "8.8.8.8"]);
const ABSENT = ["ENOTFOUND", "ENODATA"];
const reel: Outils = {
  async existe(hote) {
    for (const r of [dns, secours]) {
      try { const a = await r.resolve4(hote); return a.length > 0 && a.every((ip) => !prive(ip)); }
      catch (e) { if (ABSENT.includes((e as { code?: string }).code ?? "")) return false; }
    }
    return null;
  },
  async ouvrir(depart) {
    let url = depart;
    for (let saut = 0; saut < 4; saut++) {
      const u = new URL(url);
      if (!/^https?:$/.test(u.protocol) || u.port || !(await reel.existe(u.hostname))) return null;
      const r = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(6000), cache: "no-store", headers: { "User-Agent": "Mozilla/5.0 (compatible; Flair/1.0)", Accept: "text/html", "Accept-Language": "fr" } });
      const suite = r.headers.get("location");
      if (r.status >= 300 && r.status < 400 && suite) { await r.body?.cancel(); url = new URL(suite, url).href; continue; }
      if ([401, 403, 429, 503].includes(r.status)) { await r.body?.cancel(); throw new Bloque(); } // le site existe mais refuse la visite
      if (!r.ok || !/html/i.test(r.headers.get("content-type") ?? "html")) { await r.body?.cancel(); return null; }
      const lecteur = r.body?.getReader(); if (!lecteur) return null;
      const morceaux: Uint8Array[] = []; let total = 0;
      while (total < 600_000) { const { done, value } = await lecteur.read(); if (done) break; morceaux.push(value); total += value.length; }
      await lecteur.cancel().catch(() => {});
      return { url, html: Buffer.concat(morceaux).toString("utf8") };
    }
    return null;
  },
};

const PARKING = /domaine? (est )?(a vendre|en vente|parke)|domain (is )?for sale|buy this domain|sedoparking|parkingcrew|site en construction|page parking|this domain/;
/** La page parle-t-elle bien de cette entreprise, et de cette ville ? */
export function reconnaitre(c: Cible, html: string): "oui" | "peut-etre" | "non" {
  const texte = simplifier(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/&nbsp;|&#160;/g, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ")).replace(/\s+/g, " ");
  if (texte.replace(/[\s.]/g, "").includes(c.siren)) return "oui";
  if (PARKING.test(texte) || texte.length < 120) return "non";
  const tout = simplifier(html);
  const postal = Boolean(c.codePostal && new RegExp(`(^|\\D)${c.codePostal}(\\D|$)`).test(tout)), ville = Boolean(c.ville && tout.replace(/[-\s]+/g, " ").includes(simplifier(c.ville).replace(/[-\s]+/g, " ").replace(/ cedex.*| \d+$/, "")));
  const nomme = [c.enseigne, c.nom].some((n) => { const f = mots(n ?? "").filter((m) => !VIDES.has(m) && m.length > 2); return f.length > 0 && f.every((m) => new RegExp(`(^|[^a-z0-9])${m}([^a-z0-9]|$)`).test(tout)); });
  // Un nom d'un seul mot est souvent un mot courant (« Climats », « Horizon ») : la ville ne suffit pas, il faut le code postal
  const precis = [c.enseigne, c.nom].some((n) => mots(n ?? "").filter((m) => !VIDES.has(m) && m.length > 2).length > 1);
  return nomme ? (postal || (ville && precis) ? "oui" : "peut-etre") : "non";
}
export function constater(p: Page): Constat[] {
  const h = p.html, sortie: Constat[] = [];
  const balises = h.match(/<meta\b[^>]*>/gi) ?? [];
  const meta = (nom: string) => balises.find((b) => new RegExp(`name\\s*=\\s*["']?${nom}\\b`, "i").test(b));
  if (!meta("viewport")) sortie.push("ancien");
  if (p.url.startsWith("http:")) sortie.push("http");
  if ((h.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim().length ?? 0) < 10) sortie.push("titre");
  if (!/content\s*=\s*["'][^"']{20,}|content\s*=\s*"[^"]{20,}/i.test(meta("description") ?? "")) sortie.push("description");
  if (!/<h1\b/i.test(h)) sortie.push("h1");
  return sortie;
}

/** Les pages où une entreprise dit qui elle est : mentions légales et contact, sur le même site. */
export function pagesUtiles(p: Page): string[] {
  const base = new URL(p.url), sortie = new Set<string>();
  for (const m of p.html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]{0,200}?)<\/a>/gi)) {
    if (!/mention|legal|contact|propos|acces/.test(simplifier(`${m[1]} ${m[2]}`)) || /^(mailto|tel|javascript):/i.test(m[1]!)) continue;
    try { const u = new URL(m[1]!, base); if (u.hostname.replace(/^www\./, "") === base.hostname.replace(/^www\./, "") && u.href !== base.href) sortie.add(u.href); } catch { /* lien illisible */ }
  }
  return [...sortie].sort((a, b) => Number(/mention|legal/i.test(b)) - Number(/mention|legal/i.test(a))).slice(0, 3);
}

export async function chercherSite(c: Cible, o: Outils = reel): Promise<Site> {
  if (c.indice) { try { const p = await o.ouvrir(c.indice); if (p) return { etat: "trouve", url: p.url, constats: constater(p), plus: plusDePage(p.html), ...contactDePage(p.html, p.url) }; } catch { /* on cherche autrement */ } }
  const liste = adresses(c);
  if (!liste.length) return { etat: "inconnu", url: null, constats: [] };
  const etats = await Promise.all(liste.map((h) => o.existe(h)));
  let doute = etats.filter((e) => e === null).length > liste.length / 3, possible: string | null = null;
  for (const hote of liste.filter((_, i) => etats[i]).slice(0, 5)) {
    let page: Page | null = null;
    for (const url of [`https://${hote}/`, `http://${hote}/`]) { try { page = await o.ouvrir(url); if (page) break; } catch (e) { if (e instanceof Bloque || (e as Error).name === "TimeoutError") doute = true; } }
    if (!page) continue; // domaine sans page : ce n'est pas un site
    let avis = reconnaitre(c, page.html), contact = contactDePage(page.html, page.url);
    if (avis === "non") continue;
    // Le nom seul ne suffit pas : deux « L'Instant » existent. On lit les mentions légales et la page contact avant de conclure.
    let lues = 0;
    if (avis === "peut-etre" || (!contact.email && !contact.tel)) for (const url of pagesUtiles(page)) {
      try {
        const p = await o.ouvrir(url); if (!p) continue; lues++;
        if (avis === "peut-etre" && reconnaitre({ ...c }, `${page.html} ${p.html}`) === "oui") avis = "oui";
        const k = contactDePage(p.html, page.url); contact = { email: contact.email ?? k.email, tel: contact.tel ?? k.tel };
      } catch { /* page absente */ }
    }
    if (avis === "oui") return { etat: "trouve", url: page.url, constats: constater(page), plus: plusDePage(page.html), ...contact };
    if (!lues && !possible) possible = page.url; // rien pour trancher
  }
  if (possible) return { etat: "possible", url: possible, constats: [] };
  return { etat: doute ? "inconnu" : "aucun", url: null, constats: [] };
}
