/** Seulement les coordonnées de l'entreprise : boîte générale et ligne fixe. Jamais une adresse nominative, jamais un portable. */
export type Contact = { email: string | null; tel: string | null };
const GENERALES = /^(contact|contacts|info|infos|information|accueil|bonjour|hello|salut|reservation|reservations|resa|commande|commandes|commercial|devis|direction|secretariat|cabinet|agence|magasin|boutique|atelier|restaurant|hotel|garage|bureau|administration|administratif|mairie|office|welcome|booking|sales)([._-]?[a-z0-9]*)?$/;
export function emailGeneral(v: string | null | undefined, domaine?: string): string | null {
  const m = v?.trim().toLowerCase().match(/^([a-z0-9._%+-]+)@([a-z0-9.-]+\.[a-z]{2,})$/);
  if (!m || !GENERALES.test(m[1]!)) return null;
  if (domaine && m[2] !== domaine.replace(/^www\./, "") && !/^(gmail|orange|wanadoo|outlook|hotmail|free|sfr|laposte|yahoo)\./.test(m[2]!)) return null;
  return `${m[1]}@${m[2]}`;
}
export function ligneFixe(v: string | null | undefined): string | null {
  let c = (v ?? "").split(/[;,/]/)[0]!.replace(/[^\d+]/g, "").replace(/^(\+|00)33\(?0?\)?/, "0");
  if (/^[1-59]\d{8}$/.test(c)) c = `0${c}`;
  return /^0[1-59]\d{8}$/.test(c) ? c.replace(/(\d\d)(?=\d)/g, "$1 ") : null;
}
export function contactDePage(html: string, url: string): Contact {
  const hote = new URL(url).hostname;
  const liens = (p: string) => [...html.matchAll(new RegExp(`href\\s*=\\s*["']${p}:([^"'?]+)`, "gi"))].map((m) => { try { return decodeURIComponent(m[1]!); } catch { return m[1]!; } });
  const premier = <T,>(l: string[], f: (v: string) => T | null) => l.map(f).find((x) => x !== null) ?? null;
  return { email: premier(liens("mailto"), (v) => emailGeneral(v, hote)), tel: premier(liens("tel"), ligneFixe) };
}
