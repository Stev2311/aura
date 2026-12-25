import type { Entreprise } from "./sources/types";
import { joursDepuis } from "./dates";

/** Ordre de grandeur, volontairement prudent : environ 80 000 € de ventes par salarié et par an. */
const PAR_TRANCHE: Record<string, number> = { "00": 50_000, "01": 120_000, "02": 300_000, "03": 560_000, "11": 1_100_000, "12": 2_600_000, "21": 5_500_000, "22": 11_000_000, "31": 17_000_000 };
export type Budget = { ca: number; publie: boolean; annee: number | null };

/** Chiffre d'affaires publié, sinon une estimation, sinon rien. Une entreprise de moins d'un an n'est jamais estimée. */
export function budgetDe(e: Entreprise, ref = new Date()): Budget | null {
  if (e.ca && e.caAnnee && ref.getFullYear() - e.caAnnee <= 4) return { ca: e.ca, publie: true, annee: e.caAnnee };
  const age = joursDepuis(e.creation, ref);
  const estime = e.effectif ? PAR_TRANCHE[e.effectif] : undefined;
  if (!estime || age === null || age < 365) return null;
  return { ca: estime, publie: false, annee: null };
}
/** Euros lisibles, arrondis à deux chiffres utiles. */
export function euros(n: number) {
  const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(n, 1))) - 1);
  return `${(Math.round(n / p) * p).toLocaleString("fr-FR").replace(/\u202f/g, "\u00a0")}\u00a0€`;
}
export const phraseBudget = (b: Budget | null) => !b ? "Pas encore connu" : b.publie ? `${euros(b.ca)} de ventes en ${b.annee}` : `Environ ${euros(b.ca)} de ventes par an, estimé d'après l'effectif`;
