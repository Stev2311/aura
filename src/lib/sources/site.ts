import { lookup } from "node:dns/promises";
import { simplifier } from "../mots";
import type { Constat, Site } from "../besoin";
import { contactDePage } from "./contact";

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
type Outils = { existe: (hote: string) => Promise<boolean | null>; ouvrir: (url: string) => Promise<Page | null> };

const reel: Outils = {
  async existe(hote) {
    try { const a = await lookup(hote, { all: true }); return a.length > 0 && a.every((x) => !prive(x.address)); }
    catch (e) { return ["ENOTFOUND", "ENODATA"].includes((e as { code?: string }).code ?? "") ? false : null; }
  },
  async ouvrir(depart) {
    let url = depart;
    for (let saut = 0; saut < 4; saut++) {
      const u = new URL(url);
      if (!/^https?:$/.test(u.protocol) || u.port || !(await reel.existe(u.hostname))) return null;
      const r = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(6000), cache: "no-store", headers: { "User-Agent": "Mozilla/5.0 (compatible; Flair/1.0)", Accept: "text/html", "Accept-Language": "fr" } });
      const suite = r.headers.get("location");
      if (r.status >= 300 && r.status < 400 && suite) { await r.body?.cancel(); url = new URL(suite, url).href; continue; }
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
  const lieu = Boolean((c.codePostal && tout.includes(c.codePostal)) || (c.ville && tout.replace(/[-\s]+/g, " ").includes(simplifier(c.ville).replace(/[-\s]+/g, " ").replace(/ cedex.*| \d+$/, ""))));
  const nomme = [c.enseigne, c.nom].some((n) => { const f = mots(n ?? "").filter((m) => !VIDES.has(m) && m.length > 2); return f.length > 0 && f.every((m) => tout.includes(m)); });
  return nomme ? (lieu ? "oui" : "peut-etre") : "non";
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

export async function chercherSite(c: Cible, o: Outils = reel): Promise<Site> {
  if (c.indice) { try { const p = await o.ouvrir(c.indice); if (p) return { etat: "trouve", url: p.url, constats: constater(p), ...contactDePage(p.html, p.url) }; } catch { /* on cherche autrement */ } }
  const liste = adresses(c);
  if (!liste.length) return { etat: "inconnu", url: null, constats: [] };
  const etats = await Promise.all(liste.map((h) => o.existe(h)));
  let doute = etats.filter((e) => e === null).length > liste.length / 2, possible: string | null = null;
  for (const hote of liste.filter((_, i) => etats[i]).slice(0, 5)) {
    let page: Page | null = null;
    for (const url of [`https://${hote}/`, `http://${hote}/`]) { try { page = await o.ouvrir(url); if (page) break; } catch { doute = true; } }
    if (!page) { doute = true; continue; }
    const avis = reconnaitre(c, page.html);
    if (avis === "oui") return { etat: "trouve", url: page.url, constats: constater(page), ...contactDePage(page.html, page.url) };
    if (avis === "peut-etre" && !possible) possible = page.url;
  }
  if (possible) return { etat: "possible", url: possible, constats: [] };
  return { etat: doute ? "inconnu" : "aucun", url: null, constats: [] };
}
