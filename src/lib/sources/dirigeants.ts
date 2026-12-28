import { z } from "zod";
import { lireJson } from "./http";

/**
 * Qui dirige une société, d'après le registre national des entreprises.
 * Lu au moment où la personne ouvre une entreprise débloquée, jamais enregistré. Ni date de naissance, ni nationalité, ni adresse.
 */
export type Dirigeant = { nom: string; role: string; via: string | null };
export type Direction = { personnes: Dirigeant[]; societes: string[] };

const texte = z.string().nullish().catch(null);
const Fiche = z.object({
  siren: z.string(), nature_juridique: texte, statut_diffusion: texte, opposition_diffusion_commerciale: z.boolean().nullish().catch(true),
  dirigeants: z.array(z.object({ type_dirigeant: texte, nom: texte, prenoms: texte, qualite: texte, siren: texte, denomination: texte })).nullish().catch(null),
});
const Reponse = z.object({ results: z.array(z.unknown()) });

/** « JEAN-BENITO » devient « Jean-Benito », « N.V. HOLDING » reste « N.V. Holding ». */
export const enTitre = (t: string) => t.toLowerCase().replace(/(^|[\s'’.-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()).replace(/\b(De|Du|Des|La|Le|Et)\b(?= )/g, (m, _g, i: number) => (i ? m.toLowerCase() : m));
/** Ceux-là contrôlent ou ferment une société, ils ne la dirigent pas. */
const HORS = /commissaire|liquidat|mandataire|administrateur (judiciaire|provisoire)|repr[ée]sentant (fiscal|social)|contr[ôo]leur/i;
const ORDRE: [RegExp, string][] = [[/pr[ée]sident.*directeur g[ée]n[ée]ral/i, "PDG"], [/pr[ée]sident du (conseil de surveillance|directoire)/i, ""], [/pr[ée]sident/i, "Président"], [/co-?g[ée]rant/i, "Cogérant"], [/g[ée]rant/i, "Gérant"], [/directeur g[ée]n[ée]ral d[ée]l[ée]gu/i, "Directeur général délégué"], [/directeur g[ée]n[ée]ral/i, "Directeur général"], [/direct/i, ""], [/associ/i, ""], [/administrateur/i, ""]];
const rang = (q: string) => { const i = ORDRE.findIndex(([r]) => r.test(q)); return i < 0 ? ORDRE.length : i; };
export function direRole(q: string | null | undefined): string { if (!q?.trim()) return "Responsable déclaré"; const o = ORDRE.find(([r]) => r.test(q)); return o?.[1] || q.trim().charAt(0).toUpperCase() + q.trim().slice(1).toLowerCase(); }

type Lire = (siren: string) => Promise<unknown>;
const lire: Lire = async (siren) => Reponse.parse(await lireJson("L'annuaire officiel des entreprises", `https://recherche-entreprises.api.gouv.fr/search?${new URLSearchParams({ q: siren, per_page: "1", minimal: "true", include: "dirigeants" })}`, { delaiMs: 6000, essais: 2 })).results[0];

/** Beaucoup de sociétés sont dirigées par une autre société. On remonte alors jusqu'à une personne, trois étages au plus. */
export async function direction(siren: string, source: Lire = lire): Promise<Direction> {
  const vus = new Set<string>(), personnes = new Map<string, Dirigeant & { n: number }>(), societes = new Set<string>();
  const visiter = async (s: string, etage: number, via: string | null): Promise<void> => {
    if (vus.has(s) || vus.size >= 8) return; vus.add(s);
    const lu = Fiche.safeParse(await source(s)); if (!lu.success || lu.data.siren !== s) return;
    const f = lu.data;
    // Celles qui refusent la prospection ou la diffusion restent muettes, même au-dessus d'une autre
    if (f.opposition_diffusion_commerciale !== false || f.statut_diffusion !== "O") return;
    const tous = (f.dirigeants ?? []).filter((d) => !HORS.test(d.qualite ?? "") && !/\[ND\]/.test(`${d.nom}${d.prenoms}${d.denomination}`)).sort((a, b) => rang(a.qualite ?? "") - rang(b.qualite ?? ""));
    for (const d of tous) {
      if (d.type_dirigeant === "personne morale" || (!d.nom && d.denomination)) continue;
      const prenom = d.prenoms?.trim().split(/[\s,]+/)[0]; if (!d.nom?.trim() || !prenom) continue;
      const nom = `${enTitre(prenom)} ${enTitre(d.nom.replace(/\s*\(.*\)/, "").trim())}`, cle = nom.normalize("NFD").replace(/[^a-z]/gi, "").toLowerCase(), r = rang(d.qualite ?? ""), n = (r > 6 ? 50 : 0) + etage * 10 + r; // celui qui dirige vraiment passe devant un simple associé, même un étage plus haut
      if (n < (personnes.get(cle)?.n ?? Infinity)) personnes.set(cle, { nom, role: direRole(d.qualite), via, n });
    }
    const morales = tous.filter((d) => d.type_dirigeant === "personne morale" && d.denomination).slice(0, 3);
    for (const d of morales) if (!etage) societes.add(enTitre(d.denomination!));
    if (etage < 2) for (const d of morales) if (/^\d{9}$/.test(d.siren ?? "")) await visiter(d.siren!, etage + 1, enTitre(d.denomination!)).catch(() => {});
  };
  await visiter(siren, 0, null);
  return { personnes: [...personnes.values()].sort((a, b) => a.n - b.n).slice(0, 5).map(({ nom, role, via }) => ({ nom, role, via })), societes: [...societes] };
}

/* --- Les liens qui mènent à la bonne personne et au bon endroit --- */
const FORME = /\b(s\.?a\.?r\.?l\.?|s\.?a\.?s\.?u?\.?|e\.?u\.?r\.?l\.?|s\.?c\.?i\.?|s\.?n\.?c\.?|s\.?e\.?l\.?a\.?r\.?l\.?|soci[ée]t[ée]|ets|[ée]tablissements)\b\.?/gi;
/** Le nom tel que les gens l'écrivent sur leur profil, sans la forme juridique. */
export const nomCourant = (nom: string) => enTitre(nom.replace(/\s*\(.*?\)/g, "").replace(FORME, " ").replace(/\s+/g, " ").trim() || nom);
const personnesLinkedin = (mots: string) => `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(mots)}`;
export const surLinkedin = (personne: string, entreprise: string) => personnesLinkedin(`${personne} ${nomCourant(entreprise)}`);
export const surGoogle = (personne: string, entreprise: string) => `https://www.google.com/search?q=${encodeURIComponent(`"${personne}" ${nomCourant(entreprise)} LinkedIn`)}`;
/** Les autres personnes qui comptent. LinkedIn comprend OR entre les titres. */
export const autresResponsables = (entreprise: string) => personnesLinkedin(`"${nomCourant(entreprise)}" AND (fondateur OR fondatrice OR gérant OR gérante OR directeur OR directrice OR responsable)`);

const VOIE = "RUE|AVENUE|AV|BOULEVARD|BD|CHEMIN|CHE|ROUTE|RTE|PLACE|PL|IMPASSE|IMP|ALLEE|ALLÉE|ALL|QUAI|COURS|SQUARE|SENTE|SENTIER|ESPLANADE|PASSAGE|PARVIS|PROMENADE|FAUBOURG|FBG|VOIE|MONTEE|MONTÉE|TRAVERSE|RUELLE|VILLA|CITE|CITÉ|LOTISSEMENT|HAMEAU|LIEU|LIEUDIT|RESIDENCE|ROND|MAIL|GALERIE|PORT|PONT|CHAUSSEE|CHAUSSÉE";
/** « ZI LE CARREOU LOT. N 8 54 CHEMIN DU CARREOU 83480 … » : Google se perd dans le début, on garde la rue. */
export function rueSeule(adresse: string): string { return adresse.match(new RegExp(`^.*?(\\d+\\s?(?:BIS|TER|QUATER|[A-D])?\\s+(?:${VOIE})\\b.*\\d{5}.*)$`, "i"))?.[1] ?? adresse; }
export const surCarte = (nom: string, adresse: string | null, ville: string | null) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([nomCourant(nom), adresse ? rueSeule(adresse) : ville].filter(Boolean).join(", "))}`;
