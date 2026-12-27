import precises from "./precises.json";
import { activite, ACTIVITES, codeConnu, OFFICIELLES } from "./naf";
import { simplifier } from "./mots";
import type { Entreprise } from "./sources/types";

/**
 * Ce qu'une recherche peut viser. Trois formes, toutes gardées dans « codes ».
 * « 56.10A » : une activité officielle. « =tatoueurs » : un métier plus fin que la liste officielle. « ~vendeur de spas » : les mots de la personne.
 * Pour les deux dernières, on ne garde que les entreprises qui le disent elles-mêmes, dans leur nom ou dans leur annonce officielle.
 */
export type Precis = { cle: string; nom: string; codes: string[]; mots: string[]; motifs: string[]; ensemble: boolean };
const LISTE: Precis[] = (precises as [string, string, string[], string, string[]][]).map(([cle, nom, codes, mots, motifs]) => ({ cle: `=${cle}`, nom, codes, mots: mots.split(" "), motifs, ensemble: false }));
const PAR_CLE = new Map(LISTE.map((p) => [p.cle, p]));

const VIDES = new Set("a au aux avec chez dans de des du en et l la le les leur ou par pour qui sur un une d type sorte genre toute tout tous toutes".split(" "));
/** Ces mots aident à comprendre, mais ne disent pas le métier. */
const VAGUES = new Set("magasin boutique commerce entreprise societe vendeur vente fabricant fabrique service professionnel pro activite metier artisan centre cabinet agence loueur location reparateur installateur poseur createur producteur ecole studio salle bar atelier local locaux petit grand cours expert specialiste marchand grossiste".split(" "));
export const motsDe = (t: string) => simplifier(t).replace(/e-commerce/g, "ecommerce").split(/[^a-z0-9]+/).filter((m) => m && !VIDES.has(m)).map((m) => (m.length > 3 ? m.replace(/(s|x)$/, "") : m));

