import type { Entreprise, Signal, TypeSignal } from "./sources/types";
import { codeConnu, codeVise, TAILLES, type Taille } from "./naf";
import { metierDe, type Metier } from "./metiers";
import { joursDepuis } from "./dates";
import { budgetDe } from "./budget";
import { CONSTATS, type Besoin, type Site } from "./besoin";

/**
 * Barème : le métier, le besoin, le budget, le moment. Des règles visibles, faciles à changer.
 * Le besoin vient de l'événement, ou du site quand on vend des sites. Le budget ne compte que si le prix est donné. Le total est toujours ramené sur 100.
 */
export const BAREME = {
  metier: 30, besoin: 30, budget: 20, moment: 20,
  fraicheur: { creation: [[15, 20], [30, 17], [60, 13], [180, 8]], reprise: [[15, 19], [30, 16], [60, 12], [180, 7]], demenagement: [[30, 19], [60, 15], [120, 10]], capital: [[30, 17], [60, 13], [120, 8]], direction: [[30, 17], [60, 13], [120, 8]], recrutement: [[15, 20], [30, 17], [60, 11]], jeune: [[90, 10], [180, 8], [365, 5], [545, 3]] } as Record<string, [number, number][]>,
};
export type Raison = { texte: string; points: number };
export type Note = { score: number; raisons: Raison[] };
export type Offre = { besoin: Besoin; prix: number | null; metier: Metier };
export const VIFS: TypeSignal[] = ["creation", "reprise", "demenagement", "capital", "direction", "recrutement"];

export function phraseSignal(type: TypeSignal): string {
  return { creation: "Vient d'être créée", reprise: "Vient de changer de propriétaire", demenagement: "Vient de changer d'adresse", capital: "Vient de modifier son capital", direction: "Vient de changer de direction", recrutement: "Recrute en ce moment", jeune: "Entreprise jeune", aucun: "Entreprise installée" }[type];
}

function noterBesoin(b: Exclude<Besoin, null>, s: Site | null): Raison {
  if (!s || s.etat === "inconnu") return { texte: "Site internet non vérifié", points: 8 };
  if (s.etat === "possible") return { texte: "Un site à ce nom existe, à vérifier", points: 6 };
  if (s.etat === "aucun") return b === "site" ? { texte: "Aucun site trouvé à son nom", points: 30 } : { texte: "Aucun site trouvé, donc rien à référencer", points: 4 };
  const utiles = b === "site" ? s.constats.filter((c) => c === "ancien" || c === "http") : s.constats;
  if (!utiles.length) return { texte: b === "site" ? "A déjà un site récent" : "A déjà un site bien préparé pour Google", points: b === "site" ? 0 : 8 };
  return { texte: CONSTATS[utiles[0]!], points: b === "site" ? 22 : utiles.length > 1 ? 30 : 22 };
}
function noterEvenement(m: Metier, s: Signal): Raison {
  const lien = m.moments[s.type];
  if (lien) return { texte: lien[1], points: lien[0] };
  return s.type === "aucun" ? { texte: "Rien de récent, besoin à confirmer", points: 6 } : s.type === "jeune" ? { texte: "Encore jeune, elle s'équipe petit à petit", points: 10 } : { texte: "Un changement récent, besoin à confirmer", points: 9 };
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

export function noter(e: Entreprise, s: Signal, codes: string[], taille: Taille, ref = new Date(), offre: Offre = { besoin: null, prix: null, metier: metierDe("") }, site: Site | null = null, metier: string | null = null): Note | null {
  const code = codeConnu(e.naf, e.naf25);
  if (!metier && !codeVise(code, codes)) return null;
  if (e.effectif && e.effectif !== "NN" && !TAILLES[taille].codes.includes(e.effectif)) return null;
  const brutes: Raison[] = [{ texte: metier ? `${metier}, comme vous le demandez` : "Activité que vous visez", points: BAREME.metier }];
  let max = BAREME.metier + BAREME.moment + BAREME.besoin;
  brutes.push(offre.besoin ? noterBesoin(offre.besoin, site) : noterEvenement(offre.metier, s));
  if (offre.prix) { brutes.push(noterBudget(offre.prix, e, ref)); max += BAREME.budget; }
  const j = joursDepuis(s.date, ref);
  const palier = j === null ? undefined : BAREME.fraicheur[s.type]?.find(([m]) => j <= m);
  brutes.push({ texte: phraseSignal(s.type), points: palier?.[1] ?? 0 });
  let cumul = 0; // arrondi sur le cumul : la somme affichée tombe toujours juste
  const raisons = brutes.map((r) => { const avant = Math.round(cumul * 100 / max); cumul += r.points; return { ...r, points: Math.round(cumul * 100 / max) - avant }; });
  return { score: raisons.reduce((t, r) => t + r.points, 0), raisons };
}
