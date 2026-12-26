import "server-only";
import { autorise, un } from "./db";
import { LIMITES } from "./config";

const JOUR = 24 * 3_600_000;
type Compte = { id: number; offre: string; admin: boolean };
export const parJour = (u: Compte) => (u.admin ? LIMITES.recherchesAdmin : LIMITES.recherches[u.offre as keyof typeof LIMITES.recherches] ?? LIMITES.recherches.gratuit);
const compte = async (cle: string) => (await un<{ total: number }>("select total from compteurs where cle=$1 and expire > $2", [cle, Date.now()]))?.total ?? 0;
export const recherchesDuJour = () => compte("recherches:tous");
export const recherchesRestantes = async (u: Compte) => Math.max(0, parJour(u) - await compte(`recherche:${u.id}`));

/**
 * Peut-on lancer cette recherche ? Renvoie la raison du refus, ou null.
 * On vérifie d'abord ce qui ne consomme rien, pour ne jamais décompter une recherche refusée.
 */
export async function refusDeChercher(u: Compte, recherche: number, relance: boolean): Promise<string | null> {
  const en = (await un<{ moi: number; tous: number }>("select count(*) filter (where utilisateur=$1)::int moi, count(*)::int tous from recherches where etat='en_cours' and id<>$2 and lancee > $3", [u.id, recherche, new Date(Date.now() - 360_000).toISOString()]))!;
  if (en.moi) return "Vous avez déjà une recherche en cours. Attendez qu'elle se termine, c'est l'affaire d'une minute.";
  if (en.tous >= LIMITES.enMemeTemps) return "Beaucoup de monde cherche en ce moment. Réessayez dans une minute, rien n'a été décompté.";
  if (await recherchesDuJour() >= LIMITES.recherchesTous) return "Flair a atteint sa limite de recherches pour aujourd'hui. Revenez demain, rien n'a été décompté.";
  // Une recherche coupée par une panne se relance sans être décomptée, trois fois au plus
  if (!(relance && await autorise(`relance:${recherche}`, 3, JOUR)) && !(await autorise(`recherche:${u.id}`, parJour(u), JOUR))) return `Vous avez fait vos ${parJour(u)} recherches du jour. Vous pourrez en refaire demain.`;
  await autorise("recherches:tous", LIMITES.recherchesTous, JOUR);
  return null;
}