/** « toilettage » doit retrouver « toiletteur » : on garde le début des mots longs, et les mots courts en entier. */
const motif = (m: string) => (m.length <= 4 ? `${m}$` : m.slice(0, Math.min(8, m.length - (m.length > 6 ? 2 : 1))));
export function libre(texte: string): Precis | null {
  const nom = texte.replace(/[^\p{L}\p{N}' -]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60), tous = motsDe(nom), forts = tous.filter((m) => !VAGUES.has(m)), mots = (forts.length ? forts : tous).slice(0, 4);
  return mots.some((m) => m.length > 2) ? { cle: `~${nom}`, nom: nom[0]!.toUpperCase() + nom.slice(1), codes: [], mots, motifs: mots.map(motif), ensemble: true } : null;
}
export const precis = (cle: string): Precis | null => PAR_CLE.get(cle) ?? (cle.startsWith("~") ? libre(cle.slice(1)) : null);
/** Un choix reçu du navigateur vaut-il quelque chose ? Renvoie sa forme propre. */
export const choixValable = (v: string): string | null => (v === "*" || activite(v) ? v : precis(v)?.cle ?? null);
export const nomDuChoix = (v: string) => (v === "*" ? "Toutes les activités" : activite(v)?.nom ?? precis(v)?.nom ?? v);

const regles = new Map<string, RegExp>();
const regle = (m: string) => { let r = regles.get(m); if (!r) regles.set(m, r = new RegExp(`(^|[^a-z0-9])${m.replace("$", "").replace(/_/g, "[^a-z0-9]+")}${m.endsWith("$") ? "s?(?![a-z0-9])" : ""}`)); return r; };
/** Ce texte parle-t-il de ce métier ? */
export function parleDe(texte: string | null | undefined, p: Precis): boolean {
  if (!texte) return false;
  const t = simplifier(texte);
  return p.ensemble ? p.motifs.every((m) => regle(m).test(t)) : p.motifs.some((m) => regle(m).test(t));
}
/** Les mots à demander au bulletin officiel. */
export const motsPublics = (p: Precis) => p.motifs.map((m) => m.replace("$", "").replace(/_/g, " "));

export type Vise = { codes: string[]; precis: Precis[] };
export const lireChoix = (choix: string[]): Vise => ({ codes: choix.filter((c) => c === "*" || activite(c)), precis: choix.flatMap((c) => (c === "*" || activite(c) ? [] : precis(c) ?? [])) });
/** Le métier précis que cette entreprise annonce, dans son nom, son enseigne ou l'activité écrite dans son annonce. */
export function metierPrecis(e: Entreprise, v: Vise, annonce?: string): Precis | null {
  const code = codeConnu(e.naf, e.naf25);
  return v.precis.find((p) => (!p.codes.length || (code !== null && p.codes.includes(code))) && (parleDe(e.nom, p) || parleDe(e.enseigne, p) || parleDe(annonce, p))) ?? null;
}

/* --- Retrouver une activité à partir de ce que la personne écrit --- */
export type Entree = { cle: string; nom: string; mots: string; rang: 0 | 1 | 2 };
/** Tout ce qui se vise. Rang 0, les activités courantes. 1, le reste de la liste officielle. 2, les métiers plus fins. */
export const ENTREES: Entree[] = [...ACTIVITES.map((a): Entree => ({ cle: a.code, nom: a.nom, mots: a.mots, rang: 0 })), ...OFFICIELLES.map((a): Entree => ({ cle: a.code, nom: a.nom, mots: a.mots, rang: 1 })), ...LISTE.map((p): Entree => ({ cle: p.cle, nom: p.nom, mots: p.mots.join(" "), rang: 2 }))];
/** On pense rarement à eux en premier : ils passent après, sauf si on les demande. */
const AMONT = /^(Grossiste|Fabricant|Producteur|Négoc|Construct|Agents co|Fournit|Éleveur|Traitement|Réparation|Industrie|Distrib|Transports? [ufam])/, DEMANDE_AMONT = /gross|fabri|produc|negoc|industri|usine|agent|elev|repar|distrib/;

function proche(a: string, b: string) { // une faute de frappe au plus
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, f = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++f > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return f + (a.length - i) + (b.length - j) <= 1;
}
const force = (q: string, m: string) => (m === q ? 4 : m.startsWith(q) ? 3 : q.length > 5 && m.length > 4 && q.slice(0, -2).length >= 5 && m.startsWith(q.slice(0, -2)) ? 2 : q.length > 4 && m.length > 4 && proche(q, m.slice(0, Math.max(q.length, m.length > q.length + 1 ? q.length : m.length))) ? 1.5 : 0);
const preparees = new WeakMap<Entree[], { e: Entree; nom: string[]; mots: string[]; tete: number; retrait: number }[]>();
/** Les activités qui répondent à ces mots, la meilleure d'abord. Chaque mot important doit être retrouvé. */
export function trouver(texte: string, entrees: Entree[] = ENTREES, max = 8): { e: Entree; n: number }[] {
  const q = motsDe(texte).filter((m) => m.length > 1), forts = q.filter((m) => !VAGUES.has(m)), cherches = forts.length ? forts : q;
  if (!cherches.length) return [];
  let l = preparees.get(entrees); if (!l) preparees.set(entrees, l = entrees.map((e) => { const nom = motsDe(e.nom); return { e, nom, mots: motsDe(e.mots), tete: Math.max(0, nom.findIndex((m) => !VAGUES.has(m))), retrait: nom.length > 3 ? .2 : 0 }; }));
  const amont = DEMANDE_AMONT.test(simplifier(texte));
  return l.flatMap(({ e, nom, mots, tete, retrait }, i) => {
    let n = 0;
    for (const c of cherches) { const a = Math.max(0, ...nom.map((m, k) => force(c, m) * (k === tete ? 1.75 : 1.4))), b = Math.max(0, ...mots.map((m) => force(c, m) * (e.rang ? 1 : 1.7))); if (!a && !b) return []; n += Math.max(a, b) + Math.min(a, b) * .1; }
    if (e.rang === 2 && !/ et /.test(e.nom) && nom.some((m) => !VAGUES.has(m) && !cherches.some((c) => force(c, m)))) n *= .86; // « coiffeur » n'est pas « coiffeur à domicile »
    n = n / cherches.length + q.filter((c) => !forts.includes(c) && [...nom, ...mots].some((m) => force(c, m) >= 3)).length * .6 - retrait - (AMONT.test(e.nom) && !amont ? 1.3 : 0) - i / 5000;
    return [{ e, n }];
  }).sort((a, b) => b.n - a.n).filter((x, _, t) => x.n > t[0]!.n * .45).slice(0, max);
}
/** Quand on ne peut pas demander : la meilleure réponse, ou les mots tels quels. Un métier fin passe devant s'il répond aussi bien. */
export function comprendre(texte: string): string[] {
  const l = trouver(texte), un = l[0];
  if (!un || un.n < 2.1) { const p = libre(texte); return p ? [p.cle] : []; }
  return l.filter((x) => x.n >= un.n - .35 && (x.e.rang === 2) === (un.e.rang === 2)).slice(0, 3).map((x) => x.e.cle);
}

/* --- Parcourir la liste, famille par famille --- */
const FAMILLE: [string, RegExp][] = [
  ["Restaurants, bars et traiteurs", /^56/], ["Commerces et boutiques", /^(47|10\.71[CD]|10\.13B)/], ["Bâtiment, travaux et jardin", /^(4[123]|81\.30)/], ["Beauté et services aux particuliers", /^(96|95|97)/],
  ["Santé et aide à la personne", /^(86|87|88|75)/], ["Sport, culture et loisirs", /^9[0123]/], ["Hôtels et tourisme", /^(55|79)/], ["Auto, moto et garages", /^(45|77\.1|71\.20A)/], ["Immobilier, banque et assurance", /^(6[4568])/],
  ["Informatique, web et médias", /^(5[89]|6[0-3])/], ["Conseil, bureaux et services aux entreprises", /^(69|7[0-4]|77|78|8[012])/], ["Écoles et formation", /^85/], ["Transport et logistique", /^(49|5[0-3])/],
  ["Grossistes et agents commerciaux", /^46/], ["Fabricants et industrie", /^(1\d|2\d|3[0-3])/], ["Agriculture, énergie et déchets", /^(0|3[5-9])/],
];
export const FAMILLES = FAMILLE.map(([nom]) => nom);
export const familleDe = (cle: string) => { const code = precis(cle)?.codes[0] ?? cle; return FAMILLE.find(([, si]) => si.test(code))?.[0]; };
