import type { Entreprise, Signal, TypeSignal } from "./sources/types";
import { codeConnu, TAILLES, type Taille } from "./naf";
import { joursDepuis } from "./dates";

/** Barème sur 100. Pas d'intelligence artificielle : des règles visibles, faciles à changer. */
export const BAREME = {
  activite: 35,
  fraicheur: { creation: [[15, 45], [30, 38], [60, 28], [180, 16]], reprise: [[15, 42], [30, 35], [60, 26], [180, 14]], jeune: [[90, 22], [180, 16], [365, 10], [545, 6]] } as Record<string, [number, number][]>,
  taille: 12, tailleInconnue: 6,
  adresse: 8,
};

export type Raison = { texte: string; points: number };
export type Note = { score: number; raisons: Raison[] };

export function phraseSignal(type: TypeSignal): string {
  return { creation: "Vient d'être immatriculée", reprise: "Vient de changer de mains", jeune: "Entreprise jeune", aucun: "Entreprise installée" }[type];
}

export function noter(e: Entreprise, s: Signal, codes: string[], taille: Taille, ref = new Date()): Note | null {
  const code = codeConnu(e.naf, e.naf25);
  if (!code || !codes.includes(code)) return null;
  const raisons: Raison[] = [{ texte: "Activité que vous visez", points: BAREME.activite }];

  const j = joursDepuis(s.date, ref);
  const palier = j === null ? undefined : BAREME.fraicheur[s.type]?.find(([max]) => j <= max);
  if (palier) raisons.push({ texte: phraseSignal(s.type), points: palier[1] });

  const voulues = TAILLES[taille].codes;
  if (!e.effectif || e.effectif === "NN") {
    raisons.push({ texte: "Effectif non connu", points: BAREME.tailleInconnue });
  } else if (voulues.includes(e.effectif)) {
    raisons.push({ texte: taille === "toutes" ? "Effectif connu" : "Taille demandée", points: BAREME.taille });
  } else return null;

  if (e.adresse && e.ville) raisons.push({ texte: "Adresse complète", points: BAREME.adresse });
  return { score: Math.min(100, raisons.reduce((t, r) => t + r.points, 0)), raisons };
}
