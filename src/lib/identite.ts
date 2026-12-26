/** Ce que l'on sait d'une entreprise au-delà de son nom : forme, comptes, labels. Aucun nom de personne. */
export type Exercice = { annee: number; ca: number | null; resultat: number | null };
export type Details = { siret: string | null; forme: string | null; categorie: string | null; etablissements: number | null; effectifAnnee: string | null; installation: string | null; comptes: Exercice[]; labels: string[]; conventions: string[] };

const FORMES: Record<string, string> = {
  "5202": "Société en nom collectif (SNC)", "5306": "Société en commandite simple", "5308": "Société en commandite par actions", "5485": "Société d'exercice libéral (SELARL)", "5498": "SARL à associé unique (EURL)", "5499": "Société à responsabilité limitée (SARL)",
  "5710": "Société par actions simplifiée (SAS)", "5720": "SAS à associé unique (SASU)", "5785": "Société d'exercice libéral (SELAS)", "6533": "Groupement agricole (GAEC)", "6540": "Société civile immobilière (SCI)", "6598": "Exploitation agricole (EARL)",
};
const FAMILLES: Record<string, string> = { "31": "Société étrangère immatriculée en France", "32": "Société étrangère", "51": "Société coopérative", "52": "Société en nom collectif (SNC)", "53": "Société en commandite", "54": "Société à responsabilité limitée (SARL)", "55": "Société anonyme (SA)", "56": "Société anonyme (SA)", "57": "Société par actions simplifiée (SAS)", "58": "Société européenne", "62": "Groupement d'intérêt économique (GIE)", "63": "Coopérative agricole", "65": "Société civile" };
export const nomForme = (code: string | null | undefined) => (code && (FORMES[code] ?? FAMILLES[code.slice(0, 2)])) || null;

const CONVENTIONS: Record<string, string> = {
  "16": "Transports routiers", "573": "Commerces de gros", "787": "Cabinets d'experts-comptables", "843": "Boulangerie et pâtisserie artisanales", "992": "Boucherie", "1090": "Services de l'automobile", "1147": "Cabinets médicaux", "1266": "Restauration de collectivités", "1351": "Prévention et sécurité",
  "1483": "Commerce de détail de l'habillement", "1486": "Bureaux d'études techniques (Syntec)", "1501": "Restauration rapide", "1516": "Organismes de formation", "1517": "Commerces de détail non alimentaires", "1527": "Immobilier", "1596": "Bâtiment, jusqu'à 10 salariés", "1597": "Bâtiment, plus de 10 salariés",
  "1979": "Hôtels, cafés, restaurants", "1996": "Pharmacie d'officine", "2098": "Prestataires de services", "2216": "Commerce à prédominance alimentaire", "2511": "Sport", "2596": "Coiffure", "3032": "Esthétique et parfumerie", "3043": "Entreprises de propreté", "3248": "Métallurgie", "7018": "Entreprises du paysage",
};
export const nomConvention = (idcc: string) => CONVENTIONS[String(Number(idcc))] ?? `Convention numéro ${idcc}`;

export const LABELS = { est_rge: "RGE", est_qualiopi: "Qualiopi", est_organisme_formation: "Organisme de formation", est_bio: "Bio", est_ess: "Économie sociale et solidaire", est_societe_mission: "Société à mission", est_patrimoine_vivant: "Patrimoine vivant", est_siae: "Insertion par l'emploi", est_entrepreneur_spectacle: "Spectacle vivant" } as const;
export const CATEGORIES: Record<string, string> = { PME: "Petite ou moyenne entreprise", ETI: "Entreprise de taille intermédiaire", GE: "Grande entreprise" };

/** Numéro de TVA français : une clé calculée sur le SIREN, puis le SIREN. */
export const numeroTva = (siren: string) => `FR${String((12 + 3 * (Number(siren) % 97)) % 97).padStart(2, "0")}${siren}`;
export const lireDetails = (brut: string | null | undefined): Details | null => { try { return brut ? JSON.parse(brut) as Details : null; } catch { return null; } };
/** Le dernier résultat publié dit si l'entreprise gagne de l'argent. Au-delà de quatre ans, on se tait. */
export function rentable(d: Details | null, ref = new Date()): boolean | null {
  const c = d?.comptes.find((x) => x.resultat !== null && x.resultat !== 0);
  return c && ref.getFullYear() - c.annee <= 4 ? c.resultat! > 0 : null;
}
/** « Société par actions simplifiée (SAS) » devient « SAS » quand la place manque. */
export const formeCourte = (f: string | null) => f?.match(/\(([^)]+)\)$/)?.[1] ?? f;
const PETITS = new Set(["de", "du", "des", "la", "le", "les", "sur", "sous", "en", "et", "aux", "au", "lès", "les"]);
/** L'annuaire crie : « SAINT-JEAN-D'ILLAC » devient « Saint-Jean-d'Illac ». */
export function villeLisible(v: string | null) {
  if (!v) return "Ville non connue";
  return v.toLowerCase().replace(/[^\s-]+/g, (m, i: number) => i > 0 && PETITS.has(m) ? m : m.replace(/^([dl]')?(\S)/, (_, a: string | undefined, b: string) => (a ? (i ? a : a[0]!.toUpperCase() + "'") : "") + b.toUpperCase()));
}
