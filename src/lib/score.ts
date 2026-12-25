import type { Entreprise, Signal, TypeSignal } from "./sources/types";
import { codeConnu, TAILLES, type Taille } from "./naf";
import { joursDepuis } from "./dates";
import { budgetDe } from "./budget";
import { CONSTATS, type Besoin, type Site } from "./besoin";

/**
 * Barème : le métier, le besoin, le budget, le moment. Des règles visibles, faciles à changer.
 * Le besoin ne compte que s'il se vérifie, le budget que si le prix est donné. Le total est toujours ramené sur 100.
 */
export const BAREME = {
  metier: 30, besoin: 30, budget: 20, moment: 20,
  fraicheur: { creation: [[15, 20], [30, 17], [60, 13], [180, 8]], reprise: [[15, 19], [30, 16], [60, 12], [180, 7]], jeune: [[90, 10], [180, 8], [365, 5], [545, 3]] } as Record<string, [number, number][]>,
};
export type Raison = { texte: string; points: number };
export type Note = { score: number; raisons: Raison[] };
export type Offre = { besoin: Besoin; prix: number | null };

export function phraseSignal(type: TypeSignal): string {
  return { creation: "Vient d'être immatriculée", reprise: "Vient de changer de mains", jeune: "Entreprise jeune", aucun: "Entreprise installée" }[type];
}

function noterBesoin(b: Exclude<Besoin, null>, s: Site | null): Raison {
  if (!s || s.etat === "inconnu") return { texte: "Site internet non vérifié", points: 8 };
  if (s.etat === "possible") return { texte: "Un site à ce nom existe, à vérifier", points: 6 };
  if (s.etat === "aucun") return b === "site" ? { texte: "Aucun site trouvé à son nom", points: 30 } : { texte: "Aucun site trouvé, donc rien à référencer", points: 4 };
  const utiles = b === "site" ? s.constats.filter((c) => c === "ancien" || c === "http") : s.constats;
  if (!utiles.length) return { texte: b === "site" ? "A déjà un site récent" : "A déjà un site bien préparé pour Google", points: b === "site" ? 0 : 8 };
  return { texte: CONSTATS[utiles[0]!], points: b === "site" ? 22 : utiles.length > 1 ? 30 : 22 };
}
function noterBudget(prix: number, e: Entreprise, ref: Date): Raison {
  const b = budgetDe(e, ref);
  if (!b) return { texte: "Budget pas encore connu", points: 7 };
  const part = prix / b.ca, plafond = b.publie ? 20 : 16;
  if (part <= .015) return { texte: "Votre prix est léger pour elle", points: plafond };
  if (part <= .04) return { texte: "Votre prix est à sa portée", points: Math.round(plafond * .75) };
  if (part <= .08) return { texte: "Votre prix demande un effort", points: 6 };
  return { texte: "Votre prix est lourd pour elle", points: 0 };
}

export function noter(e: Entreprise, s: Signal, codes: string[], taille: Taille, ref = new Date(), offre: Offre = { besoin: null, prix: null }, site: Site | null = null): Note | null {
  const code = codeConnu(e.naf, e.naf25);
  if (!code || !codes.includes(code)) return null;
  if (e.effectif && e.effectif !== "NN" && !TAILLES[taille].codes.includes(e.effectif)) return null;
  const brutes: Raison[] = [{ texte: "Activité que vous visez", points: BAREME.metier }];
  let max = BAREME.metier + BAREME.moment;
  if (offre.besoin) { brutes.push(noterBesoin(offre.besoin, site)); max += BAREME.besoin; }
  if (offre.prix) { brutes.push(noterBudget(offre.prix, e, ref)); max += BAREME.budget; }
  const j = joursDepuis(s.date, ref);
  const palier = j === null ? undefined : BAREME.fraicheur[s.type]?.find(([m]) => j <= m);
  brutes.push({ texte: phraseSignal(s.type), points: palier?.[1] ?? 0 });
  let cumul = 0; // arrondi sur le cumul : la somme affichée tombe toujours juste
  const raisons = brutes.map((r) => { const avant = Math.round(cumul * 100 / max); cumul += r.points; return { ...r, points: Math.round(cumul * 100 / max) - avant }; });
  return { score: raisons.reduce((t, r) => t + r.points, 0), raisons };
}
